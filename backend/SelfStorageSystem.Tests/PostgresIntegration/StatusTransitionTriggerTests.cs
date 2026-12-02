using static SelfStorageSystem.Tests.PostgresIntegration.PgWorld;

namespace SelfStorageSystem.Tests.PostgresIntegration;

/// <summary>
/// Group C — the four *_status_transition triggers (AFTER UPDATE only).
/// The allowed-transition tables below are copied verbatim from the T-SQL. Every (from, to) pair is
/// tested: allowed → must succeed, not allowed → must be rejected, from == to → always succeeds
/// (T-SQL filters i.status &lt;&gt; d.status). INSERT is never checked.
/// </summary>
[Collection(PostgresTriggerCollection.Name)]
[Trait("Category", "PostgresIntegration")]
public sealed class StatusTransitionTriggerTests : PgTriggerTestBase
{
    public StatusTransitionTriggerTests(PostgresTriggerFixture fixture) : base(fixture)
    {
    }

    private static IEnumerable<object[]> Matrix(string[] statuses, Dictionary<string, string[]> allowed)
    {
        foreach (var from in statuses)
        {
            foreach (var to in statuses)
            {
                var ok = from == to || (allowed.TryGetValue(from, out var targets) && targets.Contains(to));
                yield return [from, to, ok];
            }
        }
    }

    // =====================================================================
    // trg_storage_unit_status_transition  (51050 → SS050) + unit_status_history insert
    // =====================================================================
    private static readonly string[] UnitStatuses =
        ["available", "reserved", "occupied", "pending_inspection", "cleaning", "maintenance", "damaged", "out_of_service"];

    private static readonly Dictionary<string, string[]> UnitAllowed = new()
    {
        ["available"] = ["reserved", "occupied", "maintenance", "cleaning", "damaged", "pending_inspection", "out_of_service"],
        ["reserved"] = ["available", "occupied", "maintenance", "cleaning", "damaged", "out_of_service"],
        ["occupied"] = ["pending_inspection", "cleaning", "maintenance", "damaged", "available", "out_of_service"],
        ["pending_inspection"] = ["available", "maintenance", "cleaning", "damaged", "pending_inspection", "out_of_service", "occupied"],
        ["cleaning"] = ["available", "maintenance", "cleaning", "damaged", "pending_inspection", "out_of_service", "occupied"],
        ["maintenance"] = ["available", "cleaning", "pending_inspection", "out_of_service", "maintenance", "damaged", "occupied"],
        ["damaged"] = ["maintenance", "cleaning", "pending_inspection", "out_of_service", "available"],
        ["out_of_service"] = ["maintenance", "damaged", "available", "cleaning"],
    };

    public static IEnumerable<object[]> UnitMatrix() => Matrix(UnitStatuses, UnitAllowed);

    [Theory]
    [MemberData(nameof(UnitMatrix))]
    public async Task StorageUnit_Transition(string from, string to, bool allowed)
    {
        var unit = await W.StdUnitAsync(from);
        const string sql = "UPDATE core.storage_units SET physical_status = $2 WHERE id = $1";
        if (allowed)
        {
            await Db.ExpectOkAsync(sql, unit, to);
        }
        else
        {
            await Db.ExpectRejectedAsync("SS050", sql, unit, to);
        }
    }

    [Fact]
    public async Task StorageUnit_ValidTransition_WritesOneHistoryRow()
    {
        var unit = await W.StdUnitAsync("available");
        await Db.ExpectOkAsync("UPDATE core.storage_units SET physical_status = 'reserved' WHERE id = $1", unit);
        var rows = await Db.RowsAsync(
            "SELECT old_status, new_status, reason, changed_by FROM core.unit_status_history WHERE storage_unit_id = $1", unit);
        PgAssert.Computed(1, rows.Count, "unit_status_history rows after available->reserved");
        PgAssert.Computed("available", (string?)rows[0][0], "history.old_status");
        PgAssert.Computed("reserved", (string?)rows[0][1], "history.new_status");
        PgAssert.Computed("status_transition", (string?)rows[0][2], "history.reason");
        PgAssert.Computed(null, rows[0][3], "history.changed_by");
    }

    [Fact]
    public async Task StorageUnit_SameStatusOrOtherColumnUpdate_WritesNoHistory()
    {
        var unit = await W.StdUnitAsync("occupied");
        await Db.ExpectOkAsync("UPDATE core.storage_units SET physical_status = 'occupied' WHERE id = $1", unit);
        await Db.ExpectOkAsync("UPDATE core.storage_units SET notes = 'x' WHERE id = $1", unit);
        var n = await Db.ScalarAsync<long>("SELECT count(*) FROM core.unit_status_history WHERE storage_unit_id = $1", unit);
        Assert.Equal(0, n);
    }

