using System.Data;
using Npgsql;
using static SelfStorageSystem.Tests.PostgresIntegration.PgWorld;

namespace SelfStorageSystem.Tests.PostgresIntegration;

/// <summary>
/// Group A — the six *_no_overlap triggers (T-SQL 51001..51007 → SS001..SS007).
/// Ranges are half-open [start, end); a NULL end means open-ended ('9999-12-31' in T-SQL).
/// Every rejection accepts SSxyz OR 23P01 because the converter may add an exclusion constraint.
/// </summary>
[Collection(PostgresTriggerCollection.Name)]
[Trait("Category", "PostgresIntegration")]
public sealed class NoOverlapTriggerTests : PgTriggerTestBase
{
    public NoOverlapTriggerTests(PostgresTriggerFixture fixture) : base(fixture)
    {
    }

    // =====================================================================
    // trg_staff_facility_assignment_no_overlap  (51001 → SS001)
    // key: employee_id + facility_id + assignment_role
    // =====================================================================
    private const string InsSfa =
        "INSERT INTO core.staff_facility_assignments(employee_id, facility_id, assignment_role, starts_at, ends_at) VALUES ($1, $2, $3, $4, $5)";

    private async Task<(long Emp, long Fac)> EmpFacAsync() => (await W.EmployeeAsync(), await W.FacilityAsync());

    [Fact]
    public async Task StaffAssignment_TouchingRanges_Succeed()
    {
        var (emp, fac) = await EmpFacAsync();
        await Db.ExpectOkAsync(InsSfa, emp, fac, "facility_staff", Ts(2020, 1, 1), Ts(2020, 6, 1));
        // starts exactly when the previous one ends -> no overlap
        await Db.ExpectOkAsync(InsSfa, emp, fac, "facility_staff", Ts(2020, 6, 1), Nts(null));
        // ends exactly when the first starts -> no overlap
        await Db.ExpectOkAsync(InsSfa, emp, fac, "facility_staff", Ts(2019, 1, 1), Ts(2020, 1, 1));
    }

    [Fact]
    public async Task StaffAssignment_OverlapWithDifferentRoleOrFacilityOrEmployee_Succeeds()
    {
        var (emp, fac) = await EmpFacAsync();
        var fac2 = await W.FacilityAsync();
        var emp2 = await W.EmployeeAsync();
        await Db.ExpectOkAsync(InsSfa, emp, fac, "facility_staff", Ts(2020, 1, 1), Nts(null));
        await Db.ExpectOkAsync(InsSfa, emp, fac, "facility_manager", Ts(2020, 1, 1), Nts(null));
        await Db.ExpectOkAsync(InsSfa, emp, fac2, "facility_staff", Ts(2020, 1, 1), Nts(null));
        await Db.ExpectOkAsync(InsSfa, emp2, fac, "facility_staff", Ts(2020, 1, 1), Nts(null));
    }

    [Fact]
    public async Task StaffAssignment_PartialOverlap_RejectedSS001()
    {
        var (emp, fac) = await EmpFacAsync();
        await Db.ExpectOkAsync(InsSfa, emp, fac, "facility_staff", Ts(2020, 1, 1), Ts(2020, 6, 1));
        await Db.ExpectOverlapRejectedAsync("SS001", InsSfa, emp, fac, "facility_staff", Ts(2020, 3, 1), Ts(2020, 9, 1));
    }

    [Fact]
    public async Task StaffAssignment_ExistingOpenEnded_RejectsAnyLaterRange_SS001()
    {
        var (emp, fac) = await EmpFacAsync();
        await Db.ExpectOkAsync(InsSfa, emp, fac, "facility_staff", Ts(2020, 1, 1), Nts(null));
        await Db.ExpectOverlapRejectedAsync("SS001", InsSfa, emp, fac, "facility_staff", Ts(2090, 1, 1), Ts(2090, 2, 1));
    }

    [Fact]
    public async Task StaffAssignment_NewOpenEnded_StartingBeforeExistingEnd_RejectedSS001()
    {
        var (emp, fac) = await EmpFacAsync();
        await Db.ExpectOkAsync(InsSfa, emp, fac, "facility_staff", Ts(2020, 1, 1), Ts(2020, 6, 1));
        await Db.ExpectOverlapRejectedAsync("SS001", InsSfa, emp, fac, "facility_staff", Ts(2019, 1, 1), Nts(null));
    }

