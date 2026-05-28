'use strict';

require('dotenv').config();
const { PrismaClient } = require('@prisma/client');

const prisma = new PrismaClient();

// ── Helpers (mirrors index.js /getNextSequence) ──────────────────────────────

async function getNextSequence(key, prefix, width = 4) {
  const setting = await prisma.appSetting.findUnique({ where: { setting_key: key } });
  const nextNum = setting ? parseInt(setting.setting_value) + 1 : 1;
  const seqValue = String(nextNum).padStart(width, '0');

  if (setting) {
    await prisma.appSetting.update({
      where: { setting_key: key },
      data: { setting_value: String(nextNum) }
    });
  } else {
    await prisma.appSetting.create({
      data: { setting_key: key, setting_value: String(nextNum), setting_scope: 'GLOBAL' }
    });
  }

  return prefix + seqValue;
}

function pad(n, width) {
  return String(n).padStart(width, '0');
}

// ── Seeders ───────────────────────────────────────────────────────────────────

async function seedGenders() {
  console.log('\n[Gender] Checking existing records...');
  const existing = await prisma.gender.findMany();
  if (existing.length > 0) {
    console.log(`  -> Already seeded (${existing.length} records). Skipping.`);
    return;
  }

  const records = [
    { gender_code: 'GEN-M', gender_name: 'Male',   is_active: true },
    { gender_code: 'GEN-F', gender_name: 'Female', is_active: true },
    { gender_code: 'GEN-O', gender_name: 'Others', is_active: true }
  ];

  await prisma.gender.createMany({ data: records });
  console.log(`  -> Seeded ${records.length} genders.`);
}

async function seedStates() {
  console.log('\n[State] Checking existing records...');
  const existing = await prisma.state.findMany();
  if (existing.length > 0) {
    console.log(`  -> Already seeded (${existing.length} records). Skipping.`);
    return;
  }

  // Ordered list per the task spec
  const stateList = [
    'Maharashtra', 'Delhi', 'Karnataka', 'Tamil Nadu', 'Gujarat',
    'Uttar Pradesh', 'West Bengal', 'Rajasthan', 'Andhra Pradesh', 'Telangana',
    'Kerala', 'Madhya Pradesh', 'Punjab', 'Haryana', 'Bihar',
    'Odisha', 'Jharkhand', 'Chhattisgarh', 'Uttarakhand', 'Himachal Pradesh',
    'Goa', 'North 24 Parganas'
  ];

  const records = stateList.map((name, idx) => ({
    state_code: `ST-${pad(idx + 1, 2)}`,
    state_name: name,
    country: 'India',
    is_active: true
  }));

  await prisma.state.createMany({ data: records });
  console.log(`  -> Seeded ${records.length} states.`);
}

async function seedSubCompanies() {
  console.log('\n[SubCompany] Checking existing records...');
  const existing = await prisma.subCompany.findMany();
  if (existing.length > 0) {
    console.log(`  -> Already has ${existing.length} SubCompany records. Skipping.`);
    return;
  }

  // We need a GroupCompany first — create a default if none exists.
  let gc = await prisma.groupCompany.findFirst();
  if (!gc) {
    gc = await prisma.groupCompany.create({
      data: { g_cid: 'GRP-001', g_company_name: 'Jainam Group' }
    });
    console.log(`  -> Created GroupCompany: ${gc.g_cid}`);
  } else {
    console.log(`  -> Using existing GroupCompany: ${gc.g_cid}`);
  }

  const subs = [
    { s_cmp_id: 'SUB-0001', g_cid: gc.g_cid, s_company_name: 'Jainam Technologies', country: 'India', address: 'Pune, Maharashtra', state: 'Maharashtra', pan: 'AABCT1234B', tan: 'PUNJ1234B', is_active: true },
    { s_cmp_id: 'SUB-0002', g_cid: gc.g_cid, s_company_name: 'Jainam Infra',        country: 'India', address: 'Mumbai, Maharashtra', state: 'Maharashtra', pan: 'AABCT1235C', tan: 'MUMTJ1234B', is_active: true },
    { s_cmp_id: 'SUB-0003', g_cid: gc.g_cid, s_company_name: 'Jainam Services',     country: 'India', address: 'Bangalore, Karnataka', state: 'Karnataka',   pan: 'AABCT1236D', tan: 'BLRJ1234B', is_active: true }
  ];

  await prisma.subCompany.createMany({ data: subs });
  console.log(`  -> Seeded ${subs.length} SubCompanies.`);
}

