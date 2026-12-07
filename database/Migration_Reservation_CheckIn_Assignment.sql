-- Issue #56: Flow 2 check-in staff assignment on reservations (D13).
-- Additive migration; existing reservations remain unassigned until FM assigns a staff member.
SET XACT_ABORT ON;
BEGIN TRANSACTION;
IF COL_LENGTH('core.reservations', 'assigned_staff_id') IS NULL
    ALTER TABLE [core].[reservations]
        ADD [assigned_staff_id] bigint NULL
        REFERENCES [core].[employee_profiles]([user_id]) ON DELETE NO ACTION;
IF COL_LENGTH('core.reservations', 'assigned_at') IS NULL
    ALTER TABLE [core].[reservations]
        ADD [assigned_at] datetimeoffset(7) NULL;
COMMIT TRANSACTION;
