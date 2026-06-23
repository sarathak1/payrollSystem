const express = require('express');
const cors = require('cors');
require('dotenv').config();
const { PrismaClient } = require('@prisma/client');
const bcrypt = require('bcryptjs');
const jwt = require('jsonwebtoken');

const app = express();
const PORT = process.env.PORT || 3000;
const JWT_SECRET = process.env.JWT_SECRET || 'dev-secret-change-me';
const prisma = new PrismaClient();

const ROLES = {
  SUPER_ADMIN: 'Super Admin',
  COMPANY_ADMIN: 'Company Admin',
  BRANCH_ADMIN: 'Branch Admin',
  HR: 'HR'
};

// Middleware
app.use(cors());
app.use(express.json());

function parseJSONSafe(text, fallback) {
  try {
    return JSON.parse(text);
  } catch {
    return fallback;
  }
}

function parseBooleanFlag(value, defaultValue = false) {
  if (value === undefined || value === null || value === '') return defaultValue;
  if (typeof value === 'boolean') return value;
  return String(value).toLowerCase() === 'true';
}

function normalizeDateOnly(value) {
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return null;
  date.setHours(0, 0, 0, 0);
  return date;
}

function dayBefore(dateValue) {
  const date = normalizeDateOnly(dateValue);
  if (!date) return null;
  date.setDate(date.getDate() - 1);
  return date;
}

function normalizeEmployeeId(value) {
  return String(value || '').trim().toUpperCase();
}

async function upsertEmployeePayrollMethodTx(tx, emp_id, calculation_method, effectiveFromInput) {
  const normalizedMethod = String(calculation_method || '').trim();
  if (!normalizedMethod) throw new Error('calculation_method is required');

  const effectiveFrom = normalizeDateOnly(effectiveFromInput || new Date());
  if (!effectiveFrom) throw new Error('Invalid effective_from date');

  const nextMethod = await tx.employeePayrollMethod.findFirst({
    where: { emp_id, effective_from: { gt: effectiveFrom } },
    orderBy: { effective_from: 'asc' }
  });
  const calculatedEffectiveTo = nextMethod ? dayBefore(nextMethod.effective_from) : null;

  const sameStart = await tx.employeePayrollMethod.findFirst({
    where: { emp_id, effective_from: effectiveFrom }
  });

  if (sameStart) {
    return tx.employeePayrollMethod.update({
      where: { method_id: sameStart.method_id },
      data: {
        calculation_method: normalizedMethod,
        effective_to: calculatedEffectiveTo
      }
    });
  }

  const previousMethod = await tx.employeePayrollMethod.findFirst({
    where: {
      emp_id,
      effective_from: { lt: effectiveFrom },
      OR: [
        { effective_to: null },
        { effective_to: { gte: effectiveFrom } }
      ]
    },
    orderBy: { effective_from: 'desc' }
  });

  if (previousMethod) {
    await tx.employeePayrollMethod.update({
      where: { method_id: previousMethod.method_id },
      data: { effective_to: dayBefore(effectiveFrom) }
    });
  }

  return tx.employeePayrollMethod.create({
    data: {
      emp_id,
      calculation_method: normalizedMethod,
      effective_from: effectiveFrom,
      effective_to: calculatedEffectiveTo
    }
  });
}

async function getEmployeePayrollMethodForDate(emp_id, forDateInput, fallbackMethod = 'Monthly') {
  const forDate = normalizeDateOnly(forDateInput || new Date()) || normalizeDateOnly(new Date());
  const matched = await prisma.employeePayrollMethod.findFirst({
    where: {
      emp_id,
      effective_from: { lte: forDate },
      OR: [
        { effective_to: null },
        { effective_to: { gte: forDate } }
      ]
    },
    orderBy: { effective_from: 'desc' }
  });

  return {
    calculation_method: matched?.calculation_method || fallbackMethod || 'Monthly',
    effective_from: matched?.effective_from || null
  };
}

function mapPayrollExpressionToBlocks(expressionText) {
  const normalized = String(expressionText || '').trim();
  if (!normalized) return [];
  const block = { type: 'RAW', value: normalized };
  if (/\bif\b/i.test(normalized)) block.type = 'IF';
  if (/\b(and|&&)\b/i.test(normalized)) block.hasAnd = true;
  if (/\b(or|\|\|)\b/i.test(normalized)) block.hasOr = true;
  return [block];
}