async function seedBranches() {
  console.log('\n[Branch] Checking existing records...');
  const existing = await prisma.branch.findMany();
  if (existing.length > 0) {
    console.log(`  -> Already has ${existing.length} Branch records. Skipping.`);
    return;
  }

  const subs = await prisma.subCompany.findMany({ where: { is_active: true } });
  if (subs.length === 0) {
    console.log('  -> No active SubCompanies found. Run seed-masters after subcompanies exist or seed them first.');
    return;
  }

  const branches = [
    { brn_id: 'BR-0001', branch_name: 'Head Office Pune',   s_cid: subs[0].s_cmp_id, is_active: true },
    { brn_id: 'BR-0002', branch_name: 'Development Center',  s_cid: subs[0].s_cmp_id, is_active: true },
    { brn_id: 'BR-0003', branch_name: 'Mumbai Branch',       s_cid: subs[1].s_cmp_id, is_active: true },
    { brn_id: 'BR-0004', branch_name: 'Bangalore Office',    s_cid: subs[2].s_cmp_id, is_active: true },
    { brn_id: 'BR-0005', branch_name: 'Delhi NCR Branch',   s_cid: subs[2].s_cmp_id, is_active: true }
  ];

  await prisma.branch.createMany({ data: branches });
  console.log(`  -> Seeded ${branches.length} Branches.`);
}

async function seedDepartments() {
  console.log('\n[Department] Checking existing records...');
  const existing = await prisma.department.findMany();
  if (existing.length > 0) {
    console.log(`  -> Already has ${existing.length} Department records. Skipping.`);
    return;
  }

  const depts = [
    { dept_id: 'DEPT-01', dept_code: 'DEPT-01', dept_name: 'Human Resources',   is_active: true },
    { dept_id: 'DEPT-02', dept_code: 'DEPT-02', dept_name: 'Engineering',         is_active: true },
    { dept_id: 'DEPT-03', dept_code: 'DEPT-03', dept_name: 'Finance & Accounts', is_active: true },
    { dept_id: 'DEPT-04', dept_code: 'DEPT-04', dept_name: 'Sales & Marketing',  is_active: true },
    { dept_id: 'DEPT-05', dept_code: 'DEPT-05', dept_name: 'Administration',      is_active: true },
    { dept_id: 'DEPT-06', dept_code: 'DEPT-06', dept_name: 'Operations',         is_active: true }
  ];

  await prisma.department.createMany({ data: depts });
  console.log(`  -> Seeded ${depts.length} Departments.`);
}

async function seedDesignations() {
  console.log('\n[Designation] Checking existing records...');
  const existing = await prisma.designation.findMany();
  if (existing.length > 0) {
    console.log(`  -> Already has ${existing.length} Designation records. Skipping.`);
    return;
  }

  const depts = await prisma.department.findMany({ where: { is_active: true } });
  if (depts.length === 0) {
    console.log('  -> No active Departments found. Seed departments first.');
    return;
  }

  const designations = [
    { desig_id: 'DESG-01', desig_code: 'DESG-01', desig_name: 'Software Engineer',   dept_id: depts[1]?.dept_id ?? 'DEPT-02', is_active: true },
    { desig_id: 'DESG-02', desig_code: 'DESG-02', desig_name: 'Senior Engineer',       dept_id: depts[1]?.dept_id ?? 'DEPT-02', is_active: true },
    { desig_id: 'DESG-03', desig_code: 'DESG-03', desig_name: 'Tech Lead',            dept_id: depts[1]?.dept_id ?? 'DEPT-02', is_active: true },
    { desig_id: 'DESG-04', desig_code: 'DESG-04', desig_name: 'HR Manager',           dept_id: depts[0]?.dept_id ?? 'DEPT-01', is_active: true },
    { desig_id: 'DESG-05', desig_code: 'DESG-05', desig_name: 'Accountant',           dept_id: depts[2]?.dept_id ?? 'DEPT-03', is_active: true },
    { desig_id: 'DESG-06', desig_code: 'DESG-06', desig_name: 'Sales Executive',     dept_id: depts[3]?.dept_id ?? 'DEPT-04', is_active: true },
    { desig_id: 'DESG-07', desig_code: 'DESG-07', desig_name: 'Admin Officer',       dept_id: depts[4]?.dept_id ?? 'DEPT-05', is_active: true },
    { desig_id: 'DESG-08', desig_code: 'DESG-08', desig_name: 'Operations Manager',   dept_id: depts[5]?.dept_id ?? 'DEPT-06', is_active: true }
  ];

  await prisma.designation.createMany({ data: designations });
  console.log(`  -> Seeded ${designations.length} Designations.`);
}

