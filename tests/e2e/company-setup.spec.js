const { test, expect } = require('@playwright/test');
const { loginAsSuperAdmin } = require('./helpers/auth');
const { nowToken } = require('./helpers/data');
const { dbDisconnect, dbGetGroupCompany, dbGetSubCompany } = require('./helpers/db');

test.afterAll(async () => {
  await dbDisconnect();
});

test('company setup creates group, sub-company and branch', async ({ page }) => {
  await loginAsSuperAdmin(page);

  const token = nowToken();
  const gCid = `G${token.slice(-8)}`;
  const sCid = `S${token.slice(-9)}`;

  const groupSection = page.locator('.setup-section').nth(0);
  await groupSection.getByPlaceholder('Group CID').fill(gCid);
  await groupSection.getByPlaceholder('Company Name').fill(`PW Group ${token.slice(-4)}`);
  await groupSection.getByRole('button', { name: 'Add Group Company' }).click();
  await expect(groupSection).toContainText(gCid);

  const subSection = page.locator('.setup-section').nth(1);
  await subSection.getByPlaceholder('Sub CID').fill(sCid);
  await subSection.locator('select').selectOption(gCid);
  await subSection.getByPlaceholder('Sub Company Name').fill(`PW Sub ${token.slice(-4)}`);
  await subSection.getByPlaceholder('Country').fill('India');
  await subSection.getByPlaceholder('Address').fill('Playwright Address');
  await subSection.getByPlaceholder('State').fill('Gujarat');
  await subSection.getByPlaceholder('PAN', { exact: true }).fill(`SUBP${token.slice(-5)}X`);
  await subSection.getByPlaceholder('TAN').fill(`TAN${token.slice(-6)}`);
  await subSection.getByRole('button', { name: 'Add Sub Company' }).click();
  await expect(subSection).toContainText(sCid);

  // DB crosscheck: both records actually exist in the database
  const dbGroup = await dbGetGroupCompany(gCid);
  expect(dbGroup).not.toBeNull();
  expect(dbGroup.g_cid).toBe(gCid);

  const dbSub = await dbGetSubCompany(sCid);
  expect(dbSub).not.toBeNull();
  expect(dbSub.s_cmp_id).toBe(sCid);
  expect(dbSub.g_cid).toBe(gCid);

  const branchSection = page.locator('.setup-section').nth(2);
  await branchSection.getByPlaceholder('Branch Name').fill(`PW Branch ${token.slice(-4)}`);
  await branchSection.locator('select').selectOption(sCid);
  await branchSection.getByRole('button', { name: 'Add Branch' }).click();
  await expect(branchSection).toContainText('PW Branch');

  await page.getByRole('button', { name: 'Next: Masters Setup →' }).click();
  await expect(page).toHaveURL(/\/setup\/masters/);
});
