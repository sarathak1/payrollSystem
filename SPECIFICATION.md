# Payroll Management System - Technical Specification
**Module:** Setup (Masters)
**Prepared for:** User
**Date:** Jan 25, 2026

## 1. Project Overview
This document outlines the technical specifications for the **Setup Module** of the Payroll Management System. This module serves as the foundation, managing the organizational structure (Companies, Branches) and employee data.

## 2. Technology Stack
*   **Backend:** Node.js (Express.js framework)
*   **Database:** PostgreSQL or MySQL (Relational Database is required for strict data integrity)
*   **ORM:** Prisma (for type-safe database interactions)
*   **Frontend:** React.js (Single Page Application) with Material UI or Ant Design
*   **Authentication:** JWT (JSON Web Tokens) for secure access

## 3. Database Design & Validation Rules (Setup Module)

The following schemas are derived directly from the provided documentation.

### 3.1. Group Companies Master
*   **Purpose:** Define the highest level of the organization hierarchy.
*   **Table Name:** `group_companies`
*   **Columns:**
    *   `g_cid` (Primary Key, VARCHAR(9)): Unique Group Company ID.
    *   `g_company_name` (VARCHAR(30)): Name of the group.
*   **Validations:**
    *   `g_cid` must be unique across the system (supporting multi-tenant cloud hosting).
    *   Deletion is restricted (cannot delete if linked data exists).
    *   Max number of companies limited by license configuration.

### 3.2. Sub Companies Master
*   **Purpose:** Legal entities under the Group Companies.
*   **Table Name:** `sub_companies`
*   **Columns:**
    *   `s_cmp_id` (Primary Key, VARCHAR(10)): Unique Sub-Company ID.
    *   `g_cid` (Foreign Key): Links to `group_companies`.
    *   `s_company_name` (VARCHAR(30))
    *   `country` (VARCHAR(20))
    *   `address` (VARCHAR(250))
    *   `state` (VARCHAR(20))
    *   `pan` (VARCHAR(10)): Alpha-numeric.
    *   `tan` (VARCHAR(10)): Alpha-numeric.
    *   **Prefix/Suffix Config:** `com_prefix`, `com_suffix`, `emp_prefix`, `emp_suffix` (VARCHAR(4), Optional).
    *   `emp_id_start` (Integer/Varchar): Starting number for employee migration.
*   **Validations:**
    *   Must be linked to a Group Company.
    *   **Access Control:** Users only see sub-companies they have rights to.
    *   Prefixes/Suffixes/Start IDs are **immutable** once set (can add, never edit).

### 3.3. Branch Master
*   **Purpose:** Physical locations (e.g., Worli Branch).
*   **Table Name:** `branches`
*   **Columns:**
    *   `brn_id` (Primary Key, Auto/Manual)
    *   `branch_name` (VARCHAR(40))
    *   `s_cid` (Foreign Key): Links to `sub_companies`.
*   **Validations:**
    *   Must belong to a Sub Company.

### 3.4. Department Master
*   **Purpose:** Functional units (e.g., IT, HR).
*   **Table Name:** `departments`
*   **Columns:**
    *   `dept_id` (Primary Key)
    *   `dept_name` (VARCHAR(40))

### 3.5. Designation Master
*   **Purpose:** Job titles linked to departments.
*   **Table Name:** `designations`
*   **Columns:**
    *   `desig_id` (Primary Key)
    *   `desig_name` (VARCHAR(40))
    *   `dept_id` (Foreign Key): Links to `departments`.

### 3.6. Shift Timing Master
*   **Purpose:** Define working hours rules.
*   **Table Name:** `shift_timings`
*   **Columns:**
    *   `shift_id` (Primary Key)
    *   `shift_name` (VARCHAR(40))
    *   `start_time` (TIME)
    *   `end_time` (TIME)
    *   `min_hrs_half_day` (DECIMAL/FLOAT)
    *   `min_hrs_full_day` (DECIMAL/FLOAT)

### 3.7. Pay Head Master
*   **Purpose:** Salary components (Earnings, Deductions).
*   **Table Name:** `pay_heads`
*   **Columns:**
    *   `pay_id` (Primary Key)
    *   `head_name` (VARCHAR(40))
    *   `head_type` (ENUM): Income, Deduction, Reimbursement.

### 3.8. Employee Master (Core)
*   **Purpose:** Central repository of employee data.
*   **Table Name:** `employees`
*   **Columns:**
    *   `emp_id` (Primary Key, VARCHAR(9)): Custom logic generated ID.
    *   `pan` (VARCHAR(10))
    *   `aadhar_no` (VARCHAR(16))
    *   `s_cid` (Foreign Key): Sub Company.
    *   `reporting_to` (Self-Referencing Foreign Key): Manager.
    *   `esic_number` (VARCHAR(17), Optional)
    *   `pf_number` (VARCHAR(22), Optional)
    *   `dob` (DATE)
    *   `doj` (DATE): Date of Joining.
    *   `payroll_start_date` (DATE)
    *   `calculation_method` (VARCHAR(6))
    *   `bank_name`, `ifsc`, `account_number`, `mobile`, `emergency_contact`.
*   **Validations:**
    *   **Unique Constraints:** PAN, Aadhar, Bank Account, Mobile (cannot overlap).
    *   **Logical Checks:**
        *   `payroll_start_date` cannot be older than `doj`.
        *   `emergency_contact` != `mobile_number`.
    *   **ID Generation:** Must follow the configured Company/Employee Prefix/Suffix logic.

## 4. Development & Testing Strategy (SDLC)

We will follow a modular implementation approach:

1.  **Phase 1: Foundation (Groups & Sub Companies)**
    *   Create Database migrations.
    *   Develop APIs for Company Masters.
    *   Implement "Prefix/Suffix" immutability logic.
    *   *Test:* Verify constraints and hierarchy.

2.  **Phase 2: Organization Structure (Branches/Depts/Desig)**
    *   Develop CRUD APIs.
    *   *Test:* Verify Foreign Key linkings (e.g., Designation -> Department).

3.  **Phase 3: Employee Lifecycle (The Complex Part)**
    *   Implement ID Generation Service (The "C9C11231" logic).
    *   Develop Employee Creation API with all 6 validations (PAN, Aadhar, Dates).
    *   *Test:* Unit tests for ID generation and validation failures.

4.  **Phase 4: Integration**
    *   Connect the Frontend to these APIs.
    *   End-to-End testing.
