namespace SelfStorageSystem.Tests.PostgresIntegration;

/// <summary>
/// Row builders for the trigger tests. Every builder produces rows that satisfy the schema
/// (NOT NULL / FK / CHECK / UNIQUE) AND every one of the 35 business rules, so that a test only
/// violates the single rule it targets. All codes/emails are unique per call.
/// </summary>
public sealed class PgWorld
{
    private static long _counter;

    public static readonly DateOnly RStart = new(2030, 1, 1);
    public static readonly DateOnly REnd = new(2030, 7, 1);
    public static readonly DateOnly Epoch = new(2000, 1, 1);

    public const decimal StdMonthly = 1_000_000m;
    public const decimal StdDeposit = 500_000m;
    public const decimal StdBookingFee = 100_000m;

    private readonly PgTx _db;
    private Std? _std;
    private long? _policyVersionId;

    public PgWorld(PgTx db)
    {
        _db = db;
    }

    public static string U(string prefix = "T")
        => $"{prefix}{Interlocked.Increment(ref _counter)}-{Guid.NewGuid().ToString("N")[..8]}";

    public static DateTimeOffset Ts(int y, int m, int d, int h = 0) => new(y, m, d, h, 0, 0, TimeSpan.Zero);

    public static DateOnly D(int y, int m, int d) => new(y, m, d);

    /// <summary>Standard world: F1, F2, unit type UT with an open price range from 2000-01-01,
    /// open-ended rates for F1/UT and F2/UT, customers C1/C2, staff E1 and manager M1 assigned to F1 since 2000.</summary>
    public sealed record Std(
        long F1, long F2, long UT, long PriceRange, long Rate1, long Rate2,
        long C1, long C2, long E1, long M1);

    public async Task<Std> StdAsync()
    {
        if (_std is not null)
        {
            return _std;
        }

        var f1 = await FacilityAsync();
        var f2 = await FacilityAsync();
        var ut = await UnitTypeAsync();
        var pr = await PriceRangeAsync(ut, Epoch, null, 0m, 100_000_000m);
        var r1 = await RateAsync(f1, ut, Epoch, null);
        var r2 = await RateAsync(f2, ut, Epoch, null);
        var c1 = await CustomerAsync();
        var c2 = await CustomerAsync();
        var e1 = await EmployeeAsync();
        await AssignAsync(e1, f1, "facility_staff", Ts(2000, 1, 1), null);
        var m1 = await EmployeeAsync();
        await AssignAsync(m1, f1, "facility_manager", Ts(2000, 1, 1), null);
        _std = new Std(f1, f2, ut, pr, r1, r2, c1, c2, e1, m1);
        return _std;
    }

    // ---------- master data ----------
    public Task<long> FacilityAsync()
        => _db.InsertIdAsync(
            "INSERT INTO core.facilities(code, name, address_line, city) VALUES ($1, 'Facility', '1 Test St', 'HCM') RETURNING id",
            U("F"));

    public Task<long> AreaAsync(long facilityId)
        => _db.InsertIdAsync(
            "INSERT INTO core.facility_areas(facility_id, code, name, area_type, display_order) VALUES ($1, $2, 'Area', 'zone', 0) RETURNING id",
            facilityId, U("A"));

    public Task<long> UnitTypeAsync()
        => _db.InsertIdAsync(
            "INSERT INTO core.unit_types(code, name, width_m, length_m, height_m, climate_controlled) VALUES ($1, 'Type', 2, 3, 2.5, false) RETURNING id",
            U("UT"));

    public Task<long> PriceRangeAsync(long unitTypeId, DateOnly from, DateOnly? to, decimal min, decimal max)
        => _db.InsertIdAsync(
            "INSERT INTO core.price_ranges(unit_type_id, min_monthly_rate, max_monthly_rate, valid_from, valid_to) VALUES ($1, $2, $3, $4, $5) RETURNING id",
            unitTypeId, min, max, from, Nd(to));

    public Task<long> RateAsync(long facilityId, long unitTypeId, DateOnly from, DateOnly? to,
        decimal monthly = StdMonthly, decimal deposit = StdDeposit, decimal fee = StdBookingFee)
        => _db.InsertIdAsync(
            "INSERT INTO core.facility_rates(facility_id, unit_type_id, monthly_rate, deposit_amount, booking_fee, valid_from, valid_to) VALUES ($1, $2, $3, $4, $5, $6, $7) RETURNING id",
            facilityId, unitTypeId, monthly, deposit, fee, from, Nd(to));

