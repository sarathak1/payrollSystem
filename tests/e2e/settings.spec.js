const { test, expect } = require('@playwright/test');
const { loginAsSuperAdmin } = require('./helpers/auth');
const { seedCompanyAndMasters, nowToken } = require('./helpers/data');

test('settings tabs allow creating leave type, holiday and payroll rule', async ({ page, request }) => {
  const seed = await seedCompanyAndMasters(request);
  const token = nowToken();

  await loginAsSuperAdmin(page);
  await page.goto('/settings');

  await page.getByRole('button', { name: /Leave Types/ }).click();
  await page.getByPlaceholder('Leave Name').fill(`PW Leave ${token.slice(-4)}`);
  await page.getByPlaceholder('Code').fill(`LV${token.slice(-4)}`);
  await page.locator('.settings-section .inline-form select').nth(0).selectOption(seed.sub.s_cmp_id);
  await page.getByPlaceholder('Yearly Limit').fill('15');
  await page.locator('label.checkbox-inline', { hasText: 'Paid' }).locator('input').check();
  await page.getByRole('button', { name: /Add Leave Type/ }).click();
  await expect(page.locator('.settings-section')).toContainText(`PW Leave ${token.slice(-4)}`);

  await page.getByRole('button', { name: /Holidays/ }).click();
  await page.locator('.settings-section input[type="date"]').first().fill('2026-12-25');
  await page.getByPlaceholder('Holiday Name').fill(`PW Holiday ${token.slice(-4)}`);
  await page.locator('.settings-section .inline-form select').first().selectOption(seed.group.g_cid);
  await page.getByRole('button', { name: /Add Holiday/ }).click();
  await expect(page.locator('.settings-section')).toContainText(`PW Holiday ${token.slice(-4)}`);

  await page.getByRole('button', { name: /Payroll Rules/ }).click();
  await page.getByPlaceholder('Rule Name').fill(`PW Rule ${token.slice(-4)}`);
  await page.locator('.settings-section .inline-form select').nth(0).selectOption(seed.sub.s_cmp_id);
  await page.locator('.settings-section .inline-form select').nth(1).selectOption(String(seed.payHeadRuleTarget.pay_id));
  await page.getByPlaceholder('e.g. BASIC * 0.12').fill('BASIC * 0.08');
  await page.getByRole('button', { name: /Add Rule/ }).click();
  await expect(page.locator('.settings-section')).toContainText(`PW Rule ${token.slice(-4)}`);
});
