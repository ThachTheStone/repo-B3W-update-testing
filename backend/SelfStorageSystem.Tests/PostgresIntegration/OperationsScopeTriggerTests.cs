using static SelfStorageSystem.Tests.PostgresIntegration.PgWorld;

namespace SelfStorageSystem.Tests.PostgresIntegration;

/// <summary>
/// Group D (part 2) — operations scope triggers:
/// appointments (SS028/29), inspections (SS030/31), handover_records (SS032), support_tickets (SS033),
/// ticket_assignments (SS034), shift_assignments (SS035), staff_tasks (SS036/37),
/// maintenance_work_orders (SS038/39/40), access_credentials (SS041), service_ratings (SS042).
/// Std world: E1 = facility_staff at F1 and M1 = facility_manager at F1, both since 2000-01-01, open-ended.
/// </summary>
[Collection(PostgresTriggerCollection.Name)]
[Trait("Category", "PostgresIntegration")]
public sealed class OperationsScopeTriggerTests : PgTriggerTestBase
{
    public OperationsScopeTriggerTests(PostgresTriggerFixture fixture) : base(fixture)
    {
    }

    private static readonly DateTimeOffset At = Ts(2030, 1, 10, 8);

    private async Task<long> F2ReservationAsync(long customer, string status = "pending")
    {
        var s = await W.StdAsync();
        return await W.ReservationAsync(customer, s.F2, s.UT, s.Rate2, status: status);
    }

    private async Task<long> F2AgreementAsync(long customer)
        => await W.AgreementAsync(await F2ReservationAsync(customer, "converted"), "active");

    // =====================================================================
    // trg_appointments_validate_scope  (51028 → SS028 facility, 51029 → SS029 staff assignment)
    // =====================================================================
    private const string InsAppt =
        "INSERT INTO core.appointments(facility_id, reservation_id, agreement_id, assigned_staff_id, appointment_type, starts_at, ends_at) VALUES ($1, $2, $3, $4, 'check_in', $5, $6)";

    [Fact]
    public async Task Appointment_MatchingFacilityAndAssignedStaff_Succeeds()
    {
        var s = await W.StdAsync();
        var r = await W.StdReservationAsync();
        var (_, agr) = await W.StdAgreementAsync();
        await Db.ExpectOkAsync(InsAppt, s.F1, r, SqlNull.Bigint, s.E1, At, At.AddHours(1));
        await Db.ExpectOkAsync(InsAppt, s.F1, SqlNull.Bigint, agr, SqlNull.Bigint, At, At.AddHours(1));
        await Db.ExpectOkAsync(InsAppt, s.F1, SqlNull.Bigint, agr, s.M1, At, At.AddHours(1));
    }

    [Fact]
    public async Task Appointment_FacilityDiffersFromReservationOrAgreement_RejectedSS028()
    {
        var s = await W.StdAsync();
        var r = await W.StdReservationAsync();
        var (_, agr) = await W.StdAgreementAsync();
        await Db.ExpectRejectedAsync("SS028", InsAppt, s.F2, r, SqlNull.Bigint, SqlNull.Bigint, At, At.AddHours(1));
        await Db.ExpectRejectedAsync("SS028", InsAppt, s.F2, SqlNull.Bigint, agr, SqlNull.Bigint, At, At.AddHours(1));
    }

    [Fact]
    public async Task Appointment_StaffNotAssignedToFacility_RejectedSS029()
    {
        var s = await W.StdAsync();
        var r = await W.StdReservationAsync();
        var unassigned = await W.EmployeeAsync();
        var onlyF2 = await W.EmployeeAsync();
        await W.AssignAsync(onlyF2, s.F2, "facility_staff", Ts(2000, 1, 1), null);
        await Db.ExpectRejectedAsync("SS029", InsAppt, s.F1, r, SqlNull.Bigint, unassigned, At, At.AddHours(1));
        await Db.ExpectRejectedAsync("SS029", InsAppt, s.F1, r, SqlNull.Bigint, onlyF2, At, At.AddHours(1));
    }

    [Theory]
    [InlineData(2030, 1, 1, 8, true)]   // starts exactly when the assignment starts
    [InlineData(2030, 1, 31, 23, true)] // last hour inside
    [InlineData(2030, 2, 1, 0, false)]  // starts exactly when the assignment ends (exclusive)
    [InlineData(2030, 1, 1, 7, false)]  // before the assignment
    public async Task Appointment_StaffAssignmentWindow(int y, int m, int d, int h, bool ok)
    {
        var s = await W.StdAsync();
        var r = await W.StdReservationAsync();
        var emp = await W.EmployeeAsync("leave"); // employment status is NOT checked by this trigger
        await W.AssignAsync(emp, s.F1, "facility_staff", Ts(2030, 1, 1, 8), Ts(2030, 2, 1));
        var starts = Ts(y, m, d, h);
        object[] args = [s.F1, r, SqlNull.Bigint, emp, starts, starts.AddHours(1)];
        if (ok) await Db.ExpectOkAsync(InsAppt, args);
        else await Db.ExpectRejectedAsync("SS029", InsAppt, args);
    }

