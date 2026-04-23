const API_BASE = process.env.PW_API_BASE || 'http://127.0.0.1:3000';

function nowToken() {
  return `${Date.now()}${Math.floor(Math.random() * 10000).toString().padStart(4, '0')}`;
}

function todayYmd() {
  return new Date().toISOString().slice(0, 10);
}

function buildUniqueEmployeeFields() {
  const token = nowToken();
  const d5 = token.slice(-5);
  const d11 = token.slice(-11).padStart(11, '0');
  const d10 = token.slice(-10).padStart(10, '0');

  return {
    pan: `ABCP${d5}Z`,
    aadhar_no: `9${d11}`,
    account_no: `1${d11}`,
    mobile: `9${d10.slice(-9)}`,
    emergency_contact: `8${d10.slice(-9)}`
  };
}

async function apiRequest(request, method, path, data) {
  const res = await request.fetch(`${API_BASE}${path}`, {
    method,
    headers: { 'Content-Type': 'application/json' },
    data
  });

  if (!res.ok()) {
    const body = await res.text();
    throw new Error(`${method} ${path} failed: ${res.status()} ${body}`);
  }

  if (res.status() === 204) {
    return null;
  }

  return res.json();
}

async function seedCompanyAndMasters(request) {
  const token = nowToken();
  const g_cid = `G${token.slice(-8)}`;
  const s_cmp_id = `S${token.slice(-9)}`;
  const prefixBlock = token.slice(-4).padStart(4, '0');

  const group = await apiRequest(request, 'POST', '/api/group-companies', {
    g_cid,
    g_company_name: `PW Group ${token.slice(-4)}`
  });

  const sub = await apiRequest(request, 'POST', '/api/sub-companies', {
    s_cmp_id,
    g_cid,
    s_company_name: `PW Sub ${token.slice(-4)}`,
    country: 'India',
    address: 'Playwright Street',
    state: 'Gujarat',
    pan: `SUBP${token.slice(-5)}X`,
    tan: `TAN${token.slice(-6)}`,
    com_prefix: prefixBlock.slice(2, 4),
    com_suffix: '',
    emp_prefix: prefixBlock.slice(0, 2),
    emp_suffix: '',
    emp_id_start: 1
  });

  const branch = await apiRequest(request, 'POST', '/api/branches', {
    branch_name: `PW Branch ${token.slice(-4)}`,
    s_cid: s_cmp_id
  });

  const department = await apiRequest(request, 'POST', '/api/departments', {
    dept_name: `PW Dept ${token.slice(-4)}`
  });

  const designation = await apiRequest(request, 'POST', '/api/designations', {
    desig_name: `PW Desig ${token.slice(-4)}`,
    dept_id: department.dept_id
  });

  const shift = await apiRequest(request, 'POST', '/api/shift-timings', {
    shift_name: `PW Shift ${token.slice(-4)}`,
    start_time: '09:00',
    end_time: '18:00',
    min_hrs_half_day: 4,
    min_hrs_full_day: 8
  });

  const payHeadBasic = await apiRequest(request, 'POST', '/api/pay-heads', {
    head_name: `BASIC_${token.slice(-4)}`,
    head_type: 'Earning'
  });

  const payHeadHra = await apiRequest(request, 'POST', '/api/pay-heads', {
    head_name: `HRA_${token.slice(-4)}`,
    head_type: 'Earning'
  });

  const payHeadPf = await apiRequest(request, 'POST', '/api/pay-heads', {
    head_name: `PF_${token.slice(-4)}`,
    head_type: 'Deduction'
  });

  const payHeadRuleTarget = await apiRequest(request, 'POST', '/api/pay-heads', {
    head_name: `ALLOW_${token.slice(-4)}`,
    head_type: 'Earning'
  });

  return {
    token,
    group,
    sub,
    branch,
    department,
    designation,
    shift,
    payHeadBasic,
    payHeadHra,
    payHeadPf,
    payHeadRuleTarget
  };
}

async function createEmployee(request, seed, overrides = {}) {
  const unique = buildUniqueEmployeeFields();
  const doj = todayYmd();

  const payload = {
    s_cid: seed.sub.s_cmp_id,
    brn_id: seed.branch.brn_id,
    dept_id: seed.department.dept_id,
    desig_id: seed.designation.desig_id,
    shift_id: seed.shift.shift_id,
    gender: 'Male',
    dob: '1995-01-01',
    doj,
    payroll_start_date: doj,
    calculation_method: 'Monthly',
    bank_name: 'Test Bank',
    ifsc: 'TEST0001234',
    pf_applicable: false,
    esic_applicable: false,
    ...unique,
    ...overrides
  };

  return apiRequest(request, 'POST', '/api/employees', payload);
}

async function createSalaryStructure(request, employee, seed) {
  const effective_from = todayYmd();

  await apiRequest(request, 'POST', '/api/salary-structure', {
    emp_id: employee.emp_id,
    pay_head_name: seed.payHeadBasic.head_name,
    pay_head_type: seed.payHeadBasic.head_type,
    amount: 30000,
    is_percentage: false,
    percentage: null,
    effective_from
  });

  await apiRequest(request, 'POST', '/api/salary-structure', {
    emp_id: employee.emp_id,
    pay_head_name: seed.payHeadHra.head_name,
    pay_head_type: seed.payHeadHra.head_type,
    amount: 12000,
    is_percentage: false,
    percentage: null,
    effective_from
  });

  await apiRequest(request, 'POST', '/api/salary-structure', {
    emp_id: employee.emp_id,
    pay_head_name: seed.payHeadPf.head_name,
    pay_head_type: seed.payHeadPf.head_type,
    amount: 0,
    is_percentage: true,
    percentage: 12,
    effective_from
  });
}

async function createAttendance(request, emp_id, date, status = 'Present') {
  return apiRequest(request, 'POST', '/api/attendance', {
    emp_id,
    date,
    status,
    remarks: 'PW test attendance'
  });
}

async function createPayrollRule(request, seed, expression_text = 'BASIC * 0.05', overrides = {}) {
  return apiRequest(request, 'POST', '/api/payroll-rules', {
    s_cid: seed.sub.s_cmp_id,
    rule_name: `PW Rule ${seed.token.slice(-4)}`,
    expression_text,
    target_pay_id: seed.payHeadRuleTarget.pay_id,
    is_active: true,
    ...overrides
  });
}

module.exports = {
  API_BASE,
  nowToken,
  todayYmd,
  buildUniqueEmployeeFields,
  apiRequest,
  seedCompanyAndMasters,
  createEmployee,
  createSalaryStructure,
  createAttendance,
  createPayrollRule
};