    [Fact]
    public async Task StorageUnit_MultiRowUpdate_OneInvalidTransition_RejectsWholeStatementSS050()
    {
        var ok = await W.StdUnitAsync("available");
        var bad = await W.StdUnitAsync("damaged");
        await Db.ExpectRejectedAsync("SS050",
            "UPDATE core.storage_units SET physical_status = CASE WHEN id = $1 THEN 'reserved' ELSE 'occupied' END WHERE id IN ($1, $2)",
            ok, bad);
        var status = await Db.ScalarAsync<string>("SELECT physical_status FROM core.storage_units WHERE id = $1", ok);
        Assert.Equal("available", status);
    }

    [Fact]
    public async Task StorageUnit_MultiRowUpdate_AllValid_WritesHistoryPerChangedRow()
    {
        var a = await W.StdUnitAsync("available");
        var b = await W.StdUnitAsync("occupied");
        var c = await W.StdUnitAsync("cleaning");
        // a: available->maintenance, b: occupied->cleaning, c: unchanged (cleaning->cleaning)
        await Db.ExpectOkAsync(
            "UPDATE core.storage_units SET physical_status = CASE WHEN id = $1 THEN 'maintenance' WHEN id = $2 THEN 'cleaning' ELSE physical_status END WHERE id IN ($1, $2, $3)",
            a, b, c);
        var rows = await Db.RowsAsync(
            "SELECT storage_unit_id, old_status, new_status FROM core.unit_status_history WHERE storage_unit_id IN ($1, $2, $3) ORDER BY storage_unit_id",
            a, b, c);
        PgAssert.Computed(2, rows.Count, "history rows for a 3-row update with 2 real changes");
        PgAssert.Computed("available->maintenance", $"{rows[0][1]}->{rows[0][2]}", "history of unit a");
        PgAssert.Computed("occupied->cleaning", $"{rows[1][1]}->{rows[1][2]}", "history of unit b");
    }

    // =====================================================================
    // trg_reservation_status_transition  (51051 → SS051)
    // =====================================================================
    private static readonly string[] ReservationStatuses =
        ["pending", "awaiting_deposit", "confirmed", "checked_in", "converted", "completed", "no_show", "cancelled", "expired"];

    private static readonly Dictionary<string, string[]> ReservationAllowed = new()
    {
        ["pending"] = ["awaiting_deposit", "confirmed", "cancelled", "expired"],
        ["awaiting_deposit"] = ["confirmed", "cancelled", "expired"],
        ["confirmed"] = ["checked_in", "converted", "cancelled", "expired", "no_show"],
        ["checked_in"] = ["converted", "completed"],
        ["converted"] = ["completed"],
    };

    public static IEnumerable<object[]> ReservationMatrix() => Matrix(ReservationStatuses, ReservationAllowed);

    private const string UpdReservationStatus =
        "UPDATE core.reservations SET status = $2, cancelled_at = CASE WHEN $2 = 'cancelled' THEN COALESCE(cancelled_at, now()) ELSE cancelled_at END WHERE id = $1";

    [Theory]
    [MemberData(nameof(ReservationMatrix))]
    public async Task Reservation_Transition(string from, string to, bool allowed)
    {
        var r = await W.StdReservationAsync(status: from);
        if (allowed)
        {
            await Db.ExpectOkAsync(UpdReservationStatus, r, to);
        }
        else
        {
            await Db.ExpectRejectedAsync("SS051", UpdReservationStatus, r, to);
        }
    }

    [Fact]
    public async Task Reservation_MultiRowUpdate_OneInvalidTransition_RejectedSS051()
    {
        var ok = await W.StdReservationAsync(status: "pending");
        var bad = await W.StdReservationAsync(status: "completed");
        await Db.ExpectRejectedAsync("SS051",
            "UPDATE core.reservations SET status = 'confirmed' WHERE id IN ($1, $2)", ok, bad);
    }

    [Fact]
    public async Task Reservation_MultiRowUpdate_AllValid_Succeeds()
    {
        var a = await W.StdReservationAsync(status: "pending");
        var b = await W.StdReservationAsync(status: "awaiting_deposit");
        await Db.ExpectOkAsync("UPDATE core.reservations SET status = 'confirmed' WHERE id IN ($1, $2)", a, b);
    }

    // =====================================================================
    // trg_agreement_status_transition  (51052 → SS052)
    // =====================================================================
    private static readonly string[] AgreementStatuses =
    [
        "draft", "scheduled", "active", "expiring_soon", "extended", "overdue", "defaulted", "move_out_scheduled",
        "checkout_pending", "expired", "terminated", "completed", "closed", "cancelled",
    ];