async function seedShiftTimings() {
  console.log('\n[ShiftTiming] Checking existing records...');
  const existing = await prisma.shiftTiming.findMany();
  if (existing.length > 0) {
    console.log(`  -> Already has ${existing.length} ShiftTiming records. Skipping.`);
    return;
  }

  // MySQL TIME columns accept Date objects; we use today's date as base.
  const baseDate = new Date().toISOString().split('T')[0];

  const shifts = [
    {
      shift_id: 'SHFT-01', shift_code: 'SHFT-01',
      shift_name: 'General Shift',
      start_time: new Date(`${baseDate}T09:00:00.000Z`),
      end_time:   new Date(`${baseDate}T18:00:00.000Z`),
      min_hrs_half_day: 4.0,
      min_hrs_full_day: 8.0,
      late_allowed_minutes: 15,
      is_active: true
    },
    {
      shift_id: 'SHFT-02', shift_code: 'SHFT-02',
      shift_name: 'Morning Shift',
      start_time: new Date(`${baseDate}T06:00:00.000Z`),
      end_time:   new Date(`${baseDate}T14:00:00.000Z`),
      min_hrs_half_day: 3.5,
      min_hrs_full_day: 8.0,
      late_allowed_minutes: 10,
      is_active: true
    },
    {
      shift_id: 'SHFT-03', shift_code: 'SHFT-03',
      shift_name: 'Night Shift',
      start_time: new Date(`${baseDate}T22:00:00.000Z`),
      end_time:   new Date(`${baseDate}T06:00:00.000Z`),
      min_hrs_half_day: 4.0,
      min_hrs_full_day: 8.0,
      late_allowed_minutes: 0,
      is_active: true
    },
    {
      shift_id: 'SHFT-04', shift_code: 'SHFT-04',
      shift_name: 'Part-Time',
      start_time: new Date(`${baseDate}T09:00:00.000Z`),
      end_time:   new Date(`${baseDate}T13:00:00.000Z`),
      min_hrs_half_day: 2.0,
      min_hrs_full_day: 4.0,
      late_allowed_minutes: 0,
      is_active: true
    }
  ];

  await prisma.shiftTiming.createMany({ data: shifts });
  console.log(`  -> Seeded ${shifts.length} ShiftTimings.`);
}

// ── Main ─────────────────────────────────────────────────────────────────────

async function main() {
  console.log('╔══════════════════════════════════════════════╗');
  console.log('║        Jainam — Master Data Seeder           ║');
  console.log('╚══════════════════════════════════════════════╝');

  try {
    await seedGenders();
    await seedStates();
    await seedSubCompanies();
    await seedBranches();
    await seedDepartments();
    await seedDesignations();
    await seedShiftTimings();

    console.log('\n══════════════════════════════════════════════');
    console.log(' All seeders completed successfully.');
    console.log('══════════════════════════════════════════════\n');
  } catch (err) {
    console.error('\n[ERROR] Seeder failed:', err.message);
    process.exit(1);
  } finally {
    await prisma.$disconnect();
  }
}

main();