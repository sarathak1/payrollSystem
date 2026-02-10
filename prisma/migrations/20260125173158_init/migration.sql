-- CreateTable
CREATE TABLE `GroupCompany` (
    `g_cid` VARCHAR(9) NOT NULL,
    `g_company_name` VARCHAR(30) NOT NULL,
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
    `createdAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    `updatedAt` DATETIME(3) NOT NULL,

    PRIMARY KEY (`s_cmp_id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `branches` (
    `brn_id` INTEGER NOT NULL AUTO_INCREMENT,
    `branch_name` VARCHAR(40) NOT NULL,
    `s_cid` VARCHAR(10) NOT NULL,
    `createdAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    `updatedAt` DATETIME(3) NOT NULL,

    PRIMARY KEY (`brn_id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `departments` (
    `dept_id` INTEGER NOT NULL AUTO_INCREMENT,
    `dept_name` VARCHAR(40) NOT NULL,
    `createdAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    `updatedAt` DATETIME(3) NOT NULL,

    PRIMARY KEY (`dept_id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `designations` (
    `desig_id` INTEGER NOT NULL AUTO_INCREMENT,
    `desig_name` VARCHAR(40) NOT NULL,
    `dept_id` INTEGER NOT NULL,
    `createdAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    `updatedAt` DATETIME(3) NOT NULL,

    PRIMARY KEY (`desig_id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `shift_timings` (
    `shift_id` INTEGER NOT NULL AUTO_INCREMENT,
    `shift_name` VARCHAR(40) NOT NULL,
    `start_time` TIME NOT NULL,
    `end_time` TIME NOT NULL,
    `min_hrs_half_day` DOUBLE NOT NULL,
    `min_hrs_full_day` DOUBLE NOT NULL,
    `createdAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    `updatedAt` DATETIME(3) NOT NULL,

    PRIMARY KEY (`shift_id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `pay_heads` (
    `pay_id` INTEGER NOT NULL AUTO_INCREMENT,
    `head_name` VARCHAR(40) NOT NULL,
    `head_type` VARCHAR(191) NOT NULL,
    `createdAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    `updatedAt` DATETIME(3) NOT NULL,

    PRIMARY KEY (`pay_id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `Employee` (
    `emp_id` VARCHAR(9) NOT NULL,
    `pan` VARCHAR(10) NOT NULL,
    `aadhar_no` VARCHAR(16) NOT NULL,
    `s_cid` VARCHAR(10) NOT NULL,
    `brn_id` INTEGER NULL,
    `dept_id` INTEGER NULL,
    `desig_id` INTEGER NULL,
    `shift_id` INTEGER NULL,
    `reporting_to` VARCHAR(9) NULL,
    `esic_number` VARCHAR(17) NULL,
    `pf_number` VARCHAR(22) NULL,
    `dob` DATE NOT NULL,
    `doj` DATE NOT NULL,
    `payroll_start_date` DATE NOT NULL,
    `calculation_method` VARCHAR(6) NOT NULL,
    `bank_name` VARCHAR(191) NOT NULL,
    `ifsc` VARCHAR(191) NOT NULL,
    `account_number` VARCHAR(191) NOT NULL,
    `mobile` VARCHAR(191) NOT NULL,
    `emergency_contact` VARCHAR(191) NOT NULL,
    `createdAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    `updatedAt` DATETIME(3) NOT NULL,

    UNIQUE INDEX `Employee_pan_key`(`pan`),
    UNIQUE INDEX `Employee_aadhar_no_key`(`aadhar_no`),
    UNIQUE INDEX `Employee_account_number_key`(`account_number`),
    UNIQUE INDEX `Employee_mobile_key`(`mobile`),
    PRIMARY KEY (`emp_id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- AddForeignKey
ALTER TABLE `SubCompany` ADD CONSTRAINT `SubCompany_g_cid_fkey` FOREIGN KEY (`g_cid`) REFERENCES `GroupCompany`(`g_cid`) ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `branches` ADD CONSTRAINT `branches_s_cid_fkey` FOREIGN KEY (`s_cid`) REFERENCES `SubCompany`(`s_cmp_id`) ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `designations` ADD CONSTRAINT `designations_dept_id_fkey` FOREIGN KEY (`dept_id`) REFERENCES `departments`(`dept_id`) ON DELETE CASCADE ON UPDATE CASCADE;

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
ALTER TABLE `Employee` ADD CONSTRAINT `Employee_reporting_to_fkey` FOREIGN KEY (`reporting_to`) REFERENCES `Employee`(`emp_id`) ON DELETE SET NULL ON UPDATE CASCADE;
