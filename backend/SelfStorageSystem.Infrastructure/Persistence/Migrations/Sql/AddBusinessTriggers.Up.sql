-- Business triggers ported from SQL Server (phase GD3). AFTER ROW triggers fire after the whole statement completes.
CREATE SCHEMA IF NOT EXISTS api;
CREATE SCHEMA IF NOT EXISTS auth_private;

CREATE OR REPLACE FUNCTION core.tf_raise(code text, msg text) RETURNS void LANGUAGE plpgsql AS $$
BEGIN RAISE EXCEPTION '%', msg USING ERRCODE = code; END $$;

-- ===== no overlap =====
CREATE OR REPLACE FUNCTION core.tf_sfa_no_overlap() RETURNS trigger LANGUAGE plpgsql AS $$
BEGIN
  PERFORM pg_advisory_xact_lock(hashtext('core.staff_facility_assignments'), hashtext(NEW.employee_id::text || '|' || NEW.facility_id::text || '|' || NEW.assignment_role::text));
  IF EXISTS (SELECT 1 FROM core.staff_facility_assignments x WHERE x.id <> NEW.id AND x.employee_id = NEW.employee_id
      AND x.facility_id = NEW.facility_id AND x.assignment_role = NEW.assignment_role
      AND NEW.starts_at < COALESCE(x.ends_at, 'infinity') AND COALESCE(NEW.ends_at, 'infinity') > x.starts_at) THEN
    PERFORM core.tf_raise('SS001', 'An employee cannot have overlapping assignments for the same facility and role.');
  END IF; RETURN NULL; END $$;
CREATE TRIGGER trg_staff_facility_assignment_no_overlap AFTER INSERT OR UPDATE ON core.staff_facility_assignments FOR EACH ROW EXECUTE FUNCTION core.tf_sfa_no_overlap();

CREATE OR REPLACE FUNCTION core.tf_pr_no_overlap() RETURNS trigger LANGUAGE plpgsql AS $$
BEGIN
  PERFORM pg_advisory_xact_lock(hashtext('core.price_ranges'), hashtext(NEW.unit_type_id::text));
  IF EXISTS (SELECT 1 FROM core.price_ranges x WHERE x.id <> NEW.id AND x.unit_type_id = NEW.unit_type_id
      AND NEW.valid_from < COALESCE(x.valid_to, 'infinity') AND COALESCE(NEW.valid_to, 'infinity') > x.valid_from) THEN
    PERFORM core.tf_raise('SS002', 'Price ranges for a unit type may not overlap.');
  END IF; RETURN NULL; END $$;
CREATE TRIGGER trg_price_range_no_overlap AFTER INSERT OR UPDATE ON core.price_ranges FOR EACH ROW EXECUTE FUNCTION core.tf_pr_no_overlap();

CREATE OR REPLACE FUNCTION core.tf_fr_no_overlap() RETURNS trigger LANGUAGE plpgsql AS $$
BEGIN
  PERFORM pg_advisory_xact_lock(hashtext('core.facility_rates'), hashtext(NEW.facility_id::text || '|' || NEW.unit_type_id::text));
  IF EXISTS (SELECT 1 FROM core.facility_rates x WHERE x.id <> NEW.id AND x.facility_id = NEW.facility_id AND x.unit_type_id = NEW.unit_type_id
      AND NEW.valid_from < COALESCE(x.valid_to, 'infinity') AND COALESCE(NEW.valid_to, 'infinity') > x.valid_from) THEN
    PERFORM core.tf_raise('SS003', 'Facility rates may not overlap for a facility/unit type.');
  END IF; RETURN NULL; END $$;
CREATE TRIGGER trg_facility_rate_no_overlap AFTER INSERT OR UPDATE ON core.facility_rates FOR EACH ROW EXECUTE FUNCTION core.tf_fr_no_overlap();

CREATE OR REPLACE FUNCTION core.tf_pv_no_overlap() RETURNS trigger LANGUAGE plpgsql AS $$
BEGIN
  PERFORM pg_advisory_xact_lock(hashtext('core.policy_versions'), hashtext(NEW.policy_type::text));
  IF EXISTS (SELECT 1 FROM core.policy_versions x WHERE x.id <> NEW.id AND x.policy_type = NEW.policy_type
      AND NEW.valid_from < COALESCE(x.valid_to, 'infinity') AND COALESCE(NEW.valid_to, 'infinity') > x.valid_from) THEN
    PERFORM core.tf_raise('SS004', 'Policy versions of the same type may not overlap.');
  END IF; RETURN NULL; END $$;
CREATE TRIGGER trg_policy_version_no_overlap AFTER INSERT OR UPDATE ON core.policy_versions FOR EACH ROW EXECUTE FUNCTION core.tf_pv_no_overlap();

CREATE OR REPLACE FUNCTION core.tf_fee_no_overlap() RETURNS trigger LANGUAGE plpgsql AS $$
BEGIN
  PERFORM pg_advisory_xact_lock(hashtext('core.fee_rules'), hashtext(COALESCE(NEW.facility_id, 0)::text || '|' || NEW.code::text));
  IF EXISTS (SELECT 1 FROM core.fee_rules x WHERE x.id <> NEW.id AND COALESCE(x.facility_id, 0) = COALESCE(NEW.facility_id, 0) AND x.code = NEW.code
      AND NEW.valid_from < COALESCE(x.valid_to, 'infinity') AND COALESCE(NEW.valid_to, 'infinity') > x.valid_from) THEN
    PERFORM core.tf_raise('SS005', 'Fee-rule versions may not overlap for the same scope and code.');
  END IF; RETURN NULL; END $$;
