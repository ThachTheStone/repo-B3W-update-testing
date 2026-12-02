using static SelfStorageSystem.Tests.PostgresIntegration.PgWorld;

namespace SelfStorageSystem.Tests.PostgresIntegration;

/// <summary>
/// Group B — invoice / payment / refund triggers:
/// trg_invoice_lines_guard (SS054), trg_invoice_lines_refresh_totals (computed),
/// trg_payment_allocation_guard (SS055/56/57 + recompute), trg_payments_refresh_invoices (computed),
/// trg_refunds_guard (SS045/46/47), trg_payments_validate_target (SS044).
/// Computed-value failures are reported with the prefix "RULE:".
/// </summary>
[Collection(PostgresTriggerCollection.Name)]
[Trait("Category", "PostgresIntegration")]
public sealed class MoneyTriggerTests : PgTriggerTestBase
{
    public MoneyTriggerTests(PostgresTriggerFixture fixture) : base(fixture)
    {
    }

    private const string InsLine =
        "INSERT INTO core.invoice_lines(invoice_id, line_type, description, quantity, unit_price) VALUES ($1, $2, 'line', 1, $3)";

    private async Task AssertInvoiceAsync(long invoiceId, decimal? subtotal = null, decimal? discount = null, decimal? total = null,
        decimal? paid = null, string? status = null)
    {
        var st = await W.InvoiceStateAsync(invoiceId);
        if (subtotal is { } s) PgAssert.Computed(s, st.Subtotal, $"invoice {invoiceId} subtotal_amount");
        if (discount is { } d) PgAssert.Computed(d, st.Discount, $"invoice {invoiceId} discount_amount");
        if (total is { } t) PgAssert.Computed(t, st.Total, $"invoice {invoiceId} total_amount");
        if (paid is { } p) PgAssert.Computed(p, st.Paid, $"invoice {invoiceId} paid_amount");
        if (status is not null) PgAssert.Computed(status, st.Status, $"invoice {invoiceId} status");
    }

    private async Task<long> DraftInvoiceAsync(decimal tax = 0m)
    {
        var s = await W.StdAsync();
        return await W.InvoiceAsync(s.C1, reservationId: await W.StdReservationAsync(s.C1), tax: tax);
    }

    private static decimal PaidFor(string status) => status switch
    {
        "partially_paid" => 400m,
        "paid" => 1000m,
        _ => 0m,
    };

    // =====================================================================
    // trg_invoice_lines_guard  (51054 → SS054)
    // rejected when (status NOT IN (draft, open) OR paid_amount > 0) unless
    // (status IN (open, partially_paid, overdue) AND no deleted rows AND every inserted row is late_fee)
    // =====================================================================
    [Theory]
    [InlineData("draft", "rent", true)]
    [InlineData("draft", "late_fee", true)]
    [InlineData("open", "rent", true)]
    [InlineData("open", "late_fee", true)]
    [InlineData("partially_paid", "rent", false)]
    [InlineData("partially_paid", "late_fee", true)]
    [InlineData("overdue", "rent", false)]
    [InlineData("overdue", "late_fee", true)]
    [InlineData("paid", "rent", false)]
    [InlineData("paid", "late_fee", false)]
    [InlineData("voided", "rent", false)]
    [InlineData("voided", "late_fee", false)]
    public async Task InvoiceLinesGuard_Insert(string invoiceStatus, string lineType, bool allowed)
    {
        var s = await W.StdAsync();
        var inv = await W.InvoiceWithRentAsync(s.C1, 1000m, invoiceStatus, PaidFor(invoiceStatus));
        if (allowed)
        {
            await Db.ExpectOkAsync(InsLine, inv, lineType, 50m);
        }
        else
        {
            await Db.ExpectRejectedAsync("SS054", InsLine, inv, lineType, 50m);
        }
    }

    [Theory]
    [InlineData("draft", "update", true)]
    [InlineData("draft", "delete", true)]
    [InlineData("open", "update", true)]
    [InlineData("open", "delete", true)]
    [InlineData("partially_paid", "update", false)]
    [InlineData("partially_paid", "delete", false)]
    [InlineData("overdue", "update", false)]
    [InlineData("overdue", "delete", false)]
    [InlineData("paid", "update", false)]
    [InlineData("paid", "delete", false)]
    [InlineData("voided", "update", false)]
    [InlineData("voided", "delete", false)]
    public async Task InvoiceLinesGuard_UpdateOrDelete(string invoiceStatus, string op, bool allowed)
    {
        var s = await W.StdAsync();
        var inv = await W.InvoiceWithRentAsync(s.C1, 1000m, invoiceStatus, PaidFor(invoiceStatus));
        var sql = op == "update"
            ? "UPDATE core.invoice_lines SET description = 'changed' WHERE invoice_id = $1"
            : "DELETE FROM core.invoice_lines WHERE invoice_id = $1";
        if (allowed)
        {
            await Db.ExpectOkAsync(sql, inv);
        }
        else
        {
            await Db.ExpectRejectedAsync("SS054", sql, inv);
        }
    }

    [Fact]
    public async Task InvoiceLinesGuard_OpenInvoiceWithPaidAmount_OnlyLateFeeInsertAllowed()
    {
        var s = await W.StdAsync();
        var inv = await W.InvoiceWithRentAsync(s.C1, 1000m, "open");
        await Db.ExecAsync("UPDATE core.invoices SET paid_amount = 100 WHERE id = $1", inv);
        await Db.ExpectRejectedAsync("SS054", InsLine, inv, "rent", 50m);
        await Db.ExpectRejectedAsync("SS054", "UPDATE core.invoice_lines SET description = 'x' WHERE invoice_id = $1", inv);
        await Db.ExpectOkAsync(InsLine, inv, "late_fee", 50m);
    }

