using System.Diagnostics;
using Microsoft.Extensions.Logging;
using SelfStorageSystem.Contracts.Customer.Reservations;
using SelfStorageSystem.Domain.Errors;
using SelfStorageSystem.Domain.Exceptions;
using Xunit.Abstractions;

namespace SelfStorageSystem.Tests.PostgresIntegration.Services;

/// <summary>
/// GĐ4: CustomerReservationService.CreateReservationAsync against a real PostgreSQL 16 (EF Core + Npgsql,
/// raw-SQL row locks, sequences, business triggers). Each parallel call has its OWN DbContext/connection.
/// </summary>
[Collection(PostgresServiceCollection.Name)]
[Trait("Category", "PostgresIntegration")]
public sealed class ReservationServicePgTests
{
    private const int Iterations = 5;
    private const int DurationMonths = 3;

    private static readonly string UnitNotAvailable = ReservationErrors.UnitNotAvailable.Code;
    private static readonly string NoAvailableUnits = ReservationErrors.NoAvailableUnits.Code;

    private readonly PostgresServiceFixture _fx;
    private readonly ITestOutputHelper _out;

    public ReservationServicePgTests(PostgresServiceFixture fx, ITestOutputHelper output)
    {
        _fx = fx;
        _out = output;
    }

    private static CreateReservationRequest Req(Site s, long? unitId = null, string? promo = null, string? key = null) => new()
    {
        FacilityId = s.FacilityId,
        UnitTypeId = s.UnitTypeId,
        StorageUnitId = unitId,
        StartDate = SvcSeed.FutureStart,
        DurationMonths = DurationMonths,
        PromotionCode = promo,
        IdempotencyKey = key,
    };

    private async Task<CreateReservationResponse> CreateAsync(long customerId, CreateReservationRequest req)
    {
        await using var s = Svc.Reservation(_fx);
        return await s.Service.CreateReservationAsync(customerId, req);
    }

    private Task<List<Outcome<CreateReservationResponse>>> CreateConcurrentlyAsync(int n, Func<int, (long Customer, CreateReservationRequest Req)> arg)
        => Concurrently.RunAsync(n, async i =>
        {
            var (c, r) = arg(i);
            return await CreateAsync(c, r);
        });

    private static long SeqOf(string code) => long.Parse(code[(code.LastIndexOf('-') + 1)..]);

    /// <summary>Every failure must be a domain error (IHasAppError), never a raw PostgresException / DbUpdateException.</summary>
    private static void AssertNoRawDbException<T>(IEnumerable<Outcome<T>> outcomes)
    {
        foreach (var o in outcomes.Where(o => !o.Ok))
        {
            Assert.True(o.Error is IHasAppError,
                $"Unhandled DB exception escaped the service: {o.Error}\nSQLSTATE={SvcSeed.FindPostgres(o.Error)?.SqlState}");
        }
    }

    private void Log<T>(string title, IEnumerable<Outcome<T>> outcomes)
    {
        _out.WriteLine(title);
        foreach (var o in outcomes)
        {
            _out.WriteLine("  " + o);
        }
    }

    // 1 ------------------------------------------------------------------------------------------
    [Fact]
    public async Task Create_HappyPath_PersistsReservationAllocationInvoice_WithSequenceCodes_AndTriggerTotals()
    {
        var site = await SvcSeed.SiteAsync(_fx, units: 3, vatPercent: 10m);
        var cust = await SvcSeed.CustomersAsync(_fx, 2);

        CreateReservationResponse r1, r2;
        await using (var s = Svc.Reservation(_fx))
        {
            r1 = await s.Service.CreateReservationAsync(cust[0], Req(site));
            Assert.Empty(s.Log.AtLeast(LogLevel.Warning)); // no sequence fallback, no swallowed error
        }

        await using (var s = Svc.Reservation(_fx))
        {
            r2 = await s.Service.CreateReservationAsync(cust[1], Req(site));
            Assert.Empty(s.Log.AtLeast(LogLevel.Warning));
        }

        // reservation row
        var rsv = (await SvcSeed.RowsAsync(_fx,
            "SELECT customer_id, facility_id, unit_type_id, status, monthly_rate_snapshot, deposit_snapshot, booking_fee_snapshot, reservation_code, start_date, end_date FROM core.reservations WHERE id = $1",
            r1.ReservationId)).Single();
        Assert.Equal(cust[0], (long)rsv[0]!);
        Assert.Equal(site.FacilityId, (long)rsv[1]!);
        Assert.Equal(site.UnitTypeId, (long)rsv[2]!);
        Assert.Equal("pending", (string)rsv[3]!);
        Assert.Equal(SvcSeed.Monthly, (decimal)rsv[4]!);
        Assert.Equal(SvcSeed.Deposit, (decimal)rsv[5]!);
        Assert.Equal(SvcSeed.Fee, (decimal)rsv[6]!);
        Assert.Equal(r1.ReservationCode, (string)rsv[7]!);

        // active allocation + unit reserved
        Assert.NotNull(r1.UnitId);
        Assert.Contains(r1.UnitId!.Value, site.UnitIds);
        var alloc = (await SvcSeed.RowsAsync(_fx,
            "SELECT storage_unit_id, allocation_kind, allocation_start_date, allocation_end_date FROM core.unit_allocations WHERE reservation_id = $1 AND status = 'active'",
            r1.ReservationId)).Single();
        Assert.Equal(r1.UnitId.Value, (long)alloc[0]!);
        Assert.Equal("reservation_hold", (string)alloc[1]!);
        Assert.Equal(rsv[8], alloc[2]);
        Assert.Equal(rsv[9], alloc[3]);
        Assert.Equal("reserved", await SvcSeed.ScalarAsync<string>(_fx, "SELECT physical_status FROM core.storage_units WHERE id = $1", r1.UnitId.Value));
        Assert.NotEqual(r1.UnitId, r2.UnitId);

        // invoice: totals maintained by trg_invoice_lines_refresh_totals must equal the quote
        var inv = (await SvcSeed.RowsAsync(_fx,
            "SELECT invoice_no, subtotal_amount, discount_amount, tax_amount, total_amount, paid_amount, status FROM core.invoices WHERE id = $1 AND reservation_id = $2",
            r1.InvoiceId, r1.ReservationId)).Single();
        var expectedSubtotal = SvcSeed.Monthly + SvcSeed.Deposit + SvcSeed.Fee;               // 1,600,000
        var expectedTax = Math.Round((SvcSeed.Monthly + SvcSeed.Fee) * 0.10m, 0);              //   110,000
        Assert.Equal(r1.InvoiceNo, (string)inv[0]!);
        Assert.Equal(expectedSubtotal, (decimal)inv[1]!);
        Assert.Equal(0m, (decimal)inv[2]!);
        Assert.Equal(expectedTax, (decimal)inv[3]!);
        Assert.Equal(r1.TaxAmount, (decimal)inv[3]!);
        Assert.Equal(expectedSubtotal + expectedTax, (decimal)inv[4]!);
        Assert.Equal(r1.FirstPaymentAmount, (decimal)inv[4]!);
        Assert.Equal(0m, (decimal)inv[5]!);
        Assert.Equal("open", (string)inv[6]!);

        var lines = await SvcSeed.RowsAsync(_fx,
            "SELECT line_type, line_amount FROM core.invoice_lines WHERE invoice_id = $1 ORDER BY id", r1.InvoiceId);
        Assert.Equal(new[] { "rent", "deposit", "booking_fee" }, lines.Select(l => (string)l[0]!).ToArray());
        Assert.Equal(expectedSubtotal, lines.Sum(l => (decimal)l[1]!));

        // codes come from core.reservation_code_seq / core.invoice_no_seq (consecutive values, = last_value)
        Assert.False(string.IsNullOrWhiteSpace(r1.ReservationCode));
        Assert.False(string.IsNullOrWhiteSpace(r1.InvoiceNo));
        Assert.NotEqual(r1.ReservationCode, r2.ReservationCode);
        Assert.NotEqual(r1.InvoiceNo, r2.InvoiceNo);
        Assert.StartsWith("RSV-", r1.ReservationCode);
        Assert.StartsWith("INV-", r1.InvoiceNo);
        Assert.Equal(SeqOf(r1.ReservationCode) + 1, SeqOf(r2.ReservationCode));
        Assert.Equal(SeqOf(r1.InvoiceNo) + 1, SeqOf(r2.InvoiceNo));
        Assert.Equal(SeqOf(r2.ReservationCode), await SvcSeed.ScalarAsync<long>(_fx, "SELECT last_value FROM core.reservation_code_seq"));
        Assert.Equal(SeqOf(r2.InvoiceNo), await SvcSeed.ScalarAsync<long>(_fx, "SELECT last_value FROM core.invoice_no_seq"));
    }

    // 2 ------------------------------------------------------------------------------------------
    [Fact]
    public async Task Create_LastUnit_FiveConcurrentCustomers_ExactlyOneWins_OthersGetDomainConflict()
    {
        const int n = 5;
        var observed = new Dictionary<string, int>();
        var sw = Stopwatch.StartNew();

        for (var it = 0; it < Iterations; it++)
        {
            var site = await SvcSeed.SiteAsync(_fx, units: 1);
            var cust = await SvcSeed.CustomersAsync(_fx, n);

            var outcomes = await CreateConcurrentlyAsync(n, i => (cust[i], Req(site)));
            Log($"iteration {it}", outcomes);

            AssertNoRawDbException(outcomes);
            Assert.Single(outcomes, o => o.Ok);
            foreach (var o in outcomes.Where(o => !o.Ok))
            {
                Assert.Contains(o.ErrorCode, new[] { NoAvailableUnits, UnitNotAvailable });
                observed[o.ErrorCode!] = observed.GetValueOrDefault(o.ErrorCode!) + 1;
            }

            var winner = outcomes.Single(o => o.Ok).Result!;
            Assert.Equal(site.UnitIds[0], winner.UnitId);
            Assert.Equal(1L, await SvcSeed.ScalarAsync<long>(_fx,
                "SELECT count(*) FROM core.unit_allocations WHERE storage_unit_id = $1 AND status = 'active'", site.UnitIds[0]));
            Assert.Equal(1L, await SvcSeed.ScalarAsync<long>(_fx,
                "SELECT count(*) FROM core.reservations WHERE facility_id = $1", site.FacilityId));
            Assert.Equal(1L, await SvcSeed.ScalarAsync<long>(_fx,
                "SELECT count(*) FROM core.invoices i JOIN core.reservations r ON r.id = i.reservation_id WHERE r.facility_id = $1", site.FacilityId));
        }

        _out.WriteLine($"observed loser error codes: {string.Join(", ", observed.Select(kv => $"{kv.Key}={kv.Value}"))}; {sw.ElapsedMilliseconds} ms");
    }

    // 3 ------------------------------------------------------------------------------------------
    [Fact]
    public async Task Create_TwoUnits_TwoConcurrentCustomers_BothSucceed_OnDifferentUnits()
    {
        for (var it = 0; it < Iterations; it++)
        {
            var site = await SvcSeed.SiteAsync(_fx, units: 2);
            var cust = await SvcSeed.CustomersAsync(_fx, 2);

            var outcomes = await CreateConcurrentlyAsync(2, i => (cust[i], Req(site)));
            Log($"iteration {it}", outcomes);

            AssertNoRawDbException(outcomes);
            Assert.All(outcomes, o => Assert.True(o.Ok, o.ToString()));
            var units = outcomes.Select(o => o.Result!.UnitId!.Value).ToHashSet();
            Assert.Equal(site.UnitIds.ToHashSet(), units);
            foreach (var u in site.UnitIds)
            {
                Assert.Equal(1L, await SvcSeed.ScalarAsync<long>(_fx,
                    "SELECT count(*) FROM core.unit_allocations WHERE storage_unit_id = $1 AND status = 'active'", u));
            }
        }
    }

    // 3b -- deterministic lock semantics (an external transaction holds the row lock) -------------
    [Fact]
    public async Task Create_AutoPick_SkipsUnitRowLockedByAnotherTransaction_WithoutBlocking()
    {
        var site = await SvcSeed.SiteAsync(_fx, units: 2);
        var cust = await SvcSeed.CustomersAsync(_fx, 2);

        await using (var holder = await PgTx.BeginAsync(_fx.DataSource))
        {
            await holder.ExecAsync("SELECT 1 FROM core.storage_units WHERE id = $1 FOR UPDATE", site.UnitIds[0]);

            // unit[0] is locked -> SKIP LOCKED must hand out unit[1] immediately (no wait)
            var r = await CreateAsync(cust[0], Req(site)).WaitAsync(TimeSpan.FromSeconds(10));
            Assert.Equal(site.UnitIds[1], r.UnitId);

            // only the locked unit is left -> immediate domain error, not a lock wait / timeout
            var ex = await Assert.ThrowsAnyAsync<Exception>(() => CreateAsync(cust[1], Req(site)).WaitAsync(TimeSpan.FromSeconds(10)));
            Assert.True(ex is IHasAppError, ex.ToString());
            Assert.Equal(NoAvailableUnits, ((IHasAppError)ex).Error.Code);
        }

        Assert.Equal("available", await SvcSeed.ScalarAsync<string>(_fx, "SELECT physical_status FROM core.storage_units WHERE id = $1", site.UnitIds[0]));
    }

    [Fact]
    public async Task Create_SpecificUnit_WaitsForRowLock_ThenSucceedsWhenReleased()
    {
        var site = await SvcSeed.SiteAsync(_fx, units: 2);
        var cust = await SvcSeed.CustomersAsync(_fx, 1);
        Task<CreateReservationResponse> call;

        await using (var holder = await PgTx.BeginAsync(_fx.DataSource))
        {
            await holder.ExecAsync("SELECT 1 FROM core.storage_units WHERE id = $1 FOR UPDATE", site.UnitIds[0]);
            call = Task.Run(() => CreateAsync(cust[0], Req(site, unitId: site.UnitIds[0])));
            await Task.Delay(1500);
            Assert.False(call.IsCompleted, $"FOR UPDATE on the requested unit did not block (status {call.Status}: {call.Exception?.GetBaseException()})");
        } // rollback -> lock released

        var r = await call.WaitAsync(TimeSpan.FromSeconds(20));
        Assert.Equal(site.UnitIds[0], r.UnitId);
    }

    [Fact]
    public async Task Create_WithPromotion_WaitsForPromotionRowLock_ThenSucceedsWhenReleased()
    {
        var site = await SvcSeed.SiteAsync(_fx, units: 1);
        var cust = await SvcSeed.CustomersAsync(_fx, 1);
        var code = PgWorld.U("PROMO").ToUpperInvariant();
        var promoId = await SvcSeed.PromotionAsync(_fx, code, 50_000m, usageLimit: 1);
        Task<CreateReservationResponse> call;

        await using (var holder = await PgTx.BeginAsync(_fx.DataSource))
        {
            await holder.ExecAsync("SELECT 1 FROM core.promotions WHERE id = $1 FOR UPDATE", promoId);
            call = Task.Run(() => CreateAsync(cust[0], Req(site, promo: code)));
            await Task.Delay(1500);
            Assert.False(call.IsCompleted, $"PricingEngine promotion FOR UPDATE did not block (status {call.Status}: {call.Exception?.GetBaseException()})");
        }

        var r = await call.WaitAsync(TimeSpan.FromSeconds(20));
        Assert.Equal(50_000m, r.DiscountAmount);
        Assert.Equal(1L, await SvcSeed.ScalarAsync<long>(_fx,
            "SELECT count(*) FROM core.promotion_redemptions WHERE promotion_id = $1 AND status <> 'released'", promoId));
    }

    // 4 ------------------------------------------------------------------------------------------
    [Fact]
    public async Task Create_SpecificUnit_Succeeds_OnThatUnit()
    {
        var site = await SvcSeed.SiteAsync(_fx, units: 3);
        var cust = await SvcSeed.CustomersAsync(_fx, 1);

        var r = await CreateAsync(cust[0], Req(site, unitId: site.UnitIds[2]));

        Assert.Equal(site.UnitIds[2], r.UnitId);
        Assert.Equal("reserved", await SvcSeed.ScalarAsync<string>(_fx, "SELECT physical_status FROM core.storage_units WHERE id = $1", site.UnitIds[2]));
        Assert.Equal("available", await SvcSeed.ScalarAsync<string>(_fx, "SELECT physical_status FROM core.storage_units WHERE id = $1", site.UnitIds[0]));
        Assert.Equal(r.ReservationId, await SvcSeed.ScalarAsync<long>(_fx,
            "SELECT reservation_id FROM core.unit_allocations WHERE storage_unit_id = $1 AND status = 'active'", site.UnitIds[2]));
    }

    [Fact]
    public async Task Create_SameSpecificUnit_TwoConcurrentCustomers_OneWins_OtherUnitNotAvailable()
    {
        for (var it = 0; it < Iterations; it++)
        {
            // a second free unit exists: the loser must NOT silently get it (it asked for a specific unit)
            var site = await SvcSeed.SiteAsync(_fx, units: 2);
            var cust = await SvcSeed.CustomersAsync(_fx, 2);
            var target = site.UnitIds[0];

            var outcomes = await CreateConcurrentlyAsync(2, i => (cust[i], Req(site, unitId: target)));
            Log($"iteration {it}", outcomes);

            AssertNoRawDbException(outcomes);
            Assert.Single(outcomes, o => o.Ok);
            Assert.Equal(target, outcomes.Single(o => o.Ok).Result!.UnitId);
            Assert.Equal(UnitNotAvailable, outcomes.Single(o => !o.Ok).ErrorCode);
            Assert.Equal(1L, await SvcSeed.ScalarAsync<long>(_fx,
                "SELECT count(*) FROM core.unit_allocations WHERE storage_unit_id = $1 AND status = 'active'", target));
            Assert.Equal(0L, await SvcSeed.ScalarAsync<long>(_fx,
                "SELECT count(*) FROM core.unit_allocations WHERE storage_unit_id = $1", site.UnitIds[1]));
        }
    }

    // 5 ------------------------------------------------------------------------------------------
    [Fact]
    public async Task Create_PromotionUsageLimitOne_TwoConcurrentReservations_ExactlyOneRedemption()
    {
        const decimal discount = 50_000m;
        for (var it = 0; it < Iterations; it++)
        {
            var site = await SvcSeed.SiteAsync(_fx, units: 2);
            var cust = await SvcSeed.CustomersAsync(_fx, 2);
            var code = PgWorld.U("PROMO").ToUpperInvariant();
            var promoId = await SvcSeed.PromotionAsync(_fx, code, discount, usageLimit: 1);

            var outcomes = await CreateConcurrentlyAsync(2, i => (cust[i], Req(site, promo: code)));
            Log($"iteration {it}", outcomes);

            AssertNoRawDbException(outcomes);
            Assert.Single(outcomes, o => o.Ok);
            Assert.Equal(ReservationErrors.PromotionUsageLimitReached.Code, outcomes.Single(o => !o.Ok).ErrorCode);

            var winner = outcomes.Single(o => o.Ok).Result!;
            Assert.Equal(discount, winner.DiscountAmount);
            Assert.Equal(1L, await SvcSeed.ScalarAsync<long>(_fx,
                "SELECT count(*) FROM core.promotion_redemptions WHERE promotion_id = $1 AND status <> 'released'", promoId));
            Assert.Equal(winner.ReservationId, await SvcSeed.ScalarAsync<long>(_fx,
                "SELECT reservation_id FROM core.promotion_redemptions WHERE promotion_id = $1", promoId));
            Assert.Equal(1L, await SvcSeed.ScalarAsync<long>(_fx,
                "SELECT count(*) FROM core.reservations WHERE facility_id = $1", site.FacilityId));

            // discount line handled by the totals trigger: total = subtotal - discount + tax(0)
            var inv = (await SvcSeed.RowsAsync(_fx,
                "SELECT subtotal_amount, discount_amount, total_amount FROM core.invoices WHERE id = $1", winner.InvoiceId)).Single();
            Assert.Equal(SvcSeed.Monthly + SvcSeed.Deposit + SvcSeed.Fee, (decimal)inv[0]!);
            Assert.Equal(discount, (decimal)inv[1]!);
            Assert.Equal(SvcSeed.Monthly + SvcSeed.Deposit + SvcSeed.Fee - discount, (decimal)inv[2]!);
            Assert.Equal(winner.FirstPaymentAmount, (decimal)inv[2]!);
        }
    }

    // 6 ------------------------------------------------------------------------------------------
    [Fact]
    public async Task Create_SameIdempotencyKey_Sequential_ReturnsSameReservation_OneRow()
    {
        var site = await SvcSeed.SiteAsync(_fx, units: 3);
        var cust = await SvcSeed.CustomersAsync(_fx, 1);
        var key = "idem-" + Guid.NewGuid().ToString("N");

        var first = await CreateAsync(cust[0], Req(site, key: key));
        var second = await CreateAsync(cust[0], Req(site, key: key));

        Assert.Equal(first.ReservationId, second.ReservationId);
        Assert.Equal(first.ReservationCode, second.ReservationCode);
        Assert.Equal(first.InvoiceId, second.InvoiceId);
        Assert.Equal(first.UnitId, second.UnitId);
        Assert.Equal(1L, await SvcSeed.ScalarAsync<long>(_fx, "SELECT count(*) FROM core.reservations WHERE customer_id = $1", cust[0]));
        Assert.Equal(1L, await SvcSeed.ScalarAsync<long>(_fx,
            "SELECT count(*) FROM core.integration_events WHERE source = 'reservation' AND external_event_id = $1", $"{cust[0]}:{key}"));
        Assert.Equal(1L, await SvcSeed.ScalarAsync<long>(_fx,
            "SELECT count(*) FROM core.unit_allocations ua JOIN core.storage_units su ON su.id = ua.storage_unit_id WHERE su.facility_id = $1 AND ua.status = 'active'",
            site.FacilityId));
    }

    [Fact]
    public async Task Create_SameIdempotencyKey_Concurrent_ReturnsSameReservation_OneRow()
    {
        for (var it = 0; it < Iterations; it++)
        {
            // enough free units that unit contention is not what decides the outcome
            var site = await SvcSeed.SiteAsync(_fx, units: 3);
            var cust = await SvcSeed.CustomersAsync(_fx, 1);
            var key = "idem-" + Guid.NewGuid().ToString("N");

            var outcomes = await CreateConcurrentlyAsync(2, _ => (cust[0], Req(site, key: key)));
            Log($"iteration {it}", outcomes);

            AssertNoRawDbException(outcomes);
            Assert.All(outcomes, o => Assert.True(o.Ok, o.ToString()));
            Assert.Equal(outcomes[0].Result!.ReservationId, outcomes[1].Result!.ReservationId);
            Assert.Equal(1L, await SvcSeed.ScalarAsync<long>(_fx, "SELECT count(*) FROM core.reservations WHERE customer_id = $1", cust[0]));
            Assert.Equal(1L, await SvcSeed.ScalarAsync<long>(_fx,
                "SELECT count(*) FROM core.unit_allocations ua JOIN core.storage_units su ON su.id = ua.storage_unit_id WHERE su.facility_id = $1 AND ua.status = 'active'",
                site.FacilityId));
            Assert.Equal(1L, await SvcSeed.ScalarAsync<long>(_fx,
                "SELECT count(*) FROM core.storage_units WHERE facility_id = $1 AND physical_status = 'reserved'", site.FacilityId));
        }
    }
}