CREATE TRIGGER trg_fee_rule_no_overlap AFTER INSERT OR UPDATE ON core.fee_rules FOR EACH ROW EXECUTE FUNCTION core.tf_fee_no_overlap();

CREATE OR REPLACE FUNCTION core.tf_ua_no_overlap() RETURNS trigger LANGUAGE plpgsql AS $$
BEGIN
  IF NEW.status <> 'active' THEN RETURN NULL; END IF;
  PERFORM 1 FROM core.storage_units WHERE id = NEW.storage_unit_id FOR UPDATE; -- serialise per unit
  IF EXISTS (SELECT 1 FROM core.unit_allocations x WHERE x.id <> NEW.id AND x.status = 'active' AND x.storage_unit_id = NEW.storage_unit_id
      AND NEW.allocation_start_date < x.allocation_end_date AND NEW.allocation_end_date > x.allocation_start_date) THEN
    PERFORM core.tf_raise('SS006', 'An active storage-unit allocation may not overlap another active allocation.');
  END IF;
  IF NEW.agreement_id IS NOT NULL AND EXISTS (SELECT 1 FROM core.unit_allocations x WHERE x.id <> NEW.id AND x.status = 'active' AND x.agreement_id = NEW.agreement_id
      AND NEW.allocation_start_date < x.allocation_end_date AND NEW.allocation_end_date > x.allocation_start_date) THEN
    PERFORM core.tf_raise('SS007', 'An agreement may not have overlapping active unit allocations.');
  END IF; RETURN NULL; END $$;
CREATE TRIGGER trg_unit_allocation_no_overlap AFTER INSERT OR UPDATE ON core.unit_allocations FOR EACH ROW EXECUTE FUNCTION core.tf_ua_no_overlap();

-- ===== scope =====
CREATE OR REPLACE FUNCTION core.tf_su_area() RETURNS trigger LANGUAGE plpgsql AS $$
BEGIN
  IF NEW.area_id IS NOT NULL AND NOT EXISTS (SELECT 1 FROM core.facility_areas a WHERE a.id = NEW.area_id AND a.facility_id = NEW.facility_id) THEN
    PERFORM core.tf_raise('SS020', 'Unit area must belong to the same facility.');
  END IF; RETURN NULL; END $$;
CREATE TRIGGER trg_storage_units_validate_area AFTER INSERT OR UPDATE ON core.storage_units FOR EACH ROW EXECUTE FUNCTION core.tf_su_area();

CREATE OR REPLACE FUNCTION core.tf_ump_scope() RETURNS trigger LANGUAGE plpgsql AS $$
BEGIN
  IF EXISTS (SELECT 1 FROM core.storage_units su JOIN core.facility_areas fa ON fa.id = NEW.area_id WHERE su.id = NEW.unit_id AND su.facility_id <> fa.facility_id) THEN
    PERFORM core.tf_raise('SS021', 'Map area and storage unit must belong to the same facility.');
  END IF; RETURN NULL; END $$;
CREATE TRIGGER trg_unit_map_positions_validate_scope AFTER INSERT OR UPDATE ON core.unit_map_positions FOR EACH ROW EXECUTE FUNCTION core.tf_ump_scope();

CREATE OR REPLACE FUNCTION core.tf_fr_price_range() RETURNS trigger LANGUAGE plpgsql AS $$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM core.price_ranges pr WHERE pr.unit_type_id = NEW.unit_type_id AND pr.valid_from <= NEW.valid_from
      AND (pr.valid_to IS NULL OR NEW.valid_from < pr.valid_to) AND NEW.monthly_rate BETWEEN pr.min_monthly_rate AND pr.max_monthly_rate) THEN
    PERFORM core.tf_raise('SS022', 'Facility monthly rate is outside the active corporate price range.');
  END IF; RETURN NULL; END $$;
CREATE TRIGGER trg_facility_rates_validate_price_range AFTER INSERT OR UPDATE ON core.facility_rates FOR EACH ROW EXECUTE FUNCTION core.tf_fr_price_range();

CREATE OR REPLACE FUNCTION core.tf_res_rate() RETURNS trigger LANGUAGE plpgsql AS $$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM core.facility_rates fr WHERE fr.id = NEW.facility_rate_id AND fr.facility_id = NEW.facility_id AND fr.unit_type_id = NEW.unit_type_id
      AND fr.valid_from <= NEW.start_date AND (fr.valid_to IS NULL OR NEW.start_date < fr.valid_to)
      AND fr.monthly_rate = NEW.monthly_rate_snapshot AND fr.deposit_amount = NEW.deposit_snapshot AND fr.booking_fee = NEW.booking_fee_snapshot) THEN
    PERFORM core.tf_raise('SS023', 'Reservation rate/snapshots must match facility, unit type and start date.');
  END IF; RETURN NULL; END $$;
CREATE TRIGGER trg_reservations_validate_rate AFTER INSERT OR UPDATE OF facility_rate_id, monthly_rate_snapshot, deposit_snapshot, booking_fee_snapshot, facility_id, unit_type_id, start_date
  ON core.reservations FOR EACH ROW EXECUTE FUNCTION core.tf_res_rate();

