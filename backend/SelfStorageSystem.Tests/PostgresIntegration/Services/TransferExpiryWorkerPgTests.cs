using System.Reflection;
using Microsoft.EntityFrameworkCore;
using Microsoft.EntityFrameworkCore.Diagnostics;
using Microsoft.Extensions.DependencyInjection;
using Microsoft.Extensions.Logging.Abstractions;
using Microsoft.Extensions.Options;
using SelfStorageSystem.Application.Settings;
using SelfStorageSystem.Infrastructure.BackgroundJobs;
using SelfStorageSystem.Infrastructure.Persistence;
using Xunit.Abstractions;

namespace SelfStorageSystem.Tests.PostgresIntegration.Services;

/// <summary>
/// Reproduction tests for ERROR_STATUS E-01 (TransferExpiryWorker vs. the SePay webhook) on real PostgreSQL.
/// The private <c>SweepAsync</c> is invoked by reflection. A <see cref="SaveChangesInterceptor"/> runs the
/// "webhook" (same row changes as CustomerPaymentService.ExecutePaidUnitTransferAsync, committed on a separate
/// connection) after the worker has loaded its entities and before its single SaveChangesAsync reaches the DB.
/// </summary>
[Collection(PostgresServiceCollection.Name)]
[Trait("Category", "PostgresIntegration")]
public sealed class TransferExpiryWorkerPgTests
{
    private readonly PostgresServiceFixture _fx;
    private readonly ITestOutputHelper _out;

    public TransferExpiryWorkerPgTests(PostgresServiceFixture fx, ITestOutputHelper output)
    {
        _fx = fx;
        _out = output;
    }

    private sealed record Pending(
        long TransferId, long AgreementId, long CustomerId, long FromUnitId, long ToUnitId, long InvoiceId, long FacilityId);

    // ---------------------------------------------------------------- seeding ----------
    /// <summary>
    /// Committed: active agreement, occupied from-unit with an active 'rental' allocation, destination unit in
    /// <paramref name="toUnitStatus"/>, an expired (created 1 hour ago) pending_payment transfer and its open
    /// invoice (billing_period "TRANSFER:{id}").
    /// </summary>
    private async Task<Pending> SeedPendingTransferAsync(string toUnitStatus = "reserved")
    {
        await using var tx = await PgTx.BeginAsync(_fx.DataSource);
        var w = new PgWorld(tx);
        var facility = await w.FacilityAsync();
        var unitType = await w.PricedUnitTypeAsync();
        var rate = await w.RateAsync(facility, unitType, PgWorld.Epoch, null);
        var customer = await w.CustomerAsync();
        var start = SvcSeed.VnToday.AddDays(-5);
        var end = start.AddMonths(6);
        var rsv = await w.ReservationAsync(customer, facility, unitType, rate, start, end, status: "converted");

        var pv = await tx.ScalarAsync<long?>("SELECT id FROM core.policy_versions WHERE policy_type = 'rental_terms' ORDER BY id LIMIT 1")
                 ?? await tx.InsertIdAsync(
                     "INSERT INTO core.policy_versions(policy_type, version, content, valid_from, valid_to) VALUES ('rental_terms', $1, '{}'::jsonb, DATE '1800-01-01', DATE '1800-01-02') RETURNING id",
                     PgWorld.U("PV"));
        var ag = await tx.InsertIdAsync(
            """
            INSERT INTO core.rental_agreements(agreement_no, reservation_id, customer_id, facility_id, policy_version_id,
                start_date, end_date, monthly_rate_snapshot, deposit_snapshot, deposit_balance, status, checked_in_at)
            SELECT $1, r.id, r.customer_id, r.facility_id, $2, r.start_date, r.end_date,
                   r.monthly_rate_snapshot, r.deposit_snapshot, r.deposit_snapshot, 'active', now()
            FROM core.reservations r WHERE r.id = $3
            RETURNING id
            """,
            PgWorld.U("AG"), pv, rsv);

        var fromUnit = await w.UnitAsync(facility, unitType, status: "occupied", listed: false);
        await w.AllocationAsync(fromUnit, null, ag, "rental", start, end);
        var toUnit = await w.UnitAsync(facility, unitType, status: toUnitStatus, listed: false);

        var transfer = await tx.InsertIdAsync(
            """
            INSERT INTO core.unit_transfer_requests(agreement_id, requested_unit_type_id, requested_facility_id, from_unit_id, to_unit_id,
                transfer_type, requested_effective_date, move_out_date, move_in_date, reschedule_count,
                diff_rent_amount, diff_deposit_amount, cleaning_fee, penalty_amount, credit_amount, total_paid_amount,
                reason, status, requested_by, created_at)
            VALUES ($1, $2, $3, $4, $5, 'same_tier', $6, $6, $6, 0, 0, 0, 0, 0, 0, 0,
                    'E-01 repro', 'pending_payment', $7, now() - interval '1 hour')
            RETURNING id
            """,
            ag, unitType, facility, fromUnit, toUnit, SvcSeed.VnToday.AddDays(3), customer);

        var invoice = await w.InvoiceAsync(customer, agreementId: ag);
        await tx.ExecAsync("UPDATE core.invoices SET status = 'open', billing_period = $2 WHERE id = $1", invoice, $"TRANSFER:{transfer}");

        await tx.CommitAsync();
        return new Pending(transfer, ag, customer, fromUnit, toUnit, invoice, facility);
    }

