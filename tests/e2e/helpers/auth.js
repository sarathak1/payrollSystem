const { expect } = require('@playwright/test');

async function loginAsSuperAdmin(page) {
  await page.goto('/');
  await page.getByPlaceholder('Enter username').fill('superadmin');
  await page.getByPlaceholder('Enter password').fill('admin123');
  await page.getByRole('button', { name: 'Login' }).click();
  await expect(page).toHaveURL(/\/setup\/company/);
}

module.exports = {
  loginAsSuperAdmin
};