    /// <summary>A unit type with its own open price range [2000-01-01, ∞) 0..100M (for tests needing a clean unit type).</summary>
    public async Task<long> PricedUnitTypeAsync()
    {
        var ut = await UnitTypeAsync();
        await PriceRangeAsync(ut, Epoch, null, 0m, 100_000_000m);
        return ut;
    }

    public Task<long> UserAsync()
        => _db.InsertIdAsync(
            "INSERT INTO core.users(email, password_hash) VALUES ($1, 'hash') RETURNING id",
            U("u").ToLowerInvariant() + "@test.local");

    public async Task<long> CustomerAsync()
    {
        var id = await UserAsync();
        await _db.ExecAsync("INSERT INTO core.customer_profiles(user_id, full_name) VALUES ($1, 'Customer')", id);
        return id;
    }

    public async Task<long> EmployeeAsync(string employmentStatus = "active")
    {
        var id = await UserAsync();
        await _db.ExecAsync(
            "INSERT INTO core.employee_profiles(user_id, employee_code, full_name, hire_date, employment_status) VALUES ($1, $2, 'Employee', DATE '2000-01-01', $3)",
            id, U("EMP"), employmentStatus);
        return id;
    }

    public Task<long> AssignAsync(long employeeId, long facilityId, string role, DateTimeOffset starts, DateTimeOffset? ends)
        => _db.InsertIdAsync(
            "INSERT INTO core.staff_facility_assignments(employee_id, facility_id, assignment_role, starts_at, ends_at) VALUES ($1, $2, $3, $4, $5) RETURNING id",
            employeeId, facilityId, role, starts, Nts(ends));

    public Task<long> UnitAsync(long facilityId, long unitTypeId, string status = "available", bool listed = true, long? areaId = null)
        => _db.InsertIdAsync(
            "INSERT INTO core.storage_units(facility_id, unit_type_id, area_id, unit_code, physical_status, is_listed, grid_row_span, grid_col_span) VALUES ($1, $2, $3, $4, $5, $6, 1, 1) RETURNING id",
            facilityId, unitTypeId, Nl(areaId), U("U"), status, listed);

    public async Task<long> StdUnitAsync(string status = "available", bool listed = true)
    {
        var s = await StdAsync();
        return await UnitAsync(s.F1, s.UT, status, listed);
    }

    // ---------- booking ----------
    public Task<long> ReservationAsync(long customerId, long facilityId, long unitTypeId, long rateId,
        DateOnly? start = null, DateOnly? end = null,
        decimal monthly = StdMonthly, decimal deposit = StdDeposit, decimal fee = StdBookingFee,
        string status = "pending")
        => _db.InsertIdAsync(
            """
            INSERT INTO core.reservations(reservation_code, customer_id, facility_id, unit_type_id, facility_rate_id,
                start_date, end_date, monthly_rate_snapshot, deposit_snapshot, booking_fee_snapshot, discount_snapshot,
                quoted_total, hold_until, status, cancelled_at)
            VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, 0, 0, now() + interval '10 minutes', $11,
                    CASE WHEN $11 = 'cancelled' THEN now() END)
            RETURNING id
            """,
            U("R"), customerId, facilityId, unitTypeId, rateId, start ?? RStart, end ?? REnd, monthly, deposit, fee, status);

    /// <summary>Reservation at F1/UT on Rate1 (default customer C1, period [2030-01-01, 2030-07-01)).</summary>
    public async Task<long> StdReservationAsync(long? customerId = null, DateOnly? start = null, DateOnly? end = null, string status = "pending")
    {
        var s = await StdAsync();
        return await ReservationAsync(customerId ?? s.C1, s.F1, s.UT, s.Rate1, start, end, status: status);
    }

    public async Task<long> PolicyVersionAsync()
    {
        // Dates far in the past so the shared policy never overlaps the policy_version tests (1900s) or seed data.
        _policyVersionId ??= await _db.InsertIdAsync(
            "INSERT INTO core.policy_versions(policy_type, version, content, valid_from, valid_to) VALUES ('rental_terms', $1, '{}'::jsonb, DATE '1800-01-01', DATE '1800-01-02') RETURNING id",
            U("PV"));
        return _policyVersionId.Value;
    }

    /// <summary>Agreement copying identity and snapshots from its reservation (end date may differ).</summary>
    public async Task<long> AgreementAsync(long reservationId, string status = "draft", DateOnly? end = null)
    {
        var pv = await PolicyVersionAsync();
        return await _db.InsertIdAsync(
            """
            INSERT INTO core.rental_agreements(agreement_no, reservation_id, customer_id, facility_id, policy_version_id,
                start_date, end_date, monthly_rate_snapshot, deposit_snapshot, deposit_balance, status)
            SELECT $1, r.id, r.customer_id, r.facility_id, $2, r.start_date, COALESCE($3, r.end_date),
                   r.monthly_rate_snapshot, r.deposit_snapshot, r.deposit_snapshot, $4
            FROM core.reservations r WHERE r.id = $5
            RETURNING id
            """,
            U("AG"), pv, Nd(end), status, reservationId);
    }

