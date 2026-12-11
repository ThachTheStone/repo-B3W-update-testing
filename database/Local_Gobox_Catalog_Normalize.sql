-- LOCAL ONLY: back up and verify SelfStoragePRN222 before running.
-- Preserve rental/reservation/payment/access records and unit IDs in use.
SET XACT_ABORT ON;
SET QUOTED_IDENTIFIER ON;
BEGIN TRANSACTION;
IF DB_NAME() <> 'SelfStoragePRN222' THROW 51000, 'Local database only.', 1;
DECLARE @map TABLE (old_code nvarchar(50), new_code nvarchar(50), type_code nvarchar(50), facility_id bigint);
INSERT @map
SELECT CONCAT('V2-', f.code, '-', t.code, '-', n.n),
 CONCAT(CASE f.code WHEN 'HCM-TD' THEN 'Gobox1-' ELSE 'Gobox2-' END,
 CASE WHEN t.code LIKE 'FRZ-%' THEN 'COLD-' ELSE '' END,
 CASE RIGHT(t.code,1) WHEN 'S' THEN 'A' WHEN 'M' THEN 'B' ELSE 'C' END, n.n), t.code, f.id
FROM core.facilities f CROSS JOIN core.unit_types t CROSS JOIN (VALUES(1),(2)) n(n)
WHERE f.code IN ('HCM-TD','HN-CG') AND t.code IN ('STD-S','STD-M','STD-L','FRZ-S','FRZ-M','FRZ-L');
IF (SELECT COUNT(*) FROM @map) <> 24 THROW 51001, 'Expected two facilities and six canonical types.',1;
IF (SELECT COUNT(*) FROM core.storage_units u JOIN @map m ON u.facility_id=m.facility_id AND u.unit_code IN (m.old_code,m.new_code)) <> 24
 THROW 51002, 'Expected exactly 24 canonical units. Run V2 migration and local seed first.',1;
UPDATE f SET name=CASE code WHEN 'HCM-TD' THEN 'Gobox 1' ELSE 'Gobox 2' END
FROM core.facilities f WHERE code IN ('HCM-TD','HN-CG');
UPDATE u SET unit_code=m.new_code,unit_type_id=t.id
FROM core.storage_units u JOIN @map m ON m.facility_id=u.facility_id AND u.unit_code IN (m.old_code,m.new_code)
JOIN core.unit_types t ON t.code=m.type_code;
DECLARE @legacy TABLE(id bigint PRIMARY KEY);
INSERT @legacy SELECT u.id FROM core.storage_units u JOIN core.facilities f ON f.id=u.facility_id
WHERE (f.code='HCM-TD' AND u.unit_code IN ('A-101','A-102','A-105','A-108'))
 OR (f.code='HN-CG' AND u.unit_code IN ('HN-101','HN-105'));
-- Retain units referenced by business history; remove only obsolete catalogue/map/status records.
DECLARE @remove TABLE(id bigint PRIMARY KEY);
INSERT @remove SELECT l.id FROM @legacy l
WHERE NOT EXISTS(SELECT 1 FROM core.unit_allocations WHERE storage_unit_id=l.id)
AND NOT EXISTS(SELECT 1 FROM core.support_tickets WHERE storage_unit_id=l.id)
AND NOT EXISTS(SELECT 1 FROM core.inspections WHERE storage_unit_id=l.id)
AND NOT EXISTS(SELECT 1 FROM core.maintenance_work_orders WHERE storage_unit_id=l.id)
AND NOT EXISTS(SELECT 1 FROM core.unit_transfer_requests WHERE from_unit_id=l.id OR to_unit_id=l.id);
DELETE FROM core.unit_map_positions WHERE unit_id IN (SELECT id FROM @remove);
DELETE FROM core.unit_status_history WHERE storage_unit_id IN (SELECT id FROM @remove);
DELETE FROM core.storage_units WHERE id IN (SELECT id FROM @remove);
UPDATE u SET is_listed=0,unit_code=CONCAT(CASE f.code WHEN 'HCM-TD' THEN 'Gobox1-' ELSE 'Gobox2-' END,'ARCHIVE',u.id)
FROM core.storage_units u JOIN @legacy l ON l.id=u.id JOIN core.facilities f ON f.id=u.facility_id;
IF EXISTS(SELECT 1 FROM core.storage_units u JOIN @map m ON m.facility_id=u.facility_id AND m.new_code=u.unit_code GROUP BY u.facility_id,u.unit_type_id HAVING COUNT(*)<>2)
 THROW 51003, 'Expected two units per type per facility.',1;
COMMIT;
SELECT f.name,t.code,COUNT(*) AS unit_count FROM core.storage_units u JOIN core.facilities f ON f.id=u.facility_id
JOIN core.unit_types t ON t.id=u.unit_type_id WHERE u.is_listed=1 GROUP BY f.name,t.code ORDER BY f.name,t.code;
