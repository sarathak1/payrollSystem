-- CreateTable
CREATE TABLE `GroupCompany` (
    `g_cid` VARCHAR(9) NOT NULL,
    `g_company_name` VARCHAR(30) NOT NULL,
    `is_active` BOOLEAN NOT NULL DEFAULT true,
    `createdAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    `updatedAt` DATETIME(3) NOT NULL,

    PRIMARY KEY (`g_cid`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `SubCompany` (
    `s_cmp_id` VARCHAR(10) NOT NULL,
    `g_cid` VARCHAR(9) NOT NULL,
    `s_company_name` VARCHAR(30) NOT NULL,
    `country` VARCHAR(20) NOT NULL,
    `address` VARCHAR(250) NOT NULL,
    `state` VARCHAR(20) NOT NULL,
    `pan` VARCHAR(10) NOT NULL,
    `tan` VARCHAR(10) NOT NULL,
    `com_prefix` VARCHAR(4) NULL,
    `com_suffix` VARCHAR(4) NULL,
    `emp_prefix` VARCHAR(4) NULL,
    `emp_suffix` VARCHAR(4) NULL,
    `emp_id_start` INTEGER NULL,
    `is_active` BOOLEAN NOT NULL DEFAULT true,
    `createdAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    `updatedAt` DATETIME(3) NOT NULL,

    PRIMARY KEY (`s_cmp_id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `branches` (
    `brn_id` VARCHAR(9) NOT NULL,
    `branch_name` VARCHAR(40) NOT NULL,
    `s_cid` VARCHAR(10) NOT NULL,
    `is_active` BOOLEAN NOT NULL DEFAULT true,
    `createdAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    `updatedAt` DATETIME(3) NOT NULL,

    UNIQUE INDEX `branches_branch_name_s_cid_key`(`branch_name`, `s_cid`),
    PRIMARY KEY (`brn_id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `departments` (
    `dept_id` VARCHAR(9) NOT NULL,
    `dept_code` VARCHAR(9) NOT NULL,
    `dept_name` VARCHAR(60) NOT NULL,
    `is_active` BOOLEAN NOT NULL DEFAULT true,
    `createdAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    `updatedAt` DATETIME(3) NOT NULL,

    UNIQUE INDEX `departments_dept_code_key`(`dept_code`),
    UNIQUE INDEX `departments_dept_name_key`(`dept_name`),
    PRIMARY KEY (`dept_id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `designations` (
    `desig_id` VARCHAR(9) NOT NULL,
    `desig_code` VARCHAR(9) NOT NULL,
    `desig_name` VARCHAR(60) NOT NULL,
    `dept_id` VARCHAR(9) NOT NULL,
    `is_active` BOOLEAN NOT NULL DEFAULT true,
    `createdAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    `updatedAt` DATETIME(3) NOT NULL,

    UNIQUE INDEX `designations_desig_code_key`(`desig_code`),
    PRIMARY KEY (`desig_id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `shift_timings` (
    `shift_id` VARCHAR(9) NOT NULL,
    `shift_code` VARCHAR(9) NOT NULL,
    `shift_name` VARCHAR(40) NOT NULL,
    `start_time` TIME NOT NULL,
    `end_time` TIME NOT NULL,
    `min_hrs_half_day` DOUBLE NOT NULL,
    `min_hrs_full_day` DOUBLE NOT NULL,
    `late_allowed_minutes` INTEGER NULL DEFAULT 0,
    `is_active` BOOLEAN NOT NULL DEFAULT true,
    `createdAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    `updatedAt` DATETIME(3) NOT NULL,

    UNIQUE INDEX `shift_timings_shift_code_key`(`shift_code`),
    PRIMARY KEY (`shift_id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `payroll_methods` (
    `method_id` INTEGER NOT NULL AUTO_INCREMENT,
    `method_code` VARCHAR(9) NOT NULL,
    `method_name` VARCHAR(80) NOT NULL,
    `method_type` VARCHAR(20) NOT NULL,
    `wef` DATE NOT NULL,
    `is_active` BOOLEAN NOT NULL DEFAULT true,
    `is_locked` BOOLEAN NOT NULL DEFAULT false,
    `s_cid` VARCHAR(10) NULL,
    `createdAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    `updatedAt` DATETIME(3) NOT NULL,

    UNIQUE INDEX `payroll_methods_method_code_key`(`method_code`),
    PRIMARY KEY (`method_id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `payroll_method_pay_heads` (
    `id` INTEGER NOT NULL AUTO_INCREMENT,
    `method_id` INTEGER NOT NULL,
    `pay_id` INTEGER NOT NULL,
    `sequence_order` INTEGER NOT NULL DEFAULT 0,
    `display_label` VARCHAR(40) NULL,

    UNIQUE INDEX `payroll_method_pay_heads_method_id_pay_id_key`(`method_id`, `pay_id`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `pay_heads` (
    `pay_id` INTEGER NOT NULL AUTO_INCREMENT,
    `head_code` VARCHAR(9) NOT NULL,
    `head_name` VARCHAR(40) NOT NULL,
    `head_type` VARCHAR(191) NOT NULL,
    `s_cid` VARCHAR(10) NULL,
    `calculation_method` VARCHAR(20) NULL,
    `formula_expression` TEXT NULL,
    `slab_json` TEXT NULL,
    `depends_on_pay_id` INTEGER NULL,
    `percentage_value` DECIMAL(5, 2) NULL,
    `max_cap` DECIMAL(10, 2) NULL,
    `is_esic_applicable` BOOLEAN NOT NULL DEFAULT false,
    `is_pf_applicable` BOOLEAN NOT NULL DEFAULT false,
    `is_ctc_based` BOOLEAN NOT NULL DEFAULT false,
    `is_gross_based` BOOLEAN NOT NULL DEFAULT false,
    `is_manual_entry` BOOLEAN NOT NULL DEFAULT false,
    `display_order` INTEGER NOT NULL DEFAULT 0,
    `is_active` BOOLEAN NOT NULL DEFAULT true,
    `createdAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    `updatedAt` DATETIME(3) NOT NULL,

    UNIQUE INDEX `pay_heads_head_code_key`(`head_code`),
    PRIMARY KEY (`pay_id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `Employee` (
    `emp_id` VARCHAR(9) NOT NULL,
    `pan` VARCHAR(10) NOT NULL,
    `aadhar_no` VARCHAR(16) NOT NULL,
    `gender_id` INTEGER NULL,
    `state_id` INTEGER NULL,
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
    `account_number` VARCHAR(191) NOT NULL,
    `mobile` VARCHAR(191) NOT NULL,
    `emergency_contact` VARCHAR(191) NULL,
    `createdAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    `updatedAt` DATETIME(3) NOT NULL,

    UNIQUE INDEX `Employee_pan_key`(`pan`),
    UNIQUE INDEX `Employee_aadhar_no_key`(`aadhar_no`),
    UNIQUE INDEX `Employee_account_number_key`(`account_number`),
    UNIQUE INDEX `Employee_mobile_key`(`mobile`),
    PRIMARY KEY (`emp_id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `employee_payroll_methods` (
    `id` INTEGER NOT NULL AUTO_INCREMENT,
    `emp_id` VARCHAR(9) NOT NULL,
    `method_id` INTEGER NOT NULL,
    `effective_from` DATE NOT NULL,
    `effective_to` DATE NULL,
    `is_ctc_based` BOOLEAN NOT NULL DEFAULT false,
    `annual_ctc` DECIMAL(14, 2) NULL,
    `createdAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    `updatedAt` DATETIME(3) NOT NULL,

    INDEX `employee_payroll_methods_emp_id_effective_from_idx`(`emp_id`, `effective_from`),
    UNIQUE INDEX `employee_payroll_methods_emp_id_effective_from_key`(`emp_id`, `effective_from`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `attendance` (
    `attendance_id` INTEGER NOT NULL AUTO_INCREMENT,
    `emp_id` VARCHAR(9) NOT NULL,
    `date` DATE NOT NULL,
    `status` VARCHAR(20) NOT NULL,
    `leave_type_id` INTEGER NULL,
    `hours_worked` DOUBLE NULL,
    `approved_by` VARCHAR(9) NULL,
    `approved_at` DATETIME(3) NULL,
    `remarks` TEXT NULL,
    `createdAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    `updatedAt` DATETIME(3) NOT NULL,

    UNIQUE INDEX `attendance_emp_id_date_key`(`emp_id`, `date`),
    PRIMARY KEY (`attendance_id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `salary_structure` (
    `structure_id` INTEGER NOT NULL AUTO_INCREMENT,
    `emp_id` VARCHAR(9) NOT NULL,
    `pay_head_name` VARCHAR(40) NOT NULL,
    `pay_head_type` VARCHAR(20) NOT NULL,
    `amount` DECIMAL(10, 2) NOT NULL,
    `is_percentage` BOOLEAN NOT NULL DEFAULT false,
    `percentage` DECIMAL(5, 2) NULL,
    `effective_from` DATE NOT NULL,
    `effective_to` DATE NULL,
    `createdAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    `updatedAt` DATETIME(3) NOT NULL,

    PRIMARY KEY (`structure_id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `payroll` (
    `payroll_id` INTEGER NOT NULL AUTO_INCREMENT,
    `emp_id` VARCHAR(9) NOT NULL,
    `month` INTEGER NOT NULL,
    `year` INTEGER NOT NULL,
    `days_in_month` INTEGER NOT NULL,
    `days_present` INTEGER NOT NULL,
    `days_absent` INTEGER NOT NULL,
    `paid_leaves` INTEGER NOT NULL,
    `sundays` INTEGER NOT NULL,
    `basic_earned` DECIMAL(10, 2) NOT NULL,
    `hra_earned` DECIMAL(10, 2) NOT NULL,
    `other_earnings` DECIMAL(10, 2) NOT NULL,
    `gross_earnings` DECIMAL(10, 2) NOT NULL,
    `pf_deduction` DECIMAL(10, 2) NOT NULL,
    `esic_deduction` DECIMAL(10, 2) NOT NULL,
    `pt_deduction` DECIMAL(10, 2) NOT NULL,
    `other_deductions` DECIMAL(10, 2) NOT NULL,
    `total_deductions` DECIMAL(10, 2) NOT NULL,
    `net_payable` DECIMAL(10, 2) NOT NULL,
    `status` VARCHAR(20) NOT NULL,
    `approved_by` VARCHAR(9) NULL,
    `approved_at` DATETIME(3) NULL,
    `paid_on` DATETIME(3) NULL,
    `createdAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    `updatedAt` DATETIME(3) NOT NULL,

    UNIQUE INDEX `payroll_emp_id_month_year_key`(`emp_id`, `month`, `year`),
    PRIMARY KEY (`payroll_id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `roles` (
    `role_id` INTEGER NOT NULL AUTO_INCREMENT,
    `role_name` VARCHAR(40) NOT NULL,
    `description` VARCHAR(255) NULL,
    `permissions_json` TEXT NULL,
    `createdAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    `updatedAt` DATETIME(3) NOT NULL,

    UNIQUE INDEX `roles_role_name_key`(`role_name`),
    PRIMARY KEY (`role_id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `app_users` (
    `user_id` INTEGER NOT NULL AUTO_INCREMENT,
    `username` VARCHAR(40) NOT NULL,
    `password_hash` VARCHAR(255) NOT NULL,
    `role_id` INTEGER NOT NULL,
    `g_cid` VARCHAR(9) NULL,
    `s_cid` VARCHAR(10) NULL,
    `brn_id` VARCHAR(9) NULL,
    `is_active` BOOLEAN NOT NULL DEFAULT true,
    `createdAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    `updatedAt` DATETIME(3) NOT NULL,

    UNIQUE INDEX `app_users_username_key`(`username`),
    PRIMARY KEY (`user_id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `leave_types` (
    `leave_type_id` INTEGER NOT NULL AUTO_INCREMENT,
    `name` VARCHAR(40) NOT NULL,
    `code` VARCHAR(20) NOT NULL,
    `is_paid` BOOLEAN NOT NULL DEFAULT false,
    `yearly_limit` INTEGER NULL,
    `s_cid` VARCHAR(10) NULL,
    `is_active` BOOLEAN NOT NULL DEFAULT true,
    `createdAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    `updatedAt` DATETIME(3) NOT NULL,

    UNIQUE INDEX `leave_types_code_s_cid_key`(`code`, `s_cid`),
    PRIMARY KEY (`leave_type_id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `employee_leave_balances` (
    `balance_id` INTEGER NOT NULL AUTO_INCREMENT,
    `emp_id` VARCHAR(9) NOT NULL,
    `leave_type_id` INTEGER NOT NULL,
    `year` INTEGER NOT NULL,
    `used_days` DOUBLE NOT NULL DEFAULT 0,
    `allocated_days` DOUBLE NOT NULL DEFAULT 0,
    `createdAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    `updatedAt` DATETIME(3) NOT NULL,

    UNIQUE INDEX `employee_leave_balances_emp_id_leave_type_id_year_key`(`emp_id`, `leave_type_id`, `year`),
    PRIMARY KEY (`balance_id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `leave_requests` (
    `leave_request_id` INTEGER NOT NULL AUTO_INCREMENT,
    `emp_id` VARCHAR(9) NOT NULL,
    `leave_type_id` INTEGER NOT NULL,
    `from_date` DATE NOT NULL,
    `to_date` DATE NOT NULL,
    `days_count` DOUBLE NOT NULL,
    `status` VARCHAR(20) NOT NULL,
    `remarks` TEXT NULL,
    `approved_by` VARCHAR(9) NULL,
    `approved_at` DATETIME(3) NULL,
    `createdAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    `updatedAt` DATETIME(3) NOT NULL,

    PRIMARY KEY (`leave_request_id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `holidays` (
    `holiday_id` INTEGER NOT NULL AUTO_INCREMENT,
    `g_cid` VARCHAR(9) NOT NULL,
    `holiday_date` DATE NOT NULL,
    `holiday_name` VARCHAR(80) NOT NULL,
    `is_paid` BOOLEAN NOT NULL DEFAULT true,
    `is_active` BOOLEAN NOT NULL DEFAULT true,
    `createdAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    `updatedAt` DATETIME(3) NOT NULL,

    UNIQUE INDEX `holidays_g_cid_holiday_date_key`(`g_cid`, `holiday_date`),
    PRIMARY KEY (`holiday_id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `payroll_rules` (
    `payroll_rule_id` INTEGER NOT NULL AUTO_INCREMENT,
    `s_cid` VARCHAR(10) NOT NULL,
    `rule_name` VARCHAR(80) NOT NULL,
    `expression_text` TEXT NOT NULL,
    `condition_expression` TEXT NULL,
    `parsed_blocks` TEXT NULL,
    `target_pay_id` INTEGER NULL,
    `is_active` BOOLEAN NOT NULL DEFAULT true,
    `createdAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    `updatedAt` DATETIME(3) NOT NULL,

    PRIMARY KEY (`payroll_rule_id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `app_settings` (
    `setting_id` INTEGER NOT NULL AUTO_INCREMENT,
    `setting_key` VARCHAR(80) NOT NULL,
    `setting_value` TEXT NOT NULL,
    `setting_scope` VARCHAR(20) NOT NULL DEFAULT 'GLOBAL',
    `scope_ref` VARCHAR(20) NULL,
    `createdAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    `updatedAt` DATETIME(3) NOT NULL,

    UNIQUE INDEX `app_settings_setting_key_key`(`setting_key`),
    PRIMARY KEY (`setting_id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `genders` (
    `gender_id` INTEGER NOT NULL AUTO_INCREMENT,
    `gender_code` VARCHAR(9) NOT NULL,
    `gender_name` VARCHAR(20) NOT NULL,
    `is_active` BOOLEAN NOT NULL DEFAULT true,
    `createdAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    `updatedAt` DATETIME(3) NOT NULL,

    UNIQUE INDEX `genders_gender_code_key`(`gender_code`),
    PRIMARY KEY (`gender_id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `states` (
    `state_id` INTEGER NOT NULL AUTO_INCREMENT,
    `state_code` VARCHAR(9) NOT NULL,
    `state_name` VARCHAR(60) NOT NULL,
    `country` VARCHAR(40) NOT NULL,
    `is_active` BOOLEAN NOT NULL DEFAULT true,
    `createdAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    `updatedAt` DATETIME(3) NOT NULL,

    UNIQUE INDEX `states_state_code_key`(`state_code`),
    PRIMARY KEY (`state_id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `reimbursement_policies` (
    `policy_id` INTEGER NOT NULL AUTO_INCREMENT,
    `policy_code` VARCHAR(9) NOT NULL,
    `policy_name` VARCHAR(80) NOT NULL,
    `rate_per_unit` DECIMAL(10, 2) NOT NULL,
    `unit` VARCHAR(20) NOT NULL,
    `max_per_month` DECIMAL(10, 2) NULL,
    `requires_approval` BOOLEAN NOT NULL DEFAULT true,
    `s_cid` VARCHAR(10) NULL,
    `is_active` BOOLEAN NOT NULL DEFAULT true,
    `createdAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    `updatedAt` DATETIME(3) NOT NULL,

    UNIQUE INDEX `reimbursement_policies_policy_code_key`(`policy_code`),
    PRIMARY KEY (`policy_id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `reimbursements` (
    `reimb_id` INTEGER NOT NULL AUTO_INCREMENT,
    `emp_id` VARCHAR(9) NOT NULL,
    `policy_id` INTEGER NOT NULL,
    `quantity` DECIMAL(10, 2) NOT NULL,
    `amount` DECIMAL(10, 2) NOT NULL,
    `month` INTEGER NOT NULL,
    `year` INTEGER NOT NULL,
    `status` VARCHAR(20) NOT NULL,
    `approved_by` VARCHAR(9) NULL,
    `approved_at` DATETIME(3) NULL,
    `remarks` TEXT NULL,
    `createdAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    `updatedAt` DATETIME(3) NOT NULL,

    UNIQUE INDEX `reimbursements_emp_id_policy_id_month_year_key`(`emp_id`, `policy_id`, `month`, `year`),
    PRIMARY KEY (`reimb_id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- AddForeignKey
ALTER TABLE `SubCompany` ADD CONSTRAINT `SubCompany_g_cid_fkey` FOREIGN KEY (`g_cid`) REFERENCES `GroupCompany`(`g_cid`) ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `branches` ADD CONSTRAINT `branches_s_cid_fkey` FOREIGN KEY (`s_cid`) REFERENCES `SubCompany`(`s_cmp_id`) ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `designations` ADD CONSTRAINT `designations_dept_id_fkey` FOREIGN KEY (`dept_id`) REFERENCES `departments`(`dept_id`) ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `payroll_methods` ADD CONSTRAINT `payroll_methods_s_cid_fkey` FOREIGN KEY (`s_cid`) REFERENCES `SubCompany`(`s_cmp_id`) ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `payroll_method_pay_heads` ADD CONSTRAINT `payroll_method_pay_heads_method_id_fkey` FOREIGN KEY (`method_id`) REFERENCES `payroll_methods`(`method_id`) ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `payroll_method_pay_heads` ADD CONSTRAINT `payroll_method_pay_heads_pay_id_fkey` FOREIGN KEY (`pay_id`) REFERENCES `pay_heads`(`pay_id`) ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `pay_heads` ADD CONSTRAINT `pay_heads_depends_on_pay_id_fkey` FOREIGN KEY (`depends_on_pay_id`) REFERENCES `pay_heads`(`pay_id`) ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `pay_heads` ADD CONSTRAINT `pay_heads_s_cid_fkey` FOREIGN KEY (`s_cid`) REFERENCES `SubCompany`(`s_cmp_id`) ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `Employee` ADD CONSTRAINT `Employee_s_cid_fkey` FOREIGN KEY (`s_cid`) REFERENCES `SubCompany`(`s_cmp_id`) ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `Employee` ADD CONSTRAINT `Employee_brn_id_fkey` FOREIGN KEY (`brn_id`) REFERENCES `branches`(`brn_id`) ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `Employee` ADD CONSTRAINT `Employee_dept_id_fkey` FOREIGN KEY (`dept_id`) REFERENCES `departments`(`dept_id`) ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `Employee` ADD CONSTRAINT `Employee_desig_id_fkey` FOREIGN KEY (`desig_id`) REFERENCES `designations`(`desig_id`) ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `Employee` ADD CONSTRAINT `Employee_shift_id_fkey` FOREIGN KEY (`shift_id`) REFERENCES `shift_timings`(`shift_id`) ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `Employee` ADD CONSTRAINT `Employee_gender_id_fkey` FOREIGN KEY (`gender_id`) REFERENCES `genders`(`gender_id`) ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `Employee` ADD CONSTRAINT `Employee_state_id_fkey` FOREIGN KEY (`state_id`) REFERENCES `states`(`state_id`) ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `Employee` ADD CONSTRAINT `Employee_reporting_to_fkey` FOREIGN KEY (`reporting_to`) REFERENCES `Employee`(`emp_id`) ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `employee_payroll_methods` ADD CONSTRAINT `employee_payroll_methods_emp_id_fkey` FOREIGN KEY (`emp_id`) REFERENCES `Employee`(`emp_id`) ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `employee_payroll_methods` ADD CONSTRAINT `employee_payroll_methods_method_id_fkey` FOREIGN KEY (`method_id`) REFERENCES `payroll_methods`(`method_id`) ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `attendance` ADD CONSTRAINT `attendance_emp_id_fkey` FOREIGN KEY (`emp_id`) REFERENCES `Employee`(`emp_id`) ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `attendance` ADD CONSTRAINT `attendance_leave_type_id_fkey` FOREIGN KEY (`leave_type_id`) REFERENCES `leave_types`(`leave_type_id`) ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `salary_structure` ADD CONSTRAINT `salary_structure_emp_id_fkey` FOREIGN KEY (`emp_id`) REFERENCES `Employee`(`emp_id`) ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `payroll` ADD CONSTRAINT `payroll_emp_id_fkey` FOREIGN KEY (`emp_id`) REFERENCES `Employee`(`emp_id`) ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `app_users` ADD CONSTRAINT `app_users_role_id_fkey` FOREIGN KEY (`role_id`) REFERENCES `roles`(`role_id`) ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `app_users` ADD CONSTRAINT `app_users_g_cid_fkey` FOREIGN KEY (`g_cid`) REFERENCES `GroupCompany`(`g_cid`) ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `app_users` ADD CONSTRAINT `app_users_s_cid_fkey` FOREIGN KEY (`s_cid`) REFERENCES `SubCompany`(`s_cmp_id`) ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `app_users` ADD CONSTRAINT `app_users_brn_id_fkey` FOREIGN KEY (`brn_id`) REFERENCES `branches`(`brn_id`) ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `leave_types` ADD CONSTRAINT `leave_types_s_cid_fkey` FOREIGN KEY (`s_cid`) REFERENCES `SubCompany`(`s_cmp_id`) ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `employee_leave_balances` ADD CONSTRAINT `employee_leave_balances_emp_id_fkey` FOREIGN KEY (`emp_id`) REFERENCES `Employee`(`emp_id`) ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `employee_leave_balances` ADD CONSTRAINT `employee_leave_balances_leave_type_id_fkey` FOREIGN KEY (`leave_type_id`) REFERENCES `leave_types`(`leave_type_id`) ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `leave_requests` ADD CONSTRAINT `leave_requests_emp_id_fkey` FOREIGN KEY (`emp_id`) REFERENCES `Employee`(`emp_id`) ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `leave_requests` ADD CONSTRAINT `leave_requests_leave_type_id_fkey` FOREIGN KEY (`leave_type_id`) REFERENCES `leave_types`(`leave_type_id`) ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `holidays` ADD CONSTRAINT `holidays_g_cid_fkey` FOREIGN KEY (`g_cid`) REFERENCES `GroupCompany`(`g_cid`) ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `payroll_rules` ADD CONSTRAINT `payroll_rules_s_cid_fkey` FOREIGN KEY (`s_cid`) REFERENCES `SubCompany`(`s_cmp_id`) ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `payroll_rules` ADD CONSTRAINT `payroll_rules_target_pay_id_fkey` FOREIGN KEY (`target_pay_id`) REFERENCES `pay_heads`(`pay_id`) ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `reimbursement_policies` ADD CONSTRAINT `reimbursement_policies_s_cid_fkey` FOREIGN KEY (`s_cid`) REFERENCES `SubCompany`(`s_cmp_id`) ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `reimbursements` ADD CONSTRAINT `reimbursements_emp_id_fkey` FOREIGN KEY (`emp_id`) REFERENCES `Employee`(`emp_id`) ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `reimbursements` ADD CONSTRAINT `reimbursements_policy_id_fkey` FOREIGN KEY (`policy_id`) REFERENCES `reimbursement_policies`(`policy_id`) ON DELETE CASCADE ON UPDATE CASCADE;