    [Fact]
    public async Task Appointment_UpdateAssigningUnassignedStaff_RejectedSS029()
    {
        var s = await W.StdAsync();
        var r = await W.StdReservationAsync();
        var appt = await Db.InsertIdAsync(InsAppt + " RETURNING id", s.F1, r, SqlNull.Bigint, SqlNull.Bigint, At, At.AddHours(1));
        var unassigned = await W.EmployeeAsync();
        await Db.ExpectRejectedAsync("SS029", "UPDATE core.appointments SET assigned_staff_id = $2 WHERE id = $1", appt, unassigned);
        await Db.ExpectOkAsync("UPDATE core.appointments SET assigned_staff_id = $2 WHERE id = $1", appt, s.E1);
    }

    [Fact]
    public async Task Appointment_MultiRowInsert_OneWrongFacility_RejectedSS028()
    {
        var s = await W.StdAsync();
        var r = await W.StdReservationAsync();
        await Db.ExpectRejectedAsync("SS028",
            "INSERT INTO core.appointments(facility_id, reservation_id, appointment_type, starts_at, ends_at) VALUES ($1, $3, 'check_in', $4, $5), ($2, $3, 'check_in', $4, $5)",
            s.F1, s.F2, r, At, At.AddHours(1));
    }

    // =====================================================================
    // trg_inspections_validate_scope  (51030 → SS030 references, 51031 → SS031 inspector assignment)
    // inspector time = COALESCE(inspected_at, created_at)
    // =====================================================================
    private const string InsInsp =
        "INSERT INTO core.inspections(facility_id, storage_unit_id, reservation_id, agreement_id, inspected_by, inspection_type) VALUES ($1, $2, $3, $4, $5, 'check_in')";

    private const string InsInspDone =
        "INSERT INTO core.inspections(facility_id, inspected_by, inspection_type, status, inspected_at, created_at) VALUES ($1, $2, 'routine', 'completed', $3, $4)";

    [Fact]
    public async Task Inspection_AllReferencesInFacility_Succeeds()
    {
        var s = await W.StdAsync();
        var unit = await W.StdUnitAsync();
        var (res, agr) = await W.StdAgreementAsync();
        await Db.ExpectOkAsync(InsInsp, s.F1, unit, res, agr, s.E1);
    }

    [Theory]
    [InlineData("unit")]
    [InlineData("reservation")]
    [InlineData("agreement")]
    public async Task Inspection_ReferenceInOtherFacility_RejectedSS030(string which)
    {
        var s = await W.StdAsync();
        var unit = which == "unit" ? await W.UnitAsync(s.F2, s.UT) : await W.StdUnitAsync();
        object res = which == "reservation" ? await F2ReservationAsync(s.C1) : SqlNull.Bigint;
        object agr = which == "agreement" ? await F2AgreementAsync(s.C1) : SqlNull.Bigint;
        await Db.ExpectRejectedAsync("SS030", InsInsp, s.F1, unit, res, agr, s.E1);
    }

    [Fact]
    public async Task Inspection_InspectorNotAssignedToFacility_RejectedSS031()
    {
        var s = await W.StdAsync();
        var unit = await W.StdUnitAsync();
        var unassigned = await W.EmployeeAsync();
        var onlyF2 = await W.EmployeeAsync();
        await W.AssignAsync(onlyF2, s.F2, "facility_staff", Ts(2000, 1, 1), null);
        await Db.ExpectRejectedAsync("SS031", InsInsp, s.F1, unit, SqlNull.Bigint, SqlNull.Bigint, unassigned);
        await Db.ExpectRejectedAsync("SS031", InsInsp, s.F1, unit, SqlNull.Bigint, SqlNull.Bigint, onlyF2);
    }

    [Fact]
    public async Task Inspection_CompletedInspection_UsesInspectedAtAgainstAssignmentWindow()
    {
        var s = await W.StdAsync();
        var emp = await W.EmployeeAsync();
        await W.AssignAsync(emp, s.F1, "facility_staff", Ts(2020, 1, 1), Ts(2021, 1, 1));
        await Db.ExpectOkAsync(InsInspDone, s.F1, emp, Ts(2020, 6, 1), Ts(2020, 6, 1));
        await Db.ExpectRejectedAsync("SS031", InsInspDone, s.F1, emp, Ts(2021, 6, 1), Ts(2020, 6, 1));
    }

    [Fact]
    public async Task Inspection_DraftInspection_UsesCreatedAt()
    {
        var s = await W.StdAsync();
        var emp = await W.EmployeeAsync();
        await W.AssignAsync(emp, s.F1, "facility_staff", Ts(2020, 1, 1), Ts(2021, 1, 1));
        // created_at defaults to now(), long after the assignment ended
        await Db.ExpectRejectedAsync("SS031",
            "INSERT INTO core.inspections(facility_id, inspected_by, inspection_type) VALUES ($1, $2, 'routine')", s.F1, emp);
        await Db.ExpectOkAsync(
            "INSERT INTO core.inspections(facility_id, inspected_by, inspection_type, created_at) VALUES ($1, $2, 'routine', $3)", s.F1, emp, Ts(2020, 6, 1));
    }

