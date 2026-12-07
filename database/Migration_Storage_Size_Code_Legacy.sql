-- Issue #39. Run after Migration_Storage_Model_V2.sql.
-- Classify known retired types by explicit code, never by translated name/area thresholds.
-- No dimensions, rates, reservations, agreements or physical units are changed.
SET XACT_ABORT ON;
BEGIN TRANSACTION;
UPDATE core.unit_types SET size_code = CASE
 WHEN code IN ('MINI-DRY','S-DRY','S-SEAFOOD') THEN 'small'
 WHEN code IN ('M-DRY','M-SEAFOOD','M-WARM') THEN 'medium'
 WHEN code IN ('L-WARM','XL-CLIMATE') THEN 'large'
 END
WHERE size_code IS NULL AND code IN
 ('MINI-DRY','S-DRY','S-SEAFOOD','M-DRY','M-SEAFOOD','M-WARM','L-WARM','XL-CLIMATE');
COMMIT;
-- Unknown/custom types remain NULL until explicitly classified by an operator.
