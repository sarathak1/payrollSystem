# Payroll Management System — Project Flow

Complete documentation of the system architecture, data model, user workflows, and feature interactions.

---

## 1. System Architecture

```
┌─────────────────────────────────────────────────────────────┐
│                    Frontend (React + Vite)                  │
│  Login → Dashboard → Settings → Employees → Payroll         │
└──────────────────────────┬──────────────────────────────────┘
                           │ REST API (JSON)
┌──────────────────────────▼──────────────────────────────────┐
│                 Backend (Express.js)                        │
│  - Authentication (JWT)                                    │
│  - Role-based Access Control (Super Admin, Company Admin,  │
│    Branch Admin, HR)                                        │
│  - Business Logic (Payroll, Attendance, Employee Mgmt)     │
└──────────────────────────┬──────────────────────────────────┘
                           │ Prisma ORM
┌──────────────────────────▼──────────────────────────────────┐
│                 Database (MySQL)                            │
│  - Companies, Branches, Employees                           │
│  - Salary Structure, Payroll Methods, Pay Heads             │
│  - Attendance Records, Leave Types, Holidays                │
└─────────────────────────────────────────────────────────────┘
```

---

## 2. Data Model Hierarchy

Organizations are structured as:

```
GroupCompany (g_cid)
  └─ SubCompany (s_cid) [with emp_prefix, emp_suffix for auto-ID]
      └─ Branch (brn_id)
          └─ Employee (emp_id)
              └─ SalaryStructure (with CTC, payroll method)
              └─ Attendance Records
              └─ PayrollCalculations
```

### Key Entities

| Entity | Purpose |
|--------|---------|
| `GroupCompany` | Top-level organization (company group) |
| `SubCompany` | Legal entity under group, defines employee ID generation pattern |
| `Branch` | Physical location within sub-company |
| `Employee` | Staff member with auto or manual employee code |
| `SalaryStructure` | Base salary, tax, deductions; linked to CTC and payroll method |
| `PayHead` | Income/deduction line items (Basic, HRA, PT, etc.) |
| `PayrollMethod` | Reusable salary calculation templates (to be applied to employees) |
| `Attendance` | Daily presence/absence/leave records |
| `LeaveType` | PL, SL, CL definitions per sub-company |
| `Holiday` | Non-working days per group company |

---

## 3. User Workflows

### Workflow 1: System Bootstrap (First-Time Setup)

```
Login (no users exist)
  └─ SetupWizard
      ├─ Create Group Company (g_cid, company_name)
      ├─ Create Sub Companies (s_cid, country, address, PAN/TAN)
      ├─ Configure emp_prefix, emp_suffix (e.g., "EMP-", "2024")
      └─ Create Super Admin user
          └─ Redirect to Dashboard
```

### Workflow 2: Organization Setup (Ongoing Configuration)

```
Dashboard (authenticated)
  └─ Settings
      ├─ Group Companies tab
      ├─ Sub Companies tab
      │   ├─ Edit emp_prefix, emp_suffix, emp_id_start
      │   └─ Impacts employee code generation
      ├─ Branches tab
      ├─ Departments, Designations tabs
      ├─ Pay Heads tab (define income/deduction lines)
      ├─ Leave Types tab
      ├─ Holidays tab
      └─ Payroll Methods tab
          ├─ Create reusable salary calculation templates
          ├─ Define method pay-head mappings
          └─ Link to employees later
```

### Workflow 3: Employee Onboarding & Salary Setup

```
Employees page
  └─ Add Employee button
      ├─ Basic Info (name, designation, branch)
      ├─ Manual Employee Code (optional)
      │   └─ If not set → Auto-generated using SubCompany prefix/suffix
      └─ Salary Structure Modal
          ├─ Monthly Salary
          ├─ CTC (Cost to Company)
          ├─ Select Payroll Method (template)
          ├─ Validate CTC ≥ sum of earnings
          └─ Save → Employee record created
```

### Workflow 4: Payroll Calculation & Processing

```
Payroll page
  └─ Select payroll period (month/year)
      ├─ Select employee(s) or all
      ├─ Calculate Payroll
      │   ├─ Fetch employee salary structure + payroll method
      │   ├─ Evaluate payroll expressions (if/then logic for deductions)
      │   ├─ Generate payroll breakup (earnings, deductions, net)
      │   └─ Store PayrollCalculation record
      ├─ Review & Export (PDF, Excel)
      └─ Regenerate (retry if formula error)
```

### Workflow 5: Attendance & Leave Management

```
Attendance page
  └─ Mark Attendance
      ├─ Select employee, date, status (Present/Absent/Leave)
      ├─ Log hours worked, remarks
      └─ Submit → Attendance record created
         
  └─ View & Approve Records
      ├─ Filter by employee, date range, status
      ├─ Approve/reject individual records
      └─ Used by payroll (affects deductions)
```