    [Fact]
    public async Task Inspection_MultiRowInsert_OneUnassignedInspector_RejectedSS031()
    {
        var s = await W.StdAsync();
        var unassigned = await W.EmployeeAsync();
        await Db.ExpectRejectedAsync("SS031",
            "INSERT INTO core.inspections(facility_id, inspected_by, inspection_type) VALUES ($1, $2, 'routine'), ($1, $3, 'routine')",
            s.F1, s.E1, unassigned);
    }

    // =====================================================================
    // trg_handover_records_validate_scope  (51032 → SS032)
    // allocation.agreement = handover.agreement = inspection.agreement AND inspection.unit = allocation.unit
    // =====================================================================
    private const string InsHandover =
        "INSERT INTO core.handover_records(agreement_id, unit_allocation_id, inspection_id, handled_by, handover_type) VALUES ($1, $2, $3, $4, 'check_in')";

    private async Task<(long Agr, long Unit, long Alloc, long Insp)> HandoverSetupAsync(string allocStatus = "active")
    {
        var s = await W.StdAsync();
        var (_, agr) = await W.StdAgreementAsync();
        var unit = await W.StdUnitAsync();
        var alloc = await W.AllocationAsync(unit, null, agr, "rental", RStart, REnd, allocStatus);
        var insp = await W.InspectionAsync(s.F1, s.E1, unit, agreementId: agr, type: "check_in");
        return (agr, unit, alloc, insp);
    }

    [Theory]
    [InlineData("active")]
    [InlineData("consumed")] // allocation status is not checked
    public async Task Handover_ConsistentAgreementUnitInspection_Succeeds(string allocStatus)
    {
        var s = await W.StdAsync();
        var (agr, _, alloc, insp) = await HandoverSetupAsync(allocStatus);
        await Db.ExpectOkAsync(InsHandover, agr, alloc, insp, s.E1);
    }

    [Fact]
    public async Task Handover_AgreementDiffersFromAllocationAndInspection_RejectedSS032()
    {
        var s = await W.StdAsync();
        var (_, _, alloc, insp) = await HandoverSetupAsync();
        var (_, agrB) = await W.StdAgreementAsync();
        await Db.ExpectRejectedAsync("SS032", InsHandover, agrB, alloc, insp, s.E1);
    }

    [Fact]
    public async Task Handover_InspectionWithoutAgreementOrOtherUnit_RejectedSS032()
    {
        var s = await W.StdAsync();
        var (agr, unit, alloc, _) = await HandoverSetupAsync();
        var inspNoAgr = await W.InspectionAsync(s.F1, s.E1, unit, type: "check_in");
        var otherUnit = await W.StdUnitAsync();
        var inspOtherUnit = await W.InspectionAsync(s.F1, s.E1, otherUnit, agreementId: agr, type: "check_in");
        await Db.ExpectRejectedAsync("SS032", InsHandover, agr, alloc, inspNoAgr, s.E1);
        await Db.ExpectRejectedAsync("SS032", InsHandover, agr, alloc, inspOtherUnit, s.E1);
    }

    [Fact]
    public async Task Handover_AllocationIsReservationHold_RejectedSS032()
    {
        var s = await W.StdAsync();
        var (res, agr) = await W.StdAgreementAsync();
        var unit = await W.StdUnitAsync();
        var hold = await W.AllocationAsync(unit, res, null, "reservation_hold", RStart, REnd);
        var insp = await W.InspectionAsync(s.F1, s.E1, unit, agreementId: agr, type: "check_in");
        await Db.ExpectRejectedAsync("SS032", InsHandover, agr, hold, insp, s.E1);
    }

    [Fact]
    public async Task Handover_UpdateToForeignInspection_RejectedSS032()
    {
        var s = await W.StdAsync();
        var (agr, _, alloc, insp) = await HandoverSetupAsync();
        var ho = await Db.InsertIdAsync(InsHandover + " RETURNING id", agr, alloc, insp, s.E1);
        var foreign = await W.InspectionAsync(s.F1, s.E1, await W.StdUnitAsync(), type: "check_in");
        await Db.ExpectOkAsync("UPDATE core.handover_records SET notes = 'ok' WHERE id = $1", ho);
        await Db.ExpectRejectedAsync("SS032", "UPDATE core.handover_records SET inspection_id = $2 WHERE id = $1", ho, foreign);
    }

    [Fact]
    public async Task Handover_MultiRowInsert_OneInconsistent_RejectedSS032()
    {
        var s = await W.StdAsync();
        var (agr, _, alloc, insp) = await HandoverSetupAsync();
        var (_, agrB) = await W.StdAgreementAsync();
        await Db.ExpectRejectedAsync("SS032",
            "INSERT INTO core.handover_records(agreement_id, unit_allocation_id, inspection_id, handled_by, handover_type) VALUES ($1, $3, $4, $5, 'check_in'), ($2, $3, $4, $5, 'check_out')",
            agr, agrB, alloc, insp, s.E1);
    }

    // =====================================================================
    // trg_support_tickets_validate_scope  (51033 → SS033)
    // when both agreement and unit are set, some allocation (any status) must link them
    // =====================================================================
    private const string InsTicket =
        "INSERT INTO core.support_tickets(ticket_no, customer_id, facility_id, agreement_id, storage_unit_id, category, subject, description) VALUES ($1, $2, $3, $4, $5, 'unit', 's', 'd')";

