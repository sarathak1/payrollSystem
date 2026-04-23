// Comprehensive payroll rules + attendance verification.
// Validates exact numeric outputs — not just that the UI renders something.
//
// Salary structure seeded by helpers/data.js:
//   BASIC = 30000 (Earning, fixed)
//   HRA   = 12000 (Earning, fixed)
//   PF    = 12%   (Deduction, % of gross_earnings before rules)

const { test, expect } = require('@playwright/test');
const {
  seedCompanyAndMasters,
  createEmployee,
  createSalaryStructure,
  createPayrollRule,
  createAttendance,
  apiRequest,
  todayYmd
} = require('./helpers/data');
const { dbDisconnect, dbGetPayroll } = require('./helpers/db');

test.afterAll(async () => {
  await dbDisconnect();
});

// ── Test 1: Monthly method – rules numeric check + conditional rule skip ────

test('Monthly method: rule amount is BASIC*0.05 and conditional rule is skipped for wrong gender', async ({ request }) => {
  const seed = await seedCompanyAndMasters(request);
  // Male employee, Monthly method
  const employee = await createEmployee(request, seed, {
    gender: 'Male',
    calculation_method: 'Monthly'
  });
  await createSalaryStructure(request, employee, seed);

  // Rule 1: always applies — BASIC * 0.05
  const rule1 = await createPayrollRule(request, seed, 'BASIC * 0.05', {
    rule_name: `BONUS_${seed.token.slice(-6)}`
  });

  // Rule 2: condition GENDER == 'Female' — must be skipped for Male employee
  const rule2 = await createPayrollRule(request, seed, 'BASIC * 0.10', {
    rule_name: `FEMALE_ALLOW_${seed.token.slice(-6)}`,
    condition_expression: "GENDER == 'Female'"
  });

  const today = todayYmd();
  await createAttendance(request, employee.emp_id, today, 'Present');

  const month = parseInt(today.slice(5, 7));
  const year = parseInt(today.slice(0, 4));

  const payroll = await apiRequest(request, 'POST', '/api/payroll/calculate', {
    emp_id: employee.emp_id, month, year
  });

  // Monthly method: full salary regardless of 1 present day
  expect(Number(payroll.basic_earned)).toBe(30000);
  expect(Number(payroll.hra_earned)).toBe(12000);
  expect(payroll.days_present).toBe(1);

  // Rule 1 breakdown: BASIC * 0.05 = 30000 * 0.05 = 1500
  const rb1 = payroll.rules_breakdown.find(r => r.rule_name === rule1.rule_name);
  expect(rb1).toBeDefined();
  expect(rb1.condition_met).toBe(true);
  expect(Number(rb1.amount)).toBeCloseTo(1500, 2);

  // Rule 2 breakdown: condition GENDER=='Female' is false for Male → skipped
  const rb2 = payroll.rules_breakdown.find(r => r.rule_name === rule2.rule_name);
  expect(rb2).toBeDefined();
  expect(rb2.condition_met).toBe(false);
  expect(Number(rb2.amount)).toBe(0);

  // Gross = basic(30000) + hra(12000) + other_earnings(1500 from rule1) = 43500
  expect(Number(payroll.gross_earnings)).toBeCloseTo(43500, 2);

  // PF = gross_BEFORE_rules * 12% = 42000 * 0.12 = 5040
  expect(Number(payroll.pf_deduction)).toBeCloseTo(5040, 2);

  // Net = 43500 - 5040 = 38460
  expect(Number(payroll.net_payable)).toBeCloseTo(38460, 2);

  // ── DB crosscheck ──────────────────────────────────────────────────────────
  const db = await dbGetPayroll(employee.emp_id, month, year);
  expect(db).not.toBeNull();
  expect(db.status).toBe('Draft');
  expect(Number(db.basic_earned)).toBeCloseTo(30000, 2);
  expect(Number(db.hra_earned)).toBeCloseTo(12000, 2);
  // Rule 1 contribution (1500) is merged into other_earnings in the DB row
  expect(Number(db.other_earnings)).toBeCloseTo(1500, 2);
  expect(Number(db.gross_earnings)).toBeCloseTo(43500, 2);
  expect(Number(db.pf_deduction)).toBeCloseTo(5040, 2);
  expect(Number(db.net_payable)).toBeCloseTo(38460, 2);
});

// ── Test 2: Daily method – attendance drives proration ──────────────────────

