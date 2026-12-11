-- Migration: Split Business Operations Manager into its own distinct 5th role.
-- Safe & idempotent: can be executed repeatedly against existing SQL Server / LocalDB databases.
SET NOCOUNT ON;
SET XACT_ABORT ON;

BEGIN TRANSACTION;

-- 1. Replace CHECK constraint on [core].[roles].[code] so all 5 role codes are valid
DECLARE @dropSql nvarchar(max) = N'';
SELECT @dropSql = @dropSql + N'ALTER TABLE [core].[roles] DROP CONSTRAINT ' + QUOTENAME(cc.name) + N';'
FROM sys.check_constraints cc
WHERE cc.parent_object_id = OBJECT_ID(N'[core].[roles]')
  AND cc.definition LIKE N'%code%';

IF LEN(@dropSql) > 0
    EXEC sp_executesql @dropSql;

IF NOT EXISTS (
    SELECT 1 FROM sys.check_constraints
    WHERE parent_object_id = OBJECT_ID(N'[core].[roles]')
      AND name = N'CK_core_roles_code'
)
BEGIN
    ALTER TABLE [core].[roles] ADD CONSTRAINT [CK_core_roles_code]
    CHECK (code IN (
        'storage_customer',
        'facility_staff',
        'facility_manager',
        'business_operations_manager',
        'system_administrator'
    ));
END;

-- 2. Ensure role 'business_operations_manager' exists
IF NOT EXISTS (SELECT 1 FROM [core].[roles] WHERE code = 'business_operations_manager')
BEGIN
    IF NOT EXISTS (SELECT 1 FROM [core].[roles] WHERE id = 5)
    BEGIN
        SET IDENTITY_INSERT [core].[roles] ON;
        INSERT INTO [core].[roles] (id, code, display_name, description)
        VALUES (
            5,
            'business_operations_manager',
            'Business Operations Manager',
            'System-wide facilities, rental policies, pricing rules and operations reporting'
        );
        SET IDENTITY_INSERT [core].[roles] OFF;
    END
    ELSE
    BEGIN
        INSERT INTO [core].[roles] (code, display_name, description)
        VALUES (
            'business_operations_manager',
            'Business Operations Manager',
            'System-wide facilities, rental policies, pricing rules and operations reporting'
        );
    END
END;

-- 3. Migrate demo operations@example.test account (if present) to role business_operations_manager
DECLARE @opsUserId bigint = (SELECT id FROM [core].[users] WHERE email = 'operations@example.test');
DECLARE @bomRoleId smallint = (SELECT id FROM [core].[roles] WHERE code = 'business_operations_manager');
DECLARE @mgrRoleId smallint = (SELECT id FROM [core].[roles] WHERE code = 'facility_manager');

IF @opsUserId IS NOT NULL AND @bomRoleId IS NOT NULL
BEGIN
    IF NOT EXISTS (SELECT 1 FROM [core].[user_roles] WHERE user_id = @opsUserId AND role_id = @bomRoleId)
        INSERT INTO [core].[user_roles] (user_id, role_id) VALUES (@opsUserId, @bomRoleId);

    IF @mgrRoleId IS NOT NULL
        DELETE FROM [core].[user_roles] WHERE user_id = @opsUserId AND role_id = @mgrRoleId;
END;

COMMIT TRANSACTION;
GO
