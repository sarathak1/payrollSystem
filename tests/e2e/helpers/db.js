// Direct Prisma DB helpers for test assertions.
// These run in the Node.js test process — not in the browser.
// They give us ground-truth DB reads to cross-check API and UI results.

require('dotenv').config({ path: require('path').join(__dirname, '../../../.env') });

const { PrismaClient } = require('@prisma/client');

let _prisma = null;

function prismaClient() {
  if (!_prisma) {
    _prisma = new PrismaClient();
  }
  return _prisma;
}

async function dbDisconnect() {
  if (_prisma) {
    await _prisma.$disconnect();
    _prisma = null;
  }
}

// ── Employee ────────────────────────────────────────────────────────────────

async function dbGetEmployee(emp_id) {
  return prismaClient().employee.findUnique({ where: { emp_id } });
}

async function dbGetEmployeeByPan(pan) {
  return prismaClient().employee.findUnique({ where: { pan } });
}

// ── Payroll Methods ─────────────────────────────────────────────────────────

async function dbGetPayrollMethods(emp_id) {
  return prismaClient().employeePayrollMethod.findMany({
    where: { emp_id },
    orderBy: { effective_from: 'asc' }
  });
}

// ── Payroll ─────────────────────────────────────────────────────────────────

async function dbGetPayroll(emp_id, month, year) {
  return prismaClient().payroll.findUnique({
    where: { emp_id_month_year: { emp_id, month, year } }
  });
}

// ── Company Structure ────────────────────────────────────────────────────────

async function dbGetGroupCompany(g_cid) {
  return prismaClient().groupCompany.findUnique({ where: { g_cid } });
}

async function dbGetSubCompany(s_cmp_id) {
  return prismaClient().subCompany.findUnique({ where: { s_cmp_id } });
}

async function dbGetBranch(brn_id) {
  return prismaClient().branch.findUnique({ where: { brn_id } });
}

module.exports = {
  dbDisconnect,
  dbGetEmployee,
  dbGetEmployeeByPan,
  dbGetPayrollMethods,
  dbGetPayroll,
  dbGetGroupCompany,
  dbGetSubCompany,
  dbGetBranch
};
