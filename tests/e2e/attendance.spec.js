const { test, expect } = require('@playwright/test');
const { loginAsSuperAdmin } = require('./helpers/auth');
const { seedCompanyAndMasters, createEmployee, todayYmd } = require('./helpers/data');

test('attendance marking works and duplicate marking is handled gracefully', async ({ page, request }) => {
  const seed = await seedCompanyAndMasters(request);
  const employee = await createEmployee(request, seed);
  const today = todayYmd();

  await loginAsSuperAdmin(page);
  await page.goto('/attendance');

  const form = page.locator('.attendance-form');
  await form.locator('select').nth(0).selectOption(employee.emp_id);
  await form.locator('input[type="date"]').fill(today);
  await form.locator('select').nth(1).selectOption('Present');
  await form.getByRole('button', { name: 'Mark Attendance' }).click();

  await expect(page.locator('.toast-message', { hasText: 'Attendance marked successfully' })).toBeVisible();
  await expect(page.locator('.attendance-table tbody tr', { hasText: employee.emp_id }).first()).toBeVisible();

  await form.locator('select').nth(0).selectOption(employee.emp_id);
  await form.locator('input[type="date"]').fill(today);
  await form.locator('select').nth(1).selectOption('Present');
  await form.getByRole('button', { name: 'Mark Attendance' }).click();

  await expect(page.locator('.toast-message', { hasText: 'Attendance already marked for this employee on this date' })).toBeVisible();
});