function validatePayrollExpression(expressionText) {
  const text = String(expressionText || '').trim();
  if (!text) return { valid: false, error: 'Expression cannot be empty' };
  if (text.length > 1000) return { valid: false, error: 'Expression too long' };
  const invalidChars = /[^a-zA-Z0-9_\s()<>!=&|+\-*/.,'":%]/;
  if (invalidChars.test(text)) return { valid: false, error: 'Expression contains invalid characters' };
  return { valid: true };
}

async function getAttendanceDefaultStatus() {
  const setting = await prisma.appSetting.findUnique({ where: { setting_key: 'attendance_default_status' } });
  return setting?.setting_value || 'Absent';
}

function evaluateExpression(expressionText, vars = {}) {
  try {
    let expr = String(expressionText || '').trim();
    // Replace variable names longest-first to avoid partial matches
    const sortedKeys = Object.keys(vars).sort((a, b) => b.length - a.length);
    sortedKeys.forEach(key => {
      const safeKey = key.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
      expr = expr.replace(new RegExp('\\b' + safeKey + '\\b', 'g'), Number(vars[key]) || 0);
    });
    // Safety gate: only allow digits, operators, parens, dots
    if (/[^0-9+\-*/().\s]/.test(expr)) return 0;
    // eslint-disable-next-line no-new-func
    const result = Function('"use strict"; return (' + expr + ')')();
    return typeof result === 'number' && isFinite(result) ? Math.round(result * 100) / 100 : 0;
  } catch {
    return 0;
  }
}

// Evaluates a condition expression (boolean) for payroll rule gating.
// Supports numeric comparisons AND string comparisons (e.g. GENDER == 'Female').
// vars: { GENDER: 'Female', GROSS_EARNINGS: 50000, ... }
function evaluateCondition(conditionText, vars = {}) {
  if (!conditionText || !String(conditionText).trim()) return true; // no condition = always applies
  try {
    let expr = String(conditionText).trim();
    // Replace variable names longest-first to avoid partial matches
    const sortedKeys = Object.keys(vars).sort((a, b) => b.length - a.length);
    sortedKeys.forEach(key => {
      const safeKey = key.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
      const val = vars[key];
      const replacement = typeof val === 'string' ? JSON.stringify(val) : (Number(val) || 0);
      expr = expr.replace(new RegExp('\\b' + safeKey + '\\b', 'g'), replacement);
    });
    // Replace == with === for strict equality (user-friendly syntax)
    expr = expr.replace(/([^!=<>])=([^=])/g, '$1===$2');
    // Safety gate: allow digits, operators, parens, dots, quotes, comparison/logic operators
    if (/[^0-9a-zA-Z_'".,\s<>!=&|()!+\-*/]/.test(expr)) return false;
    // eslint-disable-next-line no-new-func
    const result = Function('"use strict"; return (' + expr + ')')();
    return !!result;
  } catch {
    return false;
  }
}

function buildEmployeeWhereFromFilters(query = {}) {
  const where = {};
  if (query.emp_id) where.emp_id = query.emp_id;
  if (query.s_cid) where.s_cid = query.s_cid;
  if (query.brn_id) where.brn_id = parseInt(query.brn_id);
  if (query.g_cid) {
    where.subCompany = { g_cid: query.g_cid };
  }
  return where;
}

function getUserFromToken(req) {
  const authHeader = req.headers.authorization;
  if (!authHeader?.startsWith('Bearer ')) return null;
  const token = authHeader.slice(7);
  try {
    return jwt.verify(token, JWT_SECRET);
  } catch {
    return null;
  }
}

function ensureRole(user, allowedRoles = []) {
  return !!user && allowedRoles.includes(user.role);
}

// Helper: generate Employee ID based on SubCompany prefixes/suffixes
async function generateEmployeeId(s_cid) {
  const sub = await prisma.subCompany.findUnique({ where: { s_cmp_id: s_cid } });
  if (!sub) throw new Error('SubCompany not found for id generation');
  const count = await prisma.employee.count({ where: { s_cid } });
  const prefix = `${sub.emp_prefix ?? ''}${sub.com_prefix ?? ''}`;
  const suffix = sub.emp_suffix ?? '';

  for (let offset = 0; offset < 100000; offset++) {
    const number = String(count + 1 + offset).padStart(5, '0');
    let id = `${prefix}${number}${suffix}`;
    if (id.length > 9) id = id.substring(0, 9);

    const exists = await prisma.employee.findUnique({ where: { emp_id: id } });
    if (!exists) return id;
  }

  throw new Error('Unable to generate a unique employee id');
}

// Phase 2: Helper - get and increment sequence counter from AppSetting
async function getNextSequence(key, prefix, width = 4) {
  const setting = await prisma.appSetting.findUnique({ where: { setting_key: key } });
  const nextNum = setting ? parseInt(setting.setting_value) + 1 : 1;
  const seqValue = String(nextNum).padStart(width, '0');
  
  if (setting) {
    await prisma.appSetting.update({
      where: { setting_key: key },
      data: { setting_value: String(nextNum) }
    });
  } else {
    await prisma.appSetting.create({
      data: { setting_key: key, setting_value: String(nextNum), setting_scope: 'GLOBAL' }
    });
  }
  
  return prefix + seqValue;
}

// Base route
app.get('/', (req, res) => {
  res.json({ message: 'Payroll Management System API is running...' });
});

app.post('/api/auth/bootstrap', async (req, res) => {
  try {
    const defaultRoles = [ROLES.SUPER_ADMIN, ROLES.COMPANY_ADMIN, ROLES.BRANCH_ADMIN, ROLES.HR];
    for (const roleName of defaultRoles) {
      const existing = await prisma.role.findFirst({ where: { role_name: roleName } });
      if (!existing) {
        await prisma.role.create({ data: { role_name: roleName, permissions_json: JSON.stringify({ modules: 'all' }) } });
      }
    }

    const superRole = await prisma.role.findFirst({ where: { role_name: ROLES.SUPER_ADMIN } });
    const existingUser = await prisma.appUser.findFirst({ where: { username: 'superadmin' } });
    if (!existingUser && superRole) {
      const hash = await bcrypt.hash('admin123', 10);
      await prisma.appUser.create({
        data: {
          username: 'superadmin',
          password_hash: hash,
          role_id: superRole.role_id,
          is_active: true
        }
      });
    }

    const existingSetting = await prisma.appSetting.findUnique({ where: { setting_key: 'attendance_default_status' } });
    if (!existingSetting) {
      await prisma.appSetting.create({
        data: {
          setting_key: 'attendance_default_status',
          setting_value: 'Present',
          setting_scope: 'GLOBAL'
        }
      });
    }

    res.json({ success: true, message: 'Bootstrap completed', defaultUser: 'superadmin/admin123' });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

app.post('/api/auth/login', async (req, res) => {
  const { username, password } = req.body;
  if (!username || !password) return res.status(400).json({ error: 'Username and password are required' });

  try {
    const user = await prisma.appUser.findFirst({
      where: { username },
      include: { role: true }
    });
    if (!user || !user.is_active) return res.status(401).json({ error: 'Invalid credentials' });

    const ok = await bcrypt.compare(password, user.password_hash);
    if (!ok) return res.status(401).json({ error: 'Invalid credentials' });

    const payload = {
      userId: user.user_id,
      username: user.username,
      role: user.role.role_name,
      g_cid: user.g_cid || null,
      s_cid: user.s_cid || null,
      brn_id: user.brn_id || null
    };

    const token = jwt.sign(payload, JWT_SECRET, { expiresIn: '8h' });
    res.json({ token, user: payload });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

app.get('/api/roles', async (req, res) => {
  try {
    const roles = await prisma.role.findMany({ orderBy: { role_name: 'asc' } });
    res.json(roles);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

app.put('/api/roles/:role_id/permissions', async (req, res) => {
  try {
    const roleId = parseInt(req.params.role_id);
    const { permissions } = req.body;
    if (!permissions || typeof permissions !== 'object') {
      return res.status(400).json({ error: 'permissions object is required' });
    }
    const updated = await prisma.role.update({
      where: { role_id: roleId },
      data: { permissions_json: JSON.stringify(permissions) }
    });
    res.json(updated);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

app.post('/api/users', async (req, res) => {
  try {
    const { username, password, role_id, g_cid = null, s_cid = null, brn_id = null, is_active = true } = req.body;
    if (!username || !password || !role_id) {
      return res.status(400).json({ error: 'username, password and role_id are required' });
    }
    const hash = await bcrypt.hash(password, 10);
    const created = await prisma.appUser.create({
      data: {
        username,
        password_hash: hash,
        role_id: parseInt(role_id),
        g_cid,
        s_cid,
        brn_id: brn_id ? parseInt(brn_id) : null,
        is_active: parseBooleanFlag(is_active, true)
      },
      include: { role: true }
    });
    res.status(201).json(created);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

app.get('/api/users', async (req, res) => {
  try {
    const { role_id, g_cid, s_cid, brn_id } = req.query;
    const where = {
      ...(role_id ? { role_id: parseInt(role_id) } : {}),
      ...(g_cid ? { g_cid } : {}),
      ...(s_cid ? { s_cid } : {}),
      ...(brn_id ? { brn_id: parseInt(brn_id) } : {})
    };
    const users = await prisma.appUser.findMany({ where, include: { role: true } });
    res.json(users);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

app.get('/api/settings', async (req, res) => {
  try {
    const settings = await prisma.appSetting.findMany();
    res.json(settings);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

app.put('/api/settings/:key', async (req, res) => {
  const key = req.params.key;
  const { setting_value, setting_scope = 'GLOBAL', scope_ref = null } = req.body;
  if (setting_value === undefined) return res.status(400).json({ error: 'setting_value is required' });

  try {
    const existing = await prisma.appSetting.findUnique({ where: { setting_key: key } });
    if (existing) {
      const updated = await prisma.appSetting.update({
        where: { setting_key: key },
        data: { setting_value: String(setting_value), setting_scope, scope_ref }
      });
      return res.json(updated);
    }

    const created = await prisma.appSetting.create({
      data: { setting_key: key, setting_value: String(setting_value), setting_scope, scope_ref }
    });
    res.status(201).json(created);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

app.get('/api/filter-context', async (req, res) => {
  try {
    const { g_cid, s_cid, brn_id } = req.query;

    if (brn_id) {
      const branch = await prisma.branch.findUnique({
        where: { brn_id: parseInt(brn_id) },
        include: { subCompany: { include: { groupCompany: true } } }
      });
      if (!branch) return res.status(404).json({ error: 'Branch not found' });
      return res.json({
        g_cid: branch.subCompany?.groupCompany?.g_cid || null,
        s_cid: branch.s_cid,
        brn_id: branch.brn_id
      });
    }

    if (s_cid) {
      const sub = await prisma.subCompany.findUnique({ where: { s_cmp_id: s_cid }, include: { groupCompany: true } });
      if (!sub) return res.status(404).json({ error: 'Sub company not found' });
      return res.json({
        g_cid: sub.g_cid,
        s_cid: sub.s_cmp_id,
        brn_id: null
      });
    }

    if (g_cid) {
      const group = await prisma.groupCompany.findUnique({ where: { g_cid } });
      if (!group) return res.status(404).json({ error: 'Group company not found' });
      return res.json({ g_cid, s_cid: null, brn_id: null });
    }

    return res.status(400).json({ error: 'Pass one of g_cid, s_cid, brn_id' });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// Phase 1: Group & Sub Companies (existing)
// Group Companies API
app.get('/api/group-companies', async (req, res) => {
  try {
    const groups = await prisma.groupCompany.findMany({ include: { subCompanies: true } });
    res.json(groups);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

app.post('/api/group-companies', async (req, res) => {
  const { g_cid, g_company_name } = req.body;
  if (!g_cid || !g_company_name) {
    return res.status(400).json({ error: 'g_cid and g_company_name are required' });
  }
  try {
    const existing = await prisma.groupCompany.findUnique({ where: { g_cid } });
    if (existing) return res.status(400).json({ error: 'Group CID already exists' });
    const group = await prisma.groupCompany.create({ data: { g_cid, g_company_name } });
    res.status(201).json(group);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

app.get('/api/group-companies/:gcid', async (req, res) => {
  const { gcid } = req.params;
  try {
    const group = await prisma.groupCompany.findUnique({ where: { g_cid: gcid }, include: { subCompanies: true } });
    if (!group) return res.status(404).json({ error: 'Group not found' });
    res.json(group);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

app.put('/api/group-companies/:gcid', async (req, res) => {
  const { gcid } = req.params;
  const { g_company_name } = req.body;
  try {
    const updated = await prisma.groupCompany.update({ where: { g_cid: gcid }, data: { g_company_name } });
    res.json(updated);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

app.delete('/api/group-companies/:gcid', async (req, res) => {
  const { gcid } = req.params;
  try {
    await prisma.groupCompany.delete({ where: { g_cid: gcid } });
    res.status(204).send();
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// Phase 2: Toggle active for group-companies
app.put('/api/group-companies/:gcid/toggle-active', async (req, res) => {
  const { gcid } = req.params;
  try {
    const group = await prisma.groupCompany.findUnique({ where: { g_cid: gcid } });
    if (!group) return res.status(404).json({ error: 'GroupCompany not found' });
    const newStatus = !group.is_active;
    const updated = await prisma.groupCompany.update({
      where: { g_cid: gcid },
      data: { is_active: newStatus }
    });
    res.json({ is_active: updated.is_active, message: `GroupCompany ${newStatus ? 'activated' : 'deactivated'} successfully` });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// Sub Companies API
app.post('/api/sub-companies', async (req, res) => {
  let { s_cmp_id, g_cid, s_company_name, country, address, state, pan, tan, com_prefix, com_suffix, emp_prefix, emp_suffix, emp_id_start } = req.body;
  if (!g_cid || !s_company_name) {
    return res.status(400).json({ error: 'g_cid and s_company_name are required' });
  }
  try {
    const group = await prisma.groupCompany.findUnique({ where: { g_cid: g_cid } });
    if (!group) return res.status(400).json({ error: 'Referenced GroupCompany does not exist' });
    
    // Phase 2: Uniqueness check - same name under same group
    const existingName = await prisma.subCompany.findFirst({
      where: { g_cid, s_company_name: { equals: s_company_name } }
    });
    if (existingName) return res.status(409).json({ error: 'SubCompany with this name already exists under this Group' });
    
    // Phase 2: Auto-generate s_cmp_id if not provided
    if (!s_cmp_id) {
      s_cmp_id = await getNextSequence('subcompany_seq', 'SUB-', 4);
    } else {
      const existingId = await prisma.subCompany.findUnique({ where: { s_cmp_id } });
      if (existingId) return res.status(409).json({ error: 'SubCompany ID already exists' });
    }
    
    const sub = await prisma.subCompany.create({ data: { s_cmp_id, g_cid, s_company_name, country, address, state, pan, tan, com_prefix, com_suffix, emp_prefix, emp_suffix, emp_id_start } });
    res.status(201).json(sub);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

app.get('/api/sub-companies', async (req, res) => {
  // const { include_inactive } = req.query;
  // const where = {};
  // if (include_inactive !== 'true') where.is_active = true;
  const subs = await prisma.subCompany.findMany();
  res.json(subs);
});

app.get('/api/sub-companies/:scid', async (req, res) => {
  const { scid } = req.params;
  try {
    const sub = await prisma.subCompany.findUnique({ where: { s_cmp_id: scid } });
    if (!sub) return res.status(404).json({ error: 'SubCompany not found' });
    res.json(sub);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

app.put('/api/sub-companies/:scid', async (req, res) => {
  const { scid } = req.params;
  const updateData = req.body;
  try {
    const updated = await prisma.subCompany.update({ where: { s_cmp_id: scid }, data: updateData });
    res.json(updated);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// Phase 2: Toggle active - soft-delete via is_active
app.put('/api/sub-companies/:scid/toggle-active', async (req, res) => {
  const { scid } = req.params;
  try {
    const sub = await prisma.subCompany.findUnique({ where: { s_cmp_id: scid } });
    if (!sub) return res.status(404).json({ error: 'SubCompany not found' });
    const newStatus = !sub.is_active;
    const updated = await prisma.subCompany.update({
      where: { s_cmp_id: scid },
      data: { is_active: newStatus }
    });
    res.json({ is_active: updated.is_active, message: `SubCompany ${newStatus ? 'activated' : 'deactivated'} successfully` });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// Phase 2: Soft-delete only - no hard delete for sub-companies

// Phase 2+3: Remaining Masters
// Branches
app.post('/api/branches', async (req, res) => {
  let { brn_id, branch_name, s_cid } = req.body;
  if (!branch_name || !s_cid) return res.status(400).json({ error: 'branch_name and s_cid required' });
  const sub = await prisma.subCompany.findUnique({ where: { s_cmp_id: s_cid } });
  if (!sub) return res.status(400).json({ error: 'SubCompany not found' });
  
  // Phase 2: Uniqueness check - same name under same sub-company (case-insensitive)
  const existingName = await prisma.branch.findFirst({
    where: { s_cid, branch_name: { equals: branch_name } }
  });
  if (existingName) return res.status(409).json({ error: 'Branch with this name already exists under this SubCompany' });
  
  // Phase 2: Auto-generate brn_id if not provided
  if (!brn_id) {
    brn_id = await getNextSequence('branch_seq', 'BR-', 4);
  }
  
  const branch = await prisma.branch.create({ data: { brn_id, branch_name, s_cid } });
  res.status(201).json(branch);
});

app.get('/api/branches', async (req, res) => {
  const { include_inactive } = req.query;
  const where = {};
  if (include_inactive !== 'true') where.is_active = true;
  const branches = await prisma.branch.findMany({ where, include: { subCompany: true } });
  res.json(branches);
});

app.get('/api/branches/:brn_id', async (req, res) => {
  const id = req.params.brn_id;
  const branch = await prisma.branch.findUnique({ where: { brn_id: id } });
  if (!branch) return res.status(404).json({ error: 'Branch not found' });
  res.json(branch);
});

app.put('/api/branches/:brn_id', async (req, res) => {
  const id = req.params.brn_id;
  const { branch_name, s_cid } = req.body;
  try {
    const updated = await prisma.branch.update({ where: { brn_id: id }, data: { branch_name, s_cid } });
    res.json(updated);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// Phase 2: Toggle active for branches
app.put('/api/branches/:brn_id/toggle-active', async (req, res) => {
  const id = req.params.brn_id;
  try {
    const branch = await prisma.branch.findUnique({ where: { brn_id: id } });
    if (!branch) return res.status(404).json({ error: 'Branch not found' });
    const newStatus = !branch.is_active;
    const updated = await prisma.branch.update({
      where: { brn_id: id },
      data: { is_active: newStatus }
    });
    res.json({ is_active: updated.is_active, message: `Branch ${newStatus ? 'activated' : 'deactivated'} successfully` });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// Phase 2: Soft-delete only - no hard delete for branches

// Departments
app.post('/api/departments', async (req, res) => {
  let { dept_id, dept_name } = req.body;
  if (!dept_name) return res.status(400).json({ error: 'dept_name required' });
  
  // Phase 2: Uniqueness check - same name (case-insensitive)
  const existingName = await prisma.department.findFirst({
    where: { dept_name: { equals: dept_name } }
  });
  if (existingName) return res.status(409).json({ error: 'Department with this name already exists' });
  
  // Phase 2: Auto-generate dept_id and dept_code if not provided
  if (!dept_id) {
    dept_id = await getNextSequence('dept_seq', 'DEPT-', 4);
  }
  const dept_code = dept_id;
  
  const dept = await prisma.department.create({ data: { dept_id, dept_code, dept_name } });
  res.status(201).json(dept);
});

app.get('/api/departments', async (req, res) => {
  const { include_inactive } = req.query;
  const where = {};
  if (include_inactive !== 'true') where.is_active = true;
  const depts = await prisma.department.findMany({ where });
  res.json(depts);
});

app.get('/api/departments/:dept_id', async (req, res) => {
  const id = req.params.dept_id;
  const dept = await prisma.department.findUnique({ where: { dept_id: id } });
  if (!dept) return res.status(404).json({ error: 'Department not found' });
  res.json(dept);
});

app.put('/api/departments/:dept_id', async (req, res) => {
  const id = req.params.dept_id;
  const { dept_name } = req.body;
  try {
    const updated = await prisma.department.update({ where: { dept_id: id }, data: { dept_name } });
    res.json(updated);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// Phase 2: Toggle active for departments
app.put('/api/departments/:dept_id/toggle-active', async (req, res) => {
  const id = req.params.dept_id;
  try {
    const dept = await prisma.department.findUnique({ where: { dept_id: id } });
    if (!dept) return res.status(404).json({ error: 'Department not found' });
    const newStatus = !dept.is_active;
    const updated = await prisma.department.update({
      where: { dept_id: id },
      data: { is_active: newStatus }
    });
    res.json({ is_active: updated.is_active, message: `Department ${newStatus ? 'activated' : 'deactivated'} successfully` });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// Phase 2: Soft-delete only - no hard delete for departments

// Designations
app.post('/api/designations', async (req, res) => {
  let { desig_id, desig_name, dept_id } = req.body;
  if (!desig_name || !dept_id) return res.status(400).json({ error: 'desig_name and dept_id required' });
  
  const dept = await prisma.department.findUnique({ where: { dept_id } });
  if (!dept) return res.status(400).json({ error: 'Department not found' });
  
  // Phase 2: Uniqueness check - same name under same department (case-insensitive)
  const existingName = await prisma.designation.findFirst({
    where: { dept_id, desig_name: { equals: desig_name } }
  });
  if (existingName) return res.status(409).json({ error: 'Designation with this name already exists under this Department' });
  
  // Phase 2: Auto-generate desig_id and desig_code if not provided
  if (!desig_id) {
    desig_id = await getNextSequence('desig_seq', 'DESG-', 4);
  }
  const desig_code = desig_id;
  
  const desig = await prisma.designation.create({
    data: { desig_id, desig_code, desig_name, dept_id },
    include: { department: true }
  });
  res.status(201).json(desig);
});

app.get('/api/designations', async (req, res) => {
  const { include_inactive } = req.query;
  const where = {};
  if (include_inactive !== 'true') where.is_active = true;
  const desigs = await prisma.designation.findMany({ where, include: { department: true } });
  res.json(desigs);
});

app.get('/api/designations/:desig_id', async (req, res) => {
  const id = req.params.desig_id;
  const desig = await prisma.designation.findUnique({ where: { desig_id: id } });
  if (!desig) return res.status(404).json({ error: 'Designation not found' });
  res.json(desig);
});

app.put('/api/designations/:desig_id', async (req, res) => {
  const id = req.params.desig_id;
  const { desig_name } = req.body;
  try {
    const updated = await prisma.designation.update({ where: { desig_id: id }, data: { desig_name } });
    res.json(updated);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// Phase 2: Toggle active for designations
app.put('/api/designations/:desig_id/toggle-active', async (req, res) => {
  const id = req.params.desig_id;
  try {
    const desig = await prisma.designation.findUnique({ where: { desig_id: id } });
    if (!desig) return res.status(404).json({ error: 'Designation not found' });
    const newStatus = !desig.is_active;
    const updated = await prisma.designation.update({
      where: { desig_id: id },
      data: { is_active: newStatus }
    });
    res.json({ is_active: updated.is_active, message: `Designation ${newStatus ? 'activated' : 'deactivated'} successfully` });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// Phase 2: Soft-delete only - no hard delete for designations

// Shifts
app.post('/api/shift-timings', async (req, res) => {
  let { shift_id, shift_name, start_time, end_time, min_hrs_half_day, min_hrs_full_day, late_allowed_minutes = 0 } = req.body;
  if (!shift_name || !start_time || !end_time) return res.status(400).json({ error: 'shift_name, start_time, end_time required' });
  
  // Phase 2: Uniqueness check - same name (case-insensitive)
  const existingName = await prisma.shiftTiming.findFirst({
    where: { shift_name: { equals: shift_name } }
  });
  if (existingName) return res.status(409).json({ error: 'Shift with this name already exists' });
  
  // Phase 2: Auto-generate shift_id and shift_code if not provided
  if (!shift_id) {
    shift_id = await getNextSequence('shift_seq', 'SHFT-', 4);
  }
  const shift_code = shift_id;
  
  // Convert time strings to DateTime objects (using today's date)
  const baseDate = new Date().toISOString().split('T')[0];
  const startDateTime = new Date(`${baseDate}T${start_time}:00.000Z`);
  const endDateTime = new Date(`${baseDate}T${end_time}:00.000Z`);
  
  const shift = await prisma.shiftTiming.create({ 
    data: { 
      shift_id,
      shift_code,
      shift_name, 
      start_time: startDateTime, 
      end_time: endDateTime, 
      min_hrs_half_day, 
      min_hrs_full_day,
      late_allowed_minutes
    } 
  });
  res.status(201).json(shift);
});

app.get('/api/shift-timings', async (req, res) => {
  const { include_inactive } = req.query;
  const where = {};
  if (include_inactive !== 'true') where.is_active = true;
  const shifts = await prisma.shiftTiming.findMany({ where });
  res.json(shifts);
});

app.get('/api/shift-timings/:shift_id', async (req, res) => {
  const id = req.params.shift_id;
  const shift = await prisma.shiftTiming.findUnique({ where: { shift_id: id } });
  if (!shift) return res.status(404).json({ error: 'Shift timing not found' });
  res.json(shift);
});

app.put('/api/shift-timings/:shift_id', async (req, res) => {
  const id = req.params.shift_id;
  const { shift_name, start_time, end_time, min_hrs_half_day, min_hrs_full_day, late_allowed_minutes } = req.body;
  try {
    // Convert time strings to DateTime objects if they're strings
    const baseDate = new Date().toISOString().split('T')[0];
    const startDateTime = typeof start_time === 'string' ? new Date(`${baseDate}T${start_time}:00.000Z`) : start_time;
    const endDateTime = typeof end_time === 'string' ? new Date(`${baseDate}T${end_time}:00.000Z`) : end_time;
    
    const updateData = { shift_name, start_time: startDateTime, end_time: endDateTime, min_hrs_half_day, min_hrs_full_day };
    if (late_allowed_minutes !== undefined) updateData.late_allowed_minutes = late_allowed_minutes;
    
    const updated = await prisma.shiftTiming.update({ 
      where: { shift_id: id }, 
      data: updateData
    });
    res.json(updated);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// Phase 2: Toggle active for shift-timings
app.put('/api/shift-timings/:shift_id/toggle-active', async (req, res) => {
  const id = req.params.shift_id;
  try {
    const shift = await prisma.shiftTiming.findUnique({ where: { shift_id: id } });
    if (!shift) return res.status(404).json({ error: 'Shift timing not found' });
    const newStatus = !shift.is_active;
    const updated = await prisma.shiftTiming.update({
      where: { shift_id: id },
      data: { is_active: newStatus }
    });
    res.json({ is_active: updated.is_active, message: `ShiftTiming ${newStatus ? 'activated' : 'deactivated'} successfully` });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// Phase 2: Soft-delete only - no hard delete for shift-timings

// Pay Heads
app.post('/api/pay-heads', async (req, res) => {
  const {
    head_code: provided_head_code,
    head_name,
    head_type,
    s_cid = null,
    calculation_method = 'Fixed',
    formula_expression = null,
    depends_on_pay_id = null,
    display_order = 0,
    is_active = true
  } = req.body;
  if (!head_name || !head_type) return res.status(400).json({ error: 'head_name and head_type required' });
  
  // Auto-generate head_code based on type (unless user provided one)
  const typeMap = { 'Earning': 'E', 'Deduction': 'D', 'Reimbursement': 'R' };
  const prefix = typeMap[head_type] || 'E';
  const seqKey = prefix === 'E' ? 'payhead_earn_seq' : (prefix === 'D' ? 'payhead_ded_seq' : 'payhead_reimb_seq');
  const head_code = provided_head_code || await getNextSequence(seqKey, prefix, 3);
  
  const pay = await prisma.payHead.create({
    data: {
      head_code,
      head_name,
      head_type,
      s_cid,
      calculation_method,
      formula_expression,
      depends_on_pay_id: depends_on_pay_id ? parseInt(depends_on_pay_id) : null,
      display_order: parseInt(display_order || 0),
      is_active: parseBooleanFlag(is_active, true)
    }
  });
  res.status(201).json(pay);
});

app.get('/api/pay-heads', async (req, res) => {
  const { s_cid, include_inactive } = req.query;
  const where = {
    ...(s_cid ? { OR: [{ s_cid }, { s_cid: null }] } : {}),
    ...(include_inactive === 'true' ? {} : { is_active: true })
  };
  const pays = await prisma.payHead.findMany({ where, include: { dependsOn: true }, orderBy: [{ display_order: 'asc' }, { head_name: 'asc' }] });
  res.json(pays);
});

app.get('/api/pay-heads/:pay_id', async (req, res) => {
  const id = parseInt(req.params.pay_id);
  const pay = await prisma.payHead.findUnique({ where: { pay_id: id } });
  if (!pay) return res.status(404).json({ error: 'Pay head not found' });
  res.json(pay);
});

app.put('/api/pay-heads/:pay_id', async (req, res) => {
  const id = parseInt(req.params.pay_id);
  const payload = { ...req.body };
  try {
    if (payload.depends_on_pay_id !== undefined) payload.depends_on_pay_id = payload.depends_on_pay_id ? parseInt(payload.depends_on_pay_id) : null;
    if (payload.display_order !== undefined) payload.display_order = parseInt(payload.display_order || 0);
    if (payload.is_active !== undefined) payload.is_active = parseBooleanFlag(payload.is_active, true);
    const updated = await prisma.payHead.update({ where: { pay_id: id }, data: payload });
    res.json(updated);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// Phase 2: Uniqueness check endpoints
app.get('/api/sub-companies/check', async (req, res) => {
  const { name, gcid } = req.query;
  if (!name || !gcid) return res.status(400).json({ error: 'name and gcid are required' });
  const existing = await prisma.subCompany.findFirst({
    where: { g_cid: gcid, s_company_name: { equals: name } }
  });
  res.json({ exists: !!existing });
});

app.get('/api/branches/check', async (req, res) => {
  const { name, scid } = req.query;
  if (!name || !scid) return res.status(400).json({ error: 'name and scid are required' });
  const existing = await prisma.branch.findFirst({
    where: { s_cid: scid, branch_name: { equals: name } }
  });
  res.json({ exists: !!existing });
});

app.get('/api/departments/check', async (req, res) => {
  const { name } = req.query;
  if (!name) return res.status(400).json({ error: 'name is required' });
  const existing = await prisma.department.findFirst({
    where: { dept_name: { equals: name } }
  });
  res.json({ exists: !!existing });
});

app.get('/api/designations/check', async (req, res) => {
  const { name, deptid } = req.query;
  if (!name || !deptid) return res.status(400).json({ error: 'name and deptid are required' });
  const existing = await prisma.designation.findFirst({
    where: { dept_id: deptid, desig_name: { equals: name } }
  });
  res.json({ exists: !!existing });
});

app.get('/api/shift-timings/check', async (req, res) => {
  const { name } = req.query;
  if (!name) return res.status(400).json({ error: 'name is required' });
  const existing = await prisma.shiftTiming.findFirst({
    where: { shift_name: { equals: name } }
  });
  res.json({ exists: !!existing });
});

app.get('/api/pay-heads/check', async (req, res) => {
  const { name } = req.query;
  if (!name) return res.status(400).json({ error: 'name is required' });
  const existing = await prisma.payHead.findFirst({
    where: { head_name: { equals: name } }
  });
  res.json({ exists: !!existing });
});

// Phase 2: Toggle active for pay-heads
app.put('/api/pay-heads/:pay_id/toggle-active', async (req, res) => {
  const id = parseInt(req.params.pay_id);
  try {
    const pay = await prisma.payHead.findUnique({ where: { pay_id: id } });
    if (!pay) return res.status(404).json({ error: 'PayHead not found' });
    const newStatus = !pay.is_active;
    const updated = await prisma.payHead.update({
      where: { pay_id: id },
      data: { is_active: newStatus }
    });
    res.json({ is_active: updated.is_active, message: `PayHead ${newStatus ? 'activated' : 'deactivated'} successfully` });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// Phase 2: Soft-delete only - no hard delete for pay-heads

// Employee Master with validations and ID generation
app.post('/api/employees', async (req, res) => {
  const {
    s_cid,
    pan,
    aadhar_no,
    doj,
    payroll_start_date,
    calculation_method,
    bank_name,
    ifsc,
    account_no,
    mobile,
    emergency_contact,
    dob,
    brn_id,
    dept_id,
    desig_id,
    shift_id,
    reporting_to,
    gender_id,
    state_id,
    pf_applicable,
    uan,
    esic_applicable,
    esic_number,
    emp_id: manual_emp_id,
    annual_ctc
  } = req.body;
  if (!s_cid || !pan || !aadhar_no || !doj || !payroll_start_date || !calculation_method || !bank_name || !ifsc || !account_no || !mobile || !emergency_contact) {
    return res.status(400).json({ error: 'Missing required fields' });
  }
  try {
    const normalizedPan = String(pan).toUpperCase();
    if (normalizedPan.length !== 10 || normalizedPan[3] !== 'P') {
      return res.status(400).json({ error: 'Invalid PAN format: 4th character must be P' });
    }

    const sub = await prisma.subCompany.findUnique({ where: { s_cmp_id: s_cid } });
    if (!sub) return res.status(400).json({ error: 'Referenced SubCompany does not exist' });
    // Validate date logic
    if (new Date(payroll_start_date) < new Date(doj)) {
      return res.status(400).json({ error: 'Payroll start date cannot be before Date of Joining' });
    }
    if (emergency_contact === mobile) {
      return res.status(400).json({ error: 'Emergency contact must be different from mobile' });
    }

    // Resolve emp_id: use manual if provided, otherwise auto-generate
    let emp_id;
    if (manual_emp_id) {
      emp_id = normalizeEmployeeId(manual_emp_id);
      if (emp_id.length === 0 || emp_id.length > 9) {
        return res.status(400).json({ error: 'Manual employee ID must be 1–9 characters' });
      }
      if (!/^[A-Z0-9]+$/.test(emp_id)) {
        return res.status(400).json({ error: 'Employee ID must contain only letters and digits' });
      }
      const existing = await prisma.employee.findUnique({ where: { emp_id } });
      if (existing) {
        return res.status(409).json({ error: `Employee ID ${emp_id} is already taken` });
      }
    } else {
      emp_id = await generateEmployeeId(s_cid);
    }

    const emp = await prisma.$transaction(async (tx) => {
      const created = await tx.employee.create({ data: {
        emp_id,
        pan: normalizedPan,
        aadhar_no,
        gender_id: gender_id ? parseInt(gender_id) : null,
        state_id: state_id ? parseInt(state_id) : null,
        pf_applicable: parseBooleanFlag(pf_applicable, false),
        uan: uan || null,
        esic_applicable: parseBooleanFlag(esic_applicable, false),
        esic_number: esic_number || null,
        subCompany: {
          connect: { s_cmp_id: s_cid }
        },
        doj: new Date(doj),
        payroll_start_date: new Date(payroll_start_date),
        calculation_method,
        annual_ctc: annual_ctc ? parseFloat(annual_ctc) : null,
        bank_name,
        ifsc,
        account_number: account_no,
        mobile,
        emergency_contact,
        dob: dob ? new Date(dob) : null,
        ...(brn_id && { branch: { connect: { brn_id: brn_id } } }),
        ...(dept_id && { department: { connect: { dept_id: dept_id } } }),
        ...(desig_id && { designation: { connect: { desig_id: desig_id } } }),
        ...(shift_id && { shift: { connect: { shift_id: shift_id } } }),
        ...(reporting_to && { reportsTo: { connect: { emp_id: reporting_to } } })
      }});
      // Seed initial payroll method history record
      await upsertEmployeePayrollMethodTx(tx, emp_id, calculation_method, payroll_start_date);
      return created;
    });

    res.status(201).json(emp);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

app.get('/api/employees', async (req, res) => {
  try {
    const where = buildEmployeeWhereFromFilters(req.query);
    const emps = await prisma.employee.findMany({
      where,
      include: { subCompany: true, branch: true, department: true, designation: true }
    });
    res.json(emps);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

app.get('/api/employees/:emp_id', async (req, res) => {
  const id = req.params.emp_id;
  const emp = await prisma.employee.findUnique({ where: { emp_id: id } });
  if (!emp) return res.status(404).json({ error: 'Employee not found' });
  res.json(emp);
});

app.put('/api/employees/:emp_id', async (req, res) => {
  const id = req.params.emp_id;
  const { method_effective_from, ...rest } = req.body;
  const updateData = { ...rest };
  try {
    if (updateData.pan) {
      const normalizedPan = String(updateData.pan).toUpperCase();
      if (normalizedPan.length !== 10 || normalizedPan[3] !== 'P') {
        return res.status(400).json({ error: 'Invalid PAN format: 4th character must be P' });
      }
      updateData.pan = normalizedPan;
    }

    const updated = await prisma.$transaction(async (tx) => {
      const savedEmp = await tx.employee.update({ where: { emp_id: id }, data: updateData });
      // If calculation_method is being changed, add a new method history entry
      if (updateData.calculation_method && method_effective_from) {
        await upsertEmployeePayrollMethodTx(tx, id, updateData.calculation_method, method_effective_from);
      }
      return savedEmp;
    });
    res.json(updated);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

app.delete('/api/employees/:emp_id', async (req, res) => {
  const id = req.params.emp_id;
  try {
    await prisma.employee.delete({ where: { emp_id: id } });
    res.status(204).send();
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// Employee payroll method history
app.get('/api/employees/:emp_id/payroll-methods', async (req, res) => {
  try {
    const methods = await prisma.employeePayrollMethod.findMany({
      where: { emp_id: req.params.emp_id },
      orderBy: { effective_from: 'desc' }
    });
    res.json(methods);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

app.post('/api/employees/:emp_id/payroll-methods', async (req, res) => {
  const { emp_id } = req.params;
  const { calculation_method, effective_from } = req.body;
  if (!calculation_method || !effective_from) {
    return res.status(400).json({ error: 'calculation_method and effective_from are required' });
  }
  try {
    const emp = await prisma.employee.findUnique({ where: { emp_id } });
    if (!emp) return res.status(404).json({ error: 'Employee not found' });

    await prisma.$transaction(async (tx) => {
      await upsertEmployeePayrollMethodTx(tx, emp_id, calculation_method, effective_from);
      // Keep employee.calculation_method in sync with latest entry
      await tx.employee.update({
        where: { emp_id },
        data: { calculation_method }
      });
    });

    const methods = await prisma.employeePayrollMethod.findMany({
      where: { emp_id },
      orderBy: { effective_from: 'desc' }
    });
    res.status(201).json(methods);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// Attendance APIs
app.post('/api/attendance', async (req, res) => {
  try {
    const { emp_id, date, status, hours_worked, remarks, leave_type_id } = req.body;
    const resolvedStatus = status || await getAttendanceDefaultStatus();
    const attendance = await prisma.attendance.create({
      data: {
        emp_id,
        date: new Date(date),
        status: resolvedStatus,
        leave_type_id: leave_type_id ? parseInt(leave_type_id) : null,
        hours_worked: hours_worked ? parseFloat(hours_worked) : null,
        remarks
      },
      include: { employee: true }
    });
    res.status(201).json(attendance);
  } catch (err) {
    if (err.code === 'P2002') {
      return res.status(409).json({ error: 'Attendance already marked for this employee on this date' })
    }
    res.status(500).json({ error: err.message });
  }
});

app.get('/api/attendance', async (req, res) => {
  try {
    const { emp_id, month, year, s_cid, brn_id, g_cid } = req.query;
    let where = {};
    
    if (emp_id) where.emp_id = emp_id;
    if (s_cid || brn_id || g_cid) {
      where.employee = {
        ...(s_cid ? { s_cid } : {}),
        ...(brn_id ? { brn_id: parseInt(brn_id) } : {}),
        ...(g_cid ? { subCompany: { g_cid } } : {})
      };
    }
    if (month && year) {
      const startDate = new Date(year, month - 1, 1);
      const endDate = new Date(year, month, 0);
      where.date = { gte: startDate, lte: endDate };
    }
    
    const attendance = await prisma.attendance.findMany({
      where,
      include: { employee: true },
      orderBy: { date: 'desc' }
    });
    res.json(attendance);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

app.get('/api/attendance/:attendance_id', async (req, res) => {
  try {
    const id = parseInt(req.params.attendance_id);
    const attendance = await prisma.attendance.findUnique({
      where: { attendance_id: id },
      include: { employee: true }
    });
    if (!attendance) return res.status(404).json({ error: 'Attendance not found' });
    res.json(attendance);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

app.put('/api/attendance/:attendance_id', async (req, res) => {
  try {
    const id = parseInt(req.params.attendance_id);
    const { status, hours_worked, approved_by, remarks, leave_type_id } = req.body;
    // Block edits on attendance linked to an approved leave request
    const existing = await prisma.attendance.findUnique({ where: { attendance_id: id } });
    if (existing?.leave_type_id) {
      const approvedLeave = await prisma.leaveRequest.findFirst({
        where: {
          emp_id: existing.emp_id,
          status: 'Approved',
          from_date: { lte: existing.date },
          to_date: { gte: existing.date }
        }
      });
      if (approvedLeave) {
        return res.status(409).json({ error: 'This attendance is linked to an approved leave request and cannot be modified.' });
      }
    }
    const updated = await prisma.attendance.update({
      where: { attendance_id: id },
      data: {
        status,
        leave_type_id: leave_type_id ? parseInt(leave_type_id) : null,
        hours_worked: hours_worked ? parseFloat(hours_worked) : null,
        approved_by,
        approved_at: approved_by ? new Date() : null,
        remarks
      }
    });
    res.json(updated);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

app.delete('/api/attendance/:attendance_id', async (req, res) => {
  try {
    const id = parseInt(req.params.attendance_id);
    await prisma.attendance.delete({ where: { attendance_id: id } });
    res.status(204).send();
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// Salary Structure APIs
app.post('/api/salary-structure', async (req, res) => {
  try {
    const { emp_id, pay_head_name, pay_head_type, amount, is_percentage, percentage, effective_from } = req.body;
    if (!emp_id || !pay_head_name || !pay_head_type || !effective_from) {
      return res.status(400).json({ error: 'emp_id, pay_head_name, pay_head_type, effective_from are required' });
    }
    const effectiveDate = new Date(effective_from);
    // Close existing open entry for the same emp + pay_head (set effective_to = day before new date)
    const prevDay = new Date(effectiveDate);
    prevDay.setDate(prevDay.getDate() - 1);
    await prisma.salaryStructure.updateMany({
      where: { emp_id, pay_head_name, effective_to: null },
      data: { effective_to: prevDay }
    });
    const structure = await prisma.salaryStructure.create({
      data: {
        emp_id,
        pay_head_name,
        pay_head_type,
        amount: parseFloat(amount),
        is_percentage: is_percentage || false,
        percentage: percentage ? parseFloat(percentage) : null,
        effective_from: effectiveDate
      }
    });
    res.status(201).json(structure);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

app.get('/api/salary-structure/:emp_id', async (req, res) => {
  try {
    const emp_id = req.params.emp_id;
    const structure = await prisma.salaryStructure.findMany({
      where: { emp_id, effective_to: null },
      orderBy: { pay_head_type: 'asc' }
    });
    res.json(structure);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

app.get('/api/salary-structure/:emp_id/history', async (req, res) => {
  try {
    const emp_id = req.params.emp_id;
    const all = await prisma.salaryStructure.findMany({
      where: { emp_id },
      orderBy: [{ effective_from: 'desc' }, { pay_head_type: 'asc' }]
    });
    // Group by effective_from date string
    const grouped = {};
    all.forEach(row => {
      const key = row.effective_from.toISOString().split('T')[0];
      if (!grouped[key]) grouped[key] = [];
      grouped[key].push(row);
    });
    res.json(grouped);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// Leave Types
app.post('/api/leave-types', async (req, res) => {
  try {
    const { name, code, is_paid = false, yearly_limit = null, s_cid = null, is_active = true } = req.body;
    if (!name || !code) return res.status(400).json({ error: 'name and code are required' });
    const created = await prisma.leaveType.create({
      data: {
        name,
        code: String(code).toUpperCase(),
        is_paid: parseBooleanFlag(is_paid, false),
        yearly_limit: yearly_limit === null || yearly_limit === '' ? null : parseInt(yearly_limit),
        s_cid: s_cid || null,
        is_active: parseBooleanFlag(is_active, true)
      }
    });
    res.status(201).json(created);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

app.get('/api/leave-types', async (req, res) => {
  try {
    const { s_cid } = req.query;
    const where = {};
    if (s_cid) where.OR = [{ s_cid }, { s_cid: null }];
    const list = await prisma.leaveType.findMany({ where, orderBy: { name: 'asc' } });
    res.json(list);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

app.put('/api/leave-types/:leave_type_id', async (req, res) => {
  try {
    const id = parseInt(req.params.leave_type_id);
    const payload = { ...req.body };
    if (payload.code) payload.code = String(payload.code).toUpperCase();
    if (payload.is_paid !== undefined) payload.is_paid = parseBooleanFlag(payload.is_paid, false);
    if (payload.is_active !== undefined) payload.is_active = parseBooleanFlag(payload.is_active, true);
    if (payload.yearly_limit === '' || payload.yearly_limit === null) payload.yearly_limit = null;
    if (payload.yearly_limit !== undefined && payload.yearly_limit !== null) payload.yearly_limit = parseInt(payload.yearly_limit);
    const updated = await prisma.leaveType.update({ where: { leave_type_id: id }, data: payload });
    res.json(updated);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

app.delete('/api/leave-types/:leave_type_id', async (req, res) => {
  try {
    const id = parseInt(req.params.leave_type_id);
    await prisma.leaveType.delete({ where: { leave_type_id: id } });
    res.status(204).send();
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// Phase 2: Toggle active for leave-types
app.put('/api/leave-types/:leave_type_id/toggle-active', async (req, res) => {
  try {
    const id = parseInt(req.params.leave_type_id);
    const leaveType = await prisma.leaveType.findUnique({ where: { leave_type_id: id } });
    if (!leaveType) return res.status(404).json({ error: 'LeaveType not found' });
    const newStatus = !leaveType.is_active;
    const updated = await prisma.leaveType.update({
      where: { leave_type_id: id },
      data: { is_active: newStatus }
    });
    res.json({ is_active: updated.is_active, message: `LeaveType ${newStatus ? 'activated' : 'deactivated'} successfully` });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// Employee Leave Balance
app.post('/api/employee-leaves/balance', async (req, res) => {
  try {
    const { emp_id, leave_type_id, year, allocated_days } = req.body;
    if (!emp_id || !leave_type_id || !year) return res.status(400).json({ error: 'emp_id, leave_type_id and year are required' });
    const upserted = await prisma.employeeLeaveBalance.upsert({
      where: {
        emp_id_leave_type_id_year: {
          emp_id,
          leave_type_id: parseInt(leave_type_id),
          year: parseInt(year)
        }
      },
      update: { allocated_days: parseFloat(allocated_days || 0) },
      create: {
        emp_id,
        leave_type_id: parseInt(leave_type_id),
        year: parseInt(year),
        allocated_days: parseFloat(allocated_days || 0)
      }
    });
    res.json(upserted);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

app.get('/api/employee-leaves/balance/:emp_id', async (req, res) => {
  try {
    const emp_id = req.params.emp_id;
    const year = req.query.year ? parseInt(req.query.year) : new Date().getFullYear();
    const balances = await prisma.employeeLeaveBalance.findMany({
      where: { emp_id, year },
      include: { leaveType: true }
    });
    res.json(balances);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// Leave Requests
app.post('/api/leave-requests', async (req, res) => {
  try {
    const { emp_id, leave_type_id, from_date, to_date, remarks } = req.body;
    if (!emp_id || !leave_type_id || !from_date || !to_date) {
      return res.status(400).json({ error: 'emp_id, leave_type_id, from_date and to_date are required' });
    }
    const from = new Date(from_date);
    const to = new Date(to_date);
    const days_count = Math.max(1, Math.floor((to - from) / (24 * 60 * 60 * 1000)) + 1);
    const created = await prisma.leaveRequest.create({
      data: {
        emp_id,
        leave_type_id: parseInt(leave_type_id),
        from_date: from,
        to_date: to,
        days_count,
        status: 'Draft',
        remarks: remarks || null
      }
    });
    res.status(201).json(created);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

app.get('/api/leave-requests', async (req, res) => {
  try {
    const { emp_id, status, s_cid, brn_id } = req.query;
    const where = {
      ...(emp_id ? { emp_id } : {}),
      ...(status ? { status } : {}),
      ...(s_cid || brn_id
        ? {
            employee: {
              ...(s_cid ? { s_cid } : {}),
              ...(brn_id ? { brn_id: parseInt(brn_id) } : {})
            }
          }
        : {})
    };
    const list = await prisma.leaveRequest.findMany({ where, include: { employee: true, leaveType: true } });
    res.json(list);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

app.delete('/api/leave-requests/:leave_request_id', async (req, res) => {
  try {
    const id = parseInt(req.params.leave_request_id);
    const request = await prisma.leaveRequest.findUnique({ where: { leave_request_id: id } });
    if (!request) return res.status(404).json({ error: 'Leave request not found' });
    if (request.status === 'Approved') {
      return res.status(409).json({ error: 'Approved leave requests cannot be deleted.' });
    }
    await prisma.leaveRequest.delete({ where: { leave_request_id: id } });
    res.status(204).send();
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

app.put('/api/leave-requests/:leave_request_id/reject', async (req, res) => {
  try {
    const id = parseInt(req.params.leave_request_id);
    const request = await prisma.leaveRequest.findUnique({ where: { leave_request_id: id } });
    if (!request) return res.status(404).json({ error: 'Leave request not found' });
    if (request.status === 'Approved') {
      return res.status(409).json({ error: 'Approved leave requests cannot be rejected after approval.' });
    }
    const rejected = await prisma.leaveRequest.update({
      where: { leave_request_id: id },
      data: { status: 'Rejected' }
    });
    res.json(rejected);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

app.put('/api/leave-requests/:leave_request_id/approve', async (req, res) => {
  try {
    const id = parseInt(req.params.leave_request_id);
    const { approved_by } = req.body;
    const request = await prisma.leaveRequest.findUnique({ where: { leave_request_id: id }, include: { leaveType: true } });
    if (!request) return res.status(404).json({ error: 'Leave request not found' });

    const approved = await prisma.leaveRequest.update({
      where: { leave_request_id: id },
      data: { status: 'Approved', approved_by: approved_by || null, approved_at: new Date() }
    });

    const year = new Date(request.from_date).getFullYear();
    const balance = await prisma.employeeLeaveBalance.upsert({
      where: {
        emp_id_leave_type_id_year: {
          emp_id: request.emp_id,
          leave_type_id: request.leave_type_id,
          year
        }
      },
      update: { used_days: { increment: request.days_count } },
      create: {
        emp_id: request.emp_id,
        leave_type_id: request.leave_type_id,
        year,
        allocated_days: parseFloat(request.leaveType?.yearly_limit || 0),
        used_days: request.days_count
      }
    });

    res.json({ approved, balance });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// Phase 2: Gender and State Seed APIs
app.get('/api/genders', async (req, res) => {
  try {
    const genders = await prisma.gender.findMany({ orderBy: { gender_name: 'asc' } });
    res.json(genders);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

app.post('/api/genders/seed', async (req, res) => {
  try {
    const existing = await prisma.gender.findMany();
    if (existing.length > 0) {
      return res.json({ message: 'Genders already seeded', count: existing.length });
    }
    const genders = [
      { gender_code: 'GEN-M', gender_name: 'Male', is_active: true },
      { gender_code: 'GEN-F', gender_name: 'Female', is_active: true },
      { gender_code: 'GEN-O', gender_name: 'Others', is_active: true }
    ];
    const created = await prisma.gender.createMany({ data: genders });
    res.status(201).json({ message: 'Genders seeded successfully', count: created.count });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

app.get('/api/states', async (req, res) => {
  try {
    const states = await prisma.state.findMany({ orderBy: { state_name: 'asc' } });
    res.json(states);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

app.post('/api/states/seed', async (req, res) => {
  try {
    const existing = await prisma.state.findMany();
    if (existing.length > 0) {
      return res.json({ message: 'States already seeded', count: existing.length });
    }
    const states = [
      { state_code: 'ST-01', state_name: 'Andhra Pradesh', country: 'India', is_active: true },
      { state_code: 'ST-02', state_name: 'Arunachal Pradesh', country: 'India', is_active: true },
      { state_code: 'ST-03', state_name: 'Assam', country: 'India', is_active: true },
      { state_code: 'ST-04', state_name: 'Bihar', country: 'India', is_active: true },
      { state_code: 'ST-05', state_name: 'Chhattisgarh', country: 'India', is_active: true },
      { state_code: 'ST-06', state_name: 'Goa', country: 'India', is_active: true },
      { state_code: 'ST-07', state_name: 'Gujarat', country: 'India', is_active: true },
      { state_code: 'ST-08', state_name: 'Haryana', country: 'India', is_active: true },
      { state_code: 'ST-09', state_name: 'Himachal Pradesh', country: 'India', is_active: true },
      { state_code: 'ST-10', state_name: 'Jharkhand', country: 'India', is_active: true },
      { state_code: 'ST-11', state_name: 'Karnataka', country: 'India', is_active: true },
      { state_code: 'ST-12', state_name: 'Kerala', country: 'India', is_active: true },
      { state_code: 'ST-13', state_name: 'Madhya Pradesh', country: 'India', is_active: true },
      { state_code: 'ST-14', state_name: 'Maharashtra', country: 'India', is_active: true },
      { state_code: 'ST-15', state_name: 'Manipur', country: 'India', is_active: true },
      { state_code: 'ST-16', state_name: 'Meghalaya', country: 'India', is_active: true },
      { state_code: 'ST-17', state_name: 'Mizoram', country: 'India', is_active: true },
      { state_code: 'ST-18', state_name: 'Nagaland', country: 'India', is_active: true },
      { state_code: 'ST-19', state_name: 'Odisha', country: 'India', is_active: true },
      { state_code: 'ST-20', state_name: 'Punjab', country: 'India', is_active: true },
      { state_code: 'ST-21', state_name: 'Rajasthan', country: 'India', is_active: true },
      { state_code: 'ST-22', state_name: 'Sikkim', country: 'India', is_active: true },
      { state_code: 'ST-23', state_name: 'Tamil Nadu', country: 'India', is_active: true },
      { state_code: 'ST-24', state_name: 'Telangana', country: 'India', is_active: true },
      { state_code: 'ST-25', state_name: 'Tripura', country: 'India', is_active: true },
      { state_code: 'ST-26', state_name: 'Uttar Pradesh', country: 'India', is_active: true },
      { state_code: 'ST-27', state_name: 'Uttarakhand', country: 'India', is_active: true },
      { state_code: 'ST-28', state_name: 'West Bengal', country: 'India', is_active: true },
      { state_code: 'ST-29', state_name: 'Delhi', country: 'India', is_active: true },
      { state_code: 'ST-30', state_name: 'Jammu and Kashmir', country: 'India', is_active: true },
      { state_code: 'ST-31', state_name: 'Ladakh', country: 'India', is_active: true },
      { state_code: 'ST-32', state_name: 'Puducherry', country: 'India', is_active: true },
      { state_code: 'ST-33', state_name: 'Chandigarh', country: 'India', is_active: true }
    ];
    const created = await prisma.state.createMany({ data: states });
    res.status(201).json({ message: 'States seeded successfully', count: created.count });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

app.post('/api/attendance/bulk-default', async (req, res) => {
  try {
    const { month, year, g_cid, s_cid, brn_id } = req.body;
    if (!month || !year) return res.status(400).json({ error: 'month and year are required' });

    const defaultStatus = await getAttendanceDefaultStatus();
    const empWhere = buildEmployeeWhereFromFilters({ g_cid, s_cid, brn_id });
    const employees = await prisma.employee.findMany({ where: empWhere, select: { emp_id: true } });

    const daysInMonth = new Date(year, month, 0).getDate();
    let created = 0;
    for (const emp of employees) {
      for (let d = 1; d <= daysInMonth; d++) {
        const date = new Date(year, month - 1, d);
        const existing = await prisma.attendance.findFirst({ where: { emp_id: emp.emp_id, date } });
        if (!existing) {
          await prisma.attendance.create({
            data: { emp_id: emp.emp_id, date, status: defaultStatus }
          });
          created++;
        }
      }
    }
    res.json({ created, defaultStatus });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// Holidays
app.post('/api/holidays', async (req, res) => {
  try {
    const { g_cid, holiday_date, holiday_name, is_paid = true } = req.body;
    if (!g_cid || !holiday_date || !holiday_name) return res.status(400).json({ error: 'g_cid, holiday_date, holiday_name are required' });
    const created = await prisma.holiday.create({
      data: {
        g_cid,
        holiday_date: new Date(holiday_date),
        holiday_name,
        is_paid: parseBooleanFlag(is_paid, true)
      }
    });
    res.status(201).json(created);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

app.get('/api/holidays', async (req, res) => {
  try {
    const { g_cid, year } = req.query;
    const where = {};
    if (g_cid) where.g_cid = g_cid;
    if (year) {
      const start = new Date(parseInt(year), 0, 1);
      const end = new Date(parseInt(year), 11, 31);
      where.holiday_date = { gte: start, lte: end };
    }
    const list = await prisma.holiday.findMany({ where, orderBy: { holiday_date: 'asc' } });
    res.json(list);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

app.put('/api/holidays/:holiday_id', async (req, res) => {
  try {
    const id = parseInt(req.params.holiday_id);
    const payload = { ...req.body };
    if (payload.holiday_date) payload.holiday_date = new Date(payload.holiday_date);
    if (payload.is_paid !== undefined) payload.is_paid = parseBooleanFlag(payload.is_paid, true);
    const updated = await prisma.holiday.update({ where: { holiday_id: id }, data: payload });
    res.json(updated);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

app.delete('/api/holidays/:holiday_id', async (req, res) => {
  try {
    const id = parseInt(req.params.holiday_id);
    await prisma.holiday.delete({ where: { holiday_id: id } });
    res.status(204).send();
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// Phase 2: Toggle active for holidays
app.put('/api/holidays/:holiday_id/toggle-active', async (req, res) => {
  try {
    const id = parseInt(req.params.holiday_id);
    const holiday = await prisma.holiday.findUnique({ where: { holiday_id: id } });
    if (!holiday) return res.status(404).json({ error: 'Holiday not found' });
    const newStatus = !holiday.is_active;
    const updated = await prisma.holiday.update({
      where: { holiday_id: id },
      data: { is_active: newStatus }
    });
    res.json({ is_active: updated.is_active, message: `Holiday ${newStatus ? 'activated' : 'deactivated'} successfully` });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// Payroll Rule Engine
app.post('/api/payroll-rules', async (req, res) => {
  try {
    const { s_cid, rule_name, expression_text, target_pay_id = null, is_active = true, condition_expression = null } = req.body;
    if (!s_cid || !rule_name || !expression_text) {
      return res.status(400).json({ error: 's_cid, rule_name and expression_text are required' });
    }

    const validation = validatePayrollExpression(expression_text);
    if (!validation.valid) return res.status(400).json({ error: validation.error });
    const blocks = mapPayrollExpressionToBlocks(expression_text);

    const created = await prisma.payrollRule.create({
      data: {
        s_cid,
        rule_name,
        expression_text,
        parsed_blocks: JSON.stringify(blocks),
        target_pay_id: target_pay_id ? parseInt(target_pay_id) : null,
        is_active: parseBooleanFlag(is_active, true),
        condition_expression: condition_expression || null
      }
    });
    res.status(201).json(created);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

app.get('/api/payroll-rules', async (req, res) => {
  try {
    const { s_cid, is_active } = req.query;
    const where = {
      ...(s_cid ? { s_cid } : {}),
      ...(is_active !== undefined ? { is_active: parseBooleanFlag(is_active, true) } : {})
    };
    const list = await prisma.payrollRule.findMany({ where, include: { targetPayHead: true }, orderBy: { createdAt: 'desc' } });
    res.json(list);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

app.put('/api/payroll-rules/:payroll_rule_id', async (req, res) => {
  try {
    const id = parseInt(req.params.payroll_rule_id);
    const payload = { ...req.body };

    if (payload.expression_text !== undefined) {
      const validation = validatePayrollExpression(payload.expression_text);
      if (!validation.valid) return res.status(400).json({ error: validation.error });
      payload.parsed_blocks = JSON.stringify(mapPayrollExpressionToBlocks(payload.expression_text));
    }
    if (payload.target_pay_id !== undefined) {
      payload.target_pay_id = payload.target_pay_id ? parseInt(payload.target_pay_id) : null;
    }
    if (payload.is_active !== undefined) {
      payload.is_active = parseBooleanFlag(payload.is_active, true);
    }

    const updated = await prisma.payrollRule.update({ where: { payroll_rule_id: id }, data: payload });
    res.json(updated);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

app.delete('/api/payroll-rules/:payroll_rule_id', async (req, res) => {
  try {
    const id = parseInt(req.params.payroll_rule_id);
    await prisma.payrollRule.delete({ where: { payroll_rule_id: id } });
    res.status(204).send();
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// Phase 2: Toggle active for payroll-rules
app.put('/api/payroll-rules/:payroll_rule_id/toggle-active', async (req, res) => {
  try {
    const id = parseInt(req.params.payroll_rule_id);
    const rule = await prisma.payrollRule.findUnique({ where: { payroll_rule_id: id } });
    if (!rule) return res.status(404).json({ error: 'PayrollRule not found' });
    const newStatus = !rule.is_active;
    const updated = await prisma.payrollRule.update({
      where: { payroll_rule_id: id },
      data: { is_active: newStatus }
    });
    res.json({ is_active: updated.is_active, message: `PayrollRule ${newStatus ? 'activated' : 'deactivated'} successfully` });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// Payroll Calculation and APIs
async function calculatePayroll(emp_id, month, year) {
  // Get employee details
  const employee = await prisma.employee.findUnique({
    where: { emp_id },
    include: { salaryStructure: true }
  });

  if (!employee) throw new Error('Employee not found');

  // Get salary structure
  const salaryStructure = await prisma.salaryStructure.findMany({
    where: {
      emp_id,
      effective_to: null
    }
  });

  if (salaryStructure.length === 0) throw new Error('No salary structure found for employee');

  // Get attendance for the month
  const startDate = new Date(year, month - 1, 1);
  const endDate = new Date(year, month, 0);
  const daysInMonth = endDate.getDate();

  // Resolve which calculation method is active for this payroll period
  const { calculation_method: activeMethod } = await getEmployeePayrollMethodForDate(
    emp_id,
    startDate,
    employee.calculation_method
  );

  const attendance = await prisma.attendance.findMany({
    where: {
      emp_id,
      date: { gte: startDate, lte: endDate }
    },
    include: { leaveType: true }
  });

  // Calculate attendance metrics
  const daysPresent = attendance.filter(a => a.status === 'Present' || a.status === 'WFH').length;
  const paidLeaves = attendance.filter(a => a.status === 'PaidLeave' || (a.status === 'CustomLeave' && a.leaveType?.is_paid)).length;
  const sundays = attendance.filter(a => a.status === 'Sunday').length;
  const paidHolidays = attendance.filter(a => a.status === 'Holiday').length;
  const daysAbsent = daysInMonth - daysPresent - paidLeaves - sundays;

  // Calculate working days for payment (Present + PaidLeave + Sundays)
  const payableDays = daysPresent + paidLeaves + sundays + paidHolidays;

  // Calculate earnings — proration depends on active calculation method
  // First pass: compute Basic (fixed amounts only)
  let basic_monthly = 0;
  salaryStructure.forEach(item => {
    if (item.pay_head_type === 'Earning' && item.pay_head_name.toLowerCase().includes('basic') && !item.is_percentage) {
      basic_monthly += parseFloat(item.amount);
    }
  });

  let basic_earned = 0;
  let hra_earned = 0;
  let other_earnings = 0;

  salaryStructure.forEach(item => {
    if (item.pay_head_type === 'Earning') {
      let monthlyAmount;
      if (item.is_percentage && parseFloat(item.percentage || 0) > 0) {
        // Percentage-based: compute against basic_monthly
        monthlyAmount = (basic_monthly * parseFloat(item.percentage)) / 100;
      } else {
        monthlyAmount = parseFloat(item.amount);
      }

      // Monthly method: pay full amount regardless of attendance; Daily: prorate
      const earnedAmount = activeMethod === 'Monthly'
        ? monthlyAmount
        : (monthlyAmount / daysInMonth) * payableDays;

      if (item.pay_head_name.toLowerCase().includes('basic')) {
        basic_earned += earnedAmount;
      } else if (item.pay_head_name.toLowerCase().includes('hra')) {
        hra_earned += earnedAmount;
      } else {
        other_earnings += earnedAmount;
      }
    }
  });

  const gross_earnings = basic_earned + hra_earned + other_earnings;

  // Calculate deductions
  let pf_deduction = 0;
  let esic_deduction = 0;
  let pt_deduction = 0;
  let other_deductions = 0;

  salaryStructure.forEach(item => {
    if (item.pay_head_type === 'Deduction') {
      if (item.is_percentage) {
        const deductionAmount = (gross_earnings * parseFloat(item.percentage)) / 100;
        if (item.pay_head_name.toLowerCase().includes('pf')) {
          pf_deduction += deductionAmount;
        } else if (item.pay_head_name.toLowerCase().includes('esic')) {
          esic_deduction += deductionAmount;
        } else if (item.pay_head_name.toLowerCase().includes('pt')) {
          pt_deduction += deductionAmount;
        } else {
          other_deductions += deductionAmount;
        }
      } else {
        const deductionAmount = parseFloat(item.amount);
        if (item.pay_head_name.toLowerCase().includes('pt')) {
          pt_deduction += deductionAmount;
        } else {
          other_deductions += deductionAmount;
        }
      }
    }
  });

  // Build variable context for rule evaluation
  const ruleVars = {
    BASIC: basic_earned,
    HRA: hra_earned,
    DA: 0,
    DAYS_PRESENT: daysPresent,
    TOTAL_DAYS: daysInMonth,
    ABSENT_DAYS: daysAbsent,
    GROSS_EARNINGS: gross_earnings,
    PROFESSIONAL_TAX: pt_deduction,
    GENDER: employee.gender || ''
  };
  salaryStructure.forEach(item => {
    const key = item.pay_head_name.toUpperCase().replace(/\s+/g, '_');
    ruleVars[key] = parseFloat(item.amount) || 0;
  });

  // Fetch and evaluate active payroll rules for this sub-company
  const activeRules = await prisma.payrollRule.findMany({
    where: { s_cid: employee.s_cid, is_active: true },
    include: { targetPayHead: true }
  });

  let rule_earnings = 0;
  let rule_deductions = 0;
  const _rules_breakdown = activeRules.map(rule => {
    // Check condition — if defined and evaluates false, skip this rule
    const conditionMet = evaluateCondition(rule.condition_expression, ruleVars);
    const amount = conditionMet ? evaluateExpression(rule.expression_text, ruleVars) : 0;
    const headType = rule.targetPayHead?.head_type || 'Earning';
    if (conditionMet) {
      if (headType === 'Deduction') rule_deductions += amount;
      else rule_earnings += amount;
    }
    return {
      rule_name: rule.rule_name,
      target_head: rule.targetPayHead?.head_name || null,
      expression: rule.expression_text,
      condition: rule.condition_expression || null,
      condition_met: conditionMet,
      amount,
      type: headType
    };
  });

  const total_deductions = pf_deduction + esic_deduction + pt_deduction + other_deductions + rule_deductions;
  const final_gross = gross_earnings + rule_earnings;

  // CTC cap enforcement: if annual_ctc is set, gross must not exceed monthly CTC limit
  const annualCtc = employee.annual_ctc ? parseFloat(employee.annual_ctc) : null;
  const monthlyCtcCap = annualCtc ? annualCtc / 12 : null;
  let ctc_capped = false;
  let capped_gross = final_gross;
  if (monthlyCtcCap !== null && final_gross > monthlyCtcCap) {
    capped_gross = monthlyCtcCap;
    ctc_capped = true;
  }

  const net_payable = capped_gross - total_deductions;

  return {
    emp_id,
    month,
    year,
    calculation_method: activeMethod,
    annual_ctc: annualCtc,
    monthly_ctc_cap: monthlyCtcCap,
    ctc_capped,
    days_in_month: daysInMonth,
    days_present: daysPresent,
    days_absent: daysAbsent,
    paid_leaves: paidLeaves,
    sundays,
    basic_earned,
    hra_earned,
    other_earnings: other_earnings + rule_earnings,
    gross_earnings: capped_gross,
    pf_deduction,
    esic_deduction,
    pt_deduction,
    other_deductions: other_deductions + rule_deductions,
    total_deductions,
    net_payable,
    // Annual projections (current month extrapolated)
    annual_gross_projection: Math.round(capped_gross * 12 * 100) / 100,
    annual_net_projection: Math.round(net_payable * 12 * 100) / 100,
    status: 'Draft',
    // Not stored in DB — stripped before insert/update:
    _rules_breakdown
  };
}

app.post('/api/payroll/calculate', async (req, res) => {
  try {
    const { emp_id, month, year } = req.body;
    // Check if payroll already exists
    const existing = await prisma.payroll.findUnique({
      where: { emp_id_month_year: { emp_id, month, year } }
    });

    if (existing && existing.status === 'Approved') {
      return res.status(409).json({ error: 'Payroll is approved and locked. Unapprove before recalculation.' });
    }

    const payrollData = await calculatePayroll(emp_id, month, year);
    const {
      _rules_breakdown,
      calculation_method: _cm,
      annual_ctc: _actc,
      monthly_ctc_cap: _cap,
      ctc_capped: _ctcCapped,
      annual_gross_projection: _agp,
      annual_net_projection: _anp,
      ...dbPayrollData
    } = payrollData;

    if (existing) {
      // Update existing
      const updated = await prisma.payroll.update({
        where: { payroll_id: existing.payroll_id },
        data: dbPayrollData
      });
      res.json({
        ...updated,
        calculation_method: payrollData.calculation_method,
        annual_ctc: payrollData.annual_ctc,
        monthly_ctc_cap: payrollData.monthly_ctc_cap,
        ctc_capped: payrollData.ctc_capped,
        annual_gross_projection: payrollData.annual_gross_projection,
        annual_net_projection: payrollData.annual_net_projection,
        rules_breakdown: _rules_breakdown
      });
    } else {
      // Create new
      const payroll = await prisma.payroll.create({ data: dbPayrollData });
      res.status(201).json({
        ...payroll,
        calculation_method: payrollData.calculation_method,
        annual_ctc: payrollData.annual_ctc,
        monthly_ctc_cap: payrollData.monthly_ctc_cap,
        ctc_capped: payrollData.ctc_capped,
        annual_gross_projection: payrollData.annual_gross_projection,
        annual_net_projection: payrollData.annual_net_projection,
        rules_breakdown: _rules_breakdown
      });
    }
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

app.get('/api/payroll', async (req, res) => {
  try {
    const { month, year, emp_id, s_cid, brn_id, g_cid, status } = req.query;
    let where = {};
    
    if (emp_id) where.emp_id = emp_id;
    if (month) where.month = parseInt(month);
    if (year) where.year = parseInt(year);
    if (status) where.status = status;
    if (s_cid || brn_id || g_cid) {
      where.employee = {
        ...(s_cid ? { s_cid } : {}),
        ...(brn_id ? { brn_id: parseInt(brn_id) } : {}),
        ...(g_cid ? { subCompany: { g_cid } } : {})
      };
    }
    
    const payroll = await prisma.payroll.findMany({
      where,
      include: { employee: true },
      orderBy: [{ year: 'desc' }, { month: 'desc' }]
    });
    res.json(payroll);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

app.get('/api/payroll/:payroll_id', async (req, res) => {
  try {
    const id = parseInt(req.params.payroll_id);
    const payroll = await prisma.payroll.findUnique({
      where: { payroll_id: id },
      include: { employee: true }
    });
    if (!payroll) return res.status(404).json({ error: 'Payroll not found' });
    res.json(payroll);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

app.put('/api/payroll/:payroll_id/approve', async (req, res) => {
  try {
    const id = parseInt(req.params.payroll_id);
    const { approved_by } = req.body;
    const updated = await prisma.payroll.update({
      where: { payroll_id: id },
      data: {
        status: 'Approved',
        approved_by,
        approved_at: new Date()
      }
    });
    res.json(updated);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

app.put('/api/payroll/:payroll_id/unapprove', async (req, res) => {
  try {
    const user = getUserFromToken(req);
    if (!ensureRole(user, [ROLES.SUPER_ADMIN, ROLES.COMPANY_ADMIN])) {
      return res.status(403).json({ error: 'Only Super Admin or Company Admin can unapprove payroll' });
    }

    const id = parseInt(req.params.payroll_id);
    const updated = await prisma.payroll.update({
      where: { payroll_id: id },
      data: {
        status: 'Draft',
        approved_by: null,
        approved_at: null
      }
    });
    res.json(updated);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// ============================================================
// Phase 5b: PayrollMethod CRUD
// ============================================================

// GET /api/payroll-methods?active=true
app.get('/api/payroll-methods', async (req, res) => {
  try {
    const { active, s_cid } = req.query;
    const where = {};
    if (active === 'true') where.is_active = true;
    if (s_cid) where.s_cid = s_cid;
    const methods = await prisma.payrollMethod.findMany({
      where,
      include: { subCompany: true },
      orderBy: [{ method_code: 'asc' }]
    });
    res.json(methods);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// GET /api/payroll-methods/:id
app.get('/api/payroll-methods/:id', async (req, res) => {
  try {
    const id = parseInt(req.params.id);
    const method = await prisma.payrollMethod.findUnique({
      where: { method_id: id },
      include: {
        subCompany: true,
        payHeads: {
          include: { payHead: true },
          orderBy: { sequence_order: 'asc' }
        }
      }
    });
    if (!method) return res.status(404).json({ error: 'PayrollMethod not found' });
    res.json(method);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// POST /api/payroll-methods — auto-generate method_code like M001, M002
app.post('/api/payroll-methods', async (req, res) => {
  try {
    const { method_name, method_type = 'Fixed', wef_date, s_cid = null, is_active = true } = req.body;
    if (!method_name || !wef_date) return res.status(400).json({ error: 'method_name and wef are required' });

    // Uniqueness check by name
    const existing = await prisma.payrollMethod.findFirst({ where: { method_name } });
    if (existing) return res.status(409).json({ error: 'PayrollMethod with this name already exists' });

    // Auto-generate method_code
    const method_code = await getNextSequence('payroll_method_seq', 'M', 3);

    const method = await prisma.payrollMethod.create({
      data: {
        method_code,
        method_name,
        method_type,
        wef: new Date(wef_date),
        s_cid: s_cid || null,
        is_active: parseBooleanFlag(is_active, true),
        is_locked: false
      }
    });
    res.status(201).json(method);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// PUT /api/payroll-methods/:id — BLOCK if is_locked=true (403)
app.put('/api/payroll-methods/:id', async (req, res) => {
  try {
    const id = parseInt(req.params.id);
    const method = await prisma.payrollMethod.findUnique({ where: { method_id: id } });
    if (!method) return res.status(404).json({ error: 'PayrollMethod not found' });
    if (method.is_locked) return res.status(403).json({ error: 'Locked PayrollMethod cannot be updated' });

    const { method_name, method_type, wef, s_cid, is_active } = req.body;
    const updateData = {};
    if (method_name !== undefined) updateData.method_name = method_name;
    if (method_type !== undefined) updateData.method_type = method_type;
    if (wef !== undefined) updateData.wef = new Date(wef);
    if (s_cid !== undefined) updateData.s_cid = s_cid || null;
    if (is_active !== undefined) updateData.is_active = parseBooleanFlag(is_active, true);

    const updated = await prisma.payrollMethod.update({ where: { method_id: id }, data: updateData });
    res.json(updated);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// PUT /api/payroll-methods/:id/lock — sets is_locked=true, no unlock
app.put('/api/payroll-methods/:id/lock', async (req, res) => {
  try {
    const id = parseInt(req.params.id);
    const method = await prisma.payrollMethod.findUnique({ where: { method_id: id } });
    if (!method) return res.status(404).json({ error: 'PayrollMethod not found' });
    if (method.is_locked) return res.status(403).json({ error: 'Method is already locked' });

    const updated = await prisma.payrollMethod.update({
      where: { method_id: id },
      data: { is_locked: true }
    });
    res.json({ ...updated, message: 'PayrollMethod locked successfully' });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// GET /api/payroll-methods/:id/check-usage — check if any employee uses this method
app.get('/api/payroll-methods/:id/check-usage', async (req, res) => {
  try {
    const id = parseInt(req.params.id);
    const usage = await prisma.employeePayrollMethod.findMany({
      where: { method_id: id },
      include: { employee: { include: { subCompany: true } } }
    });
    res.json({ in_use: usage.length > 0, count: usage.length, employees: usage });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// DELETE /api/payroll-methods/:id — BLOCK if any employee uses it (409)
app.delete('/api/payroll-methods/:id', async (req, res) => {
  try {
    const id = parseInt(req.params.id);
    const method = await prisma.payrollMethod.findUnique({ where: { method_id: id } });
    if (!method) return res.status(404).json({ error: 'PayrollMethod not found' });

    const usage = await prisma.employeePayrollMethod.count({ where: { method_id: id } });
    if (usage > 0) return res.status(409).json({ error: `Cannot delete: ${usage} employee(s) are currently assigned to this method` });

    await prisma.payrollMethod.delete({ where: { method_id: id } });
    res.status(204).send();
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// ============================================================
// Phase 5b: PayHead Configuration Endpoints
// ============================================================

// GET /api/pay-heads?active=true&type=Income|Deduction|Reimbursement
app.get('/api/pay-heads', async (req, res) => {
  try {
    const { active, type, s_cid, include_inactive } = req.query;
    const where = {};
    if (active === 'true' || (!include_inactive)) where.is_active = true;
    if (type) where.head_type = type;
    if (s_cid) where.OR = [{ s_cid }, { s_cid: null }];
    const pays = await prisma.payHead.findMany({
      where,
      include: { dependsOn: true },
      orderBy: [{ display_order: 'asc' }, { head_name: 'asc' }]
    });
    res.json(pays);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// GET /api/pay-heads/:id/config — get full config including formula, slab, etc.
app.get('/api/pay-heads/:id/config', async (req, res) => {
  try {
    const id = parseInt(req.params.id);
    const pay = await prisma.payHead.findUnique({
      where: { pay_id: id },
      include: { dependsOn: true, subCompany: true }
    });
    if (!pay) return res.status(404).json({ error: 'PayHead not found' });

    let slabData = null;
    if (pay.slab_json) {
      try { slabData = JSON.parse(pay.slab_json); } catch { slabData = pay.slab_json; }
    }

    res.json({
      ...pay,
      slab_data: slabData
    });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// PUT /api/pay-heads/:id/config — update calculation config
app.put('/api/pay-heads/:id/config', async (req, res) => {
  try {
    const id = parseInt(req.params.id);
    const pay = await prisma.payHead.findUnique({ where: { pay_id: id } });
    if (!pay) return res.status(404).json({ error: 'PayHead not found' });

    const {
      calculation_method,
      formula_expression,
      slab_json,
      percentage_value,
      max_cap,
      depends_on_pay_id,
      is_esic_applicable,
      is_pf_applicable,
      is_ctc_based,
      is_gross_based,
      is_manual_entry,
      display_order
    } = req.body;

    // Validate formula if provided
    if (formula_expression !== undefined) {
      const validation = validatePayrollExpression(formula_expression);
      if (!validation.valid) return res.status(400).json({ error: validation.error });
    }

    const updateData = {};
    if (calculation_method !== undefined) updateData.calculation_method = calculation_method;
    if (formula_expression !== undefined) updateData.formula_expression = formula_expression;
    if (slab_json !== undefined) updateData.slab_json = slab_json;
    if (percentage_value !== undefined) {
      updateData.percentage_value = percentage_value ? parseFloat(percentage_value) : null;
    }
    if (max_cap !== undefined) {
      updateData.max_cap = max_cap !== null && max_cap !== '' ? parseFloat(max_cap) : null;
    }
    if (depends_on_pay_id !== undefined) {
      updateData.depends_on_pay_id = depends_on_pay_id ? parseInt(depends_on_pay_id) : null;
    }
    if (is_esic_applicable !== undefined) updateData.is_esic_applicable = parseBooleanFlag(is_esic_applicable, false);
    if (is_pf_applicable !== undefined) updateData.is_pf_applicable = parseBooleanFlag(is_pf_applicable, false);
    if (is_ctc_based !== undefined) updateData.is_ctc_based = parseBooleanFlag(is_ctc_based, false);
    if (is_gross_based !== undefined) updateData.is_gross_based = parseBooleanFlag(is_gross_based, false);
    if (is_manual_entry !== undefined) updateData.is_manual_entry = parseBooleanFlag(is_manual_entry, false);
    if (display_order !== undefined) updateData.display_order = parseInt(display_order || 0);

    const updated = await prisma.payHead.update({ where: { pay_id: id }, data: updateData });
    res.json(updated);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// POST /api/pay-heads/validate-formula — validate a formula expression without saving
app.post('/api/pay-heads/validate-formula', async (req, res) => {
  try {
    const { expression, target_pay_id } = req.body;
    if (!expression) return res.status(400).json({ error: 'expression is required' });

    // Basic syntax validation
    const syntaxValidation = validatePayrollExpression(expression);
    if (!syntaxValidation.valid) {
      return res.json({ valid: false, error: syntaxValidation.error, referenced_heads: [] });
    }

    // Extract referenced variable names from the expression
    const variablePattern = /\b([A-Za-z_][A-Za-z0-9_]*)\b/g;
    const potentialVars = [];
    let match;
    while ((match = variablePattern.exec(expression)) !== null) {
      potentialVars.push(match[1]);
    }

    // Known reserved keywords to exclude
    const reserved = new Set(['if', 'and', 'or', 'then', 'else', 'true', 'false', 'null', 'undefined']);
    const referenced_heads = potentialVars.filter(v => !reserved.has(v));

    // Validate that referenced heads exist in the system (if target_pay_id is provided, exclude it)
    let missing_heads = [];
    if (referenced_heads.length > 0) {
      const payHeads = await prisma.payHead.findMany({
        where: { is_active: true },
        select: { pay_id: true, head_code: true, head_name: true }
      });

      const knownSet = new Set(payHeads.map(p => p.head_code));
      const nameSet = new Set(payHeads.map(p => p.head_name));

      for (const head of referenced_heads) {
        if (!knownSet.has(head) && !nameSet.has(head)) {
          missing_heads.push(head);
        }
      }
    }

    // Dry-run the expression with dummy values
    const dummyVars = {};
    referenced_heads.forEach(h => { dummyVars[h] = 1000; });

    const result = evaluateExpression(expression, dummyVars);
    if (result === 0 && expression.trim() !== '0') {
      // Expression evaluated to 0 — might be invalid but not necessarily
    }

    res.json({
      valid: true,
      referenced_heads,
      missing_heads,
      warning: missing_heads.length > 0 ? 'Some referenced variables are not defined pay heads' : null
    });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// POST /api/pay-heads/calculate — dry-run calculation for an employee
app.post('/api/pay-heads/calculate', async (req, res) => {
  try {
    const { emp_id, pay_head_id, ctc } = req.body;
    if (!emp_id || !pay_head_id) return res.status(400).json({ error: 'emp_id and pay_head_id are required' });

    // Get employee
    const employee = await prisma.employee.findUnique({
      where: { emp_id },
      include: { salaryStructure: true }
    });
    if (!employee) return res.status(404).json({ error: 'Employee not found' });

    // Get pay head config
    const payHead = await prisma.payHead.findUnique({
      where: { pay_id: parseInt(pay_head_id) },
      include: { dependsOn: true }
    });
    if (!payHead) return res.status(404).json({ error: 'PayHead not found' });

    const effectiveCtc = ctc ? parseFloat(ctc) : (employee.annual_ctc ? parseFloat(employee.annual_ctc) : 0);
    const monthlyGross = effectiveCtc / 12;

    let amount = 0;
    const breakdown = {};

    const calculation_method = payHead.calculation_method || 'Fixed';

    switch (calculation_method) {
      case 'Fixed':
        amount = payHead.percentage_value ? parseFloat(payHead.percentage_value) : 0;
        breakdown.base = 'fixed';
        breakdown.value = amount;
        break;

      case 'Percentage': {
        let baseValue = monthlyGross;
        if (payHead.is_ctc_based) baseValue = monthlyGross;
        else if (payHead.is_gross_based) {
          // Use gross earnings from salary structure
          const grossHead = employee.salaryStructure.find(s => s.pay_head_type === 'Earning');
          baseValue = grossHead ? parseFloat(grossHead.amount) : monthlyGross;
        }
        const pct = payHead.percentage_value ? parseFloat(payHead.percentage_value) : 0;
        amount = (baseValue * pct) / 100;
        if (payHead.max_cap && amount > parseFloat(payHead.max_cap)) {
          amount = parseFloat(payHead.max_cap);
        }
        breakdown.base = baseValue;
        breakdown.percentage = pct;
        breakdown.capped = payHead.max_cap && amount >= parseFloat(payHead.max_cap);
        break;
      }

      case 'Formula': {
        // Build variable context
        const vars = {};
        // Add all salary structure items as variables
        employee.salaryStructure.forEach(s => {
          const key = s.pay_head_name.replace(/\s+/g, '_').toUpperCase();
          vars[key] = parseFloat(s.amount) || 0;
        });
        // Add CTC and derived values
        vars['CTC'] = effectiveCtc;
        vars['MONTHLY_GROSS'] = monthlyGross;
        vars['BASIC'] = vars['BASIC'] || (monthlyGross * 0.4);

        // Add referenced pay heads if depends_on_pay_id is set
        if (payHead.depends_on_pay_id) {
          const depHead = employee.salaryStructure.find(s => s.pay_head_name === payHead.dependsOn?.head_name);
          if (depHead) {
            const key = payHead.dependsOn.head_name.replace(/\s+/g, '_').toUpperCase();
            vars[key] = parseFloat(depHead.amount) || 0;
          }
        }

        amount = evaluateExpression(payHead.formula_expression || '0', vars);
        if (payHead.max_cap && amount > parseFloat(payHead.max_cap)) {
          amount = parseFloat(payHead.max_cap);
        }
        breakdown.expression = payHead.formula_expression;
        breakdown.vars_used = Object.keys(vars);
        breakdown.capped = payHead.max_cap && amount >= parseFloat(payHead.max_cap);
        break;
      }

      case 'Slab': {
        if (payHead.slab_json) {
          try {
            const slabs = typeof payHead.slab_json === 'string' ? JSON.parse(payHead.slab_json) : payHead.slab_json;
            const baseValue = payHead.is_ctc_based ? effectiveCtc : monthlyGross;
            let slabAmount = 0;
            let appliedSlab = null;

            for (const slab of slabs) {
              if (baseValue >= slab.from && (slab.to === null || baseValue <= slab.to)) {
                slabAmount = slab.type === 'percentage' ? (baseValue * slab.value) / 100 : slab.value;
                appliedSlab = slab;
                break;
              }
            }

            if (payHead.max_cap && slabAmount > parseFloat(payHead.max_cap)) {
              slabAmount = parseFloat(payHead.max_cap);
            }
            amount = slabAmount;
            breakdown.slab_applied = appliedSlab;
            breakdown.base_value = baseValue;
            breakdown.capped = payHead.max_cap && slabAmount >= parseFloat(payHead.max_cap);
          } catch (parseErr) {
            return res.status(500).json({ error: 'Invalid slab configuration' });
          }
        }
        break;
      }

      case 'Prorata':
        // For prorata, we'd need attendance context — return monthly amount as baseline
        amount = payHead.percentage_value ? parseFloat(payHead.percentage_value) : 0;
        breakdown.base = 'prorata_monthly';
        breakdown.value = amount;
        breakdown.note = 'Provide attendance data for actual prorata calculation';
        break;

      default:
        amount = payHead.percentage_value ? parseFloat(payHead.percentage_value) : 0;
        breakdown.base = 'fallback';
        breakdown.value = amount;
    }

    res.json({
      emp_id,
      pay_head_id: parseInt(pay_head_id),
      pay_head_name: payHead.head_name,
      calculation_method,
      amount: Math.round(amount * 100) / 100,
      ctc_used: effectiveCtc,
      monthly_ctc: monthlyGross,
      breakdown
    });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// ============================================================
// Phase 5b: Method-PayHead Assignment
// ============================================================

// PUT /api/payroll-methods/:id/pay-heads — replace all pay head assignments
app.put('/api/payroll-methods/:id/pay-heads', async (req, res) => {
  try {
    const methodId = parseInt(req.params.id);
    const method = await prisma.payrollMethod.findUnique({ where: { method_id: methodId } });
    if (!method) return res.status(404).json({ error: 'PayrollMethod not found' });
    if (method.is_locked) return res.status(403).json({ error: 'Locked PayrollMethod cannot be modified' });

    const { assignments } = req.body;
    if (!Array.isArray(assignments)) return res.status(400).json({ error: 'assignments must be an array' });

    // Validate all pay_ids exist
    const payIds = assignments.map(a => a.pay_id);
    const existingHeads = await prisma.payHead.findMany({
      where: { pay_id: { in: payIds } },
      select: { pay_id: true }
    });
    const existingIds = new Set(existingHeads.map(p => p.pay_id));
    const missingIds = payIds.filter(id => !existingIds.has(id));
    if (missingIds.length > 0) {
      return res.status(400).json({ error: `Invalid pay_id(s): ${missingIds.join(', ')}` });
    }

    // Replace all in a transaction
    await prisma.$transaction([
      prisma.payrollMethodPayHead.deleteMany({ where: { method_id: methodId } }),
      ...assignments.map((a, idx) =>
        prisma.payrollMethodPayHead.create({
          data: {
            method_id: methodId,
            pay_id: parseInt(a.pay_id),
            sequence_order: a.sequence_order !== undefined ? parseInt(a.sequence_order) : idx,
            display_label: a.display_label || null
          }
        })
      )
    ]);

    // Return updated assignments with full pay head details
    const updated = await prisma.payrollMethodPayHead.findMany({
      where: { method_id: methodId },
      include: { payHead: true },
      orderBy: { sequence_order: 'asc' }
    });
    res.json({ method_id: methodId, assignments: updated });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// GET /api/payroll-methods/:id/pay-heads — get current assignments with full pay head details
app.get('/api/payroll-methods/:id/pay-heads', async (req, res) => {
  try {
    const methodId = parseInt(req.params.id);
    const method = await prisma.payrollMethod.findUnique({ where: { method_id: methodId } });
    if (!method) return res.status(404).json({ error: 'PayrollMethod not found' });

    const assignments = await prisma.payrollMethodPayHead.findMany({
      where: { method_id: methodId },
      include: { payHead: true },
      orderBy: { sequence_order: 'asc' }
    });
    res.json({ method_id: methodId, method_name: method.method_name, assignments });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// ============================================================
// Phase 5b: Employee-PayrollMethod Assignment
// ============================================================

// PUT /api/employees/:id/payroll-method — assign/change payroll method for an employee
app.put('/api/employees/:id/payroll-method', async (req, res) => {
  try {
    const emp_id = req.params.id;
    const { method_id, effective_from, is_ctc_based = false, annual_ctc } = req.body;
    if (!method_id || !effective_from) {
      return res.status(400).json({ error: 'method_id and effective_from are required' });
    }

    const employee = await prisma.employee.findUnique({ where: { emp_id } });
    if (!employee) return res.status(404).json({ error: 'Employee not found' });

    const method = await prisma.payrollMethod.findUnique({ where: { method_id: parseInt(method_id) } });
    if (!method) return res.status(404).json({ error: 'PayrollMethod not found' });

    await prisma.$transaction(async (tx) => {
      // Insert new assignment (handles overlapping periods automatically)
      await tx.employeePayrollMethod.create({
        data: {
          emp_id,
          method_id: parseInt(method_id),
          effective_from: new Date(effective_from),
          effective_to: null,
          is_ctc_based: parseBooleanFlag(is_ctc_based, false),
          annual_ctc: annual_ctc ? parseFloat(annual_ctc) : null
        }
      });

      // Update employee's current calculation_method to match
      await tx.employee.update({
        where: { emp_id },
        data: {
          calculation_method: method.method_type || method.method_name,
          ...(annual_ctc && { annual_ctc: parseFloat(annual_ctc) })
        }
      });
    });

    const assignments = await prisma.employeePayrollMethod.findMany({
      where: { emp_id },
      include: { method: true },
      orderBy: { effective_from: 'desc' }
    });
    res.json({ emp_id, current_assignment: assignments[0] || null, history: assignments });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// GET /api/employees/:id/payroll-method — get current payroll method
app.get('/api/employees/:id/payroll-method', async (req, res) => {
  try {
    const emp_id = req.params.id;
    const employee = await prisma.employee.findUnique({ where: { emp_id } });
    if (!employee) return res.status(404).json({ error: 'Employee not found' });

    const now = new Date();
    const current = await prisma.employeePayrollMethod.findFirst({
      where: {
        emp_id,
        effective_from: { lte: now },
        OR: [{ effective_to: null }, { effective_to: { gte: now } }]
      },
      include: { method: true },
      orderBy: { effective_from: 'desc' }
    });

    const history = await prisma.employeePayrollMethod.findMany({
      where: { emp_id },
      include: { method: true },
      orderBy: { effective_from: 'desc' }
    });

    res.json({
      emp_id,
      employee_calculation_method: employee.calculation_method,
      current: current || null,
      history
    });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// ============================================================
// Phase 5d: Payroll Calculation Engine
// ============================================================

// Safe arithmetic expression evaluator (no eval/Function constructor)
// Supports: +, -, *, /, parentheses, and variable substitution
function safeEvaluateExpression(exprText, vars = {}) {
  const text = String(exprText || '').trim();
  if (!text || text === '0') return 0;

  // Substitute variable names longest-first
  let resolved = text;
  const sortedKeys = Object.keys(vars).sort((a, b) => b.length - a.length);
  sortedKeys.forEach(key => {
    const safeKey = key.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
    const val = vars[key];
    const replacement = typeof val === 'string' ? `"${val}"` : (typeof val === 'number' ? val : '0');
    resolved = resolved.replace(new RegExp('\\b' + safeKey + '\\b', 'g'), replacement);
  });

  // Strip any remaining non-numeric/alphanumeric chars except operators and parens
  // Only allow: digits, +, -, *, /, ., parentheses, commas, spaces
  const sanitized = resolved.replace(/[^0-9+\-*/().,\s]/g, '');
  if (sanitized !== resolved) {
    // Something was stripped — verify it was only whitespace/extra chars
    const leftover = resolved.replace(/[0-9+\-*/().,\s]/g, '');
    if (leftover.trim()) return 0;
  }

  try {
    // Use a simple recursive descent parser for safety
    const result = parseExpression(sanitized.trim());
    return typeof result === 'number' && isFinite(result) ? Math.round(result * 100) / 100 : 0;
  } catch {
    return 0;
  }
}

// Simple recursive descent parser for arithmetic expressions
function parseExpression(s) {
  s = s.trim();
  let pos = 0;
  const len = s.length;

  function peek() { return s[pos]; }
  function consume() { return s[pos++]; }
  function skipWs() { while (pos < len && /\s/.test(s[pos])) pos++; }

  function parseAddSub() {
    let left = parseMulDiv();
    skipWs();
    while (pos < len) {
      const op = peek();
      if (op !== '+' && op !== '-') break;
      consume();
      skipWs();
      const right = parseMulDiv();
      left = op === '+' ? left + right : left - right;
    }
    return left;
  }

  function parseMulDiv() {
    let left = parsePrimary();
    skipWs();
    while (pos < len) {
      const op = peek();
      if (op !== '*' && op !== '/') break;
      consume();
      skipWs();
      const right = parsePrimary();
      if (right === 0) return 0; // avoid division by zero
      left = op === '*' ? left * right : left / right;
    }
    return left;
  }

  function parsePrimary() {
    skipWs();
    if (pos >= len) return 0;
    if (peek() === '(') {
      consume();
      const val = parseAddSub();
      skipWs();
      if (peek() === ')') consume();
      return val;
    }
    // Parse number (including decimals)
    const start = pos;
    while (pos < len && /[0-9.]/.test(s[pos])) pos++;
    const numStr = s.substring(start, pos);
    const num = parseFloat(numStr);
    return isNaN(num) ? 0 : num;
  }

  return parseAddSub();
}

// Calculate payroll for a single employee using PayrollMethod + PayHeads
async function calculatePayrollWithMethod(emp_id, month, year) {
  const startDate = new Date(year, month - 1, 1);
  const endDate = new Date(year, month, 0);
  const daysInMonth = endDate.getDate();

  // Get employee with all related data
  const employee = await prisma.employee.findUnique({
    where: { emp_id },
    include: {
      subCompany: true,
      salaryStructure: { where: { effective_to: null } }
    }
  });
  if (!employee) throw new Error('Employee not found');

  // Get current PayrollMethod assignment for this period
  const now = startDate;
  const empMethod = await prisma.employeePayrollMethod.findFirst({
    where: {
      emp_id,
      effective_from: { lte: now },
      OR: [{ effective_to: null }, { effective_to: { gte: now } }]
    },
    include: {
      method: {
        include: {
          payHeads: {
            include: { payHead: true },
            orderBy: { sequence_order: 'asc' }
          }
        }
      }
    },
    orderBy: { effective_from: 'desc' }
  });

  if (!empMethod) throw new Error('No payroll method assigned to employee');

  const method = empMethod.method;
  const isCtcBased = empMethod.is_ctc_based;
  const annualCtc = empMethod.annual_ctc ? parseFloat(empMethod.annual_ctc) : null;
  const monthlyCtc = annualCtc ? annualCtc / 12 : null;

  // Get attendance for the month
  const attendance = await prisma.attendance.findMany({
    where: { emp_id, date: { gte: startDate, lte: endDate } },
    include: { leaveType: true }
  });

  // Count attendance metrics
  const daysPresent = attendance.filter(a => a.status === 'Present' || a.status === 'WFH').length;
  const paidLeaves = attendance.filter(a =>
    a.status === 'PaidLeave' || (a.status === 'CustomLeave' && a.leaveType?.is_paid)
  ).length;
  const sundays = attendance.filter(a => a.status === 'Sunday').length;
  const paidHolidays = attendance.filter(a => a.status === 'Holiday').length;
  const daysAbsent = daysInMonth - daysPresent - paidLeaves - sundays;
  const payableDays = daysPresent + paidLeaves + sundays + paidHolidays;

  // Build variable context for formula evaluation
  const vars = {};
  vars['CTC'] = annualCtc || 0;
  vars['MONTHLY_CTC'] = monthlyCtc || 0;
  vars['BASIC'] = 0;
  vars['HRA'] = 0;
  vars['DA'] = 0;
  vars['CONVEYANCE'] = 0;
  vars['SPECIAL_ALLOWANCE'] = 0;
  vars['DEARNESS_ALLOWANCE'] = 0;
  vars['GROSS'] = 0;
  vars['DAYS_PRESENT'] = payableDays;
  vars['PAYABLE_DAYS'] = payableDays;
  vars['TOTAL_DAYS'] = daysInMonth;
  vars['ABSENT_DAYS'] = daysAbsent;

  // Map salary structure to vars
  const salaryMap = {};
  employee.salaryStructure.forEach(s => {
    const key = s.pay_head_name.replace(/\s+/g, '_').toUpperCase();
    const value = parseFloat(s.amount) || 0;
    salaryMap[s.pay_head_name] = value;
    vars[key] = value;
    // Also map by head_name directly (no underscore)
    vars[s.pay_head_name.toUpperCase().replace(/\s+/g, '_')] = value;
  });

  // Calculate each PayHead amount based on calculation_method
  const earningsBreakdown = [];
  const deductionBreakdown = [];
  let totalEarnings = 0;
  let totalDeductions = 0;

  for (const mph of method.payHeads) {
    const ph = mph.payHead;
    const headVars = { ...vars }; // copy for head-specific resolution

    // Add dependent pay head value if this head depends on another
    if (ph.depends_on_pay_id && salaryMap[ph.dependsOn?.head_name]) {
      const depKey = ph.dependsOn.head_name.replace(/\s+/g, '_').toUpperCase();
      headVars[depKey] = salaryMap[ph.dependsOn.head_name];
      headVars[ph.dependsOn.head_name.toUpperCase().replace(/\s+/g, '_')] = salaryMap[ph.dependsOn.head_name];
    }

    let amount = 0;
    const calculation_method = ph.calculation_method || 'Fixed';

    switch (calculation_method) {
      case 'Fixed':
        amount = ph.percentage_value ? parseFloat(ph.percentage_value) : 0;
        break;

      case 'Percentage': {
        let baseValue = monthlyCtc || 0;
        if (ph.is_gross_based && salaryMap['Gross']) {
          baseValue = salaryMap['Gross'];
        } else if (salaryMap['Basic']) {
          baseValue = salaryMap['Basic'];
        }
        const pct = ph.percentage_value ? parseFloat(ph.percentage_value) : 0;
        amount = (baseValue * pct) / 100;
        if (ph.max_cap && amount > parseFloat(ph.max_cap)) {
          amount = parseFloat(ph.max_cap);
        }
        break;
      }

      case 'Formula':
        amount = safeEvaluateExpression(ph.formula_expression || '0', headVars);
        if (ph.max_cap && amount > parseFloat(ph.max_cap)) {
          amount = parseFloat(ph.max_cap);
        }
        break;

      case 'Slab': {
        if (ph.slab_json) {
          try {
            const slabs = typeof ph.slab_json === 'string' ? JSON.parse(ph.slab_json) : ph.slab_json;
            const baseValue = ph.is_ctc_based ? monthlyCtc : (salaryMap['Basic'] || monthlyCtc || 0);
            for (const slab of slabs) {
              if (baseValue >= slab.from && (slab.to === null || baseValue <= slab.to)) {
                amount = slab.type === 'percentage'
                  ? (baseValue * parseFloat(slab.value)) / 100
                  : parseFloat(slab.value);
                if (ph.max_cap && amount > parseFloat(ph.max_cap)) amount = parseFloat(ph.max_cap);
                break;
              }
            }
          } catch { amount = 0; }
        }
        break;
      }

      case 'Prorata': {
        const baseValue = monthlyCtc || (salaryMap['Gross'] || salaryMap['Basic'] || 0);
        amount = (baseValue / daysInMonth) * payableDays;
        if (ph.max_cap && amount > parseFloat(ph.max_cap)) amount = parseFloat(ph.max_cap);
        break;
      }

      default:
        amount = ph.percentage_value ? parseFloat(ph.percentage_value) : 0;
    }

    // Update variable context with this head's computed value for subsequent heads
    const headKey = ph.head_name.replace(/\s+/g, '_').toUpperCase();
    vars[headKey] = amount;
    // Also map by head_code (e.g. E001, D002)
    vars[ph.head_code] = amount;
    // Update GROSS as running total
    if (ph.head_type === 'Income') {
      vars['GROSS'] += amount;
    }

    const item = {
      pay_id: ph.pay_id,
      head_code: ph.head_code,
      head_name: ph.head_name,
      head_type: ph.head_type,
      calculation_method,
      amount: Math.round(amount * 100) / 100,
      formula: ph.formula_expression || null
    };

    if (ph.head_type === 'Income') {
      earningsBreakdown.push(item);
      totalEarnings += amount;
    } else if (ph.head_type === 'Deduction') {
      deductionBreakdown.push(item);
      totalDeductions += amount;
    }
  }

  // Apply ESIC/PF rules from AppSettings
  const esicThreshold = parseFloat(
    (await prisma.appSetting.findUnique({ where: { setting_key: 'esic_gross_threshold' } })?.setting_value) || '21000'
  );
  const pfMax = parseFloat(
    (await prisma.appSetting.findUnique({ where: { setting_key: 'pf_max_amount' } })?.setting_value) || '1800'
  );
  const ptAmount = parseFloat(
    (await prisma.appSetting.findUnique({ where: { setting_key: 'pt_fixed_amount' } })?.setting_value) || '0'
  );
  const mlwfAmount = parseFloat(
    (await prisma.appSetting.findUnique({ where: { setting_key: 'mlwf_fixed_amount' } })?.setting_value) || '0'
  );

  const grossForStatutory = totalEarnings;
  let esicDeduction = 0;
  let pfDeduction = 0;
  let ptDeduction = ptAmount;
  let mlwfDeduction = mlwfAmount;
  let otherDeductions = totalDeductions;
  let statutoryAdditions = [];

  // ESIC: 1.75% of gross if gross <= esicThreshold (configurable)
  if (employee.esic_applicable && grossForStatutory <= esicThreshold) {
    esicDeduction = Math.round(grossForStatutory * 0.0175 * 100) / 100;
    statutoryAdditions.push({ type: 'ESIC', rate: '1.75%', amount: esicDeduction });
  }

  // EPF: 12% of basic, max pfMax (configurable)
  if (employee.pf_applicable && salaryMap['Basic']) {
    const basicAmount = parseFloat(salaryMap['Basic']) || 0;
    pfDeduction = Math.min(Math.round(basicAmount * 0.12 * 100) / 100, pfMax);
    if (pfDeduction > 0) {
      statutoryAdditions.push({ type: 'EPF', rate: '12% of Basic', max_cap: pfMax, amount: pfDeduction });
    }
  }

  // Remove statutory deductions from other_deductions (they're computed separately)
  // Find the deduction items in deductionBreakdown that correspond to ESIC/PF
  const statutoryDeductions = [...statutoryAdditions];
  const statutoryTotal = esicDeduction + pfDeduction + ptDeduction + mlwfDeduction;

  const totalAllDeductions = otherDeductions + esicDeduction + pfDeduction + ptDeduction + mlwfDeduction;
  const netPayable = Math.max(0, totalEarnings - totalAllDeductions);

  // CTC cap enforcement
  const monthlyCtcCap = monthlyCtc;
  let ctc_capped = false;
  let finalGross = totalEarnings;
  if (monthlyCtcCap !== null && totalEarnings > monthlyCtcCap) {
    finalGross = monthlyCtcCap;
    ctc_capped = true;
  }

  const finalNetPayable = Math.max(0, finalGross - totalAllDeductions);

  return {
    emp_id,
    month,
    year,
    method_id: method.method_id,
    method_name: method.method_name,
    is_ctc_based: isCtcBased,
    annual_ctc: annualCtc,
    monthly_ctc_cap: monthlyCtcCap,
    ctc_capped,
    days_in_month: daysInMonth,
    days_present: payableDays,
    days_absent: daysAbsent,
    paid_leaves: paidLeaves,
    sundays,
    basic_earned: vars['BASIC'] || 0,
    hra_earned: vars['HRA'] || 0,
    other_earnings: totalEarnings - (vars['BASIC'] || 0) - (vars['HRA'] || 0),
    gross_earnings: finalGross,
    pf_deduction: pfDeduction,
    esic_deduction: esicDeduction,
    pt_deduction: ptDeduction,
    other_deductions,
    total_deductions: totalAllDeductions,
    net_payable: finalNetPayable,
    status: 'Draft',
    // Extra computed fields (not stored in Payroll table directly)
    earnings_breakdown: earningsBreakdown,
    deduction_breakdown: [...deductionBreakdown, ...statutoryAdditions],
    statutory_breakdown: statutoryAdditions,
    calculation_method: method.method_type || 'Fixed'
  };
}

// POST /api/payroll/run — batch process monthly payroll
app.post('/api/payroll/run', async (req, res) => {
  try {
    const { month, year, emp_ids } = req.body;
    if (!month || !year) return res.status(400).json({ error: 'month and year are required' });

    const monthInt = parseInt(month);
    const yearInt = parseInt(year);

    // Determine which employees to process
    let employees;
    if (emp_ids && Array.isArray(emp_ids) && emp_ids.length > 0) {
      employees = await prisma.employee.findMany({
        where: { emp_id: { in: emp_ids } },
        select: { emp_id: true, s_cid: true }
      });
    } else {
      employees = await prisma.employee.findMany({
        select: { emp_id: true, s_cid: true }
      });
    }

    if (employees.length === 0) {
      return res.status(400).json({ error: 'No employees found to process' });
    }

    const results = { processed: 0, failed: 0, total_payable: 0, payroll_ids: [], errors: [] };

    for (const emp of employees) {
      try {
        // Check if payroll already exists (Draft or Approved)
        const existing = await prisma.payroll.findUnique({
          where: { emp_id_month_year: { emp_id: emp.emp_id, month: monthInt, year: yearInt } }
        });

        if (existing && existing.status === 'Approved') {
          results.errors.push({
            emp_id: emp.emp_id,
            error: 'Payroll is approved and locked'
          });
          results.failed++;
          continue;
        }

        // Calculate payroll using PayrollMethod
        const payrollData = await calculatePayrollWithMethod(emp.emp_id, monthInt, yearInt);
        const {
          earnings_breakdown,
          deduction_breakdown,
          statutory_breakdown,
          calculation_method,
          ...dbPayrollData
        } = payrollData;

        let payroll;
        if (existing) {
          payroll = await prisma.payroll.update({
            where: { payroll_id: existing.payroll_id },
            data: dbPayrollData
          });
        } else {
          payroll = await prisma.payroll.create({ data: dbPayrollData });
        }

        results.processed++;
        results.total_payable += parseFloat(payroll.net_payable);
        results.payroll_ids.push(payroll.payroll_id);
      } catch (err) {
        results.failed++;
        results.errors.push({ emp_id: emp.emp_id, error: err.message });
      }
    }

    results.total_payable = Math.round(results.total_payable * 100) / 100;
    res.json(results);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// GET /api/payroll/:emp_id?month=5&year=2025 — get payroll record for employee
app.get('/api/payroll/:emp_id', async (req, res) => {
  try {
    const { emp_id } = req.params;
    const { month, year } = req.query;
    if (!month || !year) return res.status(400).json({ error: 'month and year query params are required' });

    const payroll = await prisma.payroll.findUnique({
      where: { emp_id_month_year: { emp_id, month: parseInt(month), year: parseInt(year) } },
      include: { employee: { include: { subCompany: true } } }
    });
    if (!payroll) return res.status(404).json({ error: 'Payroll not found for this employee and period' });
    res.json(payroll);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// GET /api/payroll/summary?month=5&year=2025 — summary of all payroll for the month
app.get('/api/payroll/summary', async (req, res) => {
  try {
    const { month, year, s_cid, brn_id, g_cid } = req.query;
    if (!month || !year) return res.status(400).json({ error: 'month and year are required' });

    const where = {
      month: parseInt(month),
      year: parseInt(year)
    };
    if (s_cid || brn_id || g_cid) {
      where.employee = {
        ...(s_cid ? { s_cid } : {}),
        ...(brn_id ? { brn_id: parseInt(brn_id) } : {}),
        ...(g_cid ? { subCompany: { g_cid } } : {})
      };
    }

    const payrolls = await prisma.payroll.findMany({
      where,
      include: { employee: { include: { subCompany: true } } },
      orderBy: [{ employee: { emp_id: 'asc' } }]
    });

    // Aggregate summary
    const totalGross = payrolls.reduce((sum, p) => sum + parseFloat(p.gross_earnings), 0);
    const totalDeductions = payrolls.reduce((sum, p) => sum + parseFloat(p.total_deductions), 0);
    const totalNet = payrolls.reduce((sum, p) => sum + parseFloat(p.net_payable), 0);
    const byStatus = { Draft: 0, Approved: 0, Paid: 0 };
    payrolls.forEach(p => {
      byStatus[p.status] = (byStatus[p.status] || 0) + 1;
    });

    res.json({
      month: parseInt(month),
      year: parseInt(year),
      total_employees: payrolls.length,
      total_gross: Math.round(totalGross * 100) / 100,
      total_deductions: Math.round(totalDeductions * 100) / 100,
      total_net_payable: Math.round(totalNet * 100) / 100,
      by_status: byStatus,
      records: payrolls
    });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// PUT /api/payroll/:id/status — update payroll status: Draft → Approved → Paid
app.put('/api/payroll/:id/status', async (req, res) => {
  try {
    const id = parseInt(req.params.id);
    const { status, approved_by } = req.body;
    if (!status) return res.status(400).json({ error: 'status is required' });

    const validTransitions = { Draft: ['Approved'], Approved: ['Paid', 'Draft'], Paid: [] };
    const payroll = await prisma.payroll.findUnique({ where: { payroll_id: id } });
    if (!payroll) return res.status(404).json({ error: 'Payroll not found' });

    if (!validTransitions[payroll.status]) {
      return res.status(400).json({ error: `Cannot transition from ${payroll.status}` });
    }
    if (!validTransitions[payroll.status].includes(status)) {
      return res.status(400).json({ error: `Invalid transition from ${payroll.status} to ${status}` });
    }

    const updateData = { status };
    if (status === 'Approved') {
      updateData.approved_by = approved_by || null;
      updateData.approved_at = new Date();
    }
    if (status === 'Paid') {
      updateData.paid_on = new Date();
    }
    if (status === 'Draft' && payroll.status === 'Approved') {
      updateData.approved_by = null;
      updateData.approved_at = null;
    }

    const updated = await prisma.payroll.update({ where: { payroll_id: id }, data: updateData });
    res.json(updated);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// ============================================================
// Phase 5d: Reimbursement Routes
// ============================================================

// Reimbursement Policies
app.post('/api/reimbursement-policies', async (req, res) => {
  try {
    const { policy_name, rate_per_unit, unit, max_per_month = null, requires_approval = true, s_cid = null } = req.body;
    if (!policy_name || rate_per_unit === undefined || !unit) {
      return res.status(400).json({ error: 'policy_name, rate_per_unit and unit are required' });
    }
    const policy_code = await getNextSequence('reimb_policy_seq', 'RP', 3);
    const created = await prisma.reimbursementPolicy.create({
      data: {
        policy_code,
        policy_name,
        rate_per_unit: parseFloat(rate_per_unit),
        unit,
        max_per_month: max_per_month ? parseFloat(max_per_month) : null,
        requires_approval: parseBooleanFlag(requires_approval, true),
        s_cid: s_cid || null,
        is_active: true
      }
    });
    res.status(201).json(created);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

app.get('/api/reimbursement-policies', async (req, res) => {
  try {
    const { s_cid, include_inactive } = req.query;
    const where = {};
    if (s_cid) where.s_cid = s_cid;
    if (include_inactive !== 'true') where.is_active = true;
    const policies = await prisma.reimbursementPolicy.findMany({ where, orderBy: { policy_name: 'asc' } });
    res.json(policies);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

app.put('/api/reimbursement-policies/:policy_id', async (req, res) => {
  try {
    const id = parseInt(req.params.policy_id);
    const payload = { ...req.body };
    if (payload.rate_per_unit !== undefined) payload.rate_per_unit = parseFloat(payload.rate_per_unit);
    if (payload.max_per_month !== undefined) payload.max_per_month = payload.max_per_month ? parseFloat(payload.max_per_month) : null;
    if (payload.requires_approval !== undefined) payload.requires_approval = parseBooleanFlag(payload.requires_approval, true);
    if (payload.is_active !== undefined) payload.is_active = parseBooleanFlag(payload.is_active, true);
    const updated = await prisma.reimbursementPolicy.update({ where: { policy_id: id }, data: payload });
    res.json(updated);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// GET /api/payroll/reimbursements/:emp_id?month=5&year=2025 — list reimbursements
app.get('/api/payroll/reimbursements/:emp_id', async (req, res) => {
  try {
    const { emp_id } = req.params;
    const { month, year } = req.query;
    const where = { emp_id };
    if (month) where.month = parseInt(month);
    if (year) where.year = parseInt(year);

    const reimbursements = await prisma.reimbursement.findMany({
      where,
      include: { policy: true },
      orderBy: { createdAt: 'desc' }
    });
    res.json(reimbursements);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// POST /api/payroll/reimbursements — add reimbursement (policy-based calculation)
app.post('/api/payroll/reimbursements', async (req, res) => {
  try {
    const { emp_id, policy_id, quantity, month, year, status = 'Pending', remarks = null } = req.body;
    if (!emp_id || !policy_id || quantity === undefined || !month || !year) {
      return res.status(400).json({ error: 'emp_id, policy_id, quantity, month and year are required' });
    }

    // Verify employee exists
    const employee = await prisma.employee.findUnique({ where: { emp_id } });
    if (!employee) return res.status(404).json({ error: 'Employee not found' });

    // Get policy
    const policy = await prisma.reimbursementPolicy.findUnique({ where: { policy_id: parseInt(policy_id) } });
    if (!policy) return res.status(404).json({ error: 'ReimbursementPolicy not found' });

    // Calculate amount: quantity * rate_per_unit, respecting max_per_month
    let amount = parseFloat(quantity) * parseFloat(policy.rate_per_unit);
    if (policy.max_per_month && amount > parseFloat(policy.max_per_month)) {
      amount = parseFloat(policy.max_per_month);
    }

    // Upsert reimbursement (unique by emp_id, policy_id, month, year)
    const existing = await prisma.reimbursement.findUnique({
      where: { emp_id_policy_id_month_year: { emp_id, policy_id: parseInt(policy_id), month: parseInt(month), year: parseInt(year) } }
    });

    let reimbursement;
    if (existing) {
      reimbursement = await prisma.reimbursement.update({
        where: { reimb_id: existing.reimb_id },
        data: { quantity: parseFloat(quantity), amount, remarks }
      });
    } else {
      reimbursement = await prisma.reimbursement.create({
        data: {
          emp_id,
          policy_id: parseInt(policy_id),
          quantity: parseFloat(quantity),
          amount,
          month: parseInt(month),
          year: parseInt(year),
          status,
          remarks
        }
      });
    }

    res.status(201).json({
      ...reimbursement,
      policy_name: policy.policy_name,
      unit: policy.unit,
      rate_per_unit: parseFloat(policy.rate_per_unit),
      max_per_month: policy.max_per_month ? parseFloat(policy.max_per_month) : null
    });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// POST /api/payroll/reimbursements/calculate — dry-run reimbursement calculation
app.post('/api/payroll/reimbursements/calculate', async (req, res) => {
  try {
    const { policy_id, quantity } = req.body;
    if (!policy_id || quantity === undefined) {
      return res.status(400).json({ error: 'policy_id and quantity are required' });
    }

    const policy = await prisma.reimbursementPolicy.findUnique({ where: { policy_id: parseInt(policy_id) } });
    if (!policy) return res.status(404).json({ error: 'ReimbursementPolicy not found' });

    const rate = parseFloat(policy.rate_per_unit);
    const qty = parseFloat(quantity);
    let amount = rate * qty;
    let capped = false;
    if (policy.max_per_month && amount > parseFloat(policy.max_per_month)) {
      amount = parseFloat(policy.max_per_month);
      capped = true;
    }

    res.json({
      policy_id: policy.policy_id,
      policy_name: policy.policy_name,
      unit: policy.unit,
      rate_per_unit: rate,
      quantity: qty,
      raw_amount: Math.round(rate * qty * 100) / 100,
      amount: Math.round(amount * 100) / 100,
      max_per_month: policy.max_per_month ? parseFloat(policy.max_per_month) : null,
      capped
    });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// PUT /api/payroll/reimbursements/:reimb_id/status — approve/reject reimbursement
app.put('/api/payroll/reimbursements/:reimb_id/status', async (req, res) => {
  try {
    const id = parseInt(req.params.reimb_id);
    const { status, approved_by } = req.body;
    if (!status) return res.status(400).json({ error: 'status is required' });

    const updateData = { status };
    if (status === 'Approved') {
      updateData.approved_by = approved_by || null;
      updateData.approved_at = new Date();
    }

    const updated = await prisma.reimbursement.update({
      where: { reimb_id: id },
      data: updateData
    });
    res.json(updated);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// ============================================================
// Phase 5d: Formula Evaluator Utility Endpoint
// ============================================================

// POST /api/payroll/evaluate-formula — test formula evaluation
app.post('/api/payroll/evaluate-formula', async (req, res) => {
  try {
    const { expression, vars = {} } = req.body;
    if (!expression) return res.status(400).json({ error: 'expression is required' });

    const result = safeEvaluateExpression(expression, vars);

    // Validate expression syntax separately
    const syntaxOk = /^[0-9+\-*/().\sA-Za-z_]+$/.test(expression.replace(/\bCTC\b|\bBASIC\b|\bHRA\b|\bGROSS\b|\bDA\b|\bCONVEYANCE\b|\bSPECIAL_ALLOWANCE\b|\bDEARNESS_ALLOWANCE\b/g, '1'));

    res.json({
      expression,
      vars,
      result,
      syntax_valid: syntaxOk
    });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// Start server
app.listen(PORT, () => {
  console.log(`Server is running on port ${PORT}`);
});
