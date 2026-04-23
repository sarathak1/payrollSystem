const { test, expect } = require('@playwright/test');
const { loginAsSuperAdmin } = require('./helpers/auth');
const { seedCompanyAndMasters } = require('./helpers/data');

test('dashboard branch selection auto-fills sub-company and group filters', async ({ page, request }) => {
  const seed = await seedCompanyAndMasters(request);

  await loginAsSuperAdmin(page);
  await page.locator('.wizard-progress .progress-step').filter({ hasText: 'Dashboard' }).click();
  await expect(page).toHaveURL(/\/dashboard/);

  const filters = page.locator('.filters-row select');
  await filters.nth(2).selectOption(String(seed.branch.brn_id));

  await expect(filters.nth(1)).toHaveValue(seed.sub.s_cmp_id);
  await expect(filters.nth(0)).toHaveValue(seed.group.g_cid);
});
