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

// Sub Companies API
app.post('/api/sub-companies', async (req, res) => {
  const { s_cmp_id, g_cid, s_company_name, country, address, state, pan, tan, com_prefix, com_suffix, emp_prefix, emp_suffix, emp_id_start } = req.body;
  if (!s_cmp_id || !g_cid || !s_company_name) {
    return res.status(400).json({ error: 's_cmp_id, g_cid, and s_company_name are required' });
  }
  try {
    const group = await prisma.groupCompany.findUnique({ where: { g_cid: g_cid } });
    if (!group) return res.status(400).json({ error: 'Referenced GroupCompany does not exist' });
    const existing = await prisma.subCompany.findUnique({ where: { s_cmp_id } });
    if (existing) return res.status(400).json({ error: 'SubCompany ID already exists' });
    const sub = await prisma.subCompany.create({ data: { s_cmp_id, g_cid, s_company_name, country, address, state, pan, tan, com_prefix, com_suffix, emp_prefix, emp_suffix, emp_id_start } });
    res.status(201).json(sub);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

app.get('/api/sub-companies', async (req, res) => {
  try {
    const subs = await prisma.subCompany.findMany();
    res.json(subs);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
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

app.delete('/api/sub-companies/:scid', async (req, res) => {
  const { scid } = req.params;
  try {
    await prisma.subCompany.delete({ where: { s_cmp_id: scid } });
    res.status(204).send();
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// Phase 2+3: Remaining Masters
// Branches
app.post('/api/branches', async (req, res) => {
  const { branch_name, s_cid } = req.body;
  if (!branch_name || !s_cid) return res.status(400).json({ error: 'branch_name and s_cid required' });
  const sub = await prisma.subCompany.findUnique({ where: { s_cmp_id: s_cid } });
  if (!sub) return res.status(400).json({ error: 'SubCompany not found' });
  const branch = await prisma.branch.create({ data: { branch_name, s_cid } });
  res.status(201).json(branch);
});

app.get('/api/branches', async (req, res) => {
  const branches = await prisma.branch.findMany({ include: { subCompany: true } });
  res.json(branches);
});

app.get('/api/branches/:brn_id', async (req, res) => {
  const id = parseInt(req.params.brn_id);
  const branch = await prisma.branch.findUnique({ where: { brn_id: id } });
  if (!branch) return res.status(404).json({ error: 'Branch not found' });
  res.json(branch);
});

app.put('/api/branches/:brn_id', async (req, res) => {
  const id = parseInt(req.params.brn_id);
  const { branch_name, s_cid } = req.body;
  try {
    const updated = await prisma.branch.update({ where: { brn_id: id }, data: { branch_name, s_cid } });
    res.json(updated);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

app.delete('/api/branches/:brn_id', async (req, res) => {
  const id = parseInt(req.params.brn_id);
  try {
    await prisma.branch.delete({ where: { brn_id: id } });
    res.status(204).send();
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// Departments
app.post('/api/departments', async (req, res) => {
  const { dept_name } = req.body;
  if (!dept_name) return res.status(400).json({ error: 'dept_name required' });
  const dept = await prisma.department.create({ data: { dept_name } });
  res.status(201).json(dept);
});

app.get('/api/departments', async (req, res) => {
  const depts = await prisma.department.findMany();
  res.json(depts);
});

app.get('/api/departments/:dept_id', async (req, res) => {
  const id = parseInt(req.params.dept_id);
  const dept = await prisma.department.findUnique({ where: { dept_id: id } });
  if (!dept) return res.status(404).json({ error: 'Department not found' });
  res.json(dept);
});

app.put('/api/departments/:dept_id', async (req, res) => {
  const id = parseInt(req.params.dept_id);
  const { dept_name } = req.body;
  try {
    const updated = await prisma.department.update({ where: { dept_id: id }, data: { dept_name } });
    res.json(updated);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

app.delete('/api/departments/:dept_id', async (req, res) => {
  const id = parseInt(req.params.dept_id);
  try {
    await prisma.department.delete({ where: { dept_id: id } });
    res.status(204).send();
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// Designations
app.post('/api/designations', async (req, res) => {
  const { desig_name, dept_id } = req.body;
  if (!desig_name || !dept_id) return res.status(400).json({ error: 'desig_name and dept_id required' });
  const dept = await prisma.department.findUnique({ where: { dept_id } });
  if (!dept) return res.status(400).json({ error: 'Department not found' });
  const desig = await prisma.designation.create({ data: { desig_name, dept_id } });
  res.status(201).json(desig);
});

app.get('/api/designations', async (req, res) => {
  const desigs = await prisma.designation.findMany({ include: { department: true } });
  res.json(desigs);
});

app.get('/api/designations/:desig_id', async (req, res) => {
  const id = parseInt(req.params.desig_id);
  const desig = await prisma.designation.findUnique({ where: { desig_id: id } });
  if (!desig) return res.status(404).json({ error: 'Designation not found' });
  res.json(desig);
});

app.put('/api/designations/:desig_id', async (req, res) => {
  const id = parseInt(req.params.desig_id);
  const { desig_name } = req.body;
  try {
    const updated = await prisma.designation.update({ where: { desig_id: id }, data: { desig_name } });
    res.json(updated);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

app.delete('/api/designations/:desig_id', async (req, res) => {
  const id = parseInt(req.params.desig_id);
  try {
    await prisma.designation.delete({ where: { desig_id: id } });
    res.status(204).send();
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// Shifts
app.post('/api/shift-timings', async (req, res) => {
  const { shift_name, start_time, end_time, min_hrs_half_day, min_hrs_full_day } = req.body;
  if (!shift_name || !start_time || !end_time) return res.status(400).json({ error: 'shift_name, start_time, end_time required' });
  
  // Convert time strings to DateTime objects (using today's date)
  const baseDate = new Date().toISOString().split('T')[0];
  const startDateTime = new Date(`${baseDate}T${start_time}:00.000Z`);
  const endDateTime = new Date(`${baseDate}T${end_time}:00.000Z`);
  
  const shift = await prisma.shiftTiming.create({ 
    data: { 
      shift_name, 
      start_time: startDateTime, 
      end_time: endDateTime, 
      min_hrs_half_day, 
      min_hrs_full_day 
    } 
  });
  res.status(201).json(shift);
});

app.get('/api/shift-timings', async (req, res) => {
  const shifts = await prisma.shiftTiming.findMany();
  res.json(shifts);
});

app.get('/api/shift-timings/:shift_id', async (req, res) => {
  const id = parseInt(req.params.shift_id);
  const shift = await prisma.shiftTiming.findUnique({ where: { shift_id: id } });
  if (!shift) return res.status(404).json({ error: 'Shift timing not found' });
  res.json(shift);
});

app.put('/api/shift-timings/:shift_id', async (req, res) => {
  const id = parseInt(req.params.shift_id);
  const { shift_name, start_time, end_time, min_hrs_half_day, min_hrs_full_day } = req.body;
  try {
    // Convert time strings to DateTime objects if they're strings
    const baseDate = new Date().toISOString().split('T')[0];
    const startDateTime = typeof start_time === 'string' ? new Date(`${baseDate}T${start_time}:00.000Z`) : start_time;
    const endDateTime = typeof end_time === 'string' ? new Date(`${baseDate}T${end_time}:00.000Z`) : end_time;
    
    const updated = await prisma.shiftTiming.update({ 
      where: { shift_id: id }, 
      data: { 
        shift_name, 
        start_time: startDateTime, 
        end_time: endDateTime, 
        min_hrs_half_day, 
        min_hrs_full_day 
      } 
    });
    res.json(updated);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

app.delete('/api/shift-timings/:shift_id', async (req, res) => {
  const id = parseInt(req.params.shift_id);
  try {
    await prisma.shiftTiming.delete({ where: { shift_id: id } });
    res.status(204).send();
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// Pay Heads
app.post('/api/pay-heads', async (req, res) => {
  const {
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
  const pay = await prisma.payHead.create({
    data: {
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

app.delete('/api/pay-heads/:pay_id', async (req, res) => {
  const id = parseInt(req.params.pay_id);
  try {
    await prisma.payHead.delete({ where: { pay_id: id } });
    res.status(204).send();
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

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
    gender,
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
        gender: gender || null,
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
        ...(brn_id && { branch: { connect: { brn_id: parseInt(brn_id) } } }),
        ...(dept_id && { department: { connect: { dept_id: parseInt(dept_id) } } }),
        ...(desig_id && { designation: { connect: { desig_id: parseInt(desig_id) } } }),
        ...(shift_id && { shift: { connect: { shift_id: parseInt(shift_id) } } }),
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
    const structure = await prisma.salaryStructure.create({
      data: {
        emp_id,
        pay_head_name,
        pay_head_type,
        amount: parseFloat(amount),
        is_percentage: is_percentage || false,
        percentage: percentage ? parseFloat(percentage) : null,
        effective_from: new Date(effective_from)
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

// Start server
app.listen(PORT, () => {
  console.log(`Server is running on port ${PORT}`);
});
