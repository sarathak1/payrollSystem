-- ============================================================
-- Fix: Convert INT PKs/FKs to VARCHAR(9) to match Prisma schema
-- Safe because tables are empty — no data loss.
-- ============================================================

-- 1. BRANCHES: brn_id INT -> VARCHAR(9)
-- Employee, SubCompany, AppUser all reference branches.brn_id
ALTER TABLE `branches` ADD COLUMN `brn_id_new` VARCHAR(9) NULL;
UPDATE `branches` SET `brn_id_new` = LPAD(`brn_id`, 9, '0');
ALTER TABLE `branches` DROP COLUMN `brn_id`;
ALTER TABLE `branches` CHANGE COLUMN `brn_id_new` `brn_id` VARCHAR(9) NOT NULL;

-- 2. EMPLOYEE: brn_id INT -> VARCHAR(9), dept_id INT -> VARCHAR(9), desig_id INT -> VARCHAR(9), emp_id INT -> VARCHAR(9)
ALTER TABLE `Employee` ADD COLUMN `emp_id_new` VARCHAR(9) NULL;
UPDATE `Employee` SET `emp_id_new` = LPAD(`emp_id`, 9, '0');
ALTER TABLE `Employee` DROP COLUMN `emp_id`;
ALTER TABLE `Employee` CHANGE COLUMN `emp_id_new` `emp_id` VARCHAR(9) NOT NULL;

ALTER TABLE `Employee` ADD COLUMN `brn_id_new` VARCHAR(9) NULL;
UPDATE `Employee` SET `brn_id_new` = LPAD(`brn_id`, 9, '0');
ALTER TABLE `Employee` DROP COLUMN `brn_id`;
ALTER TABLE `Employee` CHANGE COLUMN `brn_id_new` `brn_id` VARCHAR(9) NULL;

ALTER TABLE `Employee` ADD COLUMN `dept_id_new` VARCHAR(9) NULL;
UPDATE `Employee` SET `dept_id_new` = LPAD(`dept_id`, 9, '0');
ALTER TABLE `Employee` DROP COLUMN `dept_id`;
ALTER TABLE `Employee` CHANGE COLUMN `dept_id_new` `dept_id` VARCHAR(9) NULL;

ALTER TABLE `Employee` ADD COLUMN `desig_id_new` VARCHAR(9) NULL;
UPDATE `Employee` SET `desig_id_new` = LPAD(`desig_id`, 9, '0');
ALTER TABLE `Employee` DROP COLUMN `desig_id`;
ALTER TABLE `Employee` CHANGE COLUMN `desig_id_new` `desig_id` VARCHAR(9) NULL;

ALTER TABLE `Employee` ADD COLUMN `shift_id_new` VARCHAR(9) NULL;
UPDATE `Employee` SET `shift_id_new` = LPAD(`shift_id`, 9, '0');
ALTER TABLE `Employee` DROP COLUMN `shift_id`;
ALTER TABLE `Employee` CHANGE COLUMN `shift_id_new` `shift_id` VARCHAR(9) NULL;

-- 3. SUB-COMPANY: s_cid VARCHAR(10) - already correct in DB
-- 4. AppUser: brn_id INT -> VARCHAR(9)
ALTER TABLE `AppUser` ADD COLUMN `brn_id_new` VARCHAR(9) NULL;
UPDATE `AppUser` SET `brn_id_new` = LPAD(`brn_id`, 9, '0') WHERE `brn_id` IS NOT NULL;
ALTER TABLE `AppUser` DROP COLUMN `brn_id`;
ALTER TABLE `AppUser` CHANGE COLUMN `brn_id_new` `brn_id` VARCHAR(9) NULL;

-- 5. employee_payroll_methods: emp_id INT -> VARCHAR(9), shift_id already INT
ALTER TABLE `employee_payroll_methods` ADD COLUMN `emp_id_new` VARCHAR(9) NULL;
UPDATE `employee_payroll_methods` SET `emp_id_new` = LPAD(`emp_id`, 9, '0') WHERE `emp_id` IS NOT NULL;
ALTER TABLE `employee_payroll_methods` DROP COLUMN `emp_id`;
ALTER TABLE `employee_payroll_methods` CHANGE COLUMN `emp_id_new` `emp_id` VARCHAR(9) NOT NULL;