    [Fact]
    public async Task StaffAssignment_UpdateOwnRow_DoesNotConflictWithItself()
    {
        var (emp, fac) = await EmpFacAsync();
        var id = await W.AssignAsync(emp, fac, "facility_staff", Ts(2020, 1, 1), Ts(2020, 6, 1));
        await Db.ExpectOkAsync("UPDATE core.staff_facility_assignments SET ends_at = $2 WHERE id = $1", id, Ts(2021, 1, 1));
        await Db.ExpectOkAsync("UPDATE core.staff_facility_assignments SET ends_at = NULL WHERE id = $1", id);
    }

    [Fact]
    public async Task StaffAssignment_UpdateExtendingIntoNextRange_RejectedSS001()
    {
        var (emp, fac) = await EmpFacAsync();
        var a = await W.AssignAsync(emp, fac, "facility_staff", Ts(2020, 1, 1), Ts(2020, 6, 1));
        await W.AssignAsync(emp, fac, "facility_staff", Ts(2020, 6, 1), Ts(2020, 12, 1));
        await Db.ExpectOverlapRejectedAsync("SS001",
            "UPDATE core.staff_facility_assignments SET ends_at = $2 WHERE id = $1", a, Ts(2020, 7, 1));
    }

    [Fact]
    public async Task StaffAssignment_MultiRowInsert_TwoOverlappingNewRows_RejectedSS001()
    {
        var (emp, fac) = await EmpFacAsync();
        await Db.ExpectOverlapRejectedAsync("SS001",
            "INSERT INTO core.staff_facility_assignments(employee_id, facility_id, assignment_role, starts_at, ends_at) VALUES ($1, $2, 'facility_staff', $3, $4), ($1, $2, 'facility_staff', $5, $6)",
            emp, fac, Ts(2020, 1, 1), Ts(2020, 6, 1), Ts(2020, 5, 1), Ts(2020, 8, 1));
    }

    [Fact]
    public async Task StaffAssignment_MultiRowInsert_TouchingRows_Succeeds()
    {
        var (emp, fac) = await EmpFacAsync();
        await Db.ExpectOkAsync(
            "INSERT INTO core.staff_facility_assignments(employee_id, facility_id, assignment_role, starts_at, ends_at) VALUES ($1, $2, 'facility_staff', $3, $4), ($1, $2, 'facility_staff', $4, NULL)",
            emp, fac, Ts(2020, 1, 1), Ts(2020, 6, 1));
    }

    // =====================================================================
    // trg_price_range_no_overlap  (51002 → SS002)   key: unit_type_id, dates
    // =====================================================================
    private const string InsPr =
        "INSERT INTO core.price_ranges(unit_type_id, min_monthly_rate, max_monthly_rate, valid_from, valid_to) VALUES ($1, 100, 1000, $2, $3)";

    [Fact]
    public async Task PriceRange_TouchingRanges_And_OtherUnitType_Succeed()
    {
        var ut = await W.UnitTypeAsync();
        var ut2 = await W.UnitTypeAsync();
        await Db.ExpectOkAsync(InsPr, ut, D(2020, 1, 1), D(2021, 1, 1));
        await Db.ExpectOkAsync(InsPr, ut, D(2021, 1, 1), Nd(null));
        await Db.ExpectOkAsync(InsPr, ut, D(2019, 1, 1), D(2020, 1, 1));
        await Db.ExpectOkAsync(InsPr, ut2, D(2020, 6, 1), Nd(null));
    }

    [Fact]
    public async Task PriceRange_Overlap_RejectedSS002()
    {
        var ut = await W.UnitTypeAsync();
        await Db.ExpectOkAsync(InsPr, ut, D(2020, 1, 1), D(2021, 1, 1));
        await Db.ExpectOverlapRejectedAsync("SS002", InsPr, ut, D(2020, 12, 31), D(2021, 6, 1));
    }

    [Fact]
    public async Task PriceRange_OpenEndedExisting_RejectsFutureRange_SS002()
    {
        var ut = await W.UnitTypeAsync();
        await Db.ExpectOkAsync(InsPr, ut, D(2020, 1, 1), Nd(null));
        await Db.ExpectOverlapRejectedAsync("SS002", InsPr, ut, D(2095, 1, 1), D(2096, 1, 1));
    }