CREATE OR REPLACE FUNCTION core.tf_agr_res() RETURNS trigger LANGUAGE plpgsql AS $$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM core.reservations r WHERE r.id = NEW.reservation_id AND r.customer_id = NEW.customer_id AND r.facility_id = NEW.facility_id
      AND r.start_date = NEW.start_date AND r.monthly_rate_snapshot = NEW.monthly_rate_snapshot AND r.deposit_snapshot = NEW.deposit_snapshot) THEN
    PERFORM core.tf_raise('SS024', 'Agreement identity and price snapshots must match its reservation.');
  END IF; RETURN NULL; END $$;
CREATE TRIGGER trg_rental_agreements_validate_reservation AFTER INSERT ON core.rental_agreements FOR EACH ROW EXECUTE FUNCTION core.tf_agr_res();

CREATE OR REPLACE FUNCTION core.tf_ua_scope() RETURNS trigger LANGUAGE plpgsql AS $$
DECLARE su core.storage_units%ROWTYPE;
BEGIN
  IF NEW.status <> 'active' THEN RETURN NULL; END IF;
  SELECT * INTO su FROM core.storage_units WHERE id = NEW.storage_unit_id;
  IF (NEW.allocation_kind = 'reservation_hold' AND (su.is_listed = false OR su.physical_status IN ('occupied','maintenance','damaged','out_of_service','pending_inspection')))
     OR (NEW.allocation_kind = 'rental' AND su.physical_status IN ('maintenance','damaged','out_of_service','pending_inspection')) THEN
    PERFORM core.tf_raise('SS025', 'Storage unit is not bookable.');
  END IF;
  IF NEW.reservation_id IS NOT NULL AND EXISTS (SELECT 1 FROM core.reservations r WHERE r.id = NEW.reservation_id
      AND (su.facility_id <> r.facility_id OR su.unit_type_id <> r.unit_type_id OR NEW.allocation_start_date <> r.start_date OR NEW.allocation_end_date <> r.end_date)) THEN
    PERFORM core.tf_raise('SS026', 'Reservation allocation must match facility, unit type and rental period.');
  END IF;
  IF NEW.agreement_id IS NOT NULL AND EXISTS (SELECT 1 FROM core.rental_agreements a WHERE a.id = NEW.agreement_id
      AND (su.facility_id <> a.facility_id OR NEW.allocation_start_date < a.start_date OR NEW.allocation_end_date > a.end_date)) THEN
    PERFORM core.tf_raise('SS027', 'Agreement allocation must match facility, allowed unit type and agreement period.');
  END IF; RETURN NULL; END $$;
CREATE TRIGGER trg_unit_allocations_validate_scope AFTER INSERT OR UPDATE ON core.unit_allocations FOR EACH ROW EXECUTE FUNCTION core.tf_ua_scope();

CREATE OR REPLACE FUNCTION core.tf_appt_scope() RETURNS trigger LANGUAGE plpgsql AS $$
BEGIN
  IF (SELECT COALESCE(r.facility_id, a.facility_id) FROM (SELECT 1) d LEFT JOIN core.reservations r ON r.id = NEW.reservation_id LEFT JOIN core.rental_agreements a ON a.id = NEW.agreement_id) <> NEW.facility_id THEN
    PERFORM core.tf_raise('SS028', 'Appointment must use its reservation/agreement facility.');
  END IF;
  IF NEW.assigned_staff_id IS NOT NULL AND NOT EXISTS (SELECT 1 FROM core.staff_facility_assignments sfa WHERE sfa.employee_id = NEW.assigned_staff_id
      AND sfa.facility_id = NEW.facility_id AND sfa.starts_at <= NEW.starts_at AND (sfa.ends_at IS NULL OR NEW.starts_at < sfa.ends_at)) THEN
    PERFORM core.tf_raise('SS029', 'Assigned staff is not assigned to this facility at appointment time.');
  END IF; RETURN NULL; END $$;
CREATE TRIGGER trg_appointments_validate_scope AFTER INSERT OR UPDATE ON core.appointments FOR EACH ROW EXECUTE FUNCTION core.tf_appt_scope();

CREATE OR REPLACE FUNCTION core.tf_insp_scope() RETURNS trigger LANGUAGE plpgsql AS $$
BEGIN
  IF EXISTS (SELECT 1 FROM core.storage_units su WHERE su.id = NEW.storage_unit_id AND su.facility_id <> NEW.facility_id)
     OR EXISTS (SELECT 1 FROM core.reservations r WHERE r.id = NEW.reservation_id AND r.facility_id <> NEW.facility_id)
     OR EXISTS (SELECT 1 FROM core.rental_agreements a WHERE a.id = NEW.agreement_id AND a.facility_id <> NEW.facility_id) THEN
    PERFORM core.tf_raise('SS030', 'Inspection references must belong to the same facility.');
  END IF;
  IF NOT EXISTS (SELECT 1 FROM core.staff_facility_assignments sfa WHERE sfa.employee_id = NEW.inspected_by AND sfa.facility_id = NEW.facility_id
      AND sfa.starts_at <= COALESCE(NEW.inspected_at, NEW.created_at) AND (sfa.ends_at IS NULL OR COALESCE(NEW.inspected_at, NEW.created_at) < sfa.ends_at)) THEN
    PERFORM core.tf_raise('SS031', 'Inspector is not assigned to this facility.');
  END IF; RETURN NULL; END $$;