    /// <summary>
    /// Cancels pending_payment leftovers of other tests so the sweep sees only this test's rows
    /// (the worker sweeps the whole table; the container is shared by the collection).
    /// </summary>
    private Task IsolateAsync()
        => SvcSeed.ExecAsync(_fx, "UPDATE core.unit_transfer_requests SET status = 'cancelled' WHERE status = 'pending_payment'");

    /// <summary>
    /// What the SePay webhook commits for a paid transfer (ExecutePaidUnitTransferAsync): transfer completed,
    /// old allocation released, FromUnit available, ToUnit occupied, new active allocation on ToUnit.
    /// </summary>
    private async Task WebhookCompletesTransferAsync(Pending p)
    {
        await using var tx = await PgTx.BeginAsync(_fx.DataSource);
        var w = new PgWorld(tx);
        await tx.ExecAsync("UPDATE core.unit_transfer_requests SET status = 'completed', completed_at = now() WHERE id = $1", p.TransferId);
        await tx.ExecAsync("UPDATE core.unit_allocations SET status = 'released', ended_at = now() WHERE agreement_id = $1 AND status = 'active'", p.AgreementId);
        await tx.ExecAsync("UPDATE core.storage_units SET physical_status = 'available', updated_at = now() WHERE id = $1", p.FromUnitId);
        await tx.ExecAsync("UPDATE core.storage_units SET physical_status = 'occupied', updated_at = now() WHERE id = $1", p.ToUnitId);
        // allocation must lie inside the agreement period (SS027), like the service's start = today, end = agreement.EndDate
        var agreementEnd = DateOnly.FromDateTime((DateTime)(await tx.RowsAsync("SELECT end_date FROM core.rental_agreements WHERE id = $1", p.AgreementId))[0][0]!);
        await w.AllocationAsync(p.ToUnitId, null, p.AgreementId, "rental", SvcSeed.VnToday, agreementEnd);
        await tx.CommitAsync();
    }

    // ---------------------------------------------------------------- sweep harness ----------
    private sealed class FirstSaveHook : SaveChangesInterceptor
    {
        private readonly Func<Task> _hook;
        private int _fired;

        public FirstSaveHook(Func<Task> hook) => _hook = hook;

        public int SaveCalls { get; private set; }

        public override async ValueTask<InterceptionResult<int>> SavingChangesAsync(
            DbContextEventData eventData, InterceptionResult<int> result, CancellationToken cancellationToken = default)
        {
            SaveCalls++;
            if (Interlocked.Exchange(ref _fired, 1) == 0)
            {
                await _hook();
            }

            return result;
        }
    }

    /// <summary>
    /// Runs the real TransferExpiryWorker.SweepAsync (private, reflection) with a 1-minute unpaid hold.
    /// <paramref name="duringSweep"/> runs right before the worker's first SaveChangesAsync reaches the database.
    /// Returns the exception the sweep threw (null when it completed).
    /// </summary>
    private async Task<Exception?> SweepAsync(Func<Task> duringSweep)
    {
        var hook = new FirstSaveHook(duringSweep);
        var services = new ServiceCollection();
        services.AddDbContext<SelfStorageDbContext>(o => o
            .UseNpgsql(_fx.ConnectionString, npgsql => npgsql.UseQuerySplittingBehavior(QuerySplittingBehavior.SplitQuery))
            .AddInterceptors(hook));
        await using var provider = services.BuildServiceProvider();

        var worker = new TransferExpiryWorker(
            provider.GetRequiredService<IServiceScopeFactory>(),
            Options.Create(new RentalSettings { TransferUnpaidHoldMinutes = 1 }),
            NullLogger<TransferExpiryWorker>.Instance);
        var sweep = typeof(TransferExpiryWorker).GetMethod("SweepAsync", BindingFlags.Instance | BindingFlags.NonPublic)
                    ?? throw new InvalidOperationException("TransferExpiryWorker.SweepAsync not found (renamed?)");

        Exception? thrown = null;
        try
        {
            await (Task)sweep.Invoke(worker, [CancellationToken.None])!;
        }
        catch (DbUpdateConcurrencyException ex)
        {
            thrown = ex;
        }

        Assert.True(hook.SaveCalls >= 1, "the sweep never reached SaveChangesAsync, so the interleaving did not happen");
        _out.WriteLine(thrown is null
            ? "SweepAsync completed without exception."
            : $"SweepAsync threw {thrown.GetType().Name}: {thrown.Message}");
        return thrown;
    }

