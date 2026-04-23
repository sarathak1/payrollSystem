const { test, expect } = require('@playwright/test');
const { loginAsSuperAdmin } = require('./helpers/auth');

test('wizard step click and sidebar navigation work', async ({ page }) => {
  await loginAsSuperAdmin(page);

  await page.locator('.wizard-progress .progress-step').filter({ hasText: 'Dashboard' }).click();
  await expect(page).toHaveURL(/\/dashboard/);
  await expect(page.getByRole('heading', { name: 'Dashboard' })).toBeVisible();

  const checks = [
    { menu: 'Employees', heading: 'Employee Management' },
    { menu: 'Attendance', heading: 'Attendance Management' },
    { menu: 'Payroll', heading: 'Payroll Management' },
    { menu: 'Settings', heading: 'Settings & Masters' },
    { menu: 'Dashboard', heading: 'Dashboard' }
  ];

  for (const check of checks) {
    await page.getByRole('button', { name: check.menu }).click();
    await expect(page.getByRole('heading', { name: check.heading })).toBeVisible();
  }
});