    [Fact]
    public async Task PriceRange_NewOpenEnded_OverlappingExisting_RejectedSS002()
    {
        var ut = await W.UnitTypeAsync();
        await Db.ExpectOkAsync(InsPr, ut, D(2020, 1, 1), D(2021, 1, 1));
        await Db.ExpectOverlapRejectedAsync("SS002", InsPr, ut, D(2020, 6, 1), Nd(null));
    }

    [Fact]
    public async Task PriceRange_UpdateOwnRow_Succeeds_ButUpdateIntoNeighbour_RejectedSS002()
    {
        var ut = await W.UnitTypeAsync();
        var a = await W.PriceRangeAsync(ut, D(2020, 1, 1), D(2021, 1, 1), 100, 1000);
        await W.PriceRangeAsync(ut, D(2022, 1, 1), null, 100, 1000);
        await Db.ExpectOkAsync("UPDATE core.price_ranges SET valid_to = $2, max_monthly_rate = 2000 WHERE id = $1", a, D(2022, 1, 1));
        await Db.ExpectOverlapRejectedAsync("SS002", "UPDATE core.price_ranges SET valid_to = $2 WHERE id = $1", a, D(2022, 1, 2));
    }

    [Fact]
    public async Task PriceRange_MultiRowInsert_Overlapping_RejectedSS002()
    {
        var ut = await W.UnitTypeAsync();
        await Db.ExpectOverlapRejectedAsync("SS002",
            "INSERT INTO core.price_ranges(unit_type_id, min_monthly_rate, max_monthly_rate, valid_from, valid_to) VALUES ($1, 1, 2, $2, NULL), ($1, 1, 2, $3, $4)",
            ut, D(2020, 1, 1), D(2021, 1, 1), D(2021, 2, 1));
    }

    // =====================================================================
    // trg_facility_rate_no_overlap  (51003 → SS003)   key: facility_id + unit_type_id
    // (every rate is inside an open price range [2000-01-01, ∞) 0..100M so trg_facility_rates_validate_price_range passes)
    // =====================================================================
    private const string InsRate =
        "INSERT INTO core.facility_rates(facility_id, unit_type_id, monthly_rate, deposit_amount, booking_fee, valid_from, valid_to) VALUES ($1, $2, 1000, 500, 100, $3, $4)";

    [Fact]
    public async Task FacilityRate_TouchingRanges_And_OtherFacilityOrType_Succeed()
    {
        var ut = await W.PricedUnitTypeAsync();
        var ut2 = await W.PricedUnitTypeAsync();
        var f = await W.FacilityAsync();
        var f2 = await W.FacilityAsync();
        await Db.ExpectOkAsync(InsRate, f, ut, D(2020, 1, 1), D(2021, 1, 1));
        await Db.ExpectOkAsync(InsRate, f, ut, D(2021, 1, 1), Nd(null));
        await Db.ExpectOkAsync(InsRate, f2, ut, D(2020, 6, 1), Nd(null));
        await Db.ExpectOkAsync(InsRate, f, ut2, D(2020, 6, 1), Nd(null));
    }

    [Fact]
    public async Task FacilityRate_Overlap_RejectedSS003()
    {
        var ut = await W.PricedUnitTypeAsync();
        var f = await W.FacilityAsync();
        await Db.ExpectOkAsync(InsRate, f, ut, D(2020, 1, 1), D(2021, 1, 1));
        await Db.ExpectOverlapRejectedAsync("SS003", InsRate, f, ut, D(2020, 6, 1), D(2020, 7, 1));
    }

    [Fact]
    public async Task FacilityRate_OpenEndedExisting_RejectsFutureRange_SS003()
    {
        var ut = await W.PricedUnitTypeAsync();
        var f = await W.FacilityAsync();
        await Db.ExpectOkAsync(InsRate, f, ut, D(2020, 1, 1), Nd(null));
        await Db.ExpectOverlapRejectedAsync("SS003", InsRate, f, ut, D(2090, 1, 1), Nd(null));
    }

    [Fact]
    public async Task FacilityRate_UpdateOwnRow_Succeeds_ButUpdateIntoNeighbour_RejectedSS003()
    {
        var ut = await W.PricedUnitTypeAsync();
        var f = await W.FacilityAsync();
        var a = await W.RateAsync(f, ut, D(2020, 1, 1), D(2021, 1, 1));
        await W.RateAsync(f, ut, D(2021, 1, 1), null);
        await Db.ExpectOkAsync("UPDATE core.facility_rates SET monthly_rate = 1200 WHERE id = $1", a);
        await Db.ExpectOverlapRejectedAsync("SS003", "UPDATE core.facility_rates SET valid_to = NULL WHERE id = $1", a);
    }

