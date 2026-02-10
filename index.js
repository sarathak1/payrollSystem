const express = require('express');
const cors = require('cors');
require('dotenv').config();
const { PrismaClient } = require('@prisma/client');

const app = express();
const PORT = process.env.PORT || 3000;
const prisma = new PrismaClient();

// Middleware
app.use(cors());
app.use(express.json());

// Helper: generate Employee ID based on SubCompany prefixes/suffixes
async function generateEmployeeId(s_cid) {
  const sub = await prisma.subCompany.findUnique({ where: { s_cmp_id: s_cid } });
  if (!sub) throw new Error('SubCompany not found for id generation');
  const count = await prisma.employee.count({ where: { s_cid } });
  const prefix = `${sub.emp_prefix ?? ''}${sub.com_prefix ?? ''}`;
  const suffix = sub.emp_suffix ?? '';
  const number = String(count + 1).padStart(5, '0');
  let id = `${prefix}${number}${suffix}`;
  if (id.length > 9) id = id.substring(0, 9);
  return id;
}

// Base route
app.get('/', (req, res) => {
  res.json({ message: 'Payroll Management System API is running...' });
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
  const { head_name, head_type } = req.body;
  if (!head_name || !head_type) return res.status(400).json({ error: 'head_name and head_type required' });
  const pay = await prisma.payHead.create({ data: { head_name, head_type } });
  res.status(201).json(pay);
});

app.get('/api/pay-heads', async (req, res) => {
  const pays = await prisma.payHead.findMany();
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
  const { head_name, head_type } = req.body;
  try {
    const updated = await prisma.payHead.update({ where: { pay_id: id }, data: { head_name, head_type } });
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
  const { s_cid, pan, aadhar_no, doj, payroll_start_date, calculation_method, bank_name, ifsc, account_no, mobile, emergency_contact, dob, brn_id, dept_id, desig_id, shift_id, reporting_to } = req.body;
  if (!s_cid || !pan || !aadhar_no || !doj || !payroll_start_date || !calculation_method || !bank_name || !ifsc || !account_no || !mobile || !emergency_contact) {
    return res.status(400).json({ error: 'Missing required fields' });
  }
  try {
    const sub = await prisma.subCompany.findUnique({ where: { s_cmp_id: s_cid } });
    if (!sub) return res.status(400).json({ error: 'Referenced SubCompany does not exist' });
    // Validate date logic
    if (new Date(payroll_start_date) < new Date(doj)) {
      return res.status(400).json({ error: 'Payroll start date cannot be before Date of Joining' });
    }
    if (emergency_contact === mobile) {
      return res.status(400).json({ error: 'Emergency contact must be different from mobile' });
    }
    // Generate emp_id
    const emp_id = await generateEmployeeId(s_cid);
    const emp = await prisma.employee.create({ data: {
      emp_id,
      pan,
      aadhar_no,
      subCompany: {
        connect: { s_cmp_id: s_cid }
      },
      doj: new Date(doj),
      payroll_start_date: new Date(payroll_start_date),
      calculation_method,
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
    res.status(201).json(emp);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

app.get('/api/employees', async (req, res) => {
  const emps = await prisma.employee.findMany({ include: { subCompany: true } });
  res.json(emps);
});

app.get('/api/employees/:emp_id', async (req, res) => {
  const id = req.params.emp_id;
  const emp = await prisma.employee.findUnique({ where: { emp_id: id } });
  if (!emp) return res.status(404).json({ error: 'Employee not found' });
  res.json(emp);
});

app.put('/api/employees/:emp_id', async (req, res) => {
  const id = req.params.emp_id;
  const updateData = req.body;
  try {
    const updated = await prisma.employee.update({ where: { emp_id: id }, data: updateData });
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

// Attendance APIs
app.post('/api/attendance', async (req, res) => {
  try {
    const { emp_id, date, status, hours_worked, remarks } = req.body;
    const attendance = await prisma.attendance.create({
      data: {
        emp_id,
        date: new Date(date),
        status,
        hours_worked: hours_worked ? parseFloat(hours_worked) : null,
        remarks
      },
      include: { employee: true }
    });
    res.status(201).json(attendance);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

app.get('/api/attendance', async (req, res) => {
  try {
    const { emp_id, month, year } = req.query;
    let where = {};
    
    if (emp_id) where.emp_id = emp_id;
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
    const { status, hours_worked, approved_by, remarks } = req.body;
    const updated = await prisma.attendance.update({
      where: { attendance_id: id },
      data: {
        status,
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

  const attendance = await prisma.attendance.findMany({
    where: {
      emp_id,
      date: { gte: startDate, lte: endDate }
    }
  });

  // Calculate attendance metrics
  const daysPresent = attendance.filter(a => a.status === 'Present').length;
  const paidLeaves = attendance.filter(a => a.status === 'PaidLeave').length;
  const sundays = attendance.filter(a => a.status === 'Sunday').length;
  const daysAbsent = daysInMonth - daysPresent - paidLeaves - sundays;

  // Calculate working days for payment (Present + PaidLeave + Sundays)
  const payableDays = daysPresent + paidLeaves + sundays;

  // Calculate earnings
  let basic_earned = 0;
  let hra_earned = 0;
  let other_earnings = 0;

  salaryStructure.forEach(item => {
    if (item.pay_head_type === 'Earning') {
      const monthlyAmount = parseFloat(item.amount);
      const earnedAmount = (monthlyAmount / daysInMonth) * payableDays;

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

  const total_deductions = pf_deduction + esic_deduction + pt_deduction + other_deductions;
  const net_payable = gross_earnings - total_deductions;

  return {
    emp_id,
    month,
    year,
    days_in_month: daysInMonth,
    days_present: daysPresent,
    days_absent: daysAbsent,
    paid_leaves: paidLeaves,
    sundays,
    basic_earned,
    hra_earned,
    other_earnings,
    gross_earnings,
    pf_deduction,
    esic_deduction,
    pt_deduction,
    other_deductions,
    total_deductions,
    net_payable,
    status: 'Draft'
  };
}

app.post('/api/payroll/calculate', async (req, res) => {
  try {
    const { emp_id, month, year } = req.body;
    const payrollData = await calculatePayroll(emp_id, month, year);
    
    // Check if payroll already exists
    const existing = await prisma.payroll.findUnique({
      where: { emp_id_month_year: { emp_id, month, year } }
    });

    if (existing) {
      // Update existing
      const updated = await prisma.payroll.update({
        where: { payroll_id: existing.payroll_id },
        data: payrollData
      });
      res.json(updated);
    } else {
      // Create new
      const payroll = await prisma.payroll.create({ data: payrollData });
      res.status(201).json(payroll);
    }
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

app.get('/api/payroll', async (req, res) => {
  try {
    const { month, year, emp_id } = req.query;
    let where = {};
    
    if (emp_id) where.emp_id = emp_id;
    if (month) where.month = parseInt(month);
    if (year) where.year = parseInt(year);
    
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

// Start server
app.listen(PORT, () => {
  console.log(`Server is running on port ${PORT}`);
});