    [Fact]
    public async Task Ticket_NullOrPartialOrAllocatedReferences_Succeed()
    {
        var s = await W.StdAsync();
        var (_, agr) = await W.StdAgreementAsync();
        var unit = await W.StdUnitAsync();
        var releasedUnit = await W.StdUnitAsync();
        var freeUnit = await W.StdUnitAsync();
        await W.AllocationAsync(unit, null, agr, "rental", RStart, D(2030, 4, 1));
        await W.AllocationAsync(releasedUnit, null, agr, "rental", D(2030, 4, 1), REnd, "released");
        await Db.ExpectOkAsync(InsTicket, U("TK"), s.C1, s.F1, SqlNull.Bigint, SqlNull.Bigint);
        await Db.ExpectOkAsync(InsTicket, U("TK"), s.C1, s.F1, SqlNull.Bigint, freeUnit);
        await Db.ExpectOkAsync(InsTicket, U("TK"), s.C1, s.F1, agr, SqlNull.Bigint);
        await Db.ExpectOkAsync(InsTicket, U("TK"), s.C1, s.F1, agr, unit);
        await Db.ExpectOkAsync(InsTicket, U("TK"), s.C1, s.F1, agr, releasedUnit);
    }

    [Fact]
    public async Task Ticket_UnitNotAllocatedToAgreement_RejectedSS033()
    {
        var s = await W.StdAsync();
        var (_, agrA) = await W.StdAgreementAsync();
        var (_, agrB) = await W.StdAgreementAsync();
        var unitOfB = await W.StdUnitAsync();
        await W.AllocationAsync(unitOfB, null, agrB, "rental", RStart, REnd);
        await Db.ExpectRejectedAsync("SS033", InsTicket, U("TK"), s.C1, s.F1, agrA, unitOfB);
        await Db.ExpectRejectedAsync("SS033", InsTicket, U("TK"), s.C1, s.F1, agrA, await W.StdUnitAsync());
    }

    [Fact]
    public async Task Ticket_UpdateUnitToUnallocated_RejectedSS033()
    {
        var s = await W.StdAsync();
        var (_, agr) = await W.StdAgreementAsync();
        var ticket = await W.TicketAsync(s.C1, s.F1, agr);
        await Db.ExpectRejectedAsync("SS033", "UPDATE core.support_tickets SET storage_unit_id = $2 WHERE id = $1", ticket, await W.StdUnitAsync());
    }

    [Fact]
    public async Task Ticket_MultiRowInsert_OneMismatch_RejectedSS033()
    {
        var s = await W.StdAsync();
        var (_, agr) = await W.StdAgreementAsync();
        var unit = await W.StdUnitAsync();
        await W.AllocationAsync(unit, null, agr, "rental", RStart, REnd);
        var other = await W.StdUnitAsync();
        await Db.ExpectRejectedAsync("SS033",
            "INSERT INTO core.support_tickets(ticket_no, customer_id, facility_id, agreement_id, storage_unit_id, category, subject, description) VALUES ($1, $3, $4, $5, $6, 'unit', 's', 'd'), ($2, $3, $4, $5, $7, 'unit', 's', 'd')",
            U("TK"), U("TK"), s.C1, s.F1, agr, unit, other);
    }

    // =====================================================================
    // trg_ticket_assignments_validate_scope  (51034 → SS034)
    // =====================================================================
    private const string InsTa = "INSERT INTO core.ticket_assignments(ticket_id, employee_id, assigned_at) VALUES ($1, $2, $3)";

    [Fact]
    public async Task TicketAssignment_StaffOfTicketFacility_Succeeds()
    {
        var s = await W.StdAsync();
        var t = await W.TicketAsync(s.C1, s.F1);
        await Db.ExpectOkAsync("INSERT INTO core.ticket_assignments(ticket_id, employee_id) VALUES ($1, $2)", t, s.E1); // assigned_at = now()
    }

    [Fact]
    public async Task TicketAssignment_EmployeeNotAtTicketFacility_RejectedSS034()
    {
        var s = await W.StdAsync();
        var t = await W.TicketAsync(s.C1, s.F1);
        var onlyF2 = await W.EmployeeAsync();
        await W.AssignAsync(onlyF2, s.F2, "facility_staff", Ts(2000, 1, 1), null);
        await Db.ExpectRejectedAsync("SS034", InsTa, t, await W.EmployeeAsync(), At);
        await Db.ExpectRejectedAsync("SS034", InsTa, t, onlyF2, At);
    }

    [Theory]
    [InlineData(2030, 1, 1, true)]
    [InlineData(2030, 1, 31, true)]
    [InlineData(2030, 2, 1, false)]
    [InlineData(2029, 12, 31, false)]
    public async Task TicketAssignment_AssignmentWindow(int y, int m, int d, bool ok)
    {
        var s = await W.StdAsync();
        var t = await W.TicketAsync(s.C1, s.F1);
        var emp = await W.EmployeeAsync();
        await W.AssignAsync(emp, s.F1, "facility_staff", Ts(2030, 1, 1), Ts(2030, 2, 1));
        object[] args = [t, emp, Ts(y, m, d)];
        if (ok) await Db.ExpectOkAsync(InsTa, args);
        else await Db.ExpectRejectedAsync("SS034", InsTa, args);
    }