    [Fact]
    public async Task FacilityRate_MultiRowInsert_Overlapping_RejectedSS003()
    {
        var ut = await W.PricedUnitTypeAsync();
        var f = await W.FacilityAsync();
        await Db.ExpectOverlapRejectedAsync("SS003",
            "INSERT INTO core.facility_rates(facility_id, unit_type_id, monthly_rate, deposit_amount, booking_fee, valid_from, valid_to) VALUES ($1, $2, 1000, 500, 100, $3, NULL), ($1, $2, 1100, 500, 100, $4, NULL)",
            f, ut, D(2020, 1, 1), D(2025, 1, 1));
    }

    // =====================================================================
    // trg_policy_version_no_overlap  (51004 → SS004)   key: policy_type (global!)
    // Dates in the 1900s so nothing else in the database can interfere.
    // =====================================================================
    private const string InsPv =
        "INSERT INTO core.policy_versions(policy_type, version, content, valid_from, valid_to) VALUES ($1, $2, '{}'::jsonb, $3, $4)";

    [Fact]
    public async Task PolicyVersion_TouchingRanges_And_OtherType_Succeed()
    {
        await Db.ExpectOkAsync(InsPv, "deposit", U("v"), D(1900, 1, 1), D(1910, 1, 1));
        await Db.ExpectOkAsync(InsPv, "deposit", U("v"), D(1910, 1, 1), D(1920, 1, 1));
        await Db.ExpectOkAsync(InsPv, "cancellation", U("v"), D(1905, 1, 1), D(1915, 1, 1));
    }

    [Fact]
    public async Task PolicyVersion_Overlap_RejectedSS004()
    {
        await Db.ExpectOkAsync(InsPv, "deposit", U("v"), D(1900, 1, 1), D(1910, 1, 1));
        await Db.ExpectOverlapRejectedAsync("SS004", InsPv, "deposit", U("v"), D(1909, 12, 31), D(1911, 1, 1));
    }

    [Fact]
    public async Task PolicyVersion_OpenEndedExisting_RejectsLaterVersion_SS004()
    {
        await Db.ExpectOkAsync(InsPv, "renewal", U("v"), D(1950, 1, 1), Nd(null));
        await Db.ExpectOverlapRejectedAsync("SS004", InsPv, "renewal", U("v"), D(1960, 1, 1), D(1961, 1, 1));
    }

    [Fact]
    public async Task PolicyVersion_UpdateOwnRow_Succeeds_ButUpdateIntoNeighbour_RejectedSS004()
    {
        var a = await Db.InsertIdAsync(InsPv + " RETURNING id", "overdue", U("v"), D(1900, 1, 1), D(1910, 1, 1));
        await Db.ExecAsync(InsPv, "overdue", U("v"), D(1920, 1, 1), D(1930, 1, 1));
        await Db.ExpectOkAsync("UPDATE core.policy_versions SET valid_to = $2 WHERE id = $1", a, D(1920, 1, 1));
        await Db.ExpectOverlapRejectedAsync("SS004", "UPDATE core.policy_versions SET valid_to = NULL WHERE id = $1", a);
    }

    [Fact]
    public async Task PolicyVersion_MultiRowInsert_Overlapping_RejectedSS004()
    {
        await Db.ExpectOverlapRejectedAsync("SS004",
            "INSERT INTO core.policy_versions(policy_type, version, content, valid_from, valid_to) VALUES ('move_out', $1, '{}'::jsonb, $3, $4), ('move_out', $2, '{}'::jsonb, $5, NULL)",
            U("v"), U("v"), D(1900, 1, 1), D(1910, 1, 1), D(1905, 1, 1));
    }

    // =====================================================================
    // trg_fee_rule_no_overlap  (51005 → SS005)   key: ISNULL(facility_id,0) + code
    // =====================================================================
    private const string InsFee =
        "INSERT INTO core.fee_rules(facility_id, code, fee_type, calculation_method, amount, grace_days, valid_from, valid_to) VALUES ($1, $2, 'late_fee', 'flat', 1000, 0, $3, $4)";