    private static readonly Dictionary<string, string[]> AgreementAllowed = new()
    {
        ["draft"] = ["scheduled", "active", "cancelled"],
        ["scheduled"] = ["active", "cancelled"],
        ["active"] = ["expiring_soon", "extended", "overdue", "expired", "terminated", "move_out_scheduled", "checkout_pending", "cancelled"],
        ["expiring_soon"] = ["active", "extended", "overdue", "expired", "terminated", "move_out_scheduled", "checkout_pending"],
        ["extended"] = ["active", "expiring_soon", "overdue", "expired", "terminated", "move_out_scheduled", "checkout_pending"],
        ["overdue"] = ["active", "defaulted", "terminated", "move_out_scheduled"],
        ["defaulted"] = ["terminated", "completed", "closed"],
        ["move_out_scheduled"] = ["checkout_pending", "active", "completed"],
        ["checkout_pending"] = ["active", "completed", "closed"],
        ["expired"] = ["extended", "completed", "closed"],
        ["terminated"] = ["completed", "closed"],
        ["completed"] = ["closed"],
    };

    public static IEnumerable<object[]> AgreementMatrix() => Matrix(AgreementStatuses, AgreementAllowed);

    [Theory]
    [MemberData(nameof(AgreementMatrix))]
    public async Task Agreement_Transition(string from, string to, bool allowed)
    {
        var (_, a) = await W.StdAgreementAsync(status: from);
        const string sql = "UPDATE core.rental_agreements SET status = $2 WHERE id = $1";
        if (allowed)
        {
            await Db.ExpectOkAsync(sql, a, to);
        }
        else
        {
            await Db.ExpectRejectedAsync("SS052", sql, a, to);
        }
    }

    [Fact]
    public async Task Agreement_MultiRowUpdate_OneInvalidTransition_RejectedSS052()
    {
        var (_, ok) = await W.StdAgreementAsync(status: "active");
        var (_, bad) = await W.StdAgreementAsync(status: "closed");
        await Db.ExpectRejectedAsync("SS052",
            "UPDATE core.rental_agreements SET status = 'terminated' WHERE id IN ($1, $2)", ok, bad);
    }

    [Fact]
    public async Task Agreement_MultiRowUpdate_AllValid_Succeeds()
    {
        var (_, a) = await W.StdAgreementAsync(status: "active");
        var (_, b) = await W.StdAgreementAsync(status: "overdue");
        await Db.ExpectOkAsync("UPDATE core.rental_agreements SET status = 'terminated' WHERE id IN ($1, $2)", a, b);
    }

    // =====================================================================
    // trg_invoice_status_transition  (51053 → SS053)
    // =====================================================================
    private static readonly string[] InvoiceStatuses = ["draft", "open", "partially_paid", "paid", "overdue", "voided"];

    private static readonly Dictionary<string, string[]> InvoiceAllowed = new()
    {
        ["draft"] = ["open", "voided"],
        ["open"] = ["partially_paid", "paid", "overdue", "voided"],
        ["partially_paid"] = ["open", "paid", "overdue", "voided"],
        ["overdue"] = ["partially_paid", "paid", "voided"],
    };

    public static IEnumerable<object[]> InvoiceMatrix() => Matrix(InvoiceStatuses, InvoiceAllowed);

    [Theory]
    [MemberData(nameof(InvoiceMatrix))]
    public async Task Invoice_Transition(string from, string to, bool allowed)
    {
        var s = await W.StdAsync();
        var r = await W.StdReservationAsync(s.C1);
        var inv = await W.InvoiceAsync(s.C1, reservationId: r, status: from);
        const string sql = "UPDATE core.invoices SET status = $2 WHERE id = $1";
        if (allowed)
        {
            await Db.ExpectOkAsync(sql, inv, to);
        }
        else
        {
            await Db.ExpectRejectedAsync("SS053", sql, inv, to);
        }
    }

    [Fact]
    public async Task Invoice_MultiRowUpdate_OneInvalidTransition_RejectedSS053()
    {
        var s = await W.StdAsync();
        var ok = await W.InvoiceAsync(s.C1, reservationId: await W.StdReservationAsync(s.C1), status: "open");
        var bad = await W.InvoiceAsync(s.C1, reservationId: await W.StdReservationAsync(s.C1), status: "paid");
        await Db.ExpectRejectedAsync("SS053", "UPDATE core.invoices SET status = 'voided' WHERE id IN ($1, $2)", ok, bad);
    }

    [Fact]
    public async Task Invoice_MultiRowUpdate_AllValid_Succeeds()
    {
        var s = await W.StdAsync();
        var a = await W.InvoiceAsync(s.C1, reservationId: await W.StdReservationAsync(s.C1), status: "draft");
        var b = await W.InvoiceAsync(s.C1, reservationId: await W.StdReservationAsync(s.C1), status: "overdue");
        await Db.ExpectOkAsync("UPDATE core.invoices SET status = 'voided' WHERE id IN ($1, $2)", a, b);
    }

    [Fact]
    public async Task Invoice_UpdateOfNonStatusColumn_OnTerminalInvoice_Succeeds()
    {
        var s = await W.StdAsync();
        var inv = await W.InvoiceAsync(s.C1, reservationId: await W.StdReservationAsync(s.C1), status: "voided");
        await Db.ExpectOkAsync("UPDATE core.invoices SET billing_period = '2030-01' WHERE id = $1", inv);
    }
}