    private Task<string> TransferStatusAsync(Pending p)
        => SvcSeed.ScalarAsync<string>(_fx, "SELECT status FROM core.unit_transfer_requests WHERE id = $1", p.TransferId);

    private Task<string> UnitStatusAsync(long unitId)
        => SvcSeed.ScalarAsync<string>(_fx, "SELECT physical_status FROM core.storage_units WHERE id = $1", unitId);

    private Task<string> InvoiceStatusAsync(Pending p)
        => SvcSeed.ScalarAsync<string>(_fx, "SELECT status FROM core.invoices WHERE id = $1", p.InvoiceId);

    // ---------------------------------------------------------------- tests ----------
    /// <summary>Regression guard: the concurrency token on storage_units.physical_status stops the worker from clobbering the webhook.</summary>
    [Fact]
    public async Task Sweep_WebhookCompletesTransferMidSweep_KeepsTransferCompletedAndUnitOccupied()
    {
        await IsolateAsync();
        var a = await SeedPendingTransferAsync();

        // Today the worker's UPDATE of A.ToUnit (WHERE physical_status = 'reserved') hits 0 rows and throws.
        var thrown = await SweepAsync(() => WebhookCompletesTransferAsync(a));
        if (thrown is not null)
        {
            Assert.IsType<DbUpdateConcurrencyException>(thrown);
        }

        Assert.Equal("completed", await TransferStatusAsync(a));
        Assert.Equal("occupied", await UnitStatusAsync(a.ToUnitId));
        Assert.Equal("available", await UnitStatusAsync(a.FromUnitId));
        Assert.Equal(1L, await SvcSeed.ScalarAsync<long>(_fx,
            "SELECT count(*) FROM core.unit_allocations WHERE agreement_id = $1 AND status = 'active' AND storage_unit_id = $2", a.AgreementId, a.ToUnitId));
    }

    // Quarantine: ERROR_STATUS E-01 (D1) — expected B cancelled, actual pending_payment. Remove trait when fixed.
    [Fact]
    [Trait("Category", "Quarantine")]
    public async Task Sweep_ConflictOnOneTransfer_StillCancelsOtherExpiredTransfers()
    {
        await IsolateAsync();
        var a = await SeedPendingTransferAsync();
        var b = await SeedPendingTransferAsync();

        // Today the whole sweep is one SaveChangesAsync: the conflict on A.ToUnit rolls back B too.
        await SweepAsync(() => WebhookCompletesTransferAsync(a));

        // A is protected by the concurrency token (guarded by the test above)...
        Assert.Equal("completed", await TransferStatusAsync(a));
        // ...but unrelated expired transfer B must still be released.
        Assert.Equal("cancelled", await TransferStatusAsync(b));
        Assert.Equal("available", await UnitStatusAsync(b.ToUnitId));
        Assert.Equal("voided", await InvoiceStatusAsync(b));
    }

    // Quarantine: ERROR_STATUS E-01 (D2) — expected A stays completed, actual cancelled (no token/trigger blocks completed -> cancelled). Remove trait when fixed.
    [Fact]
    [Trait("Category", "Quarantine")]
    public async Task Sweep_DestinationNotReserved_DoesNotOverwriteCompletedTransfer()
    {
        await IsolateAsync();
        // Destination 'available' at load time: the worker does not touch the unit, so no concurrency token is involved.
        var a = await SeedPendingTransferAsync(toUnitStatus: "available");

        var thrown = await SweepAsync(() => WebhookCompletesTransferAsync(a));
        _out.WriteLine($"final transfer status = {await TransferStatusAsync(a)}, to-unit = {await UnitStatusAsync(a.ToUnitId)}, invoice = {await InvoiceStatusAsync(a)}");

        Assert.Equal("completed", await TransferStatusAsync(a));
        Assert.Equal("occupied", await UnitStatusAsync(a.ToUnitId));
        Assert.NotEqual("voided", await InvoiceStatusAsync(a));
        Assert.Null(thrown);
    }
}