    [Fact]
    public async Task FeeRule_TouchingRanges_And_OtherScopeOrCode_Succeed()
    {
        var f = await W.FacilityAsync();
        var f2 = await W.FacilityAsync();
        var code = U("FEE");
        await Db.ExpectOkAsync(InsFee, f, code, D(2020, 1, 1), D(2021, 1, 1));
        await Db.ExpectOkAsync(InsFee, f, code, D(2021, 1, 1), Nd(null));
        await Db.ExpectOkAsync(InsFee, f2, code, D(2020, 6, 1), Nd(null));
        await Db.ExpectOkAsync(InsFee, f, U("FEE"), D(2020, 6, 1), Nd(null));
        // global (NULL facility) scope differs from facility scope -> no conflict
        await Db.ExpectOkAsync(InsFee, SqlNull.Bigint, code, D(2020, 6, 1), Nd(null));
    }

    [Fact]
    public async Task FeeRule_FacilityScopeOverlap_RejectedSS005()
    {
        var f = await W.FacilityAsync();
        var code = U("FEE");
        await Db.ExpectOkAsync(InsFee, f, code, D(2020, 1, 1), D(2021, 1, 1));
        await Db.ExpectOverlapRejectedAsync("SS005", InsFee, f, code, D(2020, 3, 1), D(2020, 4, 1));
    }

    [Fact]
    public async Task FeeRule_GlobalScope_NullFacilitiesAreTheSameScope_RejectedSS005()
    {
        var code = U("FEE");
        await Db.ExpectOkAsync(InsFee, SqlNull.Bigint, code, D(2020, 1, 1), Nd(null));
        await Db.ExpectOverlapRejectedAsync("SS005", InsFee, SqlNull.Bigint, code, D(2030, 1, 1), D(2031, 1, 1));
    }

    [Fact]
    public async Task FeeRule_UpdateOwnRow_Succeeds_ButUpdateIntoNeighbour_RejectedSS005()
    {
        var f = await W.FacilityAsync();
        var code = U("FEE");
        var a = await Db.InsertIdAsync(InsFee + " RETURNING id", f, code, D(2020, 1, 1), D(2021, 1, 1));
        await Db.ExecAsync(InsFee, f, code, D(2022, 1, 1), Nd(null));
        await Db.ExpectOkAsync("UPDATE core.fee_rules SET amount = 2000, valid_to = $2 WHERE id = $1", a, D(2022, 1, 1));
        await Db.ExpectOverlapRejectedAsync("SS005", "UPDATE core.fee_rules SET valid_to = $2 WHERE id = $1", a, D(2023, 1, 1));
    }

    [Fact]
    public async Task FeeRule_MultiRowInsert_Overlapping_RejectedSS005()
    {
        var f = await W.FacilityAsync();
        var code = U("FEE");
        await Db.ExpectOverlapRejectedAsync("SS005",
            "INSERT INTO core.fee_rules(facility_id, code, fee_type, calculation_method, amount, grace_days, valid_from, valid_to) VALUES ($1, $2, 'late_fee', 'flat', 1000, 0, $3, NULL), ($1, $2, 'late_fee', 'flat', 1000, 0, $4, NULL)",
            f, code, D(2020, 1, 1), D(2024, 1, 1));
    }

    // =====================================================================
    // trg_unit_allocation_no_overlap  (51006 → SS006 same unit, 51007 → SS007 same agreement)
    // Only status='active' rows on both sides are compared.
    // =====================================================================
    private const string InsAlloc =
        "INSERT INTO core.unit_allocations(storage_unit_id, reservation_id, agreement_id, allocation_kind, allocation_start_date, allocation_end_date, status) VALUES ($1, $2, $3, $4, $5, $6, 'active')";

    [Fact]
    public async Task UnitAllocation_TouchingPeriodsOnSameUnit_Succeed()
    {
        var unit = await W.StdUnitAsync();
        var r1 = await W.StdReservationAsync(start: D(2030, 1, 1), end: D(2030, 7, 1));
        var r2 = await W.StdReservationAsync(start: D(2030, 7, 1), end: D(2031, 1, 1));
        await Db.ExpectOkAsync(InsAlloc, unit, r1, SqlNull.Bigint, "reservation_hold", D(2030, 1, 1), D(2030, 7, 1));
        await Db.ExpectOkAsync(InsAlloc, unit, r2, SqlNull.Bigint, "reservation_hold", D(2030, 7, 1), D(2031, 1, 1));
    }

