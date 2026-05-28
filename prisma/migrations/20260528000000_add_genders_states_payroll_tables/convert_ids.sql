-- Convert INT PKs/FKs to VARCHAR(9) — all FKs already dropped by prior migrations
-- Safe to run: all referencing tables are empty

ALTER TABLE branches MODIFY COLUMN brn_id VARCHAR(9) NOT NULL;

ALTER TABLE Employee MODIFY COLUMN emp_id VARCHAR(9) NOT NULL;
ALTER TABLE Employee MODIFY COLUMN brn_id VARCHAR(9) NULL;
ALTER TABLE Employee MODIFY COLUMN dept_id VARCHAR(9) NULL;
ALTER TABLE Employee MODIFY COLUMN desig_id VARCHAR(9) NULL;
ALTER TABLE Employee MODIFY COLUMN shift_id VARCHAR(9) NULL;

ALTER TABLE departments MODIFY COLUMN dept_id VARCHAR(9) NOT NULL;

ALTER TABLE designations MODIFY COLUMN desig_id VARCHAR(9) NOT NULL;
ALTER TABLE designations MODIFY COLUMN dept_id VARCHAR(9) NOT NULL;

ALTER TABLE shift_timings MODIFY COLUMN shift_id VARCHAR(9) NOT NULL;

ALTER TABLE app_users MODIFY COLUMN brn_id VARCHAR(9) NULL;

ALTER TABLE employee_payroll_methods MODIFY COLUMN emp_id VARCHAR(9) NOT NULL;

ALTER TABLE payroll MODIFY COLUMN emp_id VARCHAR(9) NOT NULL;

SELECT 'INT->VARCHAR conversion complete' AS status;
