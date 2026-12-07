-- Issue #36: additive migration; existing reservations remain undeclared.
-- Run against the intended local/demo database before starting this version.
SET XACT_ABORT ON;
BEGIN TRANSACTION;
IF COL_LENGTH('core.reservations', 'goods_categories_json') IS NULL
    ALTER TABLE core.reservations ADD goods_categories_json nvarchar(1000) NULL;
IF COL_LENGTH('core.reservations', 'goods_description') IS NULL
    ALTER TABLE core.reservations ADD goods_description nvarchar(1000) NULL;
COMMIT TRANSACTION;