    [Fact]
    public async Task UnitAllocation_OverlapOnSameUnit_RejectedSS006()
    {
        var s = await W.StdAsync();
        var unit = await W.StdUnitAsync();
        var r1 = await W.StdReservationAsync(s.C1);
        var r2 = await W.StdReservationAsync(s.C2);
        await Db.ExpectOkAsync(InsAlloc, unit, r1, SqlNull.Bigint, "reservation_hold", RStart, REnd);
        await Db.ExpectOverlapRejectedAsync("SS006", InsAlloc, unit, r2, SqlNull.Bigint, "reservation_hold", RStart, REnd);
    }

    [Fact]
    public async Task UnitAllocation_OverlapOnDifferentUnits_Succeeds()
    {
        var s = await W.StdAsync();
        var u1 = await W.StdUnitAsync();
        var u2 = await W.StdUnitAsync();
        var r1 = await W.StdReservationAsync(s.C1);
        var r2 = await W.StdReservationAsync(s.C2);
        await Db.ExpectOkAsync(InsAlloc, u1, r1, SqlNull.Bigint, "reservation_hold", RStart, REnd);
        await Db.ExpectOkAsync(InsAlloc, u2, r2, SqlNull.Bigint, "reservation_hold", RStart, REnd);
    }

    [Theory]
    [InlineData("released")]
    [InlineData("expired")]
    [InlineData("consumed")]
    public async Task UnitAllocation_ExistingNonActiveRow_IsIgnoredByOverlapCheck(string existingStatus)
    {
        var s = await W.StdAsync();
        var unit = await W.StdUnitAsync();
        var r1 = await W.StdReservationAsync(s.C1);
        var r2 = await W.StdReservationAsync(s.C2);
        await W.AllocationAsync(unit, r1, null, "reservation_hold", RStart, REnd, existingStatus);
        await Db.ExpectOkAsync(InsAlloc, unit, r2, SqlNull.Bigint, "reservation_hold", RStart, REnd);
    }

    [Fact]
    public async Task UnitAllocation_NewNonActiveRow_OverlappingActive_Succeeds()
    {
        var s = await W.StdAsync();
        var unit = await W.StdUnitAsync();
        var r1 = await W.StdReservationAsync(s.C1);
        var r2 = await W.StdReservationAsync(s.C2);
        await W.AllocationAsync(unit, r1, null, "reservation_hold", RStart, REnd);
        await Db.ExpectOkAsync(
            "INSERT INTO core.unit_allocations(storage_unit_id, reservation_id, allocation_kind, allocation_start_date, allocation_end_date, status, ended_at) VALUES ($1, $2, 'reservation_hold', $3, $4, 'released', now())",
            unit, r2, RStart, REnd);
    }

    [Fact]
    public async Task UnitAllocation_UpdateOwnRow_Succeeds()
    {
        var unit = await W.StdUnitAsync();
        var r1 = await W.StdReservationAsync();
        var a = await W.AllocationAsync(unit, r1, null, "reservation_hold", RStart, REnd);
        await Db.ExpectOkAsync("UPDATE core.unit_allocations SET reason = 'note' WHERE id = $1", a);
        await Db.ExpectOkAsync("UPDATE core.unit_allocations SET status = 'released', ended_at = now() WHERE id = $1", a);
    }

    [Fact]
    public async Task UnitAllocation_ReactivatingReleasedRowIntoOverlap_RejectedSS006()
    {
        var s = await W.StdAsync();
        var unit = await W.StdUnitAsync();
        var r1 = await W.StdReservationAsync(s.C1);
        var r2 = await W.StdReservationAsync(s.C2);
        await W.AllocationAsync(unit, r1, null, "reservation_hold", RStart, REnd);
        var released = await W.AllocationAsync(unit, r2, null, "reservation_hold", RStart, REnd, "released");
        await Db.ExpectOverlapRejectedAsync("SS006",
            "UPDATE core.unit_allocations SET status = 'active', ended_at = NULL WHERE id = $1", released);
    }

    [Fact]
    public async Task UnitAllocation_MultiRowInsert_TwoOverlappingRowsSameUnit_RejectedSS006()
    {
        var s = await W.StdAsync();
        var unit = await W.StdUnitAsync();
        var r1 = await W.StdReservationAsync(s.C1);
        var r2 = await W.StdReservationAsync(s.C2);
        await Db.ExpectOverlapRejectedAsync("SS006",
            "INSERT INTO core.unit_allocations(storage_unit_id, reservation_id, allocation_kind, allocation_start_date, allocation_end_date, status) VALUES ($1, $2, 'reservation_hold', $4, $5, 'active'), ($1, $3, 'reservation_hold', $4, $5, 'active')",
            unit, r1, r2, RStart, REnd);
    }