    [Fact]
    public async Task TicketAssignment_UpdateEmployeeToUnassigned_RejectedSS034()
    {
        var s = await W.StdAsync();
        var t = await W.TicketAsync(s.C1, s.F1);
        var ta = await Db.InsertIdAsync(InsTa + " RETURNING id", t, s.E1, At);
        await Db.ExpectRejectedAsync("SS034", "UPDATE core.ticket_assignments SET employee_id = $2 WHERE id = $1", ta, await W.EmployeeAsync());
    }

    [Fact]
    public async Task TicketAssignment_MultiRowInsert_OneBad_RejectedSS034()
    {
        var s = await W.StdAsync();
        var t1 = await W.TicketAsync(s.C1, s.F1);
        var t2 = await W.TicketAsync(s.C1, s.F1);
        await Db.ExpectRejectedAsync("SS034",
            "INSERT INTO core.ticket_assignments(ticket_id, employee_id, assigned_at) VALUES ($1, $3, $5), ($2, $4, $5)",
            t1, t2, s.E1, await W.EmployeeAsync(), At);
    }

    // =====================================================================
    // trg_shift_assignments_validate_scope  (51035 → SS035)
    // employment_status must be 'active' AND assignment at shift facility covering shift.starts_at
    // =====================================================================
    private const string InsSa = "INSERT INTO core.shift_assignments(shift_id, employee_id, duty_role) VALUES ($1, $2, 'staff')";

    [Fact]
    public async Task ShiftAssignment_ActiveStaffOfFacility_Succeeds()
    {
        var s = await W.StdAsync();
        var shift = await W.ShiftAsync(s.F1);
        await Db.ExpectOkAsync(InsSa, shift, s.E1);
        await Db.ExpectOkAsync(InsSa, shift, s.M1);
    }

    [Theory]
    [InlineData("leave")]
    [InlineData("terminated")]
    public async Task ShiftAssignment_EmployeeNotActive_RejectedSS035(string employmentStatus)
    {
        var s = await W.StdAsync();
        var shift = await W.ShiftAsync(s.F1);
        var emp = await W.EmployeeAsync(employmentStatus);
        await W.AssignAsync(emp, s.F1, "facility_staff", Ts(2000, 1, 1), null);
        await Db.ExpectRejectedAsync("SS035", InsSa, shift, emp);
    }

    [Fact]
    public async Task ShiftAssignment_NotAssignedToShiftFacility_RejectedSS035()
    {
        var s = await W.StdAsync();
        var shift = await W.ShiftAsync(s.F2);
        await Db.ExpectRejectedAsync("SS035", InsSa, shift, s.E1);
    }

    [Theory]
    [InlineData(8, true)]   // assignment starts exactly at shift start
    [InlineData(9, false)]  // assignment starts after shift start
    public async Task ShiftAssignment_AssignmentMustCoverShiftStart(int assignmentHour, bool ok)
    {
        var s = await W.StdAsync();
        var shift = await W.ShiftAsync(s.F1, Ts(2030, 1, 1, 8));
        var emp = await W.EmployeeAsync();
        await W.AssignAsync(emp, s.F1, "facility_staff", Ts(2030, 1, 1, assignmentHour), null);
        if (ok) await Db.ExpectOkAsync(InsSa, shift, emp);
        else await Db.ExpectRejectedAsync("SS035", InsSa, shift, emp);
    }

    [Fact]
    public async Task ShiftAssignment_AssignmentEndedAtShiftStart_RejectedSS035()
    {
        var s = await W.StdAsync();
        var shift = await W.ShiftAsync(s.F1, Ts(2030, 1, 1, 8));
        var emp = await W.EmployeeAsync();
        await W.AssignAsync(emp, s.F1, "facility_staff", Ts(2020, 1, 1), Ts(2030, 1, 1, 8));
        await Db.ExpectRejectedAsync("SS035", InsSa, shift, emp);
    }

    [Fact]
    public async Task ShiftAssignment_AnyUpdateRevalidates_EmployeeWentOnLeave_RejectedSS035()
    {
        var s = await W.StdAsync();
        var shift = await W.ShiftAsync(s.F1);
        var emp = await W.EmployeeAsync();
        await W.AssignAsync(emp, s.F1, "facility_staff", Ts(2000, 1, 1), null);
        await Db.ExecAsync(InsSa, shift, emp);
        await Db.ExecAsync("UPDATE core.employee_profiles SET employment_status = 'leave' WHERE user_id = $1", emp);
        await Db.ExpectRejectedAsync("SS035",
            "UPDATE core.shift_assignments SET status = 'checked_in', check_in_at = now() WHERE shift_id = $1 AND employee_id = $2", shift, emp);
    }