    [Fact]
    public async Task InvoiceLinesGuard_MultiRowInsert_LateFeePlusRentOnPartiallyPaid_RejectedSS054()
    {
        var s = await W.StdAsync();
        var inv = await W.InvoiceWithRentAsync(s.C1, 1000m, "partially_paid", 400m);
        await Db.ExpectRejectedAsync("SS054",
            "INSERT INTO core.invoice_lines(invoice_id, line_type, description, quantity, unit_price) VALUES ($1, 'late_fee', 'lf', 1, 50), ($1, 'rent', 'r', 1, 50)",
            inv);
        await Db.ExpectOkAsync(
            "INSERT INTO core.invoice_lines(invoice_id, line_type, description, quantity, unit_price) VALUES ($1, 'late_fee', 'lf1', 1, 50), ($1, 'late_fee', 'lf2', 1, 25)",
            inv);
    }

    [Fact]
    public async Task InvoiceLinesGuard_MultiRowInsert_AcrossDraftAndPaidInvoices_RejectedSS054()
    {
        var s = await W.StdAsync();
        var draft = await DraftInvoiceAsync();
        var paid = await W.InvoiceWithRentAsync(s.C1, 1000m, "paid", 1000m);
        var open = await W.InvoiceWithRentAsync(s.C1, 1000m, "open");
        const string sql =
            "INSERT INTO core.invoice_lines(invoice_id, line_type, description, quantity, unit_price) VALUES ($1, 'rent', 'a', 1, 10), ($2, 'rent', 'b', 1, 10)";
        await Db.ExpectRejectedAsync("SS054", sql, draft, paid);
        await Db.ExpectOkAsync(sql, draft, open);
    }

    // =====================================================================
    // trg_invoice_lines_refresh_totals (no THROW; recomputes subtotal/discount/total)
    // subtotal = Σ non-discount line_amount; discount = Σ |discount line_amount|;
    // total = max(0, subtotal - discount + tax_amount)
    // =====================================================================
    [Fact]
    public async Task RefreshTotals_MultiRowInsert_SumsNonDiscountLines()
    {
        var inv = await DraftInvoiceAsync();
        await Db.ExpectOkAsync(
            "INSERT INTO core.invoice_lines(invoice_id, line_type, description, quantity, unit_price) VALUES ($1, 'rent', 'r', 2, 500), ($1, 'deposit', 'd', 1, 300)",
            inv);
        await AssertInvoiceAsync(inv, subtotal: 1300m, discount: 0m, total: 1300m);
    }

    [Fact]
    public async Task RefreshTotals_DiscountLine_IsSubtractedAsAbsoluteValue()
    {
        var inv = await DraftInvoiceAsync();
        await Db.ExpectOkAsync(InsLine, inv, "rent", 1000m);
        await Db.ExpectOkAsync(InsLine, inv, "discount", -200m);
        await AssertInvoiceAsync(inv, subtotal: 1000m, discount: 200m, total: 800m);
    }

    [Fact]
    public async Task RefreshTotals_TaxAmountIsPreservedAndAdded()
    {
        var inv = await DraftInvoiceAsync(tax: 100m);
        await Db.ExpectOkAsync(InsLine, inv, "rent", 1000m);
        await AssertInvoiceAsync(inv, subtotal: 1000m, discount: 0m, total: 1100m);
        var tax = (await W.InvoiceStateAsync(inv)).Tax;
        Assert.Equal(100m, tax);
    }

    [Fact]
    public async Task RefreshTotals_NegativeResult_IsClampedToZero()
    {
        var inv = await DraftInvoiceAsync(tax: 50m);
        await Db.ExpectOkAsync(
            "INSERT INTO core.invoice_lines(invoice_id, line_type, description, quantity, unit_price) VALUES ($1, 'rent', 'r', 1, 100), ($1, 'discount', 'd', 1, -500)",
            inv);
        await AssertInvoiceAsync(inv, subtotal: 100m, discount: 500m, total: 0m);
    }

    [Fact]
    public async Task RefreshTotals_UsesRoundedLineAmount()
    {
        var inv = await DraftInvoiceAsync();
        // line_amount = round(1.5 * 333.33, 2) = 500.00 (499.995 rounds half away from zero)
        await Db.ExpectOkAsync(
            "INSERT INTO core.invoice_lines(invoice_id, line_type, description, quantity, unit_price) VALUES ($1, 'rent', 'r', 1.5, 333.33)",
            inv);
        await AssertInvoiceAsync(inv, subtotal: 500.00m, total: 500.00m);
    }

    [Fact]
    public async Task RefreshTotals_UpdateQuantity_Recomputes()
    {
        var inv = await DraftInvoiceAsync();
        await Db.ExecAsync(InsLine, inv, "rent", 500m);
        await Db.ExpectOkAsync("UPDATE core.invoice_lines SET quantity = 3 WHERE invoice_id = $1", inv);
        await AssertInvoiceAsync(inv, subtotal: 1500m, discount: 0m, total: 1500m);
    }