    [Fact]
    public async Task UnitAllocation_SameAgreementOverlappingOnTwoUnits_RejectedSS007()
    {
        var (_, agr) = await W.StdAgreementAsync();
        var u1 = await W.StdUnitAsync();
        var u2 = await W.StdUnitAsync();
        await Db.ExpectOkAsync(InsAlloc, u1, SqlNull.Bigint, agr, "rental", D(2030, 1, 1), D(2030, 4, 1));
        await Db.ExpectOverlapRejectedAsync("SS007", InsAlloc, u2, SqlNull.Bigint, agr, "rental", D(2030, 3, 1), D(2030, 7, 1));
    }

    [Fact]
    public async Task UnitAllocation_SameAgreementSequentialUnits_TouchingOrReleased_Succeed()
    {
        var (_, agr) = await W.StdAgreementAsync();
        var u1 = await W.StdUnitAsync();
        var u2 = await W.StdUnitAsync();
        var u3 = await W.StdUnitAsync();
        await Db.ExpectOkAsync(InsAlloc, u1, SqlNull.Bigint, agr, "rental", D(2030, 1, 1), D(2030, 4, 1));
        // touching: transfer to a new unit starting the day the old one ends
        await Db.ExpectOkAsync(InsAlloc, u2, SqlNull.Bigint, agr, "transfer", D(2030, 4, 1), D(2030, 7, 1));
        // overlapping but released -> ignored
        await W.AllocationAsync(u3, null, agr, "rental", D(2030, 1, 1), D(2030, 7, 1), "released");
    }

    [Fact]
    public async Task UnitAllocation_SameAgreementSameUnitOverlap_UnitCheckWinsSS006()
    {
        var (_, agr) = await W.StdAgreementAsync();
        var u1 = await W.StdUnitAsync();
        await Db.ExpectOkAsync(InsAlloc, u1, SqlNull.Bigint, agr, "rental", D(2030, 1, 1), D(2030, 4, 1));
        // T-SQL checks 51006 before 51007
        await Db.ExpectOverlapRejectedAsync("SS006", InsAlloc, u1, SqlNull.Bigint, agr, "rental", D(2030, 2, 1), D(2030, 5, 1));
    }

    [Fact]
    public async Task UnitAllocation_MultiRowInsert_SameAgreementOverlapping_RejectedSS007()
    {
        var (_, agr) = await W.StdAgreementAsync();
        var u1 = await W.StdUnitAsync();
        var u2 = await W.StdUnitAsync();
        await Db.ExpectOverlapRejectedAsync("SS007",
            "INSERT INTO core.unit_allocations(storage_unit_id, agreement_id, allocation_kind, allocation_start_date, allocation_end_date, status) VALUES ($1, $3, 'rental', $4, $5, 'active'), ($2, $3, 'rental', $4, $5, 'active')",
            u1, u2, agr, D(2030, 1, 1), D(2030, 7, 1));
    }

