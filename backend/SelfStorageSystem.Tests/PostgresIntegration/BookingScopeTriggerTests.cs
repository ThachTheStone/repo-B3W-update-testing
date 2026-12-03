using static SelfStorageSystem.Tests.PostgresIntegration.PgWorld;

namespace SelfStorageSystem.Tests.PostgresIntegration;

/// <summary>
/// Group D (part 1) — catalog/booking validation triggers:
/// trg_storage_units_validate_area (SS020), trg_unit_map_positions_validate_scope (SS021),
/// trg_facility_rates_validate_price_range (SS022), trg_reservations_validate_rate (SS023),
/// trg_rental_agreements_validate_reservation (SS024), trg_unit_allocations_validate_scope (SS025/26/27).
/// </summary>
[Collection(PostgresTriggerCollection.Name)]
[Trait("Category", "PostgresIntegration")]
public sealed class BookingScopeTriggerTests : PgTriggerTestBase
{
    public BookingScopeTriggerTests(PostgresTriggerFixture fixture) : base(fixture)
    {
    }

    // =====================================================================
    // trg_storage_units_validate_area  (51020 → SS020)
    // =====================================================================
    private const string InsUnit =
        "INSERT INTO core.storage_units(facility_id, unit_type_id, area_id, unit_code, grid_row_span, grid_col_span) VALUES ($1, $2, $3, $4, 1, 1)";

    [Fact]
    public async Task UnitArea_SameFacilityOrNull_Succeeds()
    {
        var s = await W.StdAsync();
        var area = await W.AreaAsync(s.F1);
        await Db.ExpectOkAsync(InsUnit, s.F1, s.UT, area, U("U"));
        await Db.ExpectOkAsync(InsUnit, s.F1, s.UT, SqlNull.Bigint, U("U"));
    }

    [Fact]
    public async Task UnitArea_AreaOfOtherFacility_RejectedSS020()
    {
        var s = await W.StdAsync();
        var areaF2 = await W.AreaAsync(s.F2);
        await Db.ExpectRejectedAsync("SS020", InsUnit, s.F1, s.UT, areaF2, U("U"));
    }

    [Fact]
    public async Task UnitArea_UpdateAreaOrFacilityBreakingScope_RejectedSS020()
    {
        var s = await W.StdAsync();
        var areaF1 = await W.AreaAsync(s.F1);
        var areaF2 = await W.AreaAsync(s.F2);
        var unit = await W.UnitAsync(s.F1, s.UT, areaId: areaF1);
        await Db.ExpectRejectedAsync("SS020", "UPDATE core.storage_units SET area_id = $2 WHERE id = $1", unit, areaF2);
        await Db.ExpectRejectedAsync("SS020", "UPDATE core.storage_units SET facility_id = $2 WHERE id = $1", unit, s.F2);
        await Db.ExpectOkAsync("UPDATE core.storage_units SET facility_id = $2, area_id = $3 WHERE id = $1", unit, s.F2, areaF2);
    }

    [Fact]
    public async Task UnitArea_MultiRowInsert_OneWrongArea_RejectedSS020()
    {
        var s = await W.StdAsync();
        var areaF1 = await W.AreaAsync(s.F1);
        var areaF2 = await W.AreaAsync(s.F2);
        await Db.ExpectRejectedAsync("SS020",
            "INSERT INTO core.storage_units(facility_id, unit_type_id, area_id, unit_code, grid_row_span, grid_col_span) VALUES ($1, $2, $3, $5, 1, 1), ($1, $2, $4, $6, 1, 1)",
            s.F1, s.UT, areaF1, areaF2, U("U"), U("U"));
    }

    // =====================================================================
    // trg_unit_map_positions_validate_scope  (51021 → SS021)
    // =====================================================================
    private const string InsMap =
        "INSERT INTO core.unit_map_positions(unit_id, area_id, x, y, width, height, rotation_degrees) VALUES ($1, $2, 0, 0, 1, 1, 0)";