    [Fact]
    public async Task RefreshTotals_DeleteAllLines_ResetsToTaxOnly()
    {
        var inv = await DraftInvoiceAsync(tax: 70m);
        await Db.ExecAsync(InsLine, inv, "rent", 500m);
        await Db.ExecAsync(InsLine, inv, "discount", -100m);
        await AssertInvoiceAsync(inv, subtotal: 500m, discount: 100m, total: 470m);
        await Db.ExpectOkAsync("DELETE FROM core.invoice_lines WHERE invoice_id = $1", inv);
        await AssertInvoiceAsync(inv, subtotal: 0m, discount: 0m, total: 70m);
    }

    [Fact]
    public async Task RefreshTotals_MovingLineBetweenInvoices_RecomputesBoth()
    {
        var a = await DraftInvoiceAsync();
        var b = await DraftInvoiceAsync();
        await Db.ExecAsync(InsLine, a, "rent", 1000m);
        var moving = await Db.InsertIdAsync(InsLine + " RETURNING id", a, "service", 200m);
        await Db.ExecAsync(InsLine, b, "rent", 300m);
        await Db.ExpectOkAsync("UPDATE core.invoice_lines SET invoice_id = $2 WHERE id = $1", moving, b);
        await AssertInvoiceAsync(a, subtotal: 1000m, total: 1000m);
        await AssertInvoiceAsync(b, subtotal: 500m, total: 500m);
    }

    [Fact]
    public async Task RefreshTotals_MultiRowInsertIntoTwoInvoices_EachInvoiceCorrect()
    {
        var a = await DraftInvoiceAsync();
        var b = await DraftInvoiceAsync(tax: 5m);
        await Db.ExpectOkAsync(
            """
            INSERT INTO core.invoice_lines(invoice_id, line_type, description, quantity, unit_price) VALUES
              ($1, 'rent', 'a1', 1, 500), ($1, 'deposit', 'a2', 1, 300), ($1, 'discount', 'a3', 1, -100),
              ($2, 'fee', 'b1', 2, 25)
            """,
            a, b);
        await AssertInvoiceAsync(a, subtotal: 800m, discount: 100m, total: 700m);
        await AssertInvoiceAsync(b, subtotal: 50m, discount: 0m, total: 55m);
    }

    [Fact]
    public async Task RefreshTotals_LateFeeOnOverdueInvoice_AddsToTotal()
    {
        var s = await W.StdAsync();
        var inv = await W.InvoiceWithRentAsync(s.C1, 1000m, "overdue");
        await Db.ExpectOkAsync(InsLine, inv, "late_fee", 50m);
        await AssertInvoiceAsync(inv, subtotal: 1050m, total: 1050m, status: "overdue");
    }

    // =====================================================================
    // trg_payment_allocation_guard  (51055 → SS055, 51056 → SS056, 51057 → SS057) + paid/status recompute
    // =====================================================================
    private async Task<(long Inv, long Pay)> OpenInvoiceAndPaymentAsync(decimal total = 1000m, decimal payment = 1000m,
        string invoiceStatus = "open", DateOnly? due = null, decimal preset = 0m)
    {
        var s = await W.StdAsync();
        var inv = await W.InvoiceWithRentAsync(s.C1, total, invoiceStatus, preset, due);
        var pay = await W.PaymentAsync(s.C1, inv, payment);
        return (inv, pay);
    }

    private const string InsAlloc = "INSERT INTO core.payment_allocations(payment_id, invoice_id, allocated_amount) VALUES ($1, $2, $3)";

    [Fact]
    public async Task PaymentAllocation_Partial_SetsPaidAmountAndPartiallyPaid()
    {
        var (inv, pay) = await OpenInvoiceAndPaymentAsync();
        await Db.ExpectOkAsync(InsAlloc, pay, inv, 400m);
        await AssertInvoiceAsync(inv, paid: 400m, status: "partially_paid");
    }

    [Fact]
    public async Task PaymentAllocation_ExactTotal_SetsPaid()
    {
        var (inv, pay) = await OpenInvoiceAndPaymentAsync();
        await Db.ExpectOkAsync(InsAlloc, pay, inv, 1000m);
        await AssertInvoiceAsync(inv, paid: 1000m, status: "paid");
    }

    [Fact]
    public async Task PaymentAllocation_TwoPayments_Accumulate()
    {
        var s = await W.StdAsync();
        var (inv, p1) = await OpenInvoiceAndPaymentAsync(payment: 400m);
        var p2 = await W.PaymentAsync(s.C1, inv, 600m);
        await Db.ExpectOkAsync(InsAlloc, p1, inv, 400m);
        await AssertInvoiceAsync(inv, paid: 400m, status: "partially_paid");
        await Db.ExpectOkAsync(InsAlloc, p2, inv, 600m);
        await AssertInvoiceAsync(inv, paid: 1000m, status: "paid");
    }

    [Theory]
    [InlineData("open")]
    [InlineData("partially_paid")]
    [InlineData("overdue")]
    public async Task PaymentAllocation_AllowedInvoiceStatuses_Succeed(string invoiceStatus)
    {
        var (inv, pay) = await OpenInvoiceAndPaymentAsync(invoiceStatus: invoiceStatus, preset: invoiceStatus == "partially_paid" ? 400m : 0m);
        await Db.ExpectOkAsync(InsAlloc, pay, inv, 100m);
    }

