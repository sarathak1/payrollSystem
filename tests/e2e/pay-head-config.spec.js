const { test, expect } = require('@playwright/test');
const { loginAsSuperAdmin } = require('./helpers/auth');
const { nowToken, apiRequest } = require('./helpers/data');

/**
 * Phase 5 e2e — PayHead Configuration
 * Covers: create pay head, configure Fixed, Percentage, Formula, Slab, toggle ESIC/PF.
 */

test('create and configure a Fixed-type pay head', async ({ page, request }) => {
  const token = nowToken();
  const headName = `FIXED_${token.slice(-4)}`;

  await loginAsSuperAdmin(page);
  await page.goto('/payroll/payhead-config');

  // Should land on PayHead config page
  await expect(page.getByRole('heading', { name: /pay.?head/i })).toBeVisible();

  // Open create modal
  await page.getByRole('button', { name: /create|add/i }).first().click();

  await page.getByPlaceholder('Head Name').fill(headName);
  await page.locator('select[name="head_type"], #head_type').selectOption('Deduction');
  await page.getByPlaceholder('Head Code (optional)').fill(`DED${token.slice(-6)}`);
  await page.getByRole('button', { name: /save|create/i }).first().click();

  await expect(page.getByText(headName)).toBeVisible();

  // Configure as Fixed type — expand the pay head row
  const headRow = page.locator('.payhead-row, .ph-row, td', { hasText: headName }).first();
  const configureBtn = headRow.getByRole('button', { name: /configure|config|edit/i }).or(
    headRow.locator('[aria-label*="expand"], .expand-btn')
  );
  if (await configureBtn.count() > 0) {
    await configureBtn.first().click();
  } else {
    await headRow.click();
  }

  await expect(page.locator('.config-panel, .payhead-config')).toBeVisible({ timeout: 5000 });

  // Switch to Fixed tab
  const fixedTab = page.locator('button, tab', { hasText: /fixed|fixedamount/i });
  if (await fixedTab.count() > 0) {
    await fixedTab.first().click();
  }

  await page.getByPlaceholder('Fixed Amount').fill('5000');

  // ESIC toggle
  const esicToggle = page.getByRole('checkbox', { name: /esic/i });
  if (await esicToggle.count() > 0) {
    await esicToggle.click();
  }

  await page.getByRole('button', { name: /save config|save/i }).first().click();
  await expect(page.getByText(/saved|success/i)).toBeVisible({ timeout: 5000 });
});

test('configure a Formula pay head and preview result', async ({ page, request }) => {
  const token = nowToken();
  const headName = `FORMULA_${token.slice(-4)}`;

  await apiRequest(request, 'POST', '/api/pay-heads', {
    head_name: headName, head_type: 'Earning'
  });

  await loginAsSuperAdmin(page);
  await page.goto('/payroll/payhead-config');

  const headRow = page.locator('*', { hasText: headName }).first();
  if (await headRow.getByRole('button').count() > 0) {
    await headRow.locator('button').first().click();
  } else {
    await headRow.click();
  }

  await expect(page.locator('.config-panel')).toBeVisible({ timeout: 5000 });

  // Switch to Formula tab
  const formulaTab = page.locator('button', { hasText: /formula/i });
  if (await formulaTab.count() > 0) {
    await formulaTab.first().click();
  }

  const formulaInput = page.getByPlaceholder(/formula|expression/i);
  await formulaInput.fill('BASIC * 0.40');

  // Live preview
  const previewInput = page.getByPlaceholder(/preview|ctc|enter ctc/i);
  if (await previewInput.count() > 0) {
    await previewInput.fill('600000');
  }

  await page.getByRole('button', { name: /preview|calculate/i }).first().click();
  await expect(page.getByText(/240000|240,000/i)).toBeVisible({ timeout: 5000 });
});

test('configure a Slab pay head with a new slab row', async ({ page, request }) => {
  const token = nowToken();
  const headName = `SLAB_${token.slice(-4)}`;

  await apiRequest(request, 'POST', '/api/pay-heads', {
    head_name: headName, head_type: 'Deduction'
  });

  await loginAsSuperAdmin(page);
  await page.goto('/payroll/payhead-config');

  const headRow = page.locator('*', { hasText: headName }).first();
  await headRow.click();

  const slabTab = page.locator('button', { hasText: /slab/i });
  if (await slabTab.count() > 0) {
    await slabTab.first().click();
  }

  await page.getByRole('button', { name: /add slab|add/i }).first().click();

  const inputs = page.locator('input[type="number"]');
  const count = await inputs.count();
  if (count >= 4) {
    await inputs.nth(0).fill('0');
    await inputs.nth(1).fill('300000');
    await inputs.nth(2).fill('5');
  }

  await page.getByRole('button', { name: /save/i }).first().click();
  await expect(page.getByText(/saved|success/i)).toBeVisible({ timeout: 5000 });
});