    [Fact]
    public async Task MapPosition_AreaInUnitFacility_Succeeds_EvenIfNotTheUnitsOwnArea()
    {
        var s = await W.StdAsync();
        var areaA = await W.AreaAsync(s.F1);
        var areaB = await W.AreaAsync(s.F1);
        var unit = await W.UnitAsync(s.F1, s.UT, areaId: areaA);
        await Db.ExpectOkAsync(InsMap, unit, areaB);
    }

    [Fact]
    public async Task MapPosition_AreaOfOtherFacility_RejectedSS021()
    {
        var s = await W.StdAsync();
        var unit = await W.StdUnitAsync();
        var areaF2 = await W.AreaAsync(s.F2);
        await Db.ExpectRejectedAsync("SS021", InsMap, unit, areaF2);
    }

    [Fact]
    public async Task MapPosition_UpdateAreaToOtherFacility_RejectedSS021()
    {
        var s = await W.StdAsync();
        var unit = await W.StdUnitAsync();
        await Db.ExecAsync(InsMap, unit, await W.AreaAsync(s.F1));
        var areaF2 = await W.AreaAsync(s.F2);
        await Db.ExpectOkAsync("UPDATE core.unit_map_positions SET x = 5 WHERE unit_id = $1", unit);
        await Db.ExpectRejectedAsync("SS021", "UPDATE core.unit_map_positions SET area_id = $2 WHERE unit_id = $1", unit, areaF2);
    }

    [Fact]
    public async Task MapPosition_MultiRowInsert_OneWrongArea_RejectedSS021()
    {
        var s = await W.StdAsync();
        var u1 = await W.StdUnitAsync();
        var u2 = await W.StdUnitAsync();
        var areaF1 = await W.AreaAsync(s.F1);
        var areaF2 = await W.AreaAsync(s.F2);
        await Db.ExpectRejectedAsync("SS021",
            "INSERT INTO core.unit_map_positions(unit_id, area_id, x, y, width, height, rotation_degrees) VALUES ($1, $3, 0, 0, 1, 1, 0), ($2, $4, 0, 0, 1, 1, 0)",
            u1, u2, areaF1, areaF2);
    }

    // =====================================================================
    // trg_facility_rates_validate_price_range  (51022 → SS022)
    // needs a price range of the unit type with pr.valid_from <= fr.valid_from < pr.valid_to (or open)
    // and min <= monthly_rate <= max. Only the rate START date is checked.
    // Price range used below: [2020-01-01, 2025-01-01) 100..1000.
    // =====================================================================
    private const string InsRate =
        "INSERT INTO core.facility_rates(facility_id, unit_type_id, monthly_rate, deposit_amount, booking_fee, valid_from, valid_to) VALUES ($1, $2, $3, 0, 0, $4, $5)";

    private async Task<long> RangedUnitTypeAsync()
    {
        var ut = await W.UnitTypeAsync();
        await W.PriceRangeAsync(ut, D(2020, 1, 1), D(2025, 1, 1), 100m, 1000m);
        return ut;
    }

    [Theory]
    [InlineData(500, 2020, 1, 1)]   // start == price range start
    [InlineData(100, 2022, 6, 1)]   // rate == min
    [InlineData(1000, 2022, 6, 1)]  // rate == max
    [InlineData(500, 2024, 12, 31)] // last day of the price range (rate may run past it: only start is checked)
    public async Task RatePriceRange_InsideRange_Succeeds(int rate, int y, int m, int d)
    {
        var ut = await RangedUnitTypeAsync();
        var f = await W.FacilityAsync();
        await Db.ExpectOkAsync(InsRate, f, ut, (decimal)rate, D(y, m, d), Nd(null));
    }

    [Theory]
    [InlineData(99, 2022, 6, 1)]    // below min
    [InlineData(1001, 2022, 6, 1)]  // above max
    [InlineData(500, 2019, 12, 31)] // starts before the price range
    [InlineData(500, 2025, 1, 1)]   // starts exactly at price range end (exclusive)
    public async Task RatePriceRange_OutsideRange_RejectedSS022(int rate, int y, int m, int d)
    {
        var ut = await RangedUnitTypeAsync();
        var f = await W.FacilityAsync();
        await Db.ExpectRejectedAsync("SS022", InsRate, f, ut, (decimal)rate, D(y, m, d), Nd(null));
    }

    [Fact]
    public async Task RatePriceRange_UnitTypeWithoutAnyPriceRange_RejectedSS022()
    {
        var ut = await W.UnitTypeAsync();
        var f = await W.FacilityAsync();
        await Db.ExpectRejectedAsync("SS022", InsRate, f, ut, 500m, D(2022, 1, 1), Nd(null));
    }

    [Fact]
    public async Task RatePriceRange_UsesTheRangeActiveAtRateStart()
    {
        var ut = await RangedUnitTypeAsync();
        await W.PriceRangeAsync(ut, D(2025, 1, 1), null, 2000m, 3000m);
        var f1 = await W.FacilityAsync();
        var f2 = await W.FacilityAsync();
        await Db.ExpectOkAsync(InsRate, f1, ut, 2500m, D(2025, 6, 1), Nd(null));
        await Db.ExpectRejectedAsync("SS022", InsRate, f2, ut, 500m, D(2025, 6, 1), Nd(null));
    }

    [Fact]
    public async Task RatePriceRange_UpdateRateAboveMax_RejectedSS022()
    {
        var ut = await RangedUnitTypeAsync();
        var f = await W.FacilityAsync();
        var rate = await W.RateAsync(f, ut, D(2022, 1, 1), null, 500m, 0m, 0m);
        await Db.ExpectOkAsync("UPDATE core.facility_rates SET monthly_rate = 1000 WHERE id = $1", rate);
        await Db.ExpectRejectedAsync("SS022", "UPDATE core.facility_rates SET monthly_rate = 1001 WHERE id = $1", rate);
    }

    [Fact]
    public async Task RatePriceRange_MultiRowInsert_OneOutOfRange_RejectedSS022()
    {
        var ut = await RangedUnitTypeAsync();
        var f1 = await W.FacilityAsync();
        var f2 = await W.FacilityAsync();
        await Db.ExpectRejectedAsync("SS022",
            "INSERT INTO core.facility_rates(facility_id, unit_type_id, monthly_rate, deposit_amount, booking_fee, valid_from) VALUES ($1, $3, 500, 0, 0, $4), ($2, $3, 5000, 0, 0, $4)",
            f1, f2, ut, D(2022, 1, 1));
    }

    // =====================================================================
    // trg_reservations_validate_rate  (51023 → SS023)
    // INSERT always; UPDATE only when facility_rate_id / *_snapshot / facility_id / unit_type_id / start_date is in the SET list.
    // =====================================================================
    private const string InsRes =
        """
        INSERT INTO core.reservations(reservation_code, customer_id, facility_id, unit_type_id, facility_rate_id, start_date, end_date,
            monthly_rate_snapshot, deposit_snapshot, booking_fee_snapshot, discount_snapshot, quoted_total, hold_until)
        VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, 0, 0, now() + interval '10 minutes')
        """;

    private Task ExpectResAsync(string? sqlState, long cust, long fac, long ut, long rate, DateOnly start,
        decimal monthly = StdMonthly, decimal deposit = StdDeposit, decimal fee = StdBookingFee)
    {
        object[] args = [U("R"), cust, fac, ut, rate, start, start.AddMonths(2), monthly, deposit, fee];
        return sqlState is null ? Db.ExpectOkAsync(InsRes, args) : Db.ExpectRejectedAsync(sqlState, InsRes, args);
    }

    [Fact]
    public async Task ReservationRate_MatchingRateAndSnapshots_Succeeds_DiscountAndQuoteNotChecked()
    {
        var s = await W.StdAsync();
        await ExpectResAsync(null, s.C1, s.F1, s.UT, s.Rate1, RStart);
        await Db.ExpectOkAsync(
            InsRes.Replace("$8, $9, $10, 0, 0,", "$8, $9, $10, 12345, 999999,"),
            U("R"), s.C1, s.F1, s.UT, s.Rate1, RStart, REnd, StdMonthly, StdDeposit, StdBookingFee);
    }

    [Fact]
    public async Task ReservationRate_RateOfOtherFacility_RejectedSS023()
    {
        var s = await W.StdAsync();
        await ExpectResAsync("SS023", s.C1, s.F1, s.UT, s.Rate2, RStart);
    }

    [Fact]
    public async Task ReservationRate_RateOfOtherUnitType_RejectedSS023()
    {
        var s = await W.StdAsync();
        var ut2 = await W.PricedUnitTypeAsync();
        var rateUt2 = await W.RateAsync(s.F1, ut2, Epoch, null);
        await ExpectResAsync("SS023", s.C1, s.F1, s.UT, rateUt2, RStart);
    }

    [Theory]
    [InlineData(2025, 1, 1, true)]    // start == rate valid_from
    [InlineData(2025, 12, 31, true)]  // last day before valid_to
    [InlineData(2024, 12, 31, false)] // before valid_from
    [InlineData(2026, 1, 1, false)]   // start == valid_to (exclusive)
    public async Task ReservationRate_StartDateWithinRateWindow(int y, int m, int d, bool ok)
    {
        var s = await W.StdAsync();
        var f3 = await W.FacilityAsync();
        var rate = await W.RateAsync(f3, s.UT, D(2025, 1, 1), D(2026, 1, 1));
        await ExpectResAsync(ok ? null : "SS023", s.C1, f3, s.UT, rate, D(y, m, d));
    }

    [Theory]
    [InlineData("monthly")]
    [InlineData("deposit")]
    [InlineData("fee")]
    public async Task ReservationRate_SnapshotMismatch_RejectedSS023(string which)
    {
        var s = await W.StdAsync();
        await ExpectResAsync("SS023", s.C1, s.F1, s.UT, s.Rate1, RStart,
            monthly: which == "monthly" ? StdMonthly + 1 : StdMonthly,
            deposit: which == "deposit" ? StdDeposit - 1 : StdDeposit,
            fee: which == "fee" ? StdBookingFee + 1 : StdBookingFee);
    }

    [Fact]
    public async Task ReservationRate_UpdateSnapshotOrStartOutOfRate_RejectedSS023()
    {
        var s = await W.StdAsync();
        var f3 = await W.FacilityAsync();
        var rate = await W.RateAsync(f3, s.UT, D(2025, 1, 1), D(2026, 1, 1));
        var r = await W.ReservationAsync(s.C1, f3, s.UT, rate, D(2025, 3, 1), D(2025, 9, 1));
        await Db.ExpectRejectedAsync("SS023", "UPDATE core.reservations SET monthly_rate_snapshot = monthly_rate_snapshot + 1 WHERE id = $1", r);
        await Db.ExpectRejectedAsync("SS023", "UPDATE core.reservations SET start_date = $2, end_date = $3 WHERE id = $1", r, D(2026, 2, 1), D(2026, 8, 1));
        await Db.ExpectRejectedAsync("SS023", "UPDATE core.reservations SET facility_rate_id = $2 WHERE id = $1", r, s.Rate1);
    }

    [Fact]
    public async Task ReservationRate_StatusOnlyUpdate_SkipsValidation_EvenIfRateChangedSince()
    {
        var s = await W.StdAsync();
        var r = await W.StdReservationAsync();
        // the facility rate changes after the booking: the reservation snapshot is now stale
        await Db.ExecAsync("UPDATE core.facility_rates SET monthly_rate = monthly_rate + 1 WHERE id = $1", s.Rate1);
        await Db.ExpectOkAsync("UPDATE core.reservations SET status = 'confirmed', confirmed_at = now() WHERE id = $1", r);
        await Db.ExpectOkAsync("UPDATE core.reservations SET end_date = $2 WHERE id = $1", r, D(2030, 8, 1));
    }

    /// <summary>
    /// T-SQL uses UPDATE(col), which is true when the column is in the SET list even if the value is unchanged.
    /// So re-assigning a snapshot column to its own (stale) value re-validates and is rejected.
    /// </summary>
    [Fact]
    public async Task ReservationRate_SnapshotColumnInSetListWithSameValue_WhileStale_RejectedSS023()
    {
        var s = await W.StdAsync();
        var r = await W.StdReservationAsync();
        await Db.ExecAsync("UPDATE core.facility_rates SET monthly_rate = monthly_rate + 1 WHERE id = $1", s.Rate1);
        await Db.ExpectRejectedAsync("SS023",
            "UPDATE core.reservations SET monthly_rate_snapshot = monthly_rate_snapshot WHERE id = $1", r);
    }

    [Fact]
    public async Task ReservationRate_MultiRowInsert_OneMismatch_RejectedSS023()
    {
        var s = await W.StdAsync();
        await Db.ExpectRejectedAsync("SS023",
            """
            INSERT INTO core.reservations(reservation_code, customer_id, facility_id, unit_type_id, facility_rate_id, start_date, end_date,
                monthly_rate_snapshot, deposit_snapshot, booking_fee_snapshot, discount_snapshot, quoted_total, hold_until)
            VALUES ($1, $3, $4, $5, $6, $7, $8, $9, $10, $11, 0, 0, now() + interval '10 minutes'),
                   ($2, $3, $4, $5, $6, $7, $8, $9 + 1, $10, $11, 0, 0, now() + interval '10 minutes')
            """,
            U("R"), U("R"), s.C1, s.F1, s.UT, s.Rate1, RStart, REnd, StdMonthly, StdDeposit, StdBookingFee);
    }

    // =====================================================================
    // trg_rental_agreements_validate_reservation  (51024 → SS024) — INSERT only
    // =====================================================================
    private const string InsAgr =
        """
        INSERT INTO core.rental_agreements(agreement_no, reservation_id, customer_id, facility_id, policy_version_id,
            start_date, end_date, monthly_rate_snapshot, deposit_snapshot, deposit_balance)
        VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, 0)
        """;

    private async Task<object[]> AgreementArgsAsync(long reservationId, Func<object[], object[]>? mutate = null)
    {
        var s = await W.StdAsync();
        var pv = await W.PolicyVersionAsync();
        object[] args = [U("AG"), reservationId, s.C1, s.F1, pv, RStart, REnd, StdMonthly, StdDeposit];
        return mutate is null ? args : mutate(args);
    }

    [Fact]
    public async Task AgreementReservation_Matching_Succeeds_EndDateMayDiffer()
    {
        var r = await W.StdReservationAsync(status: "converted");
        var args = await AgreementArgsAsync(r, a => { a[6] = D(2031, 1, 1); return a; });
        await Db.ExpectOkAsync(InsAgr, args);
    }

    [Theory]
    [InlineData("customer")]
    [InlineData("facility")]
    [InlineData("start_date")]
    [InlineData("monthly")]
    [InlineData("deposit")]
    public async Task AgreementReservation_Mismatch_RejectedSS024(string field)
    {
        var s = await W.StdAsync();
        var r = await W.StdReservationAsync(status: "converted");
        var args = await AgreementArgsAsync(r, a =>
        {
            switch (field)
            {
                case "customer": a[2] = s.C2; break;
                case "facility": a[3] = s.F2; break;
                case "start_date": a[5] = D(2030, 1, 2); break;
                case "monthly": a[7] = StdMonthly - 1; break;
                case "deposit": a[8] = StdDeposit + 1; break;
            }

            return a;
        });
        await Db.ExpectRejectedAsync("SS024", InsAgr, args);
    }

    [Fact]
    public async Task AgreementReservation_UpdatesAreNotValidated()
    {
        var (_, agr) = await W.StdAgreementAsync();
        await Db.ExpectOkAsync("UPDATE core.rental_agreements SET monthly_rate_snapshot = 1, deposit_snapshot = 2 WHERE id = $1", agr);
        await Db.ExpectOkAsync("UPDATE core.rental_agreements SET start_date = $2 WHERE id = $1", agr, D(2030, 1, 15));
    }

    [Fact]
    public async Task AgreementReservation_MultiRowInsert_OneMismatch_RejectedSS024()
    {
        var s = await W.StdAsync();
        var pv = await W.PolicyVersionAsync();
        var r1 = await W.StdReservationAsync(status: "converted");
        var r2 = await W.StdReservationAsync(status: "converted");
        await Db.ExpectRejectedAsync("SS024",
            """
            INSERT INTO core.rental_agreements(agreement_no, reservation_id, customer_id, facility_id, policy_version_id,
                start_date, end_date, monthly_rate_snapshot, deposit_snapshot, deposit_balance)
            VALUES ($1, $3, $5, $6, $7, $8, $9, $10, $11, 0),
                   ($2, $4, $5, $6, $7, $8, $9, $10 + 5, $11, 0)
            """,
            U("AG"), U("AG"), r1, r2, s.C1, s.F1, pv, RStart, REnd, StdMonthly, StdDeposit);
    }

    // =====================================================================
    // trg_unit_allocations_validate_scope  (51025 → SS025 not bookable, 51026 → SS026 reservation scope,
    // 51027 → SS027 agreement scope) — only rows with status = 'active' are checked.
    // =====================================================================
    private const string InsAlloc =
        "INSERT INTO core.unit_allocations(storage_unit_id, reservation_id, agreement_id, allocation_kind, allocation_start_date, allocation_end_date, status) VALUES ($1, $2, $3, $4, $5, $6, 'active')";

    [Theory]
    [InlineData("available", true)]
    [InlineData("reserved", true)]
    [InlineData("cleaning", true)]
    [InlineData("occupied", false)]
    [InlineData("maintenance", false)]
    [InlineData("damaged", false)]
    [InlineData("out_of_service", false)]
    [InlineData("pending_inspection", false)]
    public async Task AllocationScope_ReservationHold_ByUnitStatus(string unitStatus, bool ok)
    {
        var unit = await W.StdUnitAsync(unitStatus);
        var r = await W.StdReservationAsync();
        object[] args = [unit, r, SqlNull.Bigint, "reservation_hold", RStart, REnd];
        if (ok) await Db.ExpectOkAsync(InsAlloc, args);
        else await Db.ExpectRejectedAsync("SS025", InsAlloc, args);
    }

    [Fact]
    public async Task AllocationScope_ReservationHold_UnlistedUnit_RejectedSS025()
    {
        var unit = await W.StdUnitAsync("available", listed: false);
        var r = await W.StdReservationAsync();
        await Db.ExpectRejectedAsync("SS025", InsAlloc, unit, r, SqlNull.Bigint, "reservation_hold", RStart, REnd);
    }

    [Theory]
    [InlineData("available", true)]
    [InlineData("reserved", true)]
    [InlineData("cleaning", true)]
    [InlineData("occupied", true)]
    [InlineData("maintenance", false)]
    [InlineData("damaged", false)]
    [InlineData("out_of_service", false)]
    [InlineData("pending_inspection", false)]
    public async Task AllocationScope_Rental_ByUnitStatus(string unitStatus, bool ok)
    {
        var unit = await W.StdUnitAsync(unitStatus);
        var (_, agr) = await W.StdAgreementAsync();
        object[] args = [unit, SqlNull.Bigint, agr, "rental", RStart, REnd];
        if (ok) await Db.ExpectOkAsync(InsAlloc, args);
        else await Db.ExpectRejectedAsync("SS025", InsAlloc, args);
    }

    [Fact]
    public async Task AllocationScope_RentalOnUnlistedUnit_And_TransferOnMaintenanceUnit_Succeed()
    {
        var (_, agr) = await W.StdAgreementAsync();
        var unlisted = await W.StdUnitAsync("available", listed: false);
        var maint = await W.StdUnitAsync("maintenance");
        await Db.ExpectOkAsync(InsAlloc, unlisted, SqlNull.Bigint, agr, "rental", D(2030, 1, 1), D(2030, 3, 1));
        await Db.ExpectOkAsync(InsAlloc, maint, SqlNull.Bigint, agr, "transfer", D(2030, 3, 1), D(2030, 7, 1));
    }

    [Fact]
    public async Task AllocationScope_NonActiveRows_AreNotValidated()
    {
        var s = await W.StdAsync();
        var maintF2 = await W.UnitAsync(s.F2, s.UT, "maintenance", listed: false);
        var r = await W.StdReservationAsync();
        await Db.ExpectOkAsync(
            "INSERT INTO core.unit_allocations(storage_unit_id, reservation_id, allocation_kind, allocation_start_date, allocation_end_date, status, ended_at) VALUES ($1, $2, 'reservation_hold', $3, $4, 'released', now())",
            maintF2, r, D(2031, 1, 1), D(2031, 2, 1));
    }

    [Theory]
    [InlineData("facility")]
    [InlineData("unit_type")]
    [InlineData("start")]
    [InlineData("end")]
    public async Task AllocationScope_ReservationMismatch_RejectedSS026(string field)
    {
        var s = await W.StdAsync();
        var ut2 = await W.PricedUnitTypeAsync();
        var unit = field switch
        {
            "facility" => await W.UnitAsync(s.F2, s.UT),
            "unit_type" => await W.UnitAsync(s.F1, ut2),
            _ => await W.StdUnitAsync(),
        };
        var r = await W.StdReservationAsync();
        var start = field == "start" ? D(2030, 1, 2) : RStart;
        var end = field == "end" ? D(2030, 6, 30) : REnd;
        await Db.ExpectRejectedAsync("SS026", InsAlloc, unit, r, SqlNull.Bigint, "reservation_hold", start, end);
    }

    [Theory]
    [InlineData("facility")]
    [InlineData("starts_before")]
    [InlineData("ends_after")]
    public async Task AllocationScope_AgreementMismatch_RejectedSS027(string field)
    {
        var s = await W.StdAsync();
        var (_, agr) = await W.StdAgreementAsync(); // [2030-01-01, 2030-07-01) at F1
        var unit = field == "facility" ? await W.UnitAsync(s.F2, s.UT) : await W.StdUnitAsync();
        var start = field == "starts_before" ? D(2029, 12, 31) : RStart;
        var end = field == "ends_after" ? D(2030, 7, 2) : REnd;
        await Db.ExpectRejectedAsync("SS027", InsAlloc, unit, SqlNull.Bigint, agr, "rental", start, end);
    }

    [Fact]
    public async Task AllocationScope_AgreementInnerPeriod_AnyUnitTypeOfSameFacility_Succeeds()
    {
        var s = await W.StdAsync();
        var ut2 = await W.PricedUnitTypeAsync();
        var (_, agr) = await W.StdAgreementAsync();
        var otherTypeUnit = await W.UnitAsync(s.F1, ut2);
        await Db.ExpectOkAsync(InsAlloc, otherTypeUnit, SqlNull.Bigint, agr, "rental", D(2030, 2, 1), D(2030, 3, 1));
    }

    [Fact]
    public async Task AllocationScope_UpdateRentalEndBeyondAgreement_RejectedSS027()
    {
        var (_, agr) = await W.StdAgreementAsync();
        var unit = await W.StdUnitAsync();
        var a = await W.AllocationAsync(unit, null, agr, "rental", RStart, D(2030, 4, 1));
        await Db.ExpectOkAsync("UPDATE core.unit_allocations SET allocation_end_date = $2 WHERE id = $1", a, REnd);
        await Db.ExpectRejectedAsync("SS027", "UPDATE core.unit_allocations SET allocation_end_date = $2 WHERE id = $1", a, D(2030, 7, 2));
    }

    [Fact]
    public async Task AllocationScope_MultiRowInsert_OneOnBlockedUnit_RejectedSS025()
    {
        var s = await W.StdAsync();
        var ok = await W.StdUnitAsync();
        var blocked = await W.StdUnitAsync("damaged");
        var r1 = await W.StdReservationAsync(s.C1);
        var r2 = await W.StdReservationAsync(s.C2);
        await Db.ExpectRejectedAsync("SS025",
            "INSERT INTO core.unit_allocations(storage_unit_id, reservation_id, allocation_kind, allocation_start_date, allocation_end_date) VALUES ($1, $3, 'reservation_hold', $5, $6), ($2, $4, 'reservation_hold', $5, $6)",
            ok, blocked, r1, r2, RStart, REnd);
    }
}