CREATE TRIGGER trg_inspections_validate_scope AFTER INSERT OR UPDATE ON core.inspections FOR EACH ROW EXECUTE FUNCTION core.tf_insp_scope();

CREATE OR REPLACE FUNCTION core.tf_ho_scope() RETURNS trigger LANGUAGE plpgsql AS $$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM core.unit_allocations ua JOIN core.inspections ins ON ins.id = NEW.inspection_id
      WHERE ua.id = NEW.unit_allocation_id AND ua.agreement_id = NEW.agreement_id AND ins.agreement_id = NEW.agreement_id AND ins.storage_unit_id = ua.storage_unit_id) THEN
    PERFORM core.tf_raise('SS032', 'Handover allocation and inspection must belong to the same agreement/unit.');
  END IF; RETURN NULL; END $$;
CREATE TRIGGER trg_handover_records_validate_scope AFTER INSERT OR UPDATE ON core.handover_records FOR EACH ROW EXECUTE FUNCTION core.tf_ho_scope();

CREATE OR REPLACE FUNCTION core.tf_tk_scope() RETURNS trigger LANGUAGE plpgsql AS $$
BEGIN
  IF NEW.storage_unit_id IS NOT NULL AND NEW.agreement_id IS NOT NULL AND NOT EXISTS (SELECT 1 FROM core.unit_allocations ua WHERE ua.agreement_id = NEW.agreement_id AND ua.storage_unit_id = NEW.storage_unit_id) THEN
    PERFORM core.tf_raise('SS033', 'Ticket unit must match the ticket agreement.');
  END IF; RETURN NULL; END $$;
CREATE TRIGGER trg_support_tickets_validate_scope AFTER INSERT OR UPDATE ON core.support_tickets FOR EACH ROW EXECUTE FUNCTION core.tf_tk_scope();

CREATE OR REPLACE FUNCTION core.tf_ta_scope() RETURNS trigger LANGUAGE plpgsql AS $$
BEGIN
  IF EXISTS (SELECT 1 FROM core.support_tickets t WHERE t.id = NEW.ticket_id AND NOT EXISTS (SELECT 1 FROM core.staff_facility_assignments sfa
      WHERE sfa.employee_id = NEW.employee_id AND sfa.facility_id = t.facility_id AND sfa.starts_at <= NEW.assigned_at AND (sfa.ends_at IS NULL OR NEW.assigned_at < sfa.ends_at))) THEN
    PERFORM core.tf_raise('SS034', 'Ticket assignee is not assigned to the ticket facility.');
  END IF; RETURN NULL; END $$;
CREATE TRIGGER trg_ticket_assignments_validate_scope AFTER INSERT OR UPDATE ON core.ticket_assignments FOR EACH ROW EXECUTE FUNCTION core.tf_ta_scope();

CREATE OR REPLACE FUNCTION core.tf_sa_scope() RETURNS trigger LANGUAGE plpgsql AS $$
BEGIN
  IF EXISTS (SELECT 1 FROM core.staff_shifts s JOIN core.employee_profiles ep ON ep.user_id = NEW.employee_id WHERE s.id = NEW.shift_id
      AND (ep.employment_status <> 'active' OR NOT EXISTS (SELECT 1 FROM core.staff_facility_assignments sfa WHERE sfa.employee_id = NEW.employee_id
           AND sfa.facility_id = s.facility_id AND sfa.starts_at <= s.starts_at AND (sfa.ends_at IS NULL OR s.starts_at < sfa.ends_at)))) THEN
    PERFORM core.tf_raise('SS035', 'Shift assignee must be active and assigned to the shift facility.');
  END IF; RETURN NULL; END $$;
CREATE TRIGGER trg_shift_assignments_validate_scope AFTER INSERT OR UPDATE ON core.shift_assignments FOR EACH ROW EXECUTE FUNCTION core.tf_sa_scope();

CREATE OR REPLACE FUNCTION core.tf_task_scope() RETURNS trigger LANGUAGE plpgsql AS $$
BEGIN
  IF EXISTS (SELECT 1 FROM core.staff_shifts s WHERE s.id = NEW.shift_id AND s.facility_id <> NEW.facility_id)
     OR EXISTS (SELECT 1 FROM core.support_tickets t WHERE t.id = NEW.ticket_id AND t.facility_id <> NEW.facility_id)
     OR EXISTS (SELECT 1 FROM core.maintenance_work_orders m WHERE m.id = NEW.maintenance_work_order_id AND m.facility_id <> NEW.facility_id) THEN
    PERFORM core.tf_raise('SS036', 'Task references must belong to the task facility.');
  END IF;
  IF NEW.assigned_employee_id IS NOT NULL AND NOT EXISTS (SELECT 1 FROM core.staff_facility_assignments sfa WHERE sfa.employee_id = NEW.assigned_employee_id
      AND sfa.facility_id = NEW.facility_id AND sfa.starts_at <= NEW.created_at AND (sfa.ends_at IS NULL OR NEW.created_at < sfa.ends_at)) THEN
    PERFORM core.tf_raise('SS037', 'Task employee must be assigned to the task facility.');
  END IF; RETURN NULL; END $$;
CREATE TRIGGER trg_staff_tasks_validate_scope AFTER INSERT OR UPDATE ON core.staff_tasks FOR EACH ROW EXECUTE FUNCTION core.tf_task_scope();