    [Fact]
    public async Task ShiftAssignment_MultiRowInsert_OneInactive_RejectedSS035()
    {
        var s = await W.StdAsync();
        var shift = await W.ShiftAsync(s.F1);
        var onLeave = await W.EmployeeAsync("leave");
        await W.AssignAsync(onLeave, s.F1, "facility_staff", Ts(2000, 1, 1), null);
        await Db.ExpectRejectedAsync("SS035",
            "INSERT INTO core.shift_assignments(shift_id, employee_id, duty_role) VALUES ($1, $2, 'staff'), ($1, $3, 'staff')",
            shift, s.E1, onLeave);
    }

    // =====================================================================
    // trg_staff_tasks_validate_scope  (51036 → SS036 references, 51037 → SS037 employee at created_at)
    // =====================================================================
    private const string InsTask =
        "INSERT INTO core.staff_tasks(facility_id, shift_id, assigned_employee_id, ticket_id, maintenance_work_order_id, task_type, title, progress_percent, created_by) VALUES ($1, $2, $3, $4, $5, 'other', 't', 0, $6)";

    [Fact]
    public async Task StaffTask_AllReferencesInFacility_Succeeds()
    {
        var s = await W.StdAsync();
        var shift = await W.ShiftAsync(s.F1);
        var ticket = await W.TicketAsync(s.C1, s.F1);
        var wo = await W.WorkOrderAsync(s.F1);
        await Db.ExpectOkAsync(InsTask, s.F1, shift, s.E1, ticket, wo, s.M1);
        await Db.ExpectOkAsync(InsTask, s.F1, SqlNull.Bigint, SqlNull.Bigint, SqlNull.Bigint, SqlNull.Bigint, s.M1);
    }

    [Theory]
    [InlineData("shift")]
    [InlineData("ticket")]
    [InlineData("work_order")]
    public async Task StaffTask_ReferenceInOtherFacility_RejectedSS036(string which)
    {
        var s = await W.StdAsync();
        object shift = which == "shift" ? await W.ShiftAsync(s.F2) : SqlNull.Bigint;
        object ticket = which == "ticket" ? await W.TicketAsync(s.C1, s.F2) : SqlNull.Bigint;
        object wo = which == "work_order" ? await W.WorkOrderAsync(s.F2) : SqlNull.Bigint;
        await Db.ExpectRejectedAsync("SS036", InsTask, s.F1, shift, SqlNull.Bigint, ticket, wo, s.M1);
    }

    [Fact]
    public async Task StaffTask_EmployeeNotAssignedToFacility_RejectedSS037()
    {
        var s = await W.StdAsync();
        await Db.ExpectRejectedAsync("SS037", InsTask, s.F1, SqlNull.Bigint, await W.EmployeeAsync(), SqlNull.Bigint, SqlNull.Bigint, s.M1);
    }

    [Fact]
    public async Task StaffTask_EmployeeAssignmentMustCoverCreatedAt()
    {
        var s = await W.StdAsync();
        var emp = await W.EmployeeAsync();
        await W.AssignAsync(emp, s.F1, "facility_staff", Ts(2030, 1, 1), null); // starts in the future
        await Db.ExpectRejectedAsync("SS037", InsTask, s.F1, SqlNull.Bigint, emp, SqlNull.Bigint, SqlNull.Bigint, s.M1);
        await Db.ExpectOkAsync(
            "INSERT INTO core.staff_tasks(facility_id, assigned_employee_id, task_type, title, progress_percent, created_by, created_at) VALUES ($1, $2, 'other', 't', 0, $3, $4)",
            s.F1, emp, s.M1, Ts(2030, 6, 1));
    }

    [Fact]
    public async Task StaffTask_UpdateAssigningForeignEmployee_RejectedSS037()
    {
        var s = await W.StdAsync();
        var task = await Db.InsertIdAsync(InsTask + " RETURNING id", s.F1, SqlNull.Bigint, SqlNull.Bigint, SqlNull.Bigint, SqlNull.Bigint, s.M1);
        await Db.ExpectOkAsync("UPDATE core.staff_tasks SET assigned_employee_id = $2 WHERE id = $1", task, s.E1);
        await Db.ExpectRejectedAsync("SS037", "UPDATE core.staff_tasks SET assigned_employee_id = $2 WHERE id = $1", task, await W.EmployeeAsync());
    }

    [Fact]
    public async Task StaffTask_MultiRowInsert_OneWrongShift_RejectedSS036()
    {
        var s = await W.StdAsync();
        var shiftF1 = await W.ShiftAsync(s.F1);
        var shiftF2 = await W.ShiftAsync(s.F2);
        await Db.ExpectRejectedAsync("SS036",
            "INSERT INTO core.staff_tasks(facility_id, shift_id, task_type, title, progress_percent, created_by) VALUES ($1, $2, 'other', 't', 0, $4), ($1, $3, 'other', 't', 0, $4)",
            s.F1, shiftF1, shiftF2, s.M1);
    }