    /// <summary>Std reservation + agreement for customer (default C1) over [2030-01-01, 2030-07-01).</summary>
    public async Task<(long ReservationId, long AgreementId)> StdAgreementAsync(long? customerId = null, string status = "active",
        DateOnly? start = null, DateOnly? end = null)
    {
        var r = await StdReservationAsync(customerId, start, end, status: "converted");
        var a = await AgreementAsync(r, status);
        return (r, a);
    }

    public Task<long> AllocationAsync(long unitId, long? reservationId, long? agreementId, string kind,
        DateOnly start, DateOnly end, string status = "active")
        => _db.InsertIdAsync(
            """
            INSERT INTO core.unit_allocations(storage_unit_id, reservation_id, agreement_id, allocation_kind,
                allocation_start_date, allocation_end_date, status, ended_at)
            VALUES ($1, $2, $3, $4, $5, $6, $7, CASE WHEN $7 = 'active' THEN NULL ELSE now() END)
            RETURNING id
            """,
            unitId, Nl(reservationId), Nl(agreementId), kind, start, end, status);

    // ---------- operations ----------
    public Task<long> TicketAsync(long customerId, long facilityId, long? agreementId = null, long? unitId = null, string status = "open")
        => _db.InsertIdAsync(
            """
            INSERT INTO core.support_tickets(ticket_no, customer_id, facility_id, agreement_id, storage_unit_id,
                category, subject, description, status, resolution, resolved_at)
            VALUES ($1, $2, $3, $4, $5, 'unit', 'Subject', 'Description', $6,
                    CASE WHEN $6 IN ('resolved','closed') THEN 'done' END,
                    CASE WHEN $6 IN ('resolved','closed') THEN now() END)
            RETURNING id
            """,
            U("TK"), customerId, facilityId, Nl(agreementId), Nl(unitId), status);

    public Task<long> InspectionAsync(long facilityId, long inspectorId, long? unitId = null, long? reservationId = null,
        long? agreementId = null, string type = "routine")
        => _db.InsertIdAsync(
            """
            INSERT INTO core.inspections(facility_id, storage_unit_id, reservation_id, agreement_id, inspected_by, inspection_type)
            VALUES ($1, $2, $3, $4, $5, $6) RETURNING id
            """,
            facilityId, Nl(unitId), Nl(reservationId), Nl(agreementId), inspectorId, type);

    public async Task<long> ShiftAsync(long facilityId, DateTimeOffset? starts = null)
    {
        var creator = await UserAsync();
        var st = starts ?? Ts(2030, 1, 1, 8);
        return await _db.InsertIdAsync(
            "INSERT INTO core.staff_shifts(facility_id, shift_name, starts_at, ends_at, created_by) VALUES ($1, 'Shift', $2, $3, $4) RETURNING id",
            facilityId, st, st.AddHours(8), creator);
    }

    public async Task<long> WorkOrderAsync(long facilityId)
    {
        var opener = await UserAsync();
        return await _db.InsertIdAsync(
            "INSERT INTO core.maintenance_work_orders(work_order_no, facility_id, title, description, opened_by) VALUES ($1, $2, 'WO', 'desc', $3) RETURNING id",
            U("WO"), facilityId, opener);
    }

    public Task<long> MemberAsync(long agreementId)
        => _db.InsertIdAsync(
            "INSERT INTO core.authorized_access_members(agreement_id, full_name, created_by) VALUES ($1, 'Member', $2) RETURNING id",
            agreementId, _std?.E1 ?? throw new InvalidOperationException("call StdAsync first"));

    public Task<long> ProposalAsync(long ticketId, long proposedBy, decimal amount = 100_000m)
        => _db.InsertIdAsync(
            "INSERT INTO core.ticket_charge_proposals(ticket_id, proposed_by, description, amount) VALUES ($1, $2, 'charge', $3) RETURNING id",
            ticketId, proposedBy, amount);

    public Task<long> PromotionAsync()
        => _db.InsertIdAsync(
            "INSERT INTO core.promotions(code, name, discount_type, discount_value, valid_from, valid_to) VALUES ($1, 'Promo', 'fixed', 10000, $2, $3) RETURNING id",
            U("PR"), Ts(2000, 1, 1), Ts(2100, 1, 1));