CREATE OR REPLACE FUNCTION core.tf_wo_scope() RETURNS trigger LANGUAGE plpgsql AS $$
BEGIN
  IF EXISTS (SELECT 1 FROM core.storage_units su WHERE su.id = NEW.storage_unit_id AND su.facility_id <> NEW.facility_id)
     OR EXISTS (SELECT 1 FROM core.support_tickets t WHERE t.id = NEW.source_ticket_id AND t.facility_id <> NEW.facility_id)
     OR EXISTS (SELECT 1 FROM core.inspections i WHERE i.id = NEW.source_inspection_id AND i.facility_id <> NEW.facility_id) THEN
    PERFORM core.tf_raise('SS038', 'Maintenance references must belong to the maintenance facility.');
  END IF;
  IF NEW.assigned_employee_id IS NOT NULL AND NOT EXISTS (SELECT 1 FROM core.staff_facility_assignments sfa JOIN core.employee_profiles ep ON ep.user_id = sfa.employee_id AND ep.employment_status = 'active'
      WHERE sfa.employee_id = NEW.assigned_employee_id AND sfa.facility_id = NEW.facility_id AND sfa.starts_at <= NEW.created_at AND (sfa.ends_at IS NULL OR NEW.created_at < sfa.ends_at)) THEN
    PERFORM core.tf_raise('SS039', 'Maintenance assignee is not assigned to this facility.');
  END IF;
  IF NEW.verified_by IS NOT NULL AND NOT EXISTS (SELECT 1 FROM core.staff_facility_assignments sfa WHERE sfa.employee_id = NEW.verified_by AND sfa.facility_id = NEW.facility_id
      AND sfa.assignment_role = 'facility_manager' AND sfa.starts_at <= COALESCE(NEW.completed_at, statement_timestamp()) AND (sfa.ends_at IS NULL OR COALESCE(NEW.completed_at, statement_timestamp()) < sfa.ends_at)) THEN
    PERFORM core.tf_raise('SS040', 'Maintenance verifier must be a manager assigned to this facility.');
  END IF; RETURN NULL; END $$;
CREATE TRIGGER trg_maintenance_work_orders_validate_scope AFTER INSERT OR UPDATE ON core.maintenance_work_orders FOR EACH ROW EXECUTE FUNCTION core.tf_wo_scope();

CREATE OR REPLACE FUNCTION core.tf_cred_scope() RETURNS trigger LANGUAGE plpgsql AS $$
BEGIN
  IF EXISTS (SELECT 1 FROM core.authorized_access_members m WHERE m.id = NEW.authorized_member_id AND m.agreement_id <> NEW.agreement_id) THEN
    PERFORM core.tf_raise('SS041', 'Credential member must belong to the same agreement.');
  END IF; RETURN NULL; END $$;
CREATE TRIGGER trg_access_credentials_validate_scope AFTER INSERT OR UPDATE ON core.access_credentials FOR EACH ROW EXECUTE FUNCTION core.tf_cred_scope();

CREATE OR REPLACE FUNCTION core.tf_rating_scope() RETURNS trigger LANGUAGE plpgsql AS $$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM core.support_tickets t WHERE t.id = NEW.ticket_id AND t.customer_id = NEW.customer_id AND t.status IN ('resolved','closed')) THEN
    PERFORM core.tf_raise('SS042', 'Only the ticket owner can rate a resolved or closed ticket.');
  END IF; RETURN NULL; END $$;
CREATE TRIGGER trg_service_ratings_validate_scope AFTER INSERT OR UPDATE ON core.service_ratings FOR EACH ROW EXECUTE FUNCTION core.tf_rating_scope();

CREATE OR REPLACE FUNCTION core.tf_inv_scope() RETURNS trigger LANGUAGE plpgsql AS $$
BEGIN
  IF EXISTS (SELECT 1 FROM core.reservations r WHERE r.id = NEW.reservation_id AND r.customer_id <> NEW.customer_id)
     OR EXISTS (SELECT 1 FROM core.rental_agreements a WHERE a.id = NEW.agreement_id AND (a.customer_id <> NEW.customer_id OR (NEW.reservation_id IS NOT NULL AND a.reservation_id <> NEW.reservation_id)))
     OR EXISTS (SELECT 1 FROM core.ticket_charge_proposals p JOIN core.support_tickets t ON t.id = p.ticket_id WHERE p.id = NEW.ticket_charge_proposal_id AND t.customer_id <> NEW.customer_id) THEN
    PERFORM core.tf_raise('SS043', 'Invoice references must belong to the invoice customer.');
  END IF; RETURN NULL; END $$;
CREATE TRIGGER trg_invoices_validate_scope AFTER INSERT OR UPDATE ON core.invoices FOR EACH ROW EXECUTE FUNCTION core.tf_inv_scope();

CREATE OR REPLACE FUNCTION core.tf_pay_target() RETURNS trigger LANGUAGE plpgsql AS $$
BEGIN
  IF EXISTS (SELECT 1 FROM core.invoices inv WHERE inv.id = NEW.target_invoice_id AND inv.customer_id <> NEW.customer_id) THEN
    PERFORM core.tf_raise('SS044', 'Payment target invoice must belong to payment customer.');
  END IF; RETURN NULL; END $$;
CREATE TRIGGER trg_payments_validate_target AFTER INSERT OR UPDATE ON core.payments FOR EACH ROW EXECUTE FUNCTION core.tf_pay_target();