---

## 4. Core Features & Interactions

### Feature: Employee Code Generation

**Automatic (Default):**
- Pattern: `[emp_prefix][emp_id_start or counter][emp_suffix]`
- Example: `EMP-001-2024` (prefix="EMP-", start=1, suffix="-2024")

**Manual (Optional):**
- User enters custom code (e.g., "SR-ENG-101")
- Backend validates uniqueness per sub-company

### Feature: CTC Validation

- User enters CTC during salary setup
- Backend ensures: CTC ≥ sum of all earnings in payroll structure
- If invalid, prevents salary structure save with error message

### Feature: Payroll Method Templates

- Reusable templates for salary calculation
- Each template maps pay-heads to calculation expressions:
  ```
  Basic: fixed value
  HRA: 0.5 * Basic
  Deductions: if (gross > 50000) then 10% else 5%
  ```
- Employees linked to methods for auto-calculation during payroll processing

### Feature: Payroll Calculation

- Formula evaluation: `evaluateExpression(formula, { basic, hra, ... })`
- Supports conditions: `if (gross > threshold) deduction_rate else lower_rate`
- Results rounded to 2 decimals, validated for NaN/Infinity

---

## 5. Data Flow Examples

### Example 1: Create Employee with Salary Structure

```
Client (Employees page)
  → POST /api/employees
     {
       "name": "John Doe",
       "emp_id": "EMP-001-2024",  // optional; auto-generated if null
       "s_cid": "SUB001",
       "brn_id": 1,
       "salary": { "basic": 30000, "hra": 15000, "ctc": 50000 },
       "payroll_method_id": 5
     }
  
Server (Express)
  → If emp_id null: Generate using SubCompany prefix/suffix
  → Save Employee & SalaryStructure
  → Link EmployeePayrollMethodLink
  → Return { emp_id, salary_id, status: "created" }

Client
  → Show success + new employee code
```

### Example 2: Calculate Monthly Payroll

```
Client (Payroll page)
  → Select month/year + employees
  → POST /api/payroll/calculate
     {
       "period": "2024-03",
       "employee_ids": [1, 2, 3]
     }

Server
  → For each employee:
     1. Fetch SalaryStructure + linked PayrollMethod
     2. Get PayMethodHeads (expressions)
     3. Evaluate each expression with employee salary data
     4. Aggregate earnings/deductions
     5. Create PayrollCalculation record
  → Return [{ emp_name, gross, deductions, net }, ...]

Client
  → Display breakup table
  → Offer export/regenerate
```

### Example 3: Mark & Approve Attendance

```
Client (Attendance page)
  → Form: employee, date, status, hours, remarks
  → POST /api/attendance
     {
       "emp_id": "EMP-001-2024",
       "date": "2024-03-15",
       "status": "Present",
       "hours": 8,
       "remarks": "Normal"
     }

Server
  → Validate: employee exists, date not future
  → Create Attendance record
  → Return { status: "created" }

Finance User
  → GET /api/attendance?month=2024-03&status=pending
  → Apply approvals for records
  → Payroll calculation later uses approved records
```

---

## 6. Authentication & Authorization

- **Login Flow**: Email + password → token (JWT) → stored in localStorage
- **Roles**:
  - `Super Admin`: Full system access
  - `Company Admin`: Access to assigned group company
  - `Branch Admin`: Access to assigned branch + sub-company
  - `HR`: Attendance & employee management
- **Token Validation**: Each request includes `Authorization: Bearer <token>`

---

## 7. Key APIs at a Glance

| Endpoint | Method | Purpose |
|----------|--------|---------|
| `/api/login` | POST | Authenticate user |
| `/api/employees` | GET/POST | List/create employees |
| `/api/payroll/calculate` | POST | Compute monthly payroll |
| `/api/attendance` | GET/POST | Manage attendance records |
| `/api/salary-structure` | POST | Save employee salary setup |
| `/api/payroll-methods` | GET/POST/PUT | Manage payroll templates |
| `/api/payroll-methods/:id/link` | POST | Link method to employee |
| `/api/app-settings` | GET | Retrieve system settings |

---

## 8. Testing Coverage (E2E)

Current Playwright tests validate:
- **Auth**: Login form, invalid credentials, bootstrap setup
- **Dashboard**: Navigation to all main pages
- **Settings**: Tab loading, group company form
- **Attendance**: Form display, records list
- **Employees**: Add, edit, delete, search, pagination
- **Payroll**: Period selector, calculation, export, history

See `client/tests/e2e/*.spec.js` for full coverage.
