const { test, expect } = require('@playwright/test');
const { loginAsSuperAdmin } = require('./helpers/auth');
const { seedCompanyAndMasters, createPayrollRule, buildUniqueEmployeeFields, todayYmd } = require('./helpers/data');
const { dbDisconnect, dbGetEmployeeByPan } = require('./helpers/db');

test.afterAll(async () => {
  await dbDisconnect();
});

test('employee setup creates employee and supports click-to-fill with clear option', async ({ page, request }) => {
  const seed = await seedCompanyAndMasters(request);
  await createPayrollRule(request, seed, 'BASIC * 0.05');

  const unique = buildUniqueEmployeeFields();
  const today = todayYmd();

  await loginAsSuperAdmin(page);
  await page.goto('/setup/employees');

  await page.locator('input[name="pan"]').fill(unique.pan);
  await page.locator('input[name="aadhar_no"]').fill(unique.aadhar_no);
  await page.locator('select[name="gender"]').selectOption('Male');
  await page.locator('input[name="dob"]').fill('1995-01-01');

  await page.locator('select[name="s_cid"]').selectOption(seed.sub.s_cmp_id);
  await page.locator('select[name="brn_id"]').selectOption(String(seed.branch.brn_id));
  await page.locator('input[name="doj"]').fill(today);
  await page.locator('input[name="payroll_start_date"]').fill(today);
  await page.locator('select[name="calculation_method"]').selectOption('Monthly');
  await page.locator('select[name="dept_id"]').selectOption(String(seed.department.dept_id));
  await page.locator('select[name="desig_id"]').selectOption(String(seed.designation.desig_id));
  await page.locator('select[name="shift_id"]').selectOption(String(seed.shift.shift_id));

  await page.locator('input[name="bank_name"]').fill('Test Bank');
  await page.locator('input[name="account_no"]').fill(unique.account_no);
  await page.locator('input[name="ifsc"]').fill('TEST0001234');
  await page.locator('input[name="mobile"]').fill(unique.mobile);
  await page.locator('input[name="emergency_contact"]').fill(unique.emergency_contact);

  await page.getByRole('button', { name: 'Add Employee' }).click();

  const salaryModalHeading = page.getByRole('heading', { name: 'Assign Salary Structure' });
  const modalVisible = await salaryModalHeading.waitFor({ state: 'visible', timeout: 5000 })
    .then(() => true)
    .catch(() => false);

  if (modalVisible) {
    await expect(page.getByText('Applicable Payroll Rules')).toBeVisible();
    await page.getByRole('button', { name: 'Skip for Now' }).click();
  }

  const employeeCard = page.locator('.employee-item', { hasText: unique.pan }).first();
  await expect(employeeCard).toBeVisible();

  // DB crosscheck: employee was persisted — PAN lookup goes directly to MySQL
  const dbEmp = await dbGetEmployeeByPan(unique.pan);
  expect(dbEmp).not.toBeNull();
  expect(dbEmp.s_cid).toBe(seed.sub.s_cmp_id);
  expect(dbEmp.gender).toBe('Male');

  await employeeCard.click();

  await expect(page.getByRole('button', { name: 'Update Employee' })).toBeVisible();
  await expect(page.getByRole('button', { name: 'Clear / New Employee' })).toBeVisible();
});
