-- Fix missing columns and wrong sequence counters

-- pay_heads needs s_cid (nullable, references SubCompany)
ALTER TABLE pay_heads ADD COLUMN s_cid VARCHAR(10) NULL;
ALTER TABLE pay_heads ADD CONSTRAINT pay_heads_s_cid_fkey FOREIGN KEY (s_cid) REFERENCES SubCompany(s_cmp_id) ON DELETE SET NULL ON UPDATE CASCADE;

-- Fix AppSetting sequence counters to match seeded data
-- branches: seeded 5 records (BR-0001 to BR-0005), next should be 6
UPDATE app_settings SET current_value = '6' WHERE setting_key = 'branch_seq';
-- departments: seeded 6 records (DEPT-0001 to DEPT-0006), next should be 7
UPDATE app_settings SET current_value = '7' WHERE setting_key = 'dept_seq';
-- designations: seeded 8 records (DESG-0001 to DESG-0008), next should be 9
UPDATE app_settings SET current_value = '9' WHERE setting_key = 'desig_seq';
-- shift timings: seeded 4 records (SHFT-0001 to SHFT-0004), next should be 5
UPDATE app_settings SET current_value = '5' WHERE setting_key = 'shift_seq';
-- employees: seeded 3 records (EMP-0001 to EMP-0003), next should be 4
UPDATE app_settings SET current_value = '4' WHERE setting_key = 'emp_seq';
-- pay heads: seeded 0 (no pay heads in seeder), next should be 1
UPDATE app_settings SET current_value = '1' WHERE setting_key = 'payhead_earn_seq';
UPDATE app_settings SET current_value = '1' WHERE setting_key = 'payhead_ded_seq';
UPDATE app_settings SET current_value = '1' WHERE setting_key = 'payhead_reimb_seq';

SELECT 'Fixes applied' AS status;