    [Theory]
    [InlineData("initiated")]
    [InlineData("pending")]
    [InlineData("failed")]
    [InlineData("cancelled")]
    [InlineData("partially_refunded")]
    [InlineData("refunded")]
    public async Task PaymentAllocation_PaymentNotSucceeded_RejectedSS055(string paymentStatus)
    {
        var s = await W.StdAsync();
        var inv = await W.InvoiceWithRentAsync(s.C1, 1000m, "open");
        var pay = await W.PaymentAsync(s.C1, inv, 500m, paymentStatus);
        await Db.ExpectRejectedAsync("SS055", InsAlloc, pay, inv, 100m);
    }

    [Theory]
    [InlineData("draft")]
    [InlineData("voided")]
    [InlineData("paid")]
    public async Task PaymentAllocation_InvoiceDraftVoidedOrPaid_RejectedSS055(string invoiceStatus)
    {
        var (inv, pay) = await OpenInvoiceAndPaymentAsync(invoiceStatus: invoiceStatus, preset: invoiceStatus == "paid" ? 1000m : 0m);
        await Db.ExpectRejectedAsync("SS055", InsAlloc, pay, inv, 100m);
    }

    [Fact]
    public async Task PaymentAllocation_CustomerMismatch_RejectedSS055()
    {
        var s = await W.StdAsync();
        var invC1 = await W.InvoiceWithRentAsync(s.C1, 1000m, "open");
        var invC2 = await W.InvoiceWithRentAsync(s.C2, 1000m, "open");
        var payC2 = await W.PaymentAsync(s.C2, invC2, 500m);
        await Db.ExpectRejectedAsync("SS055", InsAlloc, payC2, invC1, 100m);
    }

    [Fact]
    public async Task PaymentAllocation_ExceedsPaymentAmount_RejectedSS056_ExactAmountAllowed()
    {
        var s = await W.StdAsync();
        var (a, pay) = await OpenInvoiceAndPaymentAsync(payment: 500m);
        var b = await W.InvoiceWithRentAsync(s.C1, 1000m, "open");
        await Db.ExpectOkAsync(InsAlloc, pay, a, 300m);
        await Db.ExpectRejectedAsync("SS056", InsAlloc, pay, b, 201m);
        await Db.ExpectOkAsync(InsAlloc, pay, b, 200m);
    }

    [Fact]
    public async Task PaymentAllocation_MultiRowInsert_SumExceedsPayment_RejectedSS056()
    {
        var s = await W.StdAsync();
        var (a, pay) = await OpenInvoiceAndPaymentAsync(payment: 500m);
        var b = await W.InvoiceWithRentAsync(s.C1, 1000m, "open");
        await Db.ExpectRejectedAsync("SS056",
            "INSERT INTO core.payment_allocations(payment_id, invoice_id, allocated_amount) VALUES ($1, $2, 300), ($1, $3, 300)",
            pay, a, b);
    }

    [Fact]
    public async Task PaymentAllocation_UpdateAmountAbovePayment_RejectedSS056()
    {
        var (inv, pay) = await OpenInvoiceAndPaymentAsync(payment: 500m);
        await W.AllocateAsync(pay, inv, 300m);
        await Db.ExpectRejectedAsync("SS056",
            "UPDATE core.payment_allocations SET allocated_amount = 501 WHERE payment_id = $1 AND invoice_id = $2", pay, inv);
    }

    [Fact]
    public async Task PaymentAllocation_ExceedsInvoiceTotal_RejectedSS057()
    {
        var (inv, pay) = await OpenInvoiceAndPaymentAsync(total: 1000m, payment: 1500m);
        await Db.ExpectRejectedAsync("SS057", InsAlloc, pay, inv, 1001m);
    }

    [Fact]
    public async Task PaymentAllocation_SecondPaymentPushesInvoiceOverTotal_RejectedSS057()
    {
        var s = await W.StdAsync();
        var (inv, p1) = await OpenInvoiceAndPaymentAsync(total: 1000m, payment: 600m);
        var p2 = await W.PaymentAsync(s.C1, inv, 600m);
        await Db.ExpectOkAsync(InsAlloc, p1, inv, 600m);
        await Db.ExpectRejectedAsync("SS057", InsAlloc, p2, inv, 600m);
    }

    [Fact]
    public async Task PaymentAllocation_Delete_RecomputesToOpen()
    {
        var (inv, pay) = await OpenInvoiceAndPaymentAsync();
        await W.AllocateAsync(pay, inv, 400m);
        await AssertInvoiceAsync(inv, paid: 400m, status: "partially_paid");
        await Db.ExpectOkAsync("DELETE FROM core.payment_allocations WHERE payment_id = $1", pay);
        await AssertInvoiceAsync(inv, paid: 0m, status: "open");
    }

    [Fact]
    public async Task PaymentAllocation_Delete_PastDueInvoice_RecomputesToOverdue()
    {
        var (inv, pay) = await OpenInvoiceAndPaymentAsync(due: D(2020, 1, 31));
        await W.AllocateAsync(pay, inv, 400m);
        await AssertInvoiceAsync(inv, paid: 400m, status: "partially_paid");
        await Db.ExpectOkAsync("DELETE FROM core.payment_allocations WHERE payment_id = $1", pay);
        await AssertInvoiceAsync(inv, paid: 0m, status: "overdue");
    }