CREATE OR REPLACE FUNCTION core.tf_refunds_guard() RETURNS trigger LANGUAGE plpgsql AS $$
BEGIN
  IF EXISTS (SELECT 1 FROM core.payments p WHERE p.id = NEW.payment_id AND p.status NOT IN ('succeeded','partially_refunded','refunded')) THEN
    PERFORM core.tf_raise('SS045', 'Only settled payments can be refunded.');
  END IF;
  IF NEW.agreement_id IS NOT NULL AND NOT EXISTS (SELECT 1 FROM core.payments p JOIN core.invoices inv ON inv.id = p.target_invoice_id JOIN core.rental_agreements a ON a.id = NEW.agreement_id
      WHERE p.id = NEW.payment_id AND (inv.agreement_id = a.id OR inv.reservation_id = a.reservation_id)) THEN
    PERFORM core.tf_raise('SS046', 'Refund agreement must match the source payment invoice.');
  END IF;
  IF EXISTS (SELECT 1 FROM core.payments p WHERE p.id = NEW.payment_id
      AND (SELECT COALESCE(SUM(r.amount), 0) FROM core.refunds r WHERE r.payment_id = p.id AND r.status NOT IN ('failed','rejected')) > p.amount) THEN
    PERFORM core.tf_raise('SS047', 'Refunds exceed original payment amount.');
  END IF; RETURN NULL; END $$;
CREATE TRIGGER trg_refunds_guard AFTER INSERT OR UPDATE ON core.refunds FOR EACH ROW EXECUTE FUNCTION core.tf_refunds_guard();

CREATE OR REPLACE FUNCTION core.tf_del_scope() RETURNS trigger LANGUAGE plpgsql AS $$
BEGIN
  IF EXISTS (SELECT 1 FROM core.invoices inv WHERE inv.id = NEW.invoice_id AND inv.agreement_id <> NEW.agreement_id) THEN
    PERFORM core.tf_raise('SS048', 'Delinquency invoice must belong to the delinquent agreement.');
  END IF; RETURN NULL; END $$;
CREATE TRIGGER trg_delinquency_cases_validate_scope AFTER INSERT OR UPDATE ON core.delinquency_cases FOR EACH ROW EXECUTE FUNCTION core.tf_del_scope();

CREATE OR REPLACE FUNCTION core.tf_promo_scope() RETURNS trigger LANGUAGE plpgsql AS $$
BEGIN
  IF EXISTS (SELECT 1 FROM core.reservations r WHERE r.id = NEW.reservation_id AND r.customer_id <> NEW.customer_id)
     OR EXISTS (SELECT 1 FROM core.invoices inv WHERE inv.id = NEW.invoice_id AND (inv.customer_id <> NEW.customer_id OR (NEW.reservation_id IS NOT NULL AND inv.reservation_id <> NEW.reservation_id))) THEN
    PERFORM core.tf_raise('SS049', 'Promotion redemption must match customer/reservation/invoice scope.');
  END IF; RETURN NULL; END $$;
CREATE TRIGGER trg_promotion_redemptions_validate_scope AFTER INSERT OR UPDATE ON core.promotion_redemptions FOR EACH ROW EXECUTE FUNCTION core.tf_promo_scope();

-- ===== transitions =====
CREATE OR REPLACE FUNCTION core.tf_su_transition() RETURNS trigger LANGUAGE plpgsql AS $$
DECLARE d text := OLD.physical_status; i text := NEW.physical_status;
BEGIN
  IF i = d THEN RETURN NULL; END IF;
  IF NOT ((d='available' AND i IN ('reserved','occupied','maintenance','cleaning','damaged','pending_inspection','out_of_service')) OR
          (d='reserved' AND i IN ('available','occupied','maintenance','cleaning','damaged','out_of_service')) OR
          (d='occupied' AND i IN ('pending_inspection','cleaning','maintenance','damaged','available','out_of_service')) OR
          (d IN ('pending_inspection','cleaning') AND i IN ('available','maintenance','cleaning','damaged','pending_inspection','out_of_service','occupied')) OR
          (d='maintenance' AND i IN ('available','cleaning','pending_inspection','out_of_service','maintenance','damaged','occupied')) OR
          (d='damaged' AND i IN ('maintenance','cleaning','pending_inspection','out_of_service','available')) OR
          (d='out_of_service' AND i IN ('maintenance','damaged','available','cleaning'))) THEN
    PERFORM core.tf_raise('SS050', 'Invalid storage-unit status transition.');
  END IF;
  INSERT INTO core.unit_status_history(storage_unit_id, old_status, new_status, reason, changed_by) VALUES (NEW.id, d, i, 'status_transition', NULL);
  RETURN NULL; END $$;
CREATE TRIGGER trg_storage_unit_status_transition AFTER UPDATE OF physical_status ON core.storage_units FOR EACH ROW EXECUTE FUNCTION core.tf_su_transition();

CREATE OR REPLACE FUNCTION core.tf_res_transition() RETURNS trigger LANGUAGE plpgsql AS $$
DECLARE d text := OLD.status; i text := NEW.status;
BEGIN
  IF i <> d AND NOT ((d='pending' AND i IN ('awaiting_deposit','confirmed','cancelled','expired')) OR
          (d='awaiting_deposit' AND i IN ('confirmed','cancelled','expired')) OR
          (d='confirmed' AND i IN ('checked_in','converted','cancelled','expired','no_show')) OR
          (d='checked_in' AND i IN ('converted','completed')) OR (d='converted' AND i='completed')) THEN
    PERFORM core.tf_raise('SS051', 'Invalid reservation status transition.');
  END IF; RETURN NULL; END $$;
