const { test, expect } = require('@playwright/test');
const { loginAsSuperAdmin } = require('./helpers/auth');
const { nowToken, apiRequest } = require('./helpers/data');

/**
 * Phase 5 e2e — Payroll Method Setup
 * Covers: create method, WEF validation, pay head assignment, lock/unlock, edit.
 */

test('create method, assign pay heads, lock, then unlock', async ({ page, request }) => {
  const token = nowToken();
  const methodName = `PW Method ${token.slice(-4)}`;

  // Seed two pay heads via API for assignment
  const [payHead1, payHead2] = await Promise.all([
    apiRequest(request, 'POST', '/api/pay-heads', {
      head_name: `BASIC_${token.slice(-4)}`, head_type: 'Earning'
    }),
    apiRequest(request, 'POST', '/api/pay-heads', {
      head_name: `HRA_${token.slice(-4)}`, head_type: 'Earning'
    })
  ]);

  await loginAsSuperAdmin(page);
  await page.goto('/payroll/method-setup');

  // ── Create method ──────────────────────────────────────────────────────────
  await page.getByRole('button', { name: 'Create Method' }).click();

  const tomorrow = new Date();
  tomorrow.setDate(tomorrow.getDate() + 1);
  const wefDate = tomorrow.toISOString().split('T')[0];

  await page.getByPlaceholder('Method Name').fill(methodName);
  await page.locator('select[name="method_type"], #method_type').selectOption('Fixed');
  await page.getByPlaceholder('YYYY-MM-DD').fill(wefDate);
  await page.getByRole('button', { name: 'Save Method' }).click();

  await expect(page.getByText(methodName)).toBeVisible();
  await expect(page.getByText('Fixed')).toBeVisible();

  // ── Assign pay heads ──────────────────────────────────────────────────────
  const methodRow = page.locator('.method-row, .method-card, tr', { hasText: methodName }).first();

  const assignBtn = methodRow.getByRole('button', { name: /assign|Assign/i }).or(
    page.locator('.method-row', { hasText: methodName }).getByTitle(/assign|Configure/i)
  );
  await assignBtn.first().click();

  await expect(page.locator('.assign-panel, .pay-head-assign-panel')).toBeVisible();

  // Add both pay heads
  const addButtons = page.locator('button', { hasText: /add|ALLOW/i });
  const count = await addButtons.count();
  for (let i = 0; i < Math.min(count, 2); i++) {
    await page.locator('button', { hasText: /add/i }).first().click();
  }

  await page.getByRole('button', { name: /save order|Save/i }).click();
  await expect(page.getByText(/saved|saved/i)).toBeVisible({ timeout: 5000 });

  // ── Lock ───────────────────────────────────────────────────────────────────
  const lockBtn = methodRow.getByRole('button', { name: /lock|Lock/i }).first();
  await lockBtn.click();
  await expect(methodRow).toContainText(/locked|Locked/i, { timeout: 5000 });

  // ── Unlock ─────────────────────────────────────────────────────────────────
  const unlockBtn = methodRow.getByRole('button', { name: /unlock|Unlock/i }).first();
  await unlockBtn.click();
  await expect(methodRow).toContainText(/unlocked|Unlocked/i, { timeout: 5000 });
});

test('WEF date validation — past date rejected', async ({ page }) => {
  await loginAsSuperAdmin(page);
  await page.goto('/payroll/method-setup');

  await page.getByRole('button', { name: 'Create Method' }).click();
  await page.getByPlaceholder('Method Name').fill('PW Bad Date Method');
  await page.locator('select[name="method_type"], #method_type').selectOption('Fixed');
  await page.getByPlaceholder('YYYY-MM-DD').fill('2020-01-01');
  await page.getByRole('button', { name: 'Save Method' }).click();

  await expect(page.getByText(/today or in the future|past|WEF/i)).toBeVisible();
});

test('locked method blocks edit and delete', async ({ page, request }) => {
  const token = nowToken();
  const methodName = `PW Locked ${token.slice(-4)}`;

  // Create via API to avoid WEF date hassle
  const method = await apiRequest(request, 'POST', '/api/payroll-methods', {
    method_name: methodName,
    method_type: 'Fixed',
    wef_date: new Date().toISOString().split('T')[0],
    is_active: true
  });

  // Lock via API
  await apiRequest(request, 'PUT', `/api/payroll-methods/${method.method_id}/lock`);

  await loginAsSuperAdmin(page);
  await page.goto('/payroll/method-setup');

  const methodRow = page.locator('*', { hasText: methodName }).first();

  // Edit button should be absent or disabled
  const editBtn = methodRow.getByRole('button', { name: /edit|Edit/i });
  if (await editBtn.count() > 0) {
    await editBtn.first().click();
    await expect(page.locator('.modal, .dialog, [role="dialog"]')).not.toBeVisible({ timeout: 3000 });
  }

  // Delete button should be absent or do nothing
  const deleteBtn = methodRow.getByRole('button', { name: /delete|Delete/i });
  if (await deleteBtn.count() > 0) {
    await deleteBtn.first().click();
    const confirmOk = page.getByRole('button', { name: /confirm|yes|delete/i });
    if (await confirmOk.count() > 0) {
      await confirmOk.first().click();
    }
    // Method should still exist
    await expect(page.getByText(methodName)).toBeVisible();
  }
});
