const { test, expect } = require('@playwright/test');
const { loginAsSuperAdmin } = require('./helpers/auth');
const { nowToken } = require('./helpers/data');

test('masters setup creates department, designation, shift and pay head', async ({ page }) => {
  await loginAsSuperAdmin(page);
  await page.goto('/setup/masters');

  const token = nowToken();
  const deptName = `PW Dept ${token.slice(-4)}`;

  const deptSection = page.locator('.setup-section').nth(0);
  await deptSection.getByPlaceholder('Department Name').fill(deptName);
  await deptSection.getByRole('button', { name: 'Add Department' }).click();
  await expect(deptSection).toContainText(deptName);

  const desigSection = page.locator('.setup-section').nth(1);
  const desigName = `PW Desig ${token.slice(-4)}`;
  await desigSection.getByPlaceholder('Designation Name').fill(desigName);
  await desigSection.locator('select').selectOption({ label: deptName });
  await desigSection.getByRole('button', { name: 'Add Designation' }).click();
  await expect(desigSection).toContainText(desigName);

  const shiftSection = page.locator('.setup-section').nth(2);
  await shiftSection.getByPlaceholder('Shift Name').fill(`PW Shift ${token.slice(-4)}`);
  await shiftSection.locator('input[type="time"]').nth(0).fill('09:00');
  await shiftSection.locator('input[type="time"]').nth(1).fill('18:00');
  await shiftSection.getByPlaceholder('Min Hrs Half Day').fill('4');
  await shiftSection.getByPlaceholder('Min Hrs Full Day').fill('8');
  await shiftSection.getByRole('button', { name: 'Add Shift' }).click();
  await expect(shiftSection).toContainText('PW Shift');

  const payHeadSection = page.locator('.setup-section').nth(3);
  await payHeadSection.getByPlaceholder('Pay Head Name').fill(`PW Head ${token.slice(-4)}`);
  await payHeadSection.locator('select').selectOption('Earning');
  await payHeadSection.getByRole('button', { name: 'Add Pay Head' }).click();
  await expect(payHeadSection).toContainText('PW Head');

  await page.getByRole('button', { name: 'Next: Employee Setup →' }).click();
  await expect(page).toHaveURL(/\/setup\/employees/);
});