    // =====================================================================
    // trg_maintenance_work_orders_validate_scope
    // 51038 → SS038 references, 51039 → SS039 assignee (active + assigned at created_at),
    // 51040 → SS040 verifier is facility_manager at COALESCE(completed_at, now)
    // =====================================================================
    private const string InsWo =
        """
        INSERT INTO core.maintenance_work_orders(work_order_no, facility_id, storage_unit_id, source_ticket_id, source_inspection_id,
            assigned_employee_id, verified_by, title, description, opened_by, status, started_at, completed_at)
        VALUES ($1, $2, $3, $4, $5, $6, $7, 't', 'd', $8, $9, $10, $11)
        """;

    private async Task<object[]> WoArgsAsync(Action<object[]>? mutate = null)
    {
        var s = await W.StdAsync();
        object[] a =
        [
            U("WO"), s.F1, SqlNull.Bigint, SqlNull.Bigint, SqlNull.Bigint, SqlNull.Bigint, SqlNull.Bigint,
            s.M1, "open", SqlNull.Timestamptz, SqlNull.Timestamptz,
        ];
        mutate?.Invoke(a);
        return a;
    }

    [Fact]
    public async Task WorkOrder_AllReferencesInFacility_Succeeds()
    {
        var s = await W.StdAsync();
        var unit = await W.StdUnitAsync();
        var ticket = await W.TicketAsync(s.C1, s.F1);
        var insp = await W.InspectionAsync(s.F1, s.E1);
        await Db.ExpectOkAsync(InsWo, await WoArgsAsync(a =>
        {
            a[2] = unit; a[3] = ticket; a[4] = insp; a[5] = s.E1; a[6] = s.M1;
        }));
        await Db.ExpectOkAsync(InsWo, await WoArgsAsync());
    }

    [Theory]
    [InlineData("unit")]
    [InlineData("ticket")]
    [InlineData("inspection")]
    public async Task WorkOrder_ReferenceInOtherFacility_RejectedSS038(string which)
    {
        var s = await W.StdAsync();
        object reference;
        if (which == "unit")
        {
            reference = await W.UnitAsync(s.F2, s.UT);
        }
        else if (which == "ticket")
        {
            reference = await W.TicketAsync(s.C1, s.F2);
        }
        else
        {
            var inspectorF2 = await W.EmployeeAsync();
            await W.AssignAsync(inspectorF2, s.F2, "facility_staff", Ts(2000, 1, 1), null);
            reference = await W.InspectionAsync(s.F2, inspectorF2);
        }

        var idx = which switch { "unit" => 2, "ticket" => 3, _ => 4 };
        await Db.ExpectRejectedAsync("SS038", InsWo, await WoArgsAsync(a => a[idx] = reference));
    }

    [Fact]
    public async Task WorkOrder_AssigneeNotAssignedOrNotActive_RejectedSS039()
    {
        var s = await W.StdAsync();
        var unassigned = await W.EmployeeAsync();
        var onLeave = await W.EmployeeAsync("leave");
        await W.AssignAsync(onLeave, s.F1, "facility_staff", Ts(2000, 1, 1), null);
        var onlyF2 = await W.EmployeeAsync();
        await W.AssignAsync(onlyF2, s.F2, "facility_staff", Ts(2000, 1, 1), null);
        await Db.ExpectRejectedAsync("SS039", InsWo, await WoArgsAsync(a => a[5] = unassigned));
        await Db.ExpectRejectedAsync("SS039", InsWo, await WoArgsAsync(a => a[5] = onLeave));
        await Db.ExpectRejectedAsync("SS039", InsWo, await WoArgsAsync(a => a[5] = onlyF2));
    }

    [Fact]
    public async Task WorkOrder_VerifierMustBeFacilityManager_RejectedSS040()
    {
        var s = await W.StdAsync();
        var managerF2 = await W.EmployeeAsync();
        await W.AssignAsync(managerF2, s.F2, "facility_manager", Ts(2000, 1, 1), null);
        await Db.ExpectRejectedAsync("SS040", InsWo, await WoArgsAsync(a => a[6] = s.E1)); // staff role only
        await Db.ExpectRejectedAsync("SS040", InsWo, await WoArgsAsync(a => a[6] = managerF2));
    }

    [Fact]
    public async Task WorkOrder_VerifierWindow_UsesCompletedAtElseNow()
    {
        var s = await W.StdAsync();
        var formerManager = await W.EmployeeAsync("leave"); // employment status not checked for the verifier
        await W.AssignAsync(formerManager, s.F1, "facility_manager", Ts(2019, 1, 1), Ts(2020, 1, 1));
        // completed inside the manager's window -> ok
        await Db.ExpectOkAsync(InsWo, await WoArgsAsync(a =>
        {
            a[6] = formerManager; a[8] = "completed"; a[9] = Ts(2019, 6, 1); a[10] = Ts(2019, 6, 2);
        }));
        // not completed -> checked against now(), the assignment has ended -> rejected
        await Db.ExpectRejectedAsync("SS040", InsWo, await WoArgsAsync(a => a[6] = formerManager));
    }

    [Fact]
    public async Task WorkOrder_MultiRowInsert_OneWrongUnit_RejectedSS038()
    {
        var s = await W.StdAsync();
        var unitF1 = await W.StdUnitAsync();
        var unitF2 = await W.UnitAsync(s.F2, s.UT);
        await Db.ExpectRejectedAsync("SS038",
            "INSERT INTO core.maintenance_work_orders(work_order_no, facility_id, storage_unit_id, title, description, opened_by) VALUES ($1, $3, $4, 't', 'd', $6), ($2, $3, $5, 't', 'd', $6)",
            U("WO"), U("WO"), s.F1, unitF1, unitF2, s.M1);
    }

