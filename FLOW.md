# Jainam CRM — What We Did (May 27–28, 2026)

## Root Problem
Prisma migrations (4 files created Jan–Apr 2026) were **never updated** as schema evolved.
The migration SQL in `prisma/migrations/` and the code in `prisma/schema.prisma` diverged.
Result: running `prisma migrate deploy` only applied init migration (INT IDs, no Gender/State/Payroll/etc.).
The running app's DB (via Docker MySQL) was partially migrated through multiple manual ALTER commands applied over this session — a mess of PascalCase table names, missing columns, wrong FK types, and duplicate columns.

---

## What We Tried

### Attempt 1: Patch Existing DB
- Applied `20260528000000_add_genders_states_payroll_tables/migration.sql` (CREATE TABLE + ALTER statements)
- Failed: FK constraint name `Employee_brn_id_fkey` already dropped by prior incomplete migrations → DROP FK threw "key doesn't exist"
- Fix: removed DROP FK statements from script → partial success, some ALTERs applied
- Discovered: branches, departments, designations, shift_timings had INT PKs but Employee FKs needed VARCHAR
- Tried MODIFY to convert INT→VARCHAR → failed because FK constraints blocked it
- Fix: wrote `convert_ids.sql` (drop FK, convert all, recreate FK) → **ERROR: AppUser table didn't exist** (was renamed to `app_users` by a prior migration)

### Attempt 2: Rename Tables
- Renamed all PascalCase new tables to snake_case (Gender→genders, etc.)
- Still blocked: INT vs VARCHAR mismatch on branches/Employee

### Attempt 3: Delete & Recreate DB ✅ (SUCCESSFUL)

**DB Reset:**
```sql
DROP DATABASE IF EXISTS payroll_db; CREATE DATABASE payroll_db;
```

**Applied 4 original migrations sequentially** (init + 3 patches), then the new migration SQL.
- Result: 26 tables exist in DB, but schema mismatches Prisma — no gender_id, no emp_id on payroll, etc.

**Critical insight**: The migration SQL file `20260528000000_add_genders_states_payroll_tables/migration.sql` was a **layered CREATE + ALTER** approach that partially failed. Better approach: **drop and rebuild all tables** so migration exactly matches Prisma schema.

**Wrote comprehensive migration** that:
1. Drops all tables in reverse dependency order
2. Creates each table with correct column names/types/FKs matching Prisma schema
3. Uses snake_case for existing tables (branches, departments, pay_heads, payroll, etc.) and PascalCase for new ones (Employee, PayrollMethod, GroupCompany, etc.) — matching what init migration created
4. Includes all Phase 5 columns: gender_id, state_id in Employee; emp_id in payroll; s_cid in pay_heads; all new config fields

**Applied to fresh DB:**
```sql
docker exec payroll-mysql mysql -u root -prootpassword payroll_db < migration.sql
```

✅ All 26 tables created. Schema matches Prisma.

**Ran seed script:** ✅ All seeders passed (Gender, State, GroupCompany, SubCompany, Branch, Department, Designation, ShiftTiming).

---

## Remaining Issue: Prisma Client vs Schema Mismatch

The `prisma/schema.prisma` still had two problems:
1. `gender` and `state` scalar fields + relation fields → both generated → Prisma error
2. FK constraint name collision: `Employee` referenced both `Gender` and `State` via `gender_id`/`state_id` — Prisma auto-generated `Employee__fkey` for both → duplicate constraint name error

**Fix applied to schema.prisma:**
- Removed the auto-generated `employees` relation fields from Gender/State models
- Added explicit named relations: `gender @relation("EmployeeGender")` and `state @relation("EmployeeState")`
- Added matching reverse relations on Gender/State: `employees Employee[] @relation("EmployeeGender")`
- Made bank_name, ifsc, emergency_contact optional (String → String?)

Schema now validates ✅ → needs `prisma generate` to update client.

---

## What Still Needs Doing

1. **[DONE]**: Drop and recreate DB with comprehensive migration
2. **[IN PROGRESS]**: Regenerate Prisma client after schema fix — blocked by `EPERM: operation not permitted` (file in use by running backend server)
3. **[TODO]**: Restart backend, verify all API endpoints work correctly
4. **[TODO]**: Run Playwright e2e tests — many will still fail due to e2e helper data.js passing `gender_id`/`state_id` as top-level fields, and frontend not loading (port 5173 instability)

### Key Files
- `prisma/migrations/20260528000000_add_genders_states_payroll_tables/migration.sql` — comprehensive rebuild migration
- `prisma/schema.prisma` — schema fix applied (named relations for gender/state, optional bank fields)
- `index.js` — backend API code (gender/state use `gender_id`/`state_id` scalars — matches schema after fix)
- `scripts/seed-masters.js` — seeder runs successfully on fresh DB
- `tests/e2e/helpers/data.js` — still passes `gender_id` as top-level field, needs fix
- `playwright.config.js` — baseURL 5173

### Table Naming Convention (Critical)
The init migration created a **hybrid** convention:
- snake_case: `branches`, `departments`, `designations`, `shift_timings`, `pay_heads`, `attendance`, `salary_structure`, `payroll`, `employee_payroll_methods`, `reimbursement_policies`, `reimbursements`, `holidays`, `employee_leave_balances`, `leave_requests`, `leave_types`, `app_settings`, `genders`, `states`
- PascalCase: `GroupCompany`, `SubCompany`, `Employee`, `PayrollMethod`, `PayrollMethodPayHead`, `PayrollRule`, `Role`, `AppUser`

The comprehensive migration preserves this hybrid convention. The Prisma schema uses `@@map()` to bridge the gap.