using static SelfStorageSystem.Tests.PostgresIntegration.PgWorld;

namespace SelfStorageSystem.Tests.PostgresIntegration;

/// <summary>
/// Group D (part 3) — billing scope triggers:
/// trg_invoices_validate_scope (SS043), trg_delinquency_cases_validate_scope (SS048),
/// trg_promotion_redemptions_validate_scope (SS049).
/// </summary>
[Collection(PostgresTriggerCollection.Name)]
[Trait("Category", "PostgresIntegration")]
public sealed class BillingScopeTriggerTests : PgTriggerTestBase
{
    public BillingScopeTriggerTests(PostgresTriggerFixture fixture) : base(fixture)
    {
    }

    // =====================================================================
    // trg_invoices_validate_scope  (51043 → SS043)
    // =====================================================================
    private const string InsInv =
        """
        INSERT INTO core.invoices(invoice_no, customer_id, reservation_id, agreement_id, ticket_charge_proposal_id,
            issue_date, due_date, subtotal_amount, discount_amount, tax_amount, total_amount, paid_amount)
        VALUES ($1, $2, $3, $4, $5, DATE '2030-01-01', DATE '2030-01-31', 0, 0, 0, 0, 0)
        """;

    private Task InvOk(long customer, object res, object agr, object prop) => Db.ExpectOkAsync(InsInv, U("INV"), customer, res, agr, prop);

    private Task InvRejected(long customer, object res, object agr, object prop) => Db.ExpectRejectedAsync("SS043", InsInv, U("INV"), customer, res, agr, prop);

    private async Task<long> ProposalForCustomerAsync(long customer)
    {
        var s = await W.StdAsync();
        var ticket = await W.TicketAsync(customer, s.F1);
        return await W.ProposalAsync(ticket, s.E1);
    }

    [Fact]
    public async Task InvoiceScope_ReferencesOfSameCustomer_Succeed()
    {
        var s = await W.StdAsync();
        var r = await W.StdReservationAsync(s.C1);
        var (agrRes, agr) = await W.StdAgreementAsync(s.C1);
        var prop = await ProposalForCustomerAsync(s.C1);
        await InvOk(s.C1, r, SqlNull.Bigint, SqlNull.Bigint);
        await InvOk(s.C1, SqlNull.Bigint, agr, SqlNull.Bigint);
        await InvOk(s.C1, agrRes, agr, SqlNull.Bigint); // agreement together with ITS reservation
        await InvOk(s.C1, SqlNull.Bigint, SqlNull.Bigint, prop);
    }

    [Fact]
    public async Task InvoiceScope_ReservationOfOtherCustomer_RejectedSS043()
    {
        var s = await W.StdAsync();
        var rC2 = await W.StdReservationAsync(s.C2);
        await InvRejected(s.C1, rC2, SqlNull.Bigint, SqlNull.Bigint);
    }

    [Fact]
    public async Task InvoiceScope_AgreementOfOtherCustomer_RejectedSS043()
    {
        var s = await W.StdAsync();
        var (_, agrC2) = await W.StdAgreementAsync(s.C2);
        await InvRejected(s.C1, SqlNull.Bigint, agrC2, SqlNull.Bigint);
    }

    [Fact]
    public async Task InvoiceScope_AgreementWithForeignReservation_RejectedSS043()
    {
        var s = await W.StdAsync();
        var (_, agr) = await W.StdAgreementAsync(s.C1);
        var otherRes = await W.StdReservationAsync(s.C1); // same customer, but not the agreement's reservation
        await InvRejected(s.C1, otherRes, agr, SqlNull.Bigint);
    }

    [Fact]
    public async Task InvoiceScope_ChargeProposalOnOtherCustomersTicket_RejectedSS043()
    {
        var s = await W.StdAsync();
        var propC2 = await ProposalForCustomerAsync(s.C2);
        await InvRejected(s.C1, SqlNull.Bigint, SqlNull.Bigint, propC2);
    }

    [Fact]
    public async Task InvoiceScope_UpdateCustomer_RejectedSS043()
    {
        var s = await W.StdAsync();
        var inv = await W.InvoiceAsync(s.C1, reservationId: await W.StdReservationAsync(s.C1));
        await Db.ExpectOkAsync("UPDATE core.invoices SET billing_period = '2030-01' WHERE id = $1", inv);
        await Db.ExpectRejectedAsync("SS043", "UPDATE core.invoices SET customer_id = $2 WHERE id = $1", inv, s.C2);
    }