    // =====================================================================
    // trg_access_credentials_validate_scope  (51041 → SS041)
    // =====================================================================
    private const string InsCred = "INSERT INTO core.access_credentials(agreement_id, authorized_member_id, credential_type) VALUES ($1, $2, 'pin')";

    [Fact]
    public async Task Credential_NoMemberOrMemberOfSameAgreement_Succeeds()
    {
        await W.StdAsync();
        var (_, agr) = await W.StdAgreementAsync();
        var member = await W.MemberAsync(agr);
        await Db.ExpectOkAsync(InsCred, agr, SqlNull.Bigint);
        await Db.ExpectOkAsync(InsCred, agr, member);
    }

    [Fact]
    public async Task Credential_MemberOfOtherAgreement_RejectedSS041()
    {
        await W.StdAsync();
        var (_, agrA) = await W.StdAgreementAsync();
        var (_, agrB) = await W.StdAgreementAsync();
        var memberB = await W.MemberAsync(agrB);
        await Db.ExpectRejectedAsync("SS041", InsCred, agrA, memberB);
    }

    [Fact]
    public async Task Credential_UpdateMemberToOtherAgreement_RejectedSS041()
    {
        await W.StdAsync();
        var (_, agrA) = await W.StdAgreementAsync();
        var (_, agrB) = await W.StdAgreementAsync();
        var cred = await Db.InsertIdAsync(InsCred + " RETURNING id", agrA, await W.MemberAsync(agrA));
        await Db.ExpectRejectedAsync("SS041", "UPDATE core.access_credentials SET authorized_member_id = $2 WHERE id = $1", cred, await W.MemberAsync(agrB));
    }

    [Fact]
    public async Task Credential_MultiRowInsert_OneForeignMember_RejectedSS041()
    {
        await W.StdAsync();
        var (_, agrA) = await W.StdAgreementAsync();
        var (_, agrB) = await W.StdAgreementAsync();
        await Db.ExpectRejectedAsync("SS041",
            "INSERT INTO core.access_credentials(agreement_id, authorized_member_id, credential_type) VALUES ($1, $2, 'pin'), ($1, $3, 'card')",
            agrA, await W.MemberAsync(agrA), await W.MemberAsync(agrB));
    }

    // =====================================================================
    // trg_service_ratings_validate_scope  (51042 → SS042)
    // =====================================================================
    private const string InsRating = "INSERT INTO core.service_ratings(ticket_id, customer_id, score) VALUES ($1, $2, 5)";

    [Theory]
    [InlineData("resolved")]
    [InlineData("closed")]
    public async Task Rating_OwnerOfResolvedOrClosedTicket_Succeeds(string ticketStatus)
    {
        var s = await W.StdAsync();
        var t = await W.TicketAsync(s.C1, s.F1, status: ticketStatus);
        await Db.ExpectOkAsync(InsRating, t, s.C1);
    }

    [Fact]
    public async Task Rating_NotTicketOwner_RejectedSS042()
    {
        var s = await W.StdAsync();
        var t = await W.TicketAsync(s.C1, s.F1, status: "resolved");
        await Db.ExpectRejectedAsync("SS042", InsRating, t, s.C2);
    }

    [Theory]
    [InlineData("open")]
    [InlineData("in_progress")]
    [InlineData("assessed")]
    [InlineData("cancelled")]
    public async Task Rating_TicketNotResolvedOrClosed_RejectedSS042(string ticketStatus)
    {
        var s = await W.StdAsync();
        var t = await W.TicketAsync(s.C1, s.F1, status: ticketStatus);
        await Db.ExpectRejectedAsync("SS042", InsRating, t, s.C1);
    }

    [Fact]
    public async Task Rating_UpdateAfterTicketReopened_RejectedSS042()
    {
        var s = await W.StdAsync();
        var t = await W.TicketAsync(s.C1, s.F1, status: "resolved");
        await Db.ExecAsync(InsRating, t, s.C1);
        await Db.ExpectOkAsync("UPDATE core.service_ratings SET score = 4 WHERE ticket_id = $1", t);
        await Db.ExecAsync("UPDATE core.support_tickets SET status = 'in_progress' WHERE id = $1", t);
        await Db.ExpectRejectedAsync("SS042", "UPDATE core.service_ratings SET score = 3 WHERE ticket_id = $1", t);
    }

    [Fact]
    public async Task Rating_MultiRowInsert_OneOpenTicket_RejectedSS042()
    {
        var s = await W.StdAsync();
        var resolved = await W.TicketAsync(s.C1, s.F1, status: "resolved");
        var open = await W.TicketAsync(s.C1, s.F1);
        await Db.ExpectRejectedAsync("SS042",
            "INSERT INTO core.service_ratings(ticket_id, customer_id, score) VALUES ($1, $3, 5), ($2, $3, 4)",
            resolved, open, s.C1);
    }
}
