# FLOW.md — Payroll System Implementation Tracker

## Session Context
- **Date**: April 21, 2026
- **Branch**: `main`
- **Repo**: `sarathak1/payrollSystem`
- **Baseline**: 9/9 Playwright E2E tests passing before this session began

---

## Current Objectives (from `minutes.txt` backlog)

1. **Manual employee ID entry** — allow override of auto-generated ID, but default to auto-generated based on SubCompany prefix + count
2. **Effective-dated payroll methods per employee** — an employee can switch between `Monthly`, `Daily`, `CTC` etc. at different points in time; payroll calculation uses the method active for that month

---

## What Is Done

### Schema & DB
- [x] Added `EmployeePayrollMethod` model to `prisma/schema.prisma`
  - Fields: `method_id`, `emp_id`, `calculation_method`, `effective_from`, `effective_to`, timestamps
  - Unique constraint: `[emp_id, effective_from]`
  - Cascade-delete relation to `Employee`
- [x] Added `payrollMethods EmployeePayrollMethod[]` relation on `Employee` model
- [x] DB synced via `npx prisma db push` (client regenerated v6.19.2)
- [x] Manual migration SQL file created at `prisma/migrations/20260421120000_add_employee_payroll_methods/migration.sql`

> **Note**: `prisma migrate dev` will fail with "drift detected" in this project. Always use `prisma db push` to sync the DB.

### Backend Helpers (index.js)
- [x] `normalizeDateOnly(value)` — strips time component from a date
- [x] `dayBefore(dateValue)` — returns date minus 1 day
- [x] `normalizeEmployeeId(value)` — trims and uppercases an ID string
- [x] `upsertEmployeePayrollMethodTx(tx, emp_id, calculation_method, effectiveFromInput)` — transactional upsert with effective-date gap-closing logic (closes prior record's `effective_to`, sets next record's effective boundary)
- [x] `getEmployeePayrollMethodForDate(emp_id, forDateInput, fallbackMethod)` — resolves which `calculation_method` is active for a given date; falls back to `Employee.calculation_method`
- [x] `generateEmployeeId()` — rewritten to be collision-safe (loop with offset up to 100,000)

---

## What Is In Progress

### Backend API Routes (index.js) — **NEXT TO IMPLEMENT**

#### Employee POST `/api/employees`
- [ ] Accept optional `emp_id` in request body (manual override)
- [ ] Validate: ≤9 chars, alphanumeric, not already taken
- [ ] If not provided: auto-generate via `generateEmployeeId(s_cid)`
- [ ] After employee created, seed initial method history record via `upsertEmployeePayrollMethodTx` inside `prisma.$transaction`

#### Employee PUT `/api/employees/:emp_id`
- [ ] On `calculation_method` change + optional `method_effective_from` date: call `upsertEmployeePayrollMethodTx` to add a new method history entry

#### New: `GET /api/employees/:emp_id/payroll-methods`
- [ ] Return all method records for employee (ordered by `effective_from` desc)

#### New: `POST /api/employees/:emp_id/payroll-methods`
- [ ] Body: `{ calculation_method, effective_from }`
- [ ] Calls `upsertEmployeePayrollMethodTx` in a transaction
- [ ] Returns updated method list

---

## What Is Pending

### Payroll Calculation (index.js — `calculatePayroll()`)
- [ ] Replace `employee.calculation_method` with `getEmployeePayrollMethodForDate(emp_id, firstDayOfMonth, employee.calculation_method)`
- [ ] Return `calculation_method: activeMethod` in the payroll breakdown response

### Frontend — EmployeeSetup.jsx
- [ ] Add optional manual `emp_id` input field (shows auto-generated preview, allows override)

### Frontend — Employees.jsx
- [ ] In employee edit modal: add "Payroll Method History" section
  - Table of existing method records
  - Form to add new `{ calculation_method, effective_from }` entry

### Frontend — Payroll.jsx
- [ ] Show active `calculation_method` used in the payroll breakdown display

### E2E Tests
- [ ] Test: create employee with manual ID → verify it's preserved
- [ ] Test: assign multiple methods with effective dates → verify payroll uses correct method for each month

---

## Later Backlog (not in current sprint)
- CTC cap validation (warn if annual CTC exceeds declared limit)
- Annual salary output / year-end summary
- Enhanced formula engine for complex deduction rules

---

## Key Technical Notes
- `prisma db push` is the correct DB sync command (not `migrate dev`)
- Backend: Node/Express, Prisma ORM, MySQL (Docker container `payroll-mysql` at `127.0.0.1:3306`)
- Frontend: React + Vite at `127.0.0.1:5174`
- E2E: Playwright, run with `npm run e2e:headed`
- Employee ID format: `{emp_prefix}{com_prefix}{zero-padded-count}{emp_suffix}`, max 9 chars