    [Fact]
    public async Task InvoiceScope_MultiRowInsert_OneForeignReservation_RejectedSS043()
    {
        var s = await W.StdAsync();
        var r1 = await W.StdReservationAsync(s.C1);
        var r2 = await W.StdReservationAsync(s.C2);
        await Db.ExpectRejectedAsync("SS043",
            """
            INSERT INTO core.invoices(invoice_no, customer_id, reservation_id, issue_date, due_date,
                subtotal_amount, discount_amount, tax_amount, total_amount, paid_amount)
            VALUES ($1, $3, $4, DATE '2030-01-01', DATE '2030-01-31', 0, 0, 0, 0, 0),
                   ($2, $3, $5, DATE '2030-01-01', DATE '2030-01-31', 0, 0, 0, 0, 0)
            """,
            U("INV"), U("INV"), s.C1, r1, r2);
    }

    // =====================================================================
    // trg_delinquency_cases_validate_scope  (51048 → SS048)
    // =====================================================================
    private const string InsDel =
        "INSERT INTO core.delinquency_cases(agreement_id, invoice_id, grace_ends_at, outstanding_snapshot) VALUES ($1, $2, now() + interval '7 days', 100)";

    [Fact]
    public async Task Delinquency_InvoiceOfSameAgreement_Succeeds()
    {
        var s = await W.StdAsync();
        var (_, agr) = await W.StdAgreementAsync();
        var inv = await W.InvoiceAsync(s.C1, agreementId: agr, status: "overdue");
        await Db.ExpectOkAsync(InsDel, agr, inv);
    }

    [Fact]
    public async Task Delinquency_InvoiceOfOtherAgreement_RejectedSS048()
    {
        var s = await W.StdAsync();
        var (_, agrA) = await W.StdAgreementAsync();
        var (_, agrB) = await W.StdAgreementAsync();
        var invB = await W.InvoiceAsync(s.C1, agreementId: agrB, status: "overdue");
        await Db.ExpectRejectedAsync("SS048", InsDel, agrA, invB);
    }

    /// <summary>
    /// Original T-SQL compares inv.agreement_id &lt;&gt; i.agreement_id; when the invoice has NO agreement
    /// (reservation-only invoice) the comparison is UNKNOWN and the row is ACCEPTED. Preserved as-is.
    /// </summary>
    [Fact]
    public async Task Delinquency_InvoiceWithoutAgreement_IsAccepted_NullComparison()
    {
        var s = await W.StdAsync();
        var (res, agr) = await W.StdAgreementAsync();
        var resInvoice = await W.InvoiceAsync(s.C1, reservationId: res, status: "overdue");
        await Db.ExpectOkAsync(InsDel, agr, resInvoice);
    }

    [Fact]
    public async Task Delinquency_UpdateAgreement_RejectedSS048()
    {
        var s = await W.StdAsync();
        var (_, agrA) = await W.StdAgreementAsync();
        var (_, agrB) = await W.StdAgreementAsync();
        var invA = await W.InvoiceAsync(s.C1, agreementId: agrA, status: "overdue");
        var dc = await Db.InsertIdAsync(InsDel + " RETURNING id", agrA, invA);
        await Db.ExpectRejectedAsync("SS048", "UPDATE core.delinquency_cases SET agreement_id = $2 WHERE id = $1", dc, agrB);
    }

    [Fact]
    public async Task Delinquency_MultiRowInsert_OneMismatch_RejectedSS048()
    {
        var s = await W.StdAsync();
        var (_, agrA) = await W.StdAgreementAsync();
        var (_, agrB) = await W.StdAgreementAsync();
        var invA = await W.InvoiceAsync(s.C1, agreementId: agrA, status: "overdue");
        var invB = await W.InvoiceAsync(s.C1, agreementId: agrB, status: "overdue");
        await Db.ExpectRejectedAsync("SS048",
            "INSERT INTO core.delinquency_cases(agreement_id, invoice_id, grace_ends_at, outstanding_snapshot) VALUES ($1, $2, now() + interval '7 days', 100), ($1, $3, now() + interval '7 days', 100)",
            agrA, invA, invB);
    }