CREATE TRIGGER trg_reservation_status_transition AFTER UPDATE OF status ON core.reservations FOR EACH ROW EXECUTE FUNCTION core.tf_res_transition();

CREATE OR REPLACE FUNCTION core.tf_agr_transition() RETURNS trigger LANGUAGE plpgsql AS $$
DECLARE d text := OLD.status; i text := NEW.status;
BEGIN
  IF i <> d AND NOT ((d='draft' AND i IN ('scheduled','active','cancelled')) OR
          (d='scheduled' AND i IN ('active','cancelled')) OR
          (d='active' AND i IN ('expiring_soon','extended','overdue','expired','terminated','move_out_scheduled','checkout_pending','cancelled')) OR
          (d='expiring_soon' AND i IN ('active','extended','overdue','expired','terminated','move_out_scheduled','checkout_pending')) OR
          (d='extended' AND i IN ('active','expiring_soon','overdue','expired','terminated','move_out_scheduled','checkout_pending')) OR
          (d='overdue' AND i IN ('active','defaulted','terminated','move_out_scheduled')) OR
          (d='defaulted' AND i IN ('terminated','completed','closed')) OR
          (d='move_out_scheduled' AND i IN ('checkout_pending','active','completed')) OR
          (d='checkout_pending' AND i IN ('active','completed','closed')) OR
          (d='expired' AND i IN ('extended','completed','closed')) OR
          (d='terminated' AND i IN ('completed','closed')) OR (d='completed' AND i='closed')) THEN
    PERFORM core.tf_raise('SS052', 'Invalid rental-agreement status transition.');
  END IF; RETURN NULL; END $$;
CREATE TRIGGER trg_agreement_status_transition AFTER UPDATE OF status ON core.rental_agreements FOR EACH ROW EXECUTE FUNCTION core.tf_agr_transition();

CREATE OR REPLACE FUNCTION core.tf_inv_transition() RETURNS trigger LANGUAGE plpgsql AS $$
DECLARE d text := OLD.status; i text := NEW.status;
BEGIN
  IF i <> d AND NOT ((d='draft' AND i IN ('open','voided')) OR
          (d='open' AND i IN ('partially_paid','paid','overdue','voided')) OR
          (d='partially_paid' AND i IN ('open','paid','overdue','voided')) OR
          (d='overdue' AND i IN ('partially_paid','paid','voided'))) THEN
    PERFORM core.tf_raise('SS053', 'Invalid invoice status transition.');
  END IF; RETURN NULL; END $$;
CREATE TRIGGER trg_invoice_status_transition AFTER UPDATE OF status ON core.invoices FOR EACH ROW EXECUTE FUNCTION core.tf_inv_transition();

-- ===== money =====
CREATE OR REPLACE FUNCTION core.tf_lines_guard() RETURNS trigger LANGUAGE plpgsql AS $$
DECLARE inv core.invoices%ROWTYPE; ids bigint[];
BEGIN
  IF TG_OP = 'INSERT' THEN ids := ARRAY[NEW.invoice_id];
  ELSIF TG_OP = 'DELETE' THEN ids := ARRAY[OLD.invoice_id];
  ELSE ids := ARRAY[NEW.invoice_id, OLD.invoice_id]; END IF;
  FOR inv IN SELECT * FROM core.invoices WHERE id = ANY(ids) LOOP
    IF (inv.status NOT IN ('draft','open') OR inv.paid_amount > 0)
       AND NOT (inv.status IN ('open','partially_paid','overdue') AND TG_OP = 'INSERT' AND NEW.line_type = 'late_fee') THEN
      PERFORM core.tf_raise('SS054', 'Paid/voided invoice lines are immutable; overdue invoices accept late-fee inserts only.');
    END IF;
  END LOOP;
  RETURN NULL; END $$;
CREATE TRIGGER trg_invoice_lines_guard AFTER INSERT OR UPDATE OR DELETE ON core.invoice_lines FOR EACH ROW EXECUTE FUNCTION core.tf_lines_guard();

CREATE OR REPLACE FUNCTION core.tf_lines_refresh() RETURNS trigger LANGUAGE plpgsql AS $$
DECLARE ids bigint[];
BEGIN
  IF TG_OP = 'INSERT' THEN ids := ARRAY[NEW.invoice_id];
  ELSIF TG_OP = 'DELETE' THEN ids := ARRAY[OLD.invoice_id];
  ELSE ids := ARRAY[NEW.invoice_id, OLD.invoice_id]; END IF;
  UPDATE core.invoices inv SET
     subtotal_amount = t.subtotal, discount_amount = t.discount,
     total_amount = GREATEST(0, t.subtotal - t.discount + inv.tax_amount), updated_at = now()
  FROM (SELECT x.id,
               COALESCE((SELECT SUM(l.line_amount) FROM core.invoice_lines l WHERE l.invoice_id = x.id AND l.line_type <> 'discount'), 0) subtotal,
               COALESCE((SELECT SUM(ABS(l.line_amount)) FROM core.invoice_lines l WHERE l.invoice_id = x.id AND l.line_type = 'discount'), 0) discount
        FROM unnest(ids) AS x(id)) t
  WHERE inv.id = t.id;
  RETURN NULL; END $$;