    // ---------- billing ----------
    /// <summary>Raw invoice row (no lines). Amounts default to 0; due date default 2099-12-31 (not overdue).</summary>
    public Task<long> InvoiceAsync(long customerId, long? reservationId = null, long? agreementId = null, long? proposalId = null,
        string status = "draft", decimal tax = 0m, DateOnly? issue = null, DateOnly? due = null)
        => _db.InsertIdAsync(
            """
            INSERT INTO core.invoices(invoice_no, customer_id, reservation_id, agreement_id, ticket_charge_proposal_id,
                issue_date, due_date, subtotal_amount, discount_amount, tax_amount, total_amount, paid_amount, status)
            VALUES ($1, $2, $3, $4, $5, $6, $7, 0, 0, $8, $8, 0, $9) RETURNING id
            """,
            U("INV"), customerId, Nl(reservationId), Nl(agreementId), Nl(proposalId),
            issue ?? D(2030, 1, 1), due ?? D(2099, 12, 31), tax, status);

    /// <summary>Invoice path from 'draft' to <paramref name="status"/> using only allowed transitions.</summary>
    public static string[] PathFromDraft(string status) => status switch
    {
        "draft" => [],
        "open" => ["open"],
        "partially_paid" => ["open", "partially_paid"],
        "paid" => ["open", "paid"],
        "overdue" => ["open", "overdue"],
        "voided" => ["voided"],
        _ => throw new ArgumentOutOfRangeException(nameof(status)),
    };

    /// <summary>
    /// Invoice for a std reservation of <paramref name="customerId"/> with one 'rent' line of
    /// <paramref name="total"/> inserted while draft; then totals are set explicitly (same values the
    /// refresh trigger computes) and the status is moved along allowed transitions with the given paid amount.
    /// </summary>
    public async Task<long> InvoiceWithRentAsync(long customerId, decimal total, string status = "open", decimal paid = 0m,
        DateOnly? due = null)
    {
        var r = await StdReservationAsync(customerId);
        var inv = await InvoiceAsync(customerId, reservationId: r, due: due, issue: due is { } d && d < D(2030, 1, 1) ? d : null);
        await _db.ExecAsync(
            "INSERT INTO core.invoice_lines(invoice_id, line_type, description, quantity, unit_price) VALUES ($1, 'rent', 'rent', 1, $2)",
            inv, total);
        await _db.ExecAsync(
            "UPDATE core.invoices SET subtotal_amount = $2, discount_amount = 0, total_amount = $2 WHERE id = $1", inv, total);
        foreach (var step in PathFromDraft(status))
        {
            await _db.ExecAsync(
                "UPDATE core.invoices SET status = $2, paid_amount = CASE WHEN $2 IN ('partially_paid','paid') THEN $3 ELSE paid_amount END WHERE id = $1",
                inv, step, paid);
        }

        return inv;
    }

    public Task<long> PaymentAsync(long customerId, long targetInvoiceId, decimal amount, string status = "succeeded")
        => _db.InsertIdAsync(
            """
            INSERT INTO core.payments(customer_id, target_invoice_id, amount, method, provider, idempotency_key, status, paid_at)
            VALUES ($1, $2, $3, 'bank_transfer', 'test', $4, $5, CASE WHEN $5 IN ('succeeded','partially_refunded','refunded') THEN now() END)
            RETURNING id
            """,
            customerId, targetInvoiceId, amount, U("IDEM"), status);

    public Task AllocateAsync(long paymentId, long invoiceId, decimal amount)
        => _db.ExecAsync(
            "INSERT INTO core.payment_allocations(payment_id, invoice_id, allocated_amount) VALUES ($1, $2, $3)",
            paymentId, invoiceId, amount);

    public async Task<(decimal Subtotal, decimal Discount, decimal Tax, decimal Total, decimal Paid, string Status)> InvoiceStateAsync(long invoiceId)
    {
        var rows = await _db.RowsAsync(
            "SELECT subtotal_amount, discount_amount, tax_amount, total_amount, paid_amount, status FROM core.invoices WHERE id = $1",
            invoiceId);
        var r = rows.Single();
        return ((decimal)r[0]!, (decimal)r[1]!, (decimal)r[2]!, (decimal)r[3]!, (decimal)r[4]!, (string)r[5]!);
    }

    // ---------- typed NULL helpers ----------
    public static object Nl(long? v) => v.HasValue ? v.Value : SqlNull.Bigint;

    public static object Nd(DateOnly? v) => v.HasValue ? v.Value : SqlNull.Date;

    public static object Nts(DateTimeOffset? v) => v.HasValue ? v.Value : SqlNull.Timestamptz;
}