    // =====================================================================
    // trg_promotion_redemptions_validate_scope  (51049 → SS049)
    // =====================================================================
    private const string InsRed =
        "INSERT INTO core.promotion_redemptions(promotion_id, customer_id, reservation_id, invoice_id, discount_amount) VALUES ($1, $2, $3, $4, 1000)";

    [Fact]
    public async Task Redemption_ReservationAndInvoiceOfSameCustomer_Succeed()
    {
        var s = await W.StdAsync();
        var promo = await W.PromotionAsync();
        var r1 = await W.StdReservationAsync(s.C1);
        var r2 = await W.StdReservationAsync(s.C1);
        var invR2 = await W.InvoiceAsync(s.C1, reservationId: r2);
        var r3 = await W.StdReservationAsync(s.C1);
        var invR3 = await W.InvoiceAsync(s.C1, reservationId: r3);
        await Db.ExpectOkAsync(InsRed, promo, s.C1, r1, SqlNull.Bigint);
        await Db.ExpectOkAsync(InsRed, promo, s.C1, SqlNull.Bigint, invR2);
        await Db.ExpectOkAsync(InsRed, promo, s.C1, r3, invR3);
    }

    [Fact]
    public async Task Redemption_ReservationOfOtherCustomer_RejectedSS049()
    {
        var s = await W.StdAsync();
        var promo = await W.PromotionAsync();
        var rC2 = await W.StdReservationAsync(s.C2);
        await Db.ExpectRejectedAsync("SS049", InsRed, promo, s.C1, rC2, SqlNull.Bigint);
    }

    [Fact]
    public async Task Redemption_InvoiceOfOtherCustomer_RejectedSS049()
    {
        var s = await W.StdAsync();
        var promo = await W.PromotionAsync();
        var invC2 = await W.InvoiceAsync(s.C2, reservationId: await W.StdReservationAsync(s.C2));
        await Db.ExpectRejectedAsync("SS049", InsRed, promo, s.C1, SqlNull.Bigint, invC2);
    }

    [Fact]
    public async Task Redemption_InvoiceOfDifferentReservation_RejectedSS049()
    {
        var s = await W.StdAsync();
        var promo = await W.PromotionAsync();
        var r1 = await W.StdReservationAsync(s.C1);
        var invR2 = await W.InvoiceAsync(s.C1, reservationId: await W.StdReservationAsync(s.C1));
        await Db.ExpectRejectedAsync("SS049", InsRed, promo, s.C1, r1, invR2);
    }

    /// <summary>
    /// Original T-SQL: inv.reservation_id &lt;&gt; i.reservation_id is UNKNOWN when the invoice has no
    /// reservation (agreement invoice) → accepted. Preserved as-is.
    /// </summary>
    [Fact]
    public async Task Redemption_ReservationWithAgreementInvoice_IsAccepted_NullComparison()
    {
        var s = await W.StdAsync();
        var promo = await W.PromotionAsync();
        var r1 = await W.StdReservationAsync(s.C1);
        var (_, agr) = await W.StdAgreementAsync(s.C1);
        var agrInvoice = await W.InvoiceAsync(s.C1, agreementId: agr);
        await Db.ExpectOkAsync(InsRed, promo, s.C1, r1, agrInvoice);
    }

    [Fact]
    public async Task Redemption_UpdateCustomer_RejectedSS049()
    {
        var s = await W.StdAsync();
        var promo = await W.PromotionAsync();
        var r1 = await W.StdReservationAsync(s.C1);
        var red = await Db.InsertIdAsync(InsRed + " RETURNING id", promo, s.C1, r1, SqlNull.Bigint);
        await Db.ExpectOkAsync("UPDATE core.promotion_redemptions SET status = 'applied' WHERE id = $1", red);
        await Db.ExpectRejectedAsync("SS049", "UPDATE core.promotion_redemptions SET customer_id = $2 WHERE id = $1", red, s.C2);
    }

    [Fact]
    public async Task Redemption_MultiRowInsert_OneForeignReservation_RejectedSS049()
    {
        var s = await W.StdAsync();
        var promo = await W.PromotionAsync();
        var r1 = await W.StdReservationAsync(s.C1);
        var rC2 = await W.StdReservationAsync(s.C2);
        await Db.ExpectRejectedAsync("SS049",
            "INSERT INTO core.promotion_redemptions(promotion_id, customer_id, reservation_id, discount_amount) VALUES ($1, $2, $3, 1000), ($1, $2, $4, 1000)",
            promo, s.C1, r1, rC2);
    }
}
