const { test, expect } = require('@playwright/test');
const { loginAsSuperAdmin } = require('./helpers/auth');
const {
  seedCompanyAndMasters,
  createEmployee,
  createSalaryStructure,
  createPayrollRule
} = require('./helpers/data');

test('employee salary edit modal shows applicable payroll rules', async ({ page, request }) => {
  const seed = await seedCompanyAndMasters(request);
  const employee = await createEmployee(request, seed);
  await createSalaryStructure(request, employee, seed);
  await createPayrollRule(request, seed, 'BASIC * 0.05');

  await loginAsSuperAdmin(page);
  await page.goto('/employees');

  const row = page.locator('table.data-table tbody tr', { hasText: employee.emp_id }).first();
  await expect(row).toBeVisible();
  await row.locator('button[title="Edit Salary"]').click();

  await expect(page.getByRole('heading', { name: 'Edit Salary Structure' })).toBeVisible();
  await expect(page.getByText('Applicable Payroll Rules')).toBeVisible();
});
