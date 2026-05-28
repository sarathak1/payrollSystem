-- Comprehensive migration: rebuilds entire schema correctly from scratch.
-- Table names match existing init migration conventions:
--   snake_case: branches, departments, designations, shift_timings, pay_heads, attendance, salary_structure, payroll, employee_payroll_methods, reimbursement_policies, reimbursements, holidays, employee_leave_balances, leave_requests, leave_types, app_settings, genders, states
--   PascalCase: GroupCompany, SubCompany, Employee, PayrollMethod, PayrollMethodPayHead, PayrollRule, Role, AppUser

SET FOREIGN_KEY_CHECKS = 0;
DROP TABLE IF EXISTS `reimbursements`;
DROP TABLE IF EXISTS `reimbursement_policies`;
DROP TABLE IF EXISTS `employee_leave_balances`;
DROP TABLE IF EXISTS `leave_requests`;
DROP TABLE IF EXISTS `holidays`;
DROP TABLE IF EXISTS `PayrollMethodPayHead`;
DROP TABLE IF EXISTS `PayrollRule`;
DROP TABLE IF EXISTS `payroll`;
DROP TABLE IF EXISTS `employee_payroll_methods`;
DROP TABLE IF EXISTS `salary_structure`;
DROP TABLE IF EXISTS `attendance`;
DROP TABLE IF EXISTS `Employee`;
DROP TABLE IF EXISTS `pay_heads`;
DROP TABLE IF EXISTS `shift_timings`;
DROP TABLE IF EXISTS `designations`;
DROP TABLE IF EXISTS `departments`;
DROP TABLE IF EXISTS `branches`;
DROP TABLE IF EXISTS `SubCompany`;
DROP TABLE IF EXISTS `GroupCompany`;
DROP TABLE IF EXISTS `leave_types`;
DROP TABLE IF EXISTS `AppUser`;
DROP TABLE IF EXISTS `Role`;
DROP TABLE IF EXISTS `app_settings`;
DROP TABLE IF EXISTS `genders`;
DROP TABLE IF EXISTS `states`;
SET FOREIGN_KEY_CHECKS = 1;

