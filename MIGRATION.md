# Migration Guide — Master Active Flags & Codes

> **Applies to:** Jainam Payroll Management System
> **Migration name:** `add_master_active_flags_and_codes`

This document covers how to apply the Phase 1 / Phase 2 schema changes to a live
MySQL database and then run the seed script to populate reference data.

---

## Step 1 — Run the Prisma Migration

The schema changes (new `is_active` columns, String IDs on Branch/Department/
Designation/ShiftTiming, `gender_code`/`state_code`, etc.) are defined in
`prisma/schema.prisma`.

### Option A — Fresh migration (recommended for new environments)

```bash
npx prisma migrate dev --name add_master_active_flags_and_codes
```

This creates a migration SQL file under `prisma/migrations/` and applies it
against the database configured in `.env` (`DATABASE_URL`).

### Option B — Push schema directly (use only if migrations are not tracked)

```bash
npx prisma db push --accept-data-loss
```

> ⚠️ `db push` bypasses the migrations folder and can reset sequences/foreign-keys
> in some configs. Use `migrate dev` wherever possible.

---

## Step 2 — Seed Master Data

After the schema is applied, seed reference tables so the app has foundational
data to work with:

```bash
node scripts/seed-masters.js
```

The script seeds (skips if already present):

| Table | Records seeded |
|---|---|
| `Gender` | Male, Female, Others |
| `State` | 22 Indian states (Maharashtra → North 24 Parganas) |
| `GroupCompany` | Creates default `GRP-001` (if none exists) |
| `SubCompany` | 3 records — SUB-0001 / 0002 / 0003 |
| `Branch` | 5 records — BR-0001 through BR-0005 |
| `Department` | 6 records — DEPT-01 through DEPT-06 |
| `Designation` | 8 records — DESG-01 through DESG-08 |
| `ShiftTiming` | 4 records — General, Morning, Night, Part-Time |

---

## Step 3 — Seed Gender / State via API (alternative)

The running API also exposes seed endpoints if you prefer HTTP:

```bash
# Seed genders
curl -X POST http://localhost:3000/api/genders/seed

# Seed all Indian states
curl -X POST http://localhost:3000/api/states/seed
```

Both return `200` if already seeded (idempotent).

---

## Manual Data Cleanup (Live Database)

### String ID migration — existing Branch / Department / Designation / ShiftTiming records

If the live database already contains records in these tables **before** this
migration was applied, the `brn_id`, `dept_id`, `desig_id`, and `shift_id`
columns were `INT` and are now `VARCHAR(9)`. Each existing record needs a valid
String ID assigned.

Run this SQL before seeding or creating new records:

```sql
-- Branch: reassign numeric branch IDs to string format
UPDATE branches SET brn_id = CONCAT('BR-', LPAD(brn_id, 4, '0')) WHERE brn_id NOT LIKE 'BR-%';

-- Department
UPDATE departments SET dept_id = CONCAT('DEPT-', LPAD(dept_id, 4, '0')) WHERE dept_id NOT LIKE 'DEPT-%';
UPDATE departments SET dept_code = dept_id WHERE dept_code IS NULL OR dept_code = '';

-- Designation
UPDATE designations SET desig_id = CONCAT('DESG-', LPAD(desig_id, 4, '0')) WHERE desig_id NOT LIKE 'DESG-%';
UPDATE designations SET desig_code = desig_id WHERE desig_code IS NULL OR desig_code = '';

-- ShiftTiming
UPDATE shift_timings SET shift_id = CONCAT('SHFT-', LPAD(shift_id, 4, '0')) WHERE shift_id NOT LIKE 'SHFT-%';
UPDATE shift_timings SET shift_code = shift_id WHERE shift_code IS NULL OR shift_code = '';

-- Employee FK references (brn_id, dept_id, desig_id, shift_id)
UPDATE employees SET brn_id = CONCAT('BR-', LPAD(brn_id, 4, '0')) WHERE brn_id IS NOT NULL AND brn_id NOT LIKE 'BR-%';
UPDATE employees SET dept_id = CONCAT('DEPT-', LPAD(dept_id, 4, '0')) WHERE dept_id IS NOT NULL AND dept_id NOT LIKE 'DEPT-%';
UPDATE employees SET desig_id = CONCAT('DESG-', LPAD(desig_id, 4, '0')) WHERE desig_id IS NOT NULL AND desig_id NOT LIKE 'DESG-%';
UPDATE employees SET shift_id = CONCAT('SHFT-', LPAD(shift_id, 4, '0')) WHERE shift_id IS NOT NULL AND shift_id NOT LIKE 'SHFT-%';
```

> **Important:** Run the above SQL **after** `npx prisma migrate dev` / `db push`
> alters the column types but **before** any application code or seed script
> accesses those tables.

### Sequence counters initialization

The `getNextSequence` helper in the API uses `AppSetting` rows as counters.
After migration, ensure these counters start at the right value:

```sql
-- Set sequence counters for next auto-ID generation
INSERT INTO app_settings (setting_key, setting_value, setting_scope)
VALUES
  ('subcompany_seq',  '3',  'GLOBAL'),
  ('branch_seq',      '5',  'GLOBAL'),
  ('dept_seq',        '6',  'GLOBAL'),
  ('desig_seq',       '8',  'GLOBAL'),
  ('shift_seq',       '4',  'GLOBAL'),
  ('payhead_earn_seq','0',  'GLOBAL'),
  ('payhead_ded_seq', '0', 'GLOBAL'),
  ('payhead_reimb_seq','0','GLOBAL')
ON DUPLICATE KEY UPDATE setting_key = setting_key;
```

---

## Rollback Notes

- **Migration:** Prisma migrations are forward-only. To rollback, restore from a
  DB backup or manually `ALTER TABLE` columns back to their original types.
- **Seed data:** All seed operations check for existing records and skip
  (idempotent), so re-running the script is safe.
- **String IDs:** If you need to revert Branch/Department/Designation/ShiftTiming
  back to `INT`, drop and recreate those tables — direct `ALTER` from a
  `VARCHAR(9)` containing mixed data back to `INT` is not straightforward in MySQL.

---

## Quick Checklist

- [ ] `npx prisma migrate dev --name add_master_active_flags_and_codes` (or `db push`)
- [ ] Run manual cleanup SQL (if migrating from existing INT-based data)
- [ ] Initialize sequence counters in `app_settings`
- [ ] `node scripts/seed-masters.js`
- [ ] Restart the API server (`npm start`)