-- LOCAL ONLY. User-approved monthly prices; synthetic physical units for testing.
-- No existing unit, rate, agreement, reservation or allocation is changed.
SET XACT_ABORT ON;
SET QUOTED_IDENTIFIER ON;
BEGIN TRANSACTION;
IF DB_NAME() <> 'SelfStoragePRN222' THROW 51000,'Run only on the approved local database.',1;
DECLARE @manager bigint=(SELECT TOP 1 id FROM core.users WHERE email='manager.hcm@example.test');
DECLARE @operations bigint=(SELECT TOP 1 id FROM core.users WHERE email='operations@example.test');
IF @manager IS NULL OR @operations IS NULL THROW 51001,'Local test users missing.',1;
DECLARE @rates TABLE(code nvarchar(50),rate decimal(14,2),fee decimal(14,2));
INSERT INTO @rates VALUES ('STD-S',100000,50000),('STD-M',1000000,50000),('STD-L',10000000,50000),('FRZ-S',200000,75000),('FRZ-M',2000000,75000),('FRZ-L',20000000,75000);
INSERT INTO core.price_ranges(unit_type_id,min_monthly_rate,max_monthly_rate,valid_from,created_by)
SELECT u.id,r.rate,r.rate,'2026-01-01',@operations FROM core.unit_types u JOIN @rates r ON r.code=u.code
WHERE NOT EXISTS(SELECT 1 FROM core.price_ranges p WHERE p.unit_type_id=u.id);
INSERT INTO core.facility_rates(facility_id,unit_type_id,monthly_rate,deposit_amount,booking_fee,valid_from,created_by)
SELECT f.id,u.id,r.rate,r.rate,r.fee,'2026-01-01',@manager
FROM core.facilities f CROSS JOIN core.unit_types u JOIN @rates r ON r.code=u.code
WHERE f.code IN ('HCM-TD','HN-CG') AND NOT EXISTS(SELECT 1 FROM core.facility_rates p WHERE p.facility_id=f.id AND p.unit_type_id=u.id);
INSERT INTO core.storage_units(facility_id,unit_type_id,area_id,unit_code,floor_label,zone_label,physical_status,is_listed,notes)
SELECT f.id,u.id,a.id,CONCAT(CASE f.code WHEN 'HCM-TD' THEN 'Gobox1-' ELSE 'Gobox2-' END,CASE WHEN u.code LIKE 'FRZ-%' THEN 'COLD-' ELSE '' END,CASE RIGHT(u.code,1) WHEN 'S' THEN 'A' WHEN 'M' THEN 'B' ELSE 'C' END,s.n),'1','V2','available',1,N'LOCAL SYNTHETIC V2 unit; not proof of real freezer equipment.'
FROM core.facilities f CROSS JOIN core.unit_types u JOIN @rates r ON r.code=u.code
CROSS JOIN (VALUES(1),(2)) s(n)
CROSS APPLY(SELECT TOP 1 id FROM core.facility_areas WHERE facility_id=f.id AND is_active=1 ORDER BY id) a
WHERE f.code IN ('HCM-TD','HN-CG') AND NOT EXISTS(SELECT 1 FROM core.storage_units x WHERE x.facility_id=f.id AND x.unit_code IN (CONCAT('V2-',f.code,'-',u.code,'-',s.n),CONCAT(CASE f.code WHEN 'HCM-TD' THEN 'Gobox1-' ELSE 'Gobox2-' END,CASE WHEN u.code LIKE 'FRZ-%' THEN 'COLD-' ELSE '' END,CASE RIGHT(u.code,1) WHEN 'S' THEN 'A' WHEN 'M' THEN 'B' ELSE 'C' END,s.n)));
COMMIT;