    [Fact]
    public async Task PaymentAllocation_UpdateAmount_RecomputesPaid()
    {
        var (inv, pay) = await OpenInvoiceAndPaymentAsync();
        await W.AllocateAsync(pay, inv, 400m);
        await Db.ExpectOkAsync("UPDATE core.payment_allocations SET allocated_amount = 250 WHERE payment_id = $1", pay);
        await AssertInvoiceAsync(inv, paid: 250m, status: "partially_paid");
    }

    [Fact]
    public async Task PaymentAllocation_VoidedInvoice_IsNotRecomputedOnDelete()
    {
        var (inv, pay) = await OpenInvoiceAndPaymentAsync();
        await W.AllocateAsync(pay, inv, 400m);
        await AssertInvoiceAsync(inv, paid: 400m, status: "partially_paid");
        await Db.ExecAsync("UPDATE core.invoices SET status = 'voided', voided_at = now() WHERE id = $1", inv);
        await Db.ExpectOkAsync("DELETE FROM core.payment_allocations WHERE payment_id = $1", pay);
        await AssertInvoiceAsync(inv, paid: 400m, status: "voided");
    }

    [Fact]
    public async Task PaymentAllocation_MultiRowInsert_OnePaymentTwoInvoices_EachRecomputed()
    {
        var s = await W.StdAsync();
        var (a, pay) = await OpenInvoiceAndPaymentAsync(total: 300m, payment: 1300m);
        var b = await W.InvoiceWithRentAsync(s.C1, 1000m, "open");
        await Db.ExpectOkAsync(
            "INSERT INTO core.payment_allocations(payment_id, invoice_id, allocated_amount) VALUES ($1, $2, 300), ($1, $3, 700)",
            pay, a, b);
        await AssertInvoiceAsync(a, paid: 300m, status: "paid");
        await AssertInvoiceAsync(b, paid: 700m, status: "partially_paid");
    }

    // ---- statement-level semantics: T-SQL checks SS055 against the invoice status as it was BEFORE the
    // statement; the trigger's own recompute runs once at the end. A row-level port that recomputes after
    // row 1 would see 'paid' when checking row 2 and wrongly reject. (Note: payment_allocations PK is
    // (payment_id, invoice_id), so two rows to the same invoice need two payments.)
    private const string InsTwoAllocsSameInvoice =
        "INSERT INTO core.payment_allocations(payment_id, invoice_id, allocated_amount) VALUES ($1, $3, $4), ($2, $3, $5)";

    [Fact]
    public async Task PaymentAllocation_MultiRowInsert_SameInvoice_ReachesExactTotal_Succeeds_AndPaid()
    {
        var s = await W.StdAsync();
        var (inv, p1) = await OpenInvoiceAndPaymentAsync(total: 1000m, payment: 600m);
        var p2 = await W.PaymentAsync(s.C1, inv, 400m);
        await Db.ExpectOkAsync(InsTwoAllocsSameInvoice, p1, p2, inv, 600m, 400m);
        await AssertInvoiceAsync(inv, paid: 1000m, status: "paid");
    }

    [Fact]
    public async Task PaymentAllocation_MultiRowInsert_SameInvoice_BelowTotal_Succeeds_AndPartiallyPaid()
    {
        var s = await W.StdAsync();
        var (inv, p1) = await OpenInvoiceAndPaymentAsync(total: 1000m, payment: 600m);
        var p2 = await W.PaymentAsync(s.C1, inv, 300m);
        await Db.ExpectOkAsync(InsTwoAllocsSameInvoice, p1, p2, inv, 600m, 300m);
        await AssertInvoiceAsync(inv, paid: 900m, status: "partially_paid");
    }

    [Fact]
    public async Task PaymentAllocation_MultiRowInsert_SameInvoice_AlreadyPaidBeforeStatement_RejectedSS055()
    {
        var s = await W.StdAsync();
        var (inv, p1) = await OpenInvoiceAndPaymentAsync(total: 1000m, payment: 600m, invoiceStatus: "paid", preset: 1000m);
        var p2 = await W.PaymentAsync(s.C1, inv, 400m);
        await Db.ExpectRejectedAsync("SS055", InsTwoAllocsSameInvoice, p1, p2, inv, 600m, 400m);
    }

    /// <summary>
    /// Same divergence on UPDATE: invoice partially_paid (300 + 200 of 1000); ONE statement raises both
    /// allocations to 600 + 400. T-SQL checks SS055 against the pre-statement status (partially_paid) → OK,
    /// then recomputes once → paid.
    /// </summary>
    [Fact]
    public async Task PaymentAllocation_MultiRowUpdate_SameInvoice_ReachesExactTotal_Succeeds_AndPaid()
    {
        var s = await W.StdAsync();
        var (inv, p1) = await OpenInvoiceAndPaymentAsync(total: 1000m, payment: 600m);
        var p2 = await W.PaymentAsync(s.C1, inv, 400m);
        await W.AllocateAsync(p1, inv, 300m);
        await W.AllocateAsync(p2, inv, 200m);
        await AssertInvoiceAsync(inv, paid: 500m, status: "partially_paid");
        await Db.ExpectOkAsync(
            "UPDATE core.payment_allocations SET allocated_amount = CASE WHEN payment_id = $1 THEN 600 ELSE 400 END WHERE invoice_id = $3 AND payment_id IN ($1, $2)",
            p1, p2, inv);
        await AssertInvoiceAsync(inv, paid: 1000m, status: "paid");
    }