-- 6. payroll: emp_id INT -> VARCHAR(9)
ALTER TABLE `payroll` ADD COLUMN `emp_id_new` VARCHAR(9) NULL;
UPDATE `payroll` SET `emp_id_new` = LPAD(`emp_id`, 9, '0') WHERE `emp_id` IS NOT NULL;
ALTER TABLE `payroll` DROP COLUMN `emp_id`;
ALTER TABLE `payroll` CHANGE COLUMN `emp_id_new` `emp_id` VARCHAR(9) NOT NULL;

-- 7. Add is_active and code columns to existing Prisma tables
ALTER TABLE `SubCompany` ADD COLUMN `is_active` BOOLEAN NOT NULL DEFAULT true;

ALTER TABLE `branches` ADD COLUMN `is_active` BOOLEAN NOT NULL DEFAULT true;
ALTER TABLE `branches` ADD COLUMN `branch_code` VARCHAR(9) NULL;
ALTER TABLE `branches` ADD UNIQUE INDEX `branches_branch_code_key`(`branch_code`);

ALTER TABLE `departments` ADD COLUMN `dept_code` VARCHAR(9) NULL;
ALTER TABLE `departments` ADD COLUMN `is_active` BOOLEAN NOT NULL DEFAULT true;
ALTER TABLE `departments` ADD UNIQUE INDEX `departments_dept_code_key`(`dept_code`);

ALTER TABLE `designations` ADD COLUMN `desig_code` VARCHAR(9) NULL;
ALTER TABLE `designations` ADD COLUMN `is_active` BOOLEAN NOT NULL DEFAULT true;
ALTER TABLE `designations` ADD UNIQUE INDEX `designations_desig_code_key`(`desig_code`);

ALTER TABLE `shift_timings` ADD COLUMN `shift_code` VARCHAR(9) NULL;
ALTER TABLE `shift_timings` ADD COLUMN `is_active` BOOLEAN NOT NULL DEFAULT true;
ALTER TABLE `shift_timings` ADD COLUMN `late_allowed_minutes` INT NOT NULL DEFAULT 0;
ALTER TABLE `shift_timings` ADD UNIQUE INDEX `shift_timings_shift_code_key`(`shift_code`);

ALTER TABLE `pay_heads` ADD COLUMN `head_code` VARCHAR(9) NULL;
ALTER TABLE `pay_heads` ADD COLUMN `calculation_method` VARCHAR(20) NULL;
ALTER TABLE `pay_heads` ADD COLUMN `formula_expression` TEXT NULL;
ALTER TABLE `pay_heads` ADD COLUMN `slab_json` TEXT NULL;
ALTER TABLE `pay_heads` ADD COLUMN `depends_on_pay_id` INT NULL;
ALTER TABLE `pay_heads` ADD COLUMN `percentage_value` DECIMAL(5, 2) NULL;
ALTER TABLE `pay_heads` ADD COLUMN `max_cap` DECIMAL(10, 2) NULL;
ALTER TABLE `pay_heads` ADD COLUMN `is_esic_applicable` BOOLEAN NOT NULL DEFAULT false;
ALTER TABLE `pay_heads` ADD COLUMN `is_pf_applicable` BOOLEAN NOT NULL DEFAULT false;
ALTER TABLE `pay_heads` ADD COLUMN `is_ctc_based` BOOLEAN NOT NULL DEFAULT false;
ALTER TABLE `pay_heads` ADD COLUMN `is_gross_based` BOOLEAN NOT NULL DEFAULT false;
ALTER TABLE `pay_heads` ADD COLUMN `is_manual_entry` BOOLEAN NOT NULL DEFAULT false;
ALTER TABLE `pay_heads` ADD COLUMN `display_order` INT NOT NULL DEFAULT 0;
ALTER TABLE `pay_heads` ADD COLUMN `is_active` BOOLEAN NOT NULL DEFAULT true;
ALTER TABLE `pay_heads` ADD UNIQUE INDEX `pay_heads_head_code_key`(`head_code`);

ALTER TABLE `employee_payroll_methods` ADD UNIQUE INDEX `employee_payroll_methods_emp_id_effective_from_key`(`emp_id`, `effective_from`);
ALTER TABLE `employee_payroll_methods` ADD INDEX `employee_payroll_methods_emp_id_effective_from_idx`(`emp_id`, `effective_from`);

ALTER TABLE `payroll` ADD UNIQUE INDEX `payroll_emp_id_month_year_key`(`emp_id`, `month`, `year`);