CREATE TRIGGER trg_invoice_lines_refresh_totals AFTER INSERT OR UPDATE OR DELETE ON core.invoice_lines FOR EACH ROW EXECUTE FUNCTION core.tf_lines_refresh();

CREATE OR REPLACE FUNCTION core.tf_recompute_paid(ids bigint[]) RETURNS void LANGUAGE plpgsql AS $$
BEGIN
  UPDATE core.invoices inv SET
     paid_amount = LEAST(p.amount, inv.total_amount),
     status = CASE WHEN p.amount >= inv.total_amount THEN 'paid'
                   WHEN p.amount > 0 THEN 'partially_paid'
                   WHEN inv.due_date < (now() AT TIME ZONE 'utc')::date THEN 'overdue'
                   ELSE 'open' END,
     updated_at = now()
  FROM (SELECT x.id, COALESCE((SELECT SUM(pa.allocated_amount) FROM core.payment_allocations pa JOIN core.payments pp ON pp.id = pa.payment_id
                                WHERE pa.invoice_id = x.id AND pp.status IN ('succeeded','partially_refunded','refunded')), 0) amount
        FROM (SELECT DISTINCT unnest(ids) id) x) p
  WHERE inv.id = p.id AND inv.status NOT IN ('draft','voided');
END $$;

-- Statement-level guard (T-SQL semantics): SS055 on inserted rows (invoice status as before this trigger's recompute),
-- then SS056, SS057, then ONE recompute of all affected invoices. Transition tables are not allowed with multi-event
-- triggers, so there is one trigger per event; each passes the affected ids to the shared helper.
CREATE OR REPLACE FUNCTION core.tf_alloc_finish(pids bigint[], iids bigint[]) RETURNS void LANGUAGE plpgsql AS $$
BEGIN
  IF EXISTS (SELECT 1 FROM core.payments p WHERE p.id = ANY(pids) AND (SELECT COALESCE(SUM(pa.allocated_amount),0) FROM core.payment_allocations pa WHERE pa.payment_id = p.id) > p.amount) THEN
    PERFORM core.tf_raise('SS056', 'Payment allocations exceed payment amount.');
  END IF;
  IF EXISTS (SELECT 1 FROM core.invoices inv WHERE inv.id = ANY(iids) AND (SELECT COALESCE(SUM(pa.allocated_amount),0) FROM core.payment_allocations pa JOIN core.payments p ON p.id = pa.payment_id
       WHERE pa.invoice_id = inv.id AND p.status IN ('succeeded','partially_refunded','refunded')) > inv.total_amount) THEN
    PERFORM core.tf_raise('SS057', 'Payment allocations exceed invoice total.');
  END IF;
  PERFORM core.tf_recompute_paid(iids);
END $$;

CREATE OR REPLACE FUNCTION core.tf_alloc_guard() RETURNS trigger LANGUAGE plpgsql AS $$
DECLARE pids bigint[]; iids bigint[];
BEGIN
  IF TG_OP IN ('INSERT', 'UPDATE') THEN
    IF EXISTS (SELECT 1 FROM new_rows n JOIN core.payments p ON p.id = n.payment_id JOIN core.invoices inv ON inv.id = n.invoice_id
         WHERE p.status <> 'succeeded' OR inv.status IN ('draft','voided','paid') OR p.customer_id <> inv.customer_id) THEN
      PERFORM core.tf_raise('SS055', 'Allocation requires a succeeded payment, open invoice and matching customer.');
    END IF;
    SELECT COALESCE(array_agg(DISTINCT payment_id), '{}'), COALESCE(array_agg(DISTINCT invoice_id), '{}') INTO pids, iids FROM new_rows;
  ELSE
    pids := '{}'; iids := '{}';
  END IF;
  IF TG_OP IN ('UPDATE', 'DELETE') THEN
    pids := pids || ARRAY(SELECT DISTINCT payment_id FROM old_rows);
    iids := iids || ARRAY(SELECT DISTINCT invoice_id FROM old_rows);
  END IF;
  PERFORM core.tf_alloc_finish(pids, iids);
  RETURN NULL; END $$;
CREATE TRIGGER trg_payment_allocation_guard_ins AFTER INSERT ON core.payment_allocations REFERENCING NEW TABLE AS new_rows FOR EACH STATEMENT EXECUTE FUNCTION core.tf_alloc_guard();
CREATE TRIGGER trg_payment_allocation_guard_upd AFTER UPDATE ON core.payment_allocations REFERENCING NEW TABLE AS new_rows OLD TABLE AS old_rows FOR EACH STATEMENT EXECUTE FUNCTION core.tf_alloc_guard();
CREATE TRIGGER trg_payment_allocation_guard_del AFTER DELETE ON core.payment_allocations REFERENCING OLD TABLE AS old_rows FOR EACH STATEMENT EXECUTE FUNCTION core.tf_alloc_guard();

CREATE OR REPLACE FUNCTION core.tf_pay_refresh() RETURNS trigger LANGUAGE plpgsql AS $$
BEGIN
  IF OLD.status <> NEW.status THEN
    PERFORM core.tf_recompute_paid(ARRAY(SELECT pa.invoice_id FROM core.payment_allocations pa WHERE pa.payment_id = NEW.id));
  END IF; RETURN NULL; END $$;
CREATE TRIGGER trg_payments_refresh_invoices AFTER UPDATE OF status ON core.payments FOR EACH ROW EXECUTE FUNCTION core.tf_pay_refresh();