test('Daily method: earnings are prorated by days_present from attendance', async ({ request }) => {
  const seed = await seedCompanyAndMasters(request);
  // Male employee, Daily method
  const employee = await createEmployee(request, seed, {
    gender: 'Male',
    calculation_method: 'Daily'
  });
  await createSalaryStructure(request, employee, seed);

  // Simple always-on rule: BASIC * 0.05
  await createPayrollRule(request, seed, 'BASIC * 0.05');

  const today = todayYmd();
  const month = parseInt(today.slice(5, 7));
  const year = parseInt(today.slice(0, 4));
  const daysInMonth = new Date(year, month, 0).getDate();

  // Only 1 Present day seeded
  await createAttendance(request, employee.emp_id, today, 'Present');

  const payroll = await apiRequest(request, 'POST', '/api/payroll/calculate', {
    emp_id: employee.emp_id, month, year
  });

  expect(payroll.days_present).toBe(1);

  // Daily proration: amount / daysInMonth * payableDays(=1)
  const expectedBasic = 30000 / daysInMonth;
  const expectedHra = 12000 / daysInMonth;
  const expectedGrossBeforeRules = expectedBasic + expectedHra;

  expect(Number(payroll.basic_earned)).toBeCloseTo(expectedBasic, 2);
  expect(Number(payroll.hra_earned)).toBeCloseTo(expectedHra, 2);

  // PF computed on gross BEFORE rules = expectedGrossBeforeRules * 12%
  const expectedPf = expectedGrossBeforeRules * 0.12;
  expect(Number(payroll.pf_deduction)).toBeCloseTo(expectedPf, 2);

  // Rule: BASIC * 0.05 — BASIC var = basic_earned (already prorated)
  const expectedRuleAmount = expectedBasic * 0.05;
  const rb = payroll.rules_breakdown[0];
  expect(rb.condition_met).toBe(true);
  expect(Number(rb.amount)).toBeCloseTo(expectedRuleAmount, 2);

  // Gross = basic + hra + ruleAmount
  const expectedGross = expectedGrossBeforeRules + expectedRuleAmount;
  expect(Number(payroll.gross_earnings)).toBeCloseTo(expectedGross, 2);

  // Net = gross - PF
  expect(Number(payroll.net_payable)).toBeCloseTo(expectedGross - expectedPf, 2);

  // ── DB crosscheck ──────────────────────────────────────────────────────────
  const db = await dbGetPayroll(employee.emp_id, month, year);
  expect(db).not.toBeNull();
  expect(Number(db.days_present)).toBe(1);
  expect(Number(db.basic_earned)).toBeCloseTo(expectedBasic, 2);
  expect(Number(db.gross_earnings)).toBeCloseTo(expectedGross, 2);
  expect(Number(db.net_payable)).toBeCloseTo(expectedGross - expectedPf, 2);
});

// ── Test 3: Conditional rule — GENDER == 'Female' applies for Female employee ─

test('Conditional rule applies when gender condition is met', async ({ request }) => {
  const seed = await seedCompanyAndMasters(request);
  // Female employee
  const employee = await createEmployee(request, seed, {
    gender: 'Female',
    calculation_method: 'Monthly'
  });
  await createSalaryStructure(request, employee, seed);

  const femaleRule = await createPayrollRule(request, seed, 'BASIC * 0.08', {
    rule_name: `F_BONUS_${seed.token.slice(-6)}`,
    condition_expression: "GENDER == 'Female'"
  });

  const today = todayYmd();
  await createAttendance(request, employee.emp_id, today, 'Present');

  const month = parseInt(today.slice(5, 7));
  const year = parseInt(today.slice(0, 4));

  const payroll = await apiRequest(request, 'POST', '/api/payroll/calculate', {
    emp_id: employee.emp_id, month, year
  });

  const rb = payroll.rules_breakdown.find(r => r.rule_name === femaleRule.rule_name);
  expect(rb).toBeDefined();
  // Condition must be met for Female employee
  expect(rb.condition_met).toBe(true);
  // BASIC * 0.08 = 30000 * 0.08 = 2400
  expect(Number(rb.amount)).toBeCloseTo(2400, 2);

  // Gross = 30000 + 12000 + 2400 = 44400
  expect(Number(payroll.gross_earnings)).toBeCloseTo(44400, 2);

  // DB crosscheck
  const db = await dbGetPayroll(employee.emp_id, month, year);
  expect(Number(db.other_earnings)).toBeCloseTo(2400, 2);
  expect(Number(db.gross_earnings)).toBeCloseTo(44400, 2);
});