    /// <summary>
    /// Original behaviour (combined triggers): removing an allocation from a PAID invoice makes the
    /// recompute try paid → open, which trg_invoice_status_transition forbids (paid is terminal) → SS053.
    /// </summary>
    [Fact]
    public async Task PaymentAllocation_DeleteFromPaidInvoice_RejectedByInvoiceTransitionSS053()
    {
        var (inv, pay) = await OpenInvoiceAndPaymentAsync();
        await W.AllocateAsync(pay, inv, 1000m);
        await AssertInvoiceAsync(inv, paid: 1000m, status: "paid");
        await Db.ExpectRejectedAsync("SS053", "DELETE FROM core.payment_allocations WHERE payment_id = $1", pay);
    }

    // =====================================================================
    // trg_payments_refresh_invoices (AFTER UPDATE; only when status actually changes)
    // counted payment statuses: succeeded, partially_refunded, refunded
    // =====================================================================
    private const string UpdPaymentStatus = "UPDATE core.payments SET status = $2 WHERE id = $1";

    [Fact]
    public async Task PaymentsRefresh_SucceededToFailed_InvoiceBackToOpen()
    {
        var (inv, pay) = await OpenInvoiceAndPaymentAsync(payment: 400m);
        await W.AllocateAsync(pay, inv, 400m);
        await AssertInvoiceAsync(inv, paid: 400m, status: "partially_paid");
        await Db.ExpectOkAsync(UpdPaymentStatus, pay, "failed");
        await AssertInvoiceAsync(inv, paid: 0m, status: "open");
    }

    [Fact]
    public async Task PaymentsRefresh_SucceededToCancelled_PastDue_InvoiceOverdue()
    {
        var (inv, pay) = await OpenInvoiceAndPaymentAsync(payment: 400m, due: D(2020, 1, 31));
        await W.AllocateAsync(pay, inv, 400m);
        await AssertInvoiceAsync(inv, paid: 400m, status: "partially_paid");
        await Db.ExpectOkAsync(UpdPaymentStatus, pay, "cancelled");
        await AssertInvoiceAsync(inv, paid: 0m, status: "overdue");
    }

    [Theory]
    [InlineData("partially_refunded")]
    [InlineData("refunded")]
    public async Task PaymentsRefresh_RefundStatusesStillCountAsPaid(string newStatus)
    {
        var (inv, pay) = await OpenInvoiceAndPaymentAsync(payment: 400m);
        await W.AllocateAsync(pay, inv, 400m);
        await AssertInvoiceAsync(inv, paid: 400m, status: "partially_paid");
        await Db.ExpectOkAsync(UpdPaymentStatus, pay, newStatus);
        await AssertInvoiceAsync(inv, paid: 400m, status: "partially_paid");
    }

    [Fact]
    public async Task PaymentsRefresh_FailedBackToSucceeded_CountsAgain()
    {
        var (inv, pay) = await OpenInvoiceAndPaymentAsync(payment: 400m);
        await W.AllocateAsync(pay, inv, 400m);
        await Db.ExecAsync(UpdPaymentStatus, pay, "failed");
        await AssertInvoiceAsync(inv, paid: 0m, status: "open");
        await Db.ExpectOkAsync(UpdPaymentStatus, pay, "succeeded");
        await AssertInvoiceAsync(inv, paid: 400m, status: "partially_paid");
    }

    [Fact]
    public async Task PaymentsRefresh_NoStatusChange_DoesNotTouchInvoice()
    {
        var (inv, pay) = await OpenInvoiceAndPaymentAsync(payment: 400m);
        await W.AllocateAsync(pay, inv, 400m);
        // desynchronise the invoice on purpose (partially_paid -> open is an allowed transition)
        await Db.ExecAsync("UPDATE core.invoices SET paid_amount = 0, status = 'open' WHERE id = $1", inv);
        await Db.ExpectOkAsync("UPDATE core.payments SET failure_reason = 'note' WHERE id = $1", pay);
        await Db.ExpectOkAsync("UPDATE core.payments SET status = status WHERE id = $1", pay);
        await AssertInvoiceAsync(inv, paid: 0m, status: "open");
    }

    [Fact]
    public async Task PaymentsRefresh_MultiRowStatusUpdate_RecomputesEveryAffectedInvoice()
    {
        var s = await W.StdAsync();
        var (a, p1) = await OpenInvoiceAndPaymentAsync(payment: 400m);
        var b = await W.InvoiceWithRentAsync(s.C1, 1000m, "open");
        var p2 = await W.PaymentAsync(s.C1, b, 300m);
        await W.AllocateAsync(p1, a, 400m);
        await W.AllocateAsync(p2, b, 300m);
        await AssertInvoiceAsync(a, paid: 400m, status: "partially_paid");
        await AssertInvoiceAsync(b, paid: 300m, status: "partially_paid");
        await Db.ExpectOkAsync("UPDATE core.payments SET status = 'failed' WHERE id IN ($1, $2)", p1, p2);
        await AssertInvoiceAsync(a, paid: 0m, status: "open");
        await AssertInvoiceAsync(b, paid: 0m, status: "open");
    }

