const { test, expect } = require('@playwright/test');
const { loginAsSuperAdmin } = require('./helpers/auth');
const {
  seedCompanyAndMasters,
  createEmployee,
  createSalaryStructure,
  createAttendance,
  createPayrollRule,
  todayYmd
} = require('./helpers/data');
const { dbDisconnect, dbGetPayroll } = require('./helpers/db');

test.afterAll(async () => {
  await dbDisconnect();
});

test('payroll calculation applies rules and supports approve/unapprove flow', async ({ page, request }) => {
  const seed = await seedCompanyAndMasters(request);
  const employee = await createEmployee(request, seed);
  await createSalaryStructure(request, employee, seed);
  const rule = await createPayrollRule(request, seed, 'BASIC * 0.05');
  await createAttendance(request, employee.emp_id, todayYmd(), 'Present');

  const today = todayYmd();
  const payrollMonth = parseInt(today.slice(5, 7));
  const payrollYear = parseInt(today.slice(0, 4));

  await loginAsSuperAdmin(page);
  await page.goto('/payroll');

  const calcForm = page.locator('.calc-form');
  await calcForm.locator('select').nth(0).selectOption(employee.emp_id);
  await calcForm.getByRole('button', { name: 'Calculate Payroll' }).click();

  await expect(page.getByRole('heading', { name: 'Payroll Breakdown' })).toBeVisible();
  await expect(page.getByText('Rule-based Adjustments')).toBeVisible();
  await expect(page.getByText(rule.rule_name)).toBeVisible();

  const row = page.locator('.payroll-table tbody tr', { hasText: employee.emp_id }).first();
  await expect(row).toBeVisible();

  await row.getByRole('button', { name: 'Approve' }).click();
  await expect(row).toContainText('Approved');

  // DB crosscheck: status is actually 'Approved' in the database
  const dbAfterApprove = await dbGetPayroll(employee.emp_id, payrollMonth, payrollYear);
  expect(dbAfterApprove).not.toBeNull();
  expect(dbAfterApprove.status).toBe('Approved');

  await row.getByRole('button', { name: 'Unapprove' }).click();
  await expect(row).toContainText('Draft');

  // DB crosscheck: status reverted to 'Draft' in the database
  const dbAfterUnapprove = await dbGetPayroll(employee.emp_id, payrollMonth, payrollYear);
  expect(dbAfterUnapprove.status).toBe('Draft');
});