-- Gender
CREATE TABLE `genders` (
    `gender_id` INT NOT NULL AUTO_INCREMENT PRIMARY KEY,
    `gender_code` VARCHAR(9) NOT NULL,
    `gender_name` VARCHAR(20) NOT NULL,
    `is_active` BOOLEAN NOT NULL DEFAULT true,
    `createdAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    `updatedAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3) ON UPDATE CURRENT_TIMESTAMP(3),
    UNIQUE INDEX `genders_gender_code_key`(`gender_code`),
    UNIQUE INDEX `genders_gender_name_key`(`gender_name`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- State
CREATE TABLE `states` (
    `state_id` INT NOT NULL AUTO_INCREMENT PRIMARY KEY,
    `state_code` VARCHAR(9) NOT NULL,
    `state_name` VARCHAR(60) NOT NULL,
    `country` VARCHAR(40) NOT NULL DEFAULT 'India',
    `is_active` BOOLEAN NOT NULL DEFAULT true,
    `createdAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    `updatedAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3) ON UPDATE CURRENT_TIMESTAMP(3),
    UNIQUE INDEX `states_state_code_key`(`state_code`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- GroupCompany
CREATE TABLE `GroupCompany` (
    `g_cid` VARCHAR(9) NOT NULL,
    `g_company_name` VARCHAR(80) NOT NULL,
    `country` VARCHAR(40) NOT NULL DEFAULT 'India',
    `address` VARCHAR(191) NULL,
    `state` VARCHAR(40) NULL,
    `pan` VARCHAR(10) NULL,
    `tan` VARCHAR(10) NULL,
    `is_active` BOOLEAN NOT NULL DEFAULT true,
    `createdAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    `updatedAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3) ON UPDATE CURRENT_TIMESTAMP(3),
    PRIMARY KEY (`g_cid`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- SubCompany
CREATE TABLE `SubCompany` (
    `s_cmp_id` VARCHAR(10) NOT NULL,
    `g_cid` VARCHAR(9) NOT NULL,
    `s_company_name` VARCHAR(80) NOT NULL,
    `country` VARCHAR(40) NOT NULL DEFAULT 'India',
    `address` VARCHAR(191) NULL,
    `state` VARCHAR(40) NULL,
    `pan` VARCHAR(10) NULL,
    `tan` VARCHAR(10) NULL,
    `com_prefix` VARCHAR(4) NULL,
    `com_suffix` VARCHAR(4) NULL,
    `emp_prefix` VARCHAR(4) NULL,
    `emp_suffix` VARCHAR(4) NULL,
    `emp_id_start` INT NULL,
    `is_active` BOOLEAN NOT NULL DEFAULT true,
    `createdAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    `updatedAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3) ON UPDATE CURRENT_TIMESTAMP(3),
    PRIMARY KEY (`s_cmp_id`),
    FOREIGN KEY (`g_cid`) REFERENCES `GroupCompany`(`g_cid`) ON DELETE CASCADE ON UPDATE CASCADE
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- branches
CREATE TABLE `branches` (
    `brn_id` VARCHAR(9) NOT NULL,
    `branch_name` VARCHAR(40) NOT NULL,
    `s_cid` VARCHAR(10) NOT NULL,
    `branch_code` VARCHAR(9) NULL,
    `is_active` BOOLEAN NOT NULL DEFAULT true,
    `createdAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    `updatedAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3) ON UPDATE CURRENT_TIMESTAMP(3),
    PRIMARY KEY (`brn_id`),
    UNIQUE INDEX `branches_branch_name_s_cid_key`(`branch_name`, `s_cid`),
    UNIQUE INDEX `branches_branch_code_key`(`branch_code`),
    FOREIGN KEY (`s_cid`) REFERENCES `SubCompany`(`s_cmp_id`) ON DELETE CASCADE ON UPDATE CASCADE
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- departments
CREATE TABLE `departments` (
    `dept_id` VARCHAR(9) NOT NULL,
    `dept_name` VARCHAR(40) NOT NULL,
    `dept_code` VARCHAR(9) NULL,
    `is_active` BOOLEAN NOT NULL DEFAULT true,
    `createdAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    `updatedAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3) ON UPDATE CURRENT_TIMESTAMP(3),
    PRIMARY KEY (`dept_id`),
    UNIQUE INDEX `departments_dept_code_key`(`dept_code`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- designations
CREATE TABLE `designations` (
    `desig_id` VARCHAR(9) NOT NULL,
    `desig_name` VARCHAR(40) NOT NULL,
    `dept_id` VARCHAR(9) NULL,
    `desig_code` VARCHAR(9) NULL,
    `is_active` BOOLEAN NOT NULL DEFAULT true,
    `createdAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    `updatedAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3) ON UPDATE CURRENT_TIMESTAMP(3),
    PRIMARY KEY (`desig_id`),
    UNIQUE INDEX `designations_desig_code_key`(`desig_code`),
    FOREIGN KEY (`dept_id`) REFERENCES `departments`(`dept_id`) ON DELETE SET NULL ON UPDATE CASCADE
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- shift_timings
CREATE TABLE `shift_timings` (
    `shift_id` VARCHAR(9) NOT NULL,
    `shift_name` VARCHAR(40) NOT NULL,
    `start_time` TIME NOT NULL,
    `end_time` TIME NOT NULL,
    `min_hrs_full_day` DECIMAL(4, 2) NOT NULL DEFAULT 8.00,
    `min_hrs_half_day` DECIMAL(4, 2) NOT NULL DEFAULT 4.00,
    `shift_code` VARCHAR(9) NULL,
    `is_active` BOOLEAN NOT NULL DEFAULT true,
    `late_allowed_minutes` INT NOT NULL DEFAULT 0,
    `createdAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    `updatedAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3) ON UPDATE CURRENT_TIMESTAMP(3),
    PRIMARY KEY (`shift_id`),
    UNIQUE INDEX `shift_timings_shift_code_key`(`shift_code`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- Employee
CREATE TABLE `Employee` (
    `emp_id` VARCHAR(9) NOT NULL,
    `pan` VARCHAR(10) NOT NULL,
    `aadhar_no` VARCHAR(16) NOT NULL,
    `gender_id` INT NULL,
    `state_id` INT NULL,
    `s_cid` VARCHAR(10) NOT NULL,
    `brn_id` VARCHAR(9) NULL,
    `dept_id` VARCHAR(9) NULL,
    `desig_id` VARCHAR(9) NULL,
    `shift_id` VARCHAR(9) NULL,
    `reporting_to` VARCHAR(9) NULL,
    `pf_applicable` BOOLEAN NOT NULL DEFAULT false,
    `uan` VARCHAR(20) NULL,
    `esic_applicable` BOOLEAN NOT NULL DEFAULT false,
    `esic_number` VARCHAR(17) NULL,
    `pf_number` VARCHAR(22) NULL,
    `dob` DATE NULL,
    `doj` DATE NOT NULL,
    `payroll_start_date` DATE NOT NULL,
    `calculation_method` VARCHAR(10) NOT NULL,
    `annual_ctc` DECIMAL(14, 2) NULL,
    `bank_name` VARCHAR(191) NULL,
    `ifsc` VARCHAR(191) NULL,
    `account_number` VARCHAR(191) NULL,
    `mobile` VARCHAR(191) NULL,
    `emergency_contact` VARCHAR(191) NULL,
    `is_active` BOOLEAN NOT NULL DEFAULT true,
    `createdAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    `updatedAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3) ON UPDATE CURRENT_TIMESTAMP(3),
    PRIMARY KEY (`emp_id`),
    UNIQUE INDEX `Employee_pan_key`(`pan`),
    UNIQUE INDEX `Employee_aadhar_no_key`(`aadhar_no`),
    UNIQUE INDEX `Employee_account_number_key`(`account_number`),
    UNIQUE INDEX `Employee_mobile_key`(`mobile`),
    FOREIGN KEY (`s_cid`) REFERENCES `SubCompany`(`s_cmp_id`) ON DELETE CASCADE ON UPDATE CASCADE,
    FOREIGN KEY (`brn_id`) REFERENCES `branches`(`brn_id`) ON DELETE SET NULL ON UPDATE CASCADE,
    FOREIGN KEY (`dept_id`) REFERENCES `departments`(`dept_id`) ON DELETE SET NULL ON UPDATE CASCADE,
    FOREIGN KEY (`desig_id`) REFERENCES `designations`(`desig_id`) ON DELETE SET NULL ON UPDATE CASCADE,
    FOREIGN KEY (`shift_id`) REFERENCES `shift_timings`(`shift_id`) ON DELETE SET NULL ON UPDATE CASCADE,
    FOREIGN KEY (`reporting_to`) REFERENCES `Employee`(`emp_id`) ON DELETE SET NULL ON UPDATE CASCADE,
    FOREIGN KEY (`gender_id`) REFERENCES `genders`(`gender_id`) ON DELETE SET NULL ON UPDATE CASCADE,
    FOREIGN KEY (`state_id`) REFERENCES `states`(`state_id`) ON DELETE SET NULL ON UPDATE CASCADE
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- app_settings
CREATE TABLE `app_settings` (
    `setting_id` INT NOT NULL AUTO_INCREMENT PRIMARY KEY,
    `setting_key` VARCHAR(80) NOT NULL,
    `setting_value` TEXT NOT NULL,
    `setting_scope` VARCHAR(20) NOT NULL DEFAULT 'GLOBAL',
    `scope_ref` VARCHAR(20) NULL,
    `current_value` VARCHAR(255) NULL,
    `createdAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    `updatedAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3) ON UPDATE CURRENT_TIMESTAMP(3),
    UNIQUE INDEX `app_settings_setting_key_key`(`setting_key`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- Role
CREATE TABLE `Role` (
    `role_id` INT NOT NULL AUTO_INCREMENT PRIMARY KEY,
    `role_name` VARCHAR(40) NOT NULL,
    `description` VARCHAR(255) NULL,
    `permissions_json` TEXT NULL,
    `createdAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    `updatedAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3) ON UPDATE CURRENT_TIMESTAMP(3),
    UNIQUE INDEX `Role_role_name_key`(`role_name`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- AppUser
CREATE TABLE `AppUser` (
    `user_id` INT NOT NULL AUTO_INCREMENT PRIMARY KEY,
    `username` VARCHAR(40) NOT NULL,
    `password_hash` VARCHAR(255) NOT NULL,
    `role_id` INT NOT NULL,
    `g_cid` VARCHAR(9) NULL,
    `s_cid` VARCHAR(10) NULL,
    `brn_id` VARCHAR(9) NULL,
    `is_active` BOOLEAN NOT NULL DEFAULT true,
    `createdAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    `updatedAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3) ON UPDATE CURRENT_TIMESTAMP(3),
    UNIQUE INDEX `AppUser_username_key`(`username`),
    FOREIGN KEY (`role_id`) REFERENCES `Role`(`role_id`) ON DELETE RESTRICT ON UPDATE CASCADE
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- leave_types
CREATE TABLE `leave_types` (
    `leave_type_id` INT NOT NULL AUTO_INCREMENT PRIMARY KEY,
    `name` VARCHAR(40) NOT NULL,
    `code` VARCHAR(20) NOT NULL,
    `is_paid` BOOLEAN NOT NULL DEFAULT false,
    `yearly_limit` INT NULL,
    `s_cid` VARCHAR(10) NULL,
    `is_active` BOOLEAN NOT NULL DEFAULT true,
    `createdAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    `updatedAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3) ON UPDATE CURRENT_TIMESTAMP(3),
    UNIQUE INDEX `leave_types_code_s_cid_key`(`code`, `s_cid`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- attendance
CREATE TABLE `attendance` (
    `att_id` INT NOT NULL AUTO_INCREMENT PRIMARY KEY,
    `emp_id` VARCHAR(9) NOT NULL,
    `date` DATE NOT NULL,
    `status` VARCHAR(20) NOT NULL DEFAULT 'Present',
    `in_time` TIME NULL,
    `out_time` TIME NULL,
    `half_day_type` VARCHAR(10) NULL,
    `remarks` TEXT NULL,
    `createdAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    `updatedAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3) ON UPDATE CURRENT_TIMESTAMP(3),
    UNIQUE INDEX `attendance_emp_id_date_key`(`emp_id`, `date`),
    INDEX `attendance_emp_id_date_idx`(`emp_id`, `date`),
    FOREIGN KEY (`emp_id`) REFERENCES `Employee`(`emp_id`) ON DELETE CASCADE ON UPDATE CASCADE
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- salary_structure
CREATE TABLE `salary_structure` (
    `structure_id` INT NOT NULL AUTO_INCREMENT PRIMARY KEY,
    `emp_id` VARCHAR(9) NOT NULL,
    `pay_head_name` VARCHAR(40) NOT NULL,
    `pay_head_type` VARCHAR(20) NOT NULL,
    `amount` DECIMAL(10, 2) NOT NULL,
    `is_percentage` BOOLEAN NOT NULL DEFAULT false,
    `percentage` DECIMAL(5, 2) NULL,
    `effective_from` DATE NOT NULL,
    `effective_to` DATE NULL,
    `createdAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    `updatedAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3) ON UPDATE CURRENT_TIMESTAMP(3),
    FOREIGN KEY (`emp_id`) REFERENCES `Employee`(`emp_id`) ON DELETE CASCADE ON UPDATE CASCADE
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- PayrollMethod
CREATE TABLE `PayrollMethod` (
    `method_id` INT NOT NULL AUTO_INCREMENT PRIMARY KEY,
    `method_code` VARCHAR(9) NULL,
    `method_name` VARCHAR(80) NOT NULL,
    `method_type` VARCHAR(20) NOT NULL,
    `wef_date` DATE NOT NULL,
    `is_active` BOOLEAN NOT NULL DEFAULT true,
    `is_locked` BOOLEAN NOT NULL DEFAULT false,
    `s_cid` VARCHAR(10) NULL,
    `createdAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    `updatedAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3) ON UPDATE CURRENT_TIMESTAMP(3),
    UNIQUE INDEX `PayrollMethod_method_code_key`(`method_code`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- pay_heads (with s_cid and all Phase 5 config fields)
CREATE TABLE `pay_heads` (
    `pay_id` INT NOT NULL AUTO_INCREMENT PRIMARY KEY,
    `head_code` VARCHAR(9) NULL,
    `head_name` VARCHAR(40) NOT NULL,
    `head_type` VARCHAR(191) NOT NULL,
    `s_cid` VARCHAR(10) NULL,
    `calculation_method` VARCHAR(20) NULL,
    `formula_expression` TEXT NULL,
    `slab_json` TEXT NULL,
    `depends_on_pay_id` INT NULL,
    `percentage_value` DECIMAL(5, 2) NULL,
    `max_cap` DECIMAL(10, 2) NULL,
    `is_esic_applicable` BOOLEAN NOT NULL DEFAULT false,
    `is_pf_applicable` BOOLEAN NOT NULL DEFAULT false,
    `is_ctc_based` BOOLEAN NOT NULL DEFAULT false,
    `is_gross_based` BOOLEAN NOT NULL DEFAULT false,
    `is_manual_entry` BOOLEAN NOT NULL DEFAULT false,
    `display_order` INT NOT NULL DEFAULT 0,
    `is_active` BOOLEAN NOT NULL DEFAULT true,
    `createdAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    `updatedAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3) ON UPDATE CURRENT_TIMESTAMP(3),
    UNIQUE INDEX `pay_heads_head_code_key`(`head_code`),
    FOREIGN KEY (`s_cid`) REFERENCES `SubCompany`(`s_cmp_id`) ON DELETE SET NULL ON UPDATE CASCADE
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- PayrollMethodPayHead
CREATE TABLE `PayrollMethodPayHead` (
    `id` INT NOT NULL AUTO_INCREMENT PRIMARY KEY,
    `method_id` INT NOT NULL,
    `pay_id` INT NOT NULL,
    `sequence_order` INT NOT NULL DEFAULT 0,
    `display_label` VARCHAR(40) NULL,
    `createdAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    `updatedAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3) ON UPDATE CURRENT_TIMESTAMP(3),
    UNIQUE INDEX `PayrollMethodPayHead_method_id_pay_id_key`(`method_id`, `pay_id`),
    FOREIGN KEY (`method_id`) REFERENCES `PayrollMethod`(`method_id`) ON DELETE CASCADE ON UPDATE CASCADE,
    FOREIGN KEY (`pay_id`) REFERENCES `pay_heads`(`pay_id`) ON DELETE CASCADE ON UPDATE CASCADE
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- employee_payroll_methods
CREATE TABLE `employee_payroll_methods` (
    `id` INT NOT NULL AUTO_INCREMENT PRIMARY KEY,
    `method_id` INT NOT NULL,
    `emp_id` VARCHAR(9) NOT NULL,
    `calculation_method` VARCHAR(20) NOT NULL,
    `effective_from` DATE NOT NULL,
    `effective_to` DATE NULL,
    `createdAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    `updatedAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3) ON UPDATE CURRENT_TIMESTAMP(3),
    UNIQUE INDEX `employee_payroll_methods_emp_id_effective_from_key`(`emp_id`, `effective_from`),
    INDEX `employee_payroll_methods_emp_id_effective_from_idx`(`emp_id`, `effective_from`),
    FOREIGN KEY (`method_id`) REFERENCES `PayrollMethod`(`method_id`) ON DELETE CASCADE ON UPDATE CASCADE,
    FOREIGN KEY (`emp_id`) REFERENCES `Employee`(`emp_id`) ON DELETE CASCADE ON UPDATE CASCADE
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- PayrollRule
CREATE TABLE `PayrollRule` (
    `payroll_rule_id` INT NOT NULL AUTO_INCREMENT PRIMARY KEY,
    `s_cid` VARCHAR(10) NOT NULL,
    `rule_name` VARCHAR(80) NOT NULL,
    `expression_text` TEXT NOT NULL,
    `condition_expression` TEXT NULL,
    `parsed_blocks` TEXT NULL,
    `target_pay_id` INT NULL,
    `is_active` BOOLEAN NOT NULL DEFAULT true,
    `createdAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    `updatedAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3) ON UPDATE CURRENT_TIMESTAMP(3),
    FOREIGN KEY (`s_cid`) REFERENCES `SubCompany`(`s_cmp_id`) ON DELETE CASCADE ON UPDATE CASCADE
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- payroll (with emp_id)
CREATE TABLE `payroll` (
    `payroll_id` INT NOT NULL AUTO_INCREMENT PRIMARY KEY,
    `emp_id` VARCHAR(9) NOT NULL,
    `month` INT NOT NULL,
    `year` INT NOT NULL,
    `days_in_month` INT NOT NULL,
    `days_present` INT NOT NULL,
    `days_absent` INT NOT NULL,
    `paid_leaves` INT NOT NULL,
    `sundays` INT NOT NULL,
    `basic_earned` DECIMAL(10, 2) NOT NULL,
    `hra_earned` DECIMAL(10, 2) NOT NULL,
    `other_earnings` DECIMAL(10, 2) NOT NULL,
    `gross_earnings` DECIMAL(10, 2) NOT NULL,
    `total_deductions` DECIMAL(10, 2) NOT NULL,
    `net_payable` DECIMAL(10, 2) NOT NULL,
    `status` VARCHAR(20) NOT NULL DEFAULT 'Draft',
    `approved_by` VARCHAR(9) NULL,
    `approved_at` DATETIME(3) NULL,
    `paid_on` DATETIME(3) NULL,
    `createdAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    `updatedAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3) ON UPDATE CURRENT_TIMESTAMP(3),
    UNIQUE INDEX `payroll_emp_id_month_year_key`(`emp_id`, `month`, `year`),
    FOREIGN KEY (`emp_id`) REFERENCES `Employee`(`emp_id`) ON DELETE CASCADE ON UPDATE CASCADE
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- employee_leave_balances
CREATE TABLE `employee_leave_balances` (
    `balance_id` INT NOT NULL AUTO_INCREMENT PRIMARY KEY,
    `emp_id` VARCHAR(9) NOT NULL,
    `leave_type_id` INT NOT NULL,
    `year` INT NOT NULL,
    `used_days` FLOAT NOT NULL DEFAULT 0,
    `allocated_days` FLOAT NOT NULL DEFAULT 0,
    `createdAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    `updatedAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3) ON UPDATE CURRENT_TIMESTAMP(3),
    UNIQUE INDEX `employee_leave_balances_emp_id_leave_type_id_year_key`(`emp_id`, `leave_type_id`, `year`),
    FOREIGN KEY (`emp_id`) REFERENCES `Employee`(`emp_id`) ON DELETE CASCADE ON UPDATE CASCADE,
    FOREIGN KEY (`leave_type_id`) REFERENCES `leave_types`(`leave_type_id`) ON DELETE CASCADE ON UPDATE CASCADE
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- leave_requests
CREATE TABLE `leave_requests` (
    `leave_request_id` INT NOT NULL AUTO_INCREMENT PRIMARY KEY,
    `emp_id` VARCHAR(9) NOT NULL,
    `leave_type_id` INT NOT NULL,
    `from_date` DATE NOT NULL,
    `to_date` DATE NOT NULL,
    `days_count` FLOAT NOT NULL,
    `status` VARCHAR(20) NOT NULL DEFAULT 'Draft',
    `remarks` TEXT NULL,
    `approved_by` VARCHAR(9) NULL,
    `approved_at` DATETIME(3) NULL,
    `createdAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    `updatedAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3) ON UPDATE CURRENT_TIMESTAMP(3),
    FOREIGN KEY (`emp_id`) REFERENCES `Employee`(`emp_id`) ON DELETE CASCADE ON UPDATE CASCADE,
    FOREIGN KEY (`leave_type_id`) REFERENCES `leave_types`(`leave_type_id`) ON DELETE RESTRICT ON UPDATE CASCADE
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- holidays
CREATE TABLE `holidays` (
    `holiday_id` INT NOT NULL AUTO_INCREMENT PRIMARY KEY,
    `g_cid` VARCHAR(9) NOT NULL,
    `holiday_date` DATE NOT NULL,
    `holiday_name` VARCHAR(80) NOT NULL,
    `is_paid` BOOLEAN NOT NULL DEFAULT true,
    `createdAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    `updatedAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3) ON UPDATE CURRENT_TIMESTAMP(3),
    UNIQUE INDEX `holidays_g_cid_holiday_date_key`(`g_cid`, `holiday_date`),
    FOREIGN KEY (`g_cid`) REFERENCES `GroupCompany`(`g_cid`) ON DELETE CASCADE ON UPDATE CASCADE
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- reimbursement_policies
CREATE TABLE `reimbursement_policies` (
    `policy_id` INT NOT NULL AUTO_INCREMENT PRIMARY KEY,
    `policy_code` VARCHAR(9) NULL,
    `policy_name` VARCHAR(80) NOT NULL,
    `rate_per_unit` DECIMAL(10, 2) NOT NULL,
    `unit` VARCHAR(20) NOT NULL,
    `max_per_month` DECIMAL(10, 2) NULL,
    `requires_approval` BOOLEAN NOT NULL DEFAULT true,
    `s_cid` VARCHAR(10) NULL,
    `is_active` BOOLEAN NOT NULL DEFAULT true,
    `createdAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    `updatedAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3) ON UPDATE CURRENT_TIMESTAMP(3),
    UNIQUE INDEX `reimbursement_policies_policy_code_key`(`policy_code`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- reimbursements
CREATE TABLE `reimbursements` (
    `reimb_id` INT NOT NULL AUTO_INCREMENT PRIMARY KEY,
    `emp_id` VARCHAR(9) NOT NULL,
    `policy_id` INT NOT NULL,
    `quantity` DECIMAL(10, 2) NOT NULL,
    `amount` DECIMAL(10, 2) NOT NULL,
    `month` INT NOT NULL,
    `year` INT NOT NULL,
    `status` VARCHAR(20) NOT NULL DEFAULT 'Pending',
    `approved_by` VARCHAR(9) NULL,
    `approved_at` DATETIME(3) NULL,
    `remarks` TEXT NULL,
    `createdAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    `updatedAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3) ON UPDATE CURRENT_TIMESTAMP(3),
    UNIQUE INDEX `reimbursements_emp_id_policy_id_month_year_key`(`emp_id`, `policy_id`, `month`, `year`),
    FOREIGN KEY (`emp_id`) REFERENCES `Employee`(`emp_id`) ON DELETE CASCADE ON UPDATE CASCADE,
    FOREIGN KEY (`policy_id`) REFERENCES `reimbursement_policies`(`policy_id`) ON DELETE CASCADE ON UPDATE CASCADE
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

SELECT 'Comprehensive migration applied' AS status;