    [Fact]
    public async Task PaymentsRefresh_MultiRowStatusUpdate_TwoPaymentsSameInvoice_RecomputedOnce()
    {
        var s = await W.StdAsync();
        var (inv, p1) = await OpenInvoiceAndPaymentAsync(payment: 300m);
        var p2 = await W.PaymentAsync(s.C1, inv, 200m);
        await W.AllocateAsync(p1, inv, 300m);
        await W.AllocateAsync(p2, inv, 200m);
        await AssertInvoiceAsync(inv, paid: 500m, status: "partially_paid");
        await Db.ExpectOkAsync("UPDATE core.payments SET status = 'failed' WHERE id IN ($1, $2)", p1, p2);
        await AssertInvoiceAsync(inv, paid: 0m, status: "open");
        await Db.ExpectOkAsync("UPDATE core.payments SET status = 'succeeded' WHERE id IN ($1, $2)", p1, p2);
        await AssertInvoiceAsync(inv, paid: 500m, status: "partially_paid");
    }

    /// <summary>Original behaviour: failing the payment of a PAID invoice → recompute paid → open → SS053.</summary>
    [Fact]
    public async Task PaymentsRefresh_PaidInvoicePaymentFails_RejectedByInvoiceTransitionSS053()
    {
        var (inv, pay) = await OpenInvoiceAndPaymentAsync();
        await W.AllocateAsync(pay, inv, 1000m);
        await AssertInvoiceAsync(inv, paid: 1000m, status: "paid");
        await Db.ExpectRejectedAsync("SS053", UpdPaymentStatus, pay, "failed");
    }

    // =====================================================================
    // trg_refunds_guard  (51045 → SS045, 51046 → SS046, 51047 → SS047)
    // =====================================================================
    private const string InsRefund =
        "INSERT INTO core.refunds(payment_id, agreement_id, amount, reason, provider, idempotency_key, status) VALUES ($1, $2, $3, 'reason', 'test', $4, $5)";

    private Task InsertRefundOkAsync(long payment, object agreement, decimal amount, string status = "requested")
        => Db.ExpectOkAsync(InsRefund, payment, agreement, amount, U("RF"), status);

    [Theory]
    [InlineData("succeeded")]
    [InlineData("partially_refunded")]
    [InlineData("refunded")]
    public async Task Refund_SettledPayment_Succeeds(string paymentStatus)
    {
        var s = await W.StdAsync();
        var inv = await W.InvoiceWithRentAsync(s.C1, 1000m, "open");
        var pay = await W.PaymentAsync(s.C1, inv, 1000m, paymentStatus);
        await InsertRefundOkAsync(pay, SqlNull.Bigint, 100m);
    }

    [Theory]
    [InlineData("initiated")]
    [InlineData("pending")]
    [InlineData("failed")]
    [InlineData("cancelled")]
    public async Task Refund_UnsettledPayment_RejectedSS045(string paymentStatus)
    {
        var s = await W.StdAsync();
        var inv = await W.InvoiceWithRentAsync(s.C1, 1000m, "open");
        var pay = await W.PaymentAsync(s.C1, inv, 1000m, paymentStatus);
        await Db.ExpectRejectedAsync("SS045", InsRefund, pay, SqlNull.Bigint, 100m, U("RF"), "requested");
    }

    [Fact]
    public async Task Refund_AgreementMatchesPaymentInvoiceAgreement_Succeeds()
    {
        var s = await W.StdAsync();
        var (_, agr) = await W.StdAgreementAsync();
        var inv = await W.InvoiceAsync(s.C1, agreementId: agr, status: "open");
        var pay = await W.PaymentAsync(s.C1, inv, 1000m);
        await InsertRefundOkAsync(pay, agr, 100m);
    }

    [Fact]
    public async Task Refund_AgreementViaPaymentInvoiceReservation_Succeeds()
    {
        var s = await W.StdAsync();
        var (res, agr) = await W.StdAgreementAsync();
        var inv = await W.InvoiceAsync(s.C1, reservationId: res, status: "open"); // deposit invoice of the reservation
        var pay = await W.PaymentAsync(s.C1, inv, 1000m);
        await InsertRefundOkAsync(pay, agr, 100m);
    }

    [Fact]
    public async Task Refund_AgreementUnrelatedToPaymentInvoice_RejectedSS046()
    {
        var s = await W.StdAsync();
        var (_, agrA) = await W.StdAgreementAsync();
        var (_, agrB) = await W.StdAgreementAsync();
        var inv = await W.InvoiceAsync(s.C1, agreementId: agrA, status: "open");
        var pay = await W.PaymentAsync(s.C1, inv, 1000m);
        await Db.ExpectRejectedAsync("SS046", InsRefund, pay, agrB, 100m, U("RF"), "requested");
    }

    [Fact]
    public async Task Refund_UpdateAgreementToUnrelated_RejectedSS046()
    {
        var s = await W.StdAsync();
        var (_, agrA) = await W.StdAgreementAsync();
        var (_, agrB) = await W.StdAgreementAsync();
        var inv = await W.InvoiceAsync(s.C1, agreementId: agrA, status: "open");
        var pay = await W.PaymentAsync(s.C1, inv, 1000m);
        var refund = await Db.InsertIdAsync(InsRefund + " RETURNING id", pay, agrA, 100m, U("RF"), "requested");
        await Db.ExpectRejectedAsync("SS046", "UPDATE core.refunds SET agreement_id = $2 WHERE id = $1", refund, agrB);
    }

    [Fact]
    public async Task Refund_TotalUpToPaymentAmount_Succeeds_ButOneMore_RejectedSS047()
    {
        var s = await W.StdAsync();
        var inv = await W.InvoiceWithRentAsync(s.C1, 1000m, "open");
        var pay = await W.PaymentAsync(s.C1, inv, 1000m);
        await InsertRefundOkAsync(pay, SqlNull.Bigint, 600m);
        await InsertRefundOkAsync(pay, SqlNull.Bigint, 400m, "pending");
        await Db.ExpectRejectedAsync("SS047", InsRefund, pay, SqlNull.Bigint, 1m, U("RF"), "approved");
    }

