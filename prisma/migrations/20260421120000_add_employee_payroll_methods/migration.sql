-- CreateTable
CREATE TABLE `employee_payroll_methods` (
    `method_id` INTEGER NOT NULL AUTO_INCREMENT,
    `emp_id` VARCHAR(9) NOT NULL,
    `calculation_method` VARCHAR(20) NOT NULL,
    `effective_from` DATE NOT NULL,
    `effective_to` DATE NULL,
    `createdAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    `updatedAt` DATETIME(3) NOT NULL,

    UNIQUE INDEX `employee_payroll_methods_emp_id_effective_from_key`(`emp_id`, `effective_from`),
    INDEX `employee_payroll_methods_emp_id_effective_from_idx`(`emp_id`, `effective_from`),
    PRIMARY KEY (`method_id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- AddForeignKey
ALTER TABLE `employee_payroll_methods` ADD CONSTRAINT `employee_payroll_methods_emp_id_fkey` FOREIGN KEY (`emp_id`) REFERENCES `Employee`(`emp_id`) ON DELETE CASCADE ON UPDATE CASCADE;
