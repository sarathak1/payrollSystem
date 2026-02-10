-- AlterTable
ALTER TABLE `Employee` MODIFY `calculation_method` VARCHAR(10) NOT NULL;

-- CreateTable
CREATE TABLE `attendance` (
    `attendance_id` INTEGER NOT NULL AUTO_INCREMENT,
    `emp_id` VARCHAR(9) NOT NULL,
    `date` DATE NOT NULL,
    `status` VARCHAR(10) NOT NULL,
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

-- AddForeignKey
ALTER TABLE `attendance` ADD CONSTRAINT `attendance_emp_id_fkey` FOREIGN KEY (`emp_id`) REFERENCES `Employee`(`emp_id`) ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `salary_structure` ADD CONSTRAINT `salary_structure_emp_id_fkey` FOREIGN KEY (`emp_id`) REFERENCES `Employee`(`emp_id`) ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `payroll` ADD CONSTRAINT `payroll_emp_id_fkey` FOREIGN KEY (`emp_id`) REFERENCES `Employee`(`emp_id`) ON DELETE CASCADE ON UPDATE CASCADE;