    /// <summary>
    /// NFR-02 / BR-RSV-03: two connections, each in its own READ COMMITTED transaction, insert an
    /// overlapping active allocation for the same unit and commit concurrently -> exactly one commits.
    /// NOTE: a plain row trigger that only SELECTs existing rows may NOT pass this under READ COMMITTED
    /// (neither transaction sees the other's uncommitted row). That is the point of this test: the
    /// Postgres implementation needs an exclusion constraint, a row lock on the unit, or an advisory lock.
    /// Acceptable failure for the loser: SS006, 23P01, 40001, 40P01.
    /// </summary>
    [Fact]
    public async Task UnitAllocation_ConcurrentOverlappingInserts_ExactlyOneCommits()
    {
        long fac = 0, ut = 0, rate = 0, cust = 0, unit = 0, r1 = 0, r2 = 0;
        await using (var setup = await PgTx.BeginAsync(Fixture.DataSource))
        {
            var w = new PgWorld(setup);
            fac = await w.FacilityAsync();
            ut = await w.PricedUnitTypeAsync();
            rate = await w.RateAsync(fac, ut, Epoch, null);
            cust = await w.CustomerAsync();
            unit = await w.UnitAsync(fac, ut);
            r1 = await w.ReservationAsync(cust, fac, ut, rate);
            r2 = await w.ReservationAsync(cust, fac, ut, rate);
            await setup.CommitAsync();
        }

        try
        {
            const string sql =
                "INSERT INTO core.unit_allocations(storage_unit_id, reservation_id, allocation_kind, allocation_start_date, allocation_end_date, status) VALUES ($1, $2, 'reservation_hold', $3, $4, 'active')";

            await using var c1 = await Fixture.DataSource.OpenConnectionAsync();
            await using var c2 = await Fixture.DataSource.OpenConnectionAsync();
            await using var t1 = await c1.BeginTransactionAsync(IsolationLevel.ReadCommitted);
            await using var t2 = await c2.BeginTransactionAsync(IsolationLevel.ReadCommitted);

            async Task<PostgresException?> InsertAndCommit(NpgsqlConnection c, NpgsqlTransaction t, long reservationId, Task? before)
            {
                try
                {
                    await using (var cmd = PgTx.BuildCommand(c, t, sql, [unit, reservationId, RStart, REnd]))
                    {
                        await cmd.ExecuteNonQueryAsync();
                    }

                    if (before is not null)
                    {
                        await before;
                    }

                    await t.CommitAsync();
                    return null;
                }
                catch (PostgresException ex)
                {
                    try { await t.RollbackAsync(); } catch { /* already aborted */ }
                    return ex;
                }
            }

            // tx1 inserts first but does not commit yet
            var gate = new TaskCompletionSource();
            var task1 = InsertAndCommit(c1, t1, r1, gate.Task);
            // tx2 inserts while tx1 is still open (may block on a lock held by tx1), then commits
            await Task.Delay(300);
            var task2 = Task.Run(() => InsertAndCommit(c2, t2, r2, null));
            await Task.WhenAny(task2, Task.Delay(1000));
            // release tx1's commit -> both commits race
            gate.SetResult();

            var all = Task.WhenAll(task1, task2);
            var finished = await Task.WhenAny(all, Task.Delay(TimeSpan.FromSeconds(30)));
            Assert.True(finished == all, "Concurrent transactions did not finish within 30s (deadlock without detection?)");
            var e1 = await task1;
            var e2 = await task2;

            await using var check = await Fixture.DataSource.OpenConnectionAsync();
            await using var countCmd = PgTx.BuildCommand(check, null,
                "SELECT count(*) FROM core.unit_allocations WHERE storage_unit_id = $1 AND status = 'active'", [unit]);
            var committed = (long)(await countCmd.ExecuteScalarAsync())!;

            var acceptable = new[] { "SS006", PgAssert.ExclusionViolation, "40001", "40P01" };
            var failures = new[] { e1, e2 }.Where(e => e is not null).ToList();
            Assert.True(committed == 1,
                $"Expected exactly 1 committed active allocation for the unit, found {committed}. " +
                $"tx1 error: {e1?.SqlState ?? "none"}, tx2 error: {e2?.SqlState ?? "none"}. " +
                "Both overlapping allocations committed -> the overlap rule is not concurrency-safe under READ COMMITTED.");
            Assert.Single(failures);
            Assert.Contains(failures[0]!.SqlState, acceptable);
        }
        finally
        {
            await using var cleanup = await Fixture.DataSource.OpenConnectionAsync();
            foreach (var (sql, id) in new (string, long)[]
                     {
                         ("DELETE FROM core.unit_allocations WHERE storage_unit_id = $1", unit),
                         ("DELETE FROM core.unit_status_history WHERE storage_unit_id = $1", unit),
                         ("DELETE FROM core.reservations WHERE id = $1", r1),
                         ("DELETE FROM core.reservations WHERE id = $1", r2),
                         ("DELETE FROM core.storage_units WHERE id = $1", unit),
                         ("DELETE FROM core.facility_rates WHERE id = $1", rate),
                         ("DELETE FROM core.price_ranges WHERE unit_type_id = $1", ut),
                         ("DELETE FROM core.unit_types WHERE id = $1", ut),
                         ("DELETE FROM core.customer_profiles WHERE user_id = $1", cust),
                         ("DELETE FROM core.users WHERE id = $1", cust),
                         ("DELETE FROM core.facilities WHERE id = $1", fac),
                     })
            {
                await using var cmd = PgTx.BuildCommand(cleanup, null, sql, [id]);
                await cmd.ExecuteNonQueryAsync();
            }
        }
    }
}
