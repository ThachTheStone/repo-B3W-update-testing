-- Synthetic local accounts, password: 1. Not for public production deployment.
UPDATE [core].[users]
SET password_hash = '$2a$11$HWcRgUvFaROkssbvAG.1COvFAbaL1dHcF0tCNYHP5B3vyCsdSGZ0O'
WHERE email IN ('customer.one@example.test', 'customer.two@example.test', 'staff.hcm@example.test', 'manager.hcm@example.test', 'operations@example.test', 'administrator@example.test');
UPDATE [core].[customer_profiles] SET identity_number = '079200000001' WHERE user_id = 1;
UPDATE [core].[customer_profiles] SET identity_number = '079200000002' WHERE user_id = 2;