    [Fact]
    public async Task Refund_FailedAndRejectedRefunds_DoNotCount()
    {
        var s = await W.StdAsync();
        var inv = await W.InvoiceWithRentAsync(s.C1, 1000m, "open");
        var pay = await W.PaymentAsync(s.C1, inv, 1000m);
        await InsertRefundOkAsync(pay, SqlNull.Bigint, 1000m, "failed");
        await InsertRefundOkAsync(pay, SqlNull.Bigint, 1000m, "rejected");
        await InsertRefundOkAsync(pay, SqlNull.Bigint, 1000m, "requested");
    }

    [Fact]
    public async Task Refund_MultiRowInsert_SumExceedsPayment_RejectedSS047()
    {
        var s = await W.StdAsync();
        var inv = await W.InvoiceWithRentAsync(s.C1, 1000m, "open");
        var pay = await W.PaymentAsync(s.C1, inv, 1000m);
        await Db.ExpectRejectedAsync("SS047",
            "INSERT INTO core.refunds(payment_id, amount, reason, provider, idempotency_key) VALUES ($1, 600, 'r', 'test', $2), ($1, 600, 'r', 'test', $3)",
            pay, U("RF"), U("RF"));
    }

    [Fact]
    public async Task Refund_UpdateAmountAbovePayment_RejectedSS047()
    {
        var s = await W.StdAsync();
        var inv = await W.InvoiceWithRentAsync(s.C1, 1000m, "open");
        var pay = await W.PaymentAsync(s.C1, inv, 1000m);
        var refund = await Db.InsertIdAsync(InsRefund + " RETURNING id", pay, SqlNull.Bigint, 600m, U("RF"), "requested");
        await Db.ExpectOkAsync("UPDATE core.refunds SET amount = 1000 WHERE id = $1", refund);
        await Db.ExpectRejectedAsync("SS047", "UPDATE core.refunds SET amount = 1001 WHERE id = $1", refund);
    }

    [Fact]
    public async Task Refund_ReopeningRejectedRefund_ExceedingTotal_RejectedSS047()
    {
        var s = await W.StdAsync();
        var inv = await W.InvoiceWithRentAsync(s.C1, 1000m, "open");
        var pay = await W.PaymentAsync(s.C1, inv, 1000m);
        await Db.ExecAsync(InsRefund, pay, SqlNull.Bigint, 1000m, U("RF"), "requested");
        var rejected = await Db.InsertIdAsync(InsRefund + " RETURNING id", pay, SqlNull.Bigint, 500m, U("RF"), "rejected");
        await Db.ExpectRejectedAsync("SS047", "UPDATE core.refunds SET status = 'requested' WHERE id = $1", rejected);
    }

    // =====================================================================
    // trg_payments_validate_target  (51044 → SS044)
    // =====================================================================
    private const string InsPayment =
        "INSERT INTO core.payments(customer_id, target_invoice_id, amount, method, provider, idempotency_key, status) VALUES ($1, $2, 100, 'cash', 'test', $3, 'pending')";

    [Fact]
    public async Task PaymentTarget_SameCustomer_Succeeds()
    {
        var s = await W.StdAsync();
        var inv = await W.InvoiceWithRentAsync(s.C1, 1000m, "open");
        await Db.ExpectOkAsync(InsPayment, s.C1, inv, U("IDEM"));
    }

    [Fact]
    public async Task PaymentTarget_OtherCustomersInvoice_RejectedSS044()
    {
        var s = await W.StdAsync();
        var inv = await W.InvoiceWithRentAsync(s.C1, 1000m, "open");
        await Db.ExpectRejectedAsync("SS044", InsPayment, s.C2, inv, U("IDEM"));
    }

    [Fact]
    public async Task PaymentTarget_UpdateCustomerOrTarget_RejectedSS044()
    {
        var s = await W.StdAsync();
        var invC1 = await W.InvoiceWithRentAsync(s.C1, 1000m, "open");
        var invC2 = await W.InvoiceWithRentAsync(s.C2, 1000m, "open");
        var pay = await W.PaymentAsync(s.C1, invC1, 100m, "pending");
        await Db.ExpectRejectedAsync("SS044", "UPDATE core.payments SET customer_id = $2 WHERE id = $1", pay, s.C2);
        await Db.ExpectRejectedAsync("SS044", "UPDATE core.payments SET target_invoice_id = $2 WHERE id = $1", pay, invC2);
        await Db.ExpectOkAsync("UPDATE core.payments SET customer_id = $2, target_invoice_id = $3 WHERE id = $1", pay, s.C2, invC2);
    }

    [Fact]
    public async Task PaymentTarget_MultiRowInsert_OneMismatch_RejectedSS044()
    {
        var s = await W.StdAsync();
        var inv = await W.InvoiceWithRentAsync(s.C1, 1000m, "open");
        await Db.ExpectRejectedAsync("SS044",
            "INSERT INTO core.payments(customer_id, target_invoice_id, amount, method, provider, idempotency_key) VALUES ($1, $3, 100, 'cash', 'test', $4), ($2, $3, 100, 'cash', 'test', $5)",
            s.C1, s.C2, inv, U("IDEM"), U("IDEM"));
    }
}
