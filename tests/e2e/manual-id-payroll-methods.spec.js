const { test, expect } = require('@playwright/test');
const {
  seedCompanyAndMasters,
  createEmployee,
  createSalaryStructure,
  apiRequest,
  nowToken
} = require('./helpers/data');
const {
  dbDisconnect,
  dbGetEmployee,
  dbGetPayrollMethods,
  dbGetPayroll
} = require('./helpers/db');

test.afterAll(async () => {
  await dbDisconnect();
});

function monthStartYmd(year, month) {
  return `${year}-${String(month).padStart(2, '0')}-01`;
}

test('employee creation accepts and preserves manual employee id', async ({ request }) => {
  const seed = await seedCompanyAndMasters(request);
  const token = nowToken();
  const manualId = `M${token.slice(-8)}`;

  const employee = await createEmployee(request, seed, {
    emp_id: manualId,
    calculation_method: 'Monthly'
  });

  expect(employee.emp_id).toBe(manualId);

  // DB crosscheck: the row was actually persisted
  const dbEmp = await dbGetEmployee(manualId);
  expect(dbEmp).not.toBeNull();
  expect(dbEmp.emp_id).toBe(manualId);
  expect(dbEmp.pan).toBe(employee.pan);

  const fetched = await apiRequest(request, 'GET', `/api/employees/${manualId}`);
  expect(fetched.emp_id).toBe(manualId);
});

test('effective-dated payroll methods are used in monthly calculations', async ({ request }) => {
  const seed = await seedCompanyAndMasters(request);

  const now = new Date();
  const year = now.getFullYear();
  const currentMonth = now.getMonth() + 1;
  const nextMonth = currentMonth === 12 ? 1 : currentMonth + 1;
  const nextMonthYear = currentMonth === 12 ? year + 1 : year;

  const employee = await createEmployee(request, seed, {
    doj: monthStartYmd(year, 1),
    payroll_start_date: monthStartYmd(year, 1),
    calculation_method: 'Monthly'
  });

  await createSalaryStructure(request, employee, seed);

  const methodsAfterDaily = await apiRequest(
    request,
    'POST',
    `/api/employees/${employee.emp_id}/payroll-methods`,
    {
      calculation_method: 'Daily',
      effective_from: monthStartYmd(year, currentMonth)
    }
  );
  expect(Array.isArray(methodsAfterDaily)).toBe(true);
  expect(methodsAfterDaily.some(m => m.calculation_method === 'Daily')).toBe(true);

  const methodsAfterMonthly = await apiRequest(
    request,
    'POST',
    `/api/employees/${employee.emp_id}/payroll-methods`,
    {
      calculation_method: 'Monthly',
      effective_from: monthStartYmd(nextMonthYear, nextMonth)
    }
  );
  expect(Array.isArray(methodsAfterMonthly)).toBe(true);
  expect(methodsAfterMonthly.some(m => m.calculation_method === 'Monthly')).toBe(true);

  // DB crosscheck: both methods were written to the database
  const dbMethods = await dbGetPayrollMethods(employee.emp_id);
  const dbMethodNames = dbMethods.map(m => m.calculation_method);
  expect(dbMethodNames).toContain('Daily');
  expect(dbMethodNames).toContain('Monthly');

  const payrollCurrent = await apiRequest(request, 'POST', '/api/payroll/calculate', {
    emp_id: employee.emp_id,
    month: currentMonth,
    year
  });

  const payrollNext = await apiRequest(request, 'POST', '/api/payroll/calculate', {
    emp_id: employee.emp_id,
    month: nextMonth,
    year: nextMonthYear
  });

  expect(payrollCurrent.calculation_method).toBe('Daily');
  expect(payrollNext.calculation_method).toBe('Monthly');

  // With no attendance seeded for these months, Daily proration should pay less than Monthly.
  expect(Number(payrollCurrent.gross_earnings)).toBeLessThan(Number(payrollNext.gross_earnings));

  // DB crosscheck: both payroll records were persisted with correct statuses
  const dbCurrent = await dbGetPayroll(employee.emp_id, currentMonth, year);
  expect(dbCurrent).not.toBeNull();
  expect(dbCurrent.status).toBe('Draft');
  expect(Number(dbCurrent.gross_earnings)).toBe(Number(payrollCurrent.gross_earnings));

  const dbNext = await dbGetPayroll(employee.emp_id, nextMonth, nextMonthYear);
  expect(dbNext).not.toBeNull();
  expect(dbNext.status).toBe('Draft');
  expect(Number(dbNext.gross_earnings)).toBe(Number(payrollNext.gross_earnings));
});
