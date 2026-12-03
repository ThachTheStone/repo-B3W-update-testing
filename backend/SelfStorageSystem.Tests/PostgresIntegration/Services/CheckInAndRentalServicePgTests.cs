using SelfStorageSystem.Contracts.Customer.Rentals;
using SelfStorageSystem.Contracts.Customer.Reservations;
using SelfStorageSystem.Contracts.Staff;
using SelfStorageSystem.Domain.Errors;
using SelfStorageSystem.Domain.Exceptions;
using Xunit.Abstractions;

namespace SelfStorageSystem.Tests.PostgresIntegration.Services;

/// <summary>
/// GĐ4 smoke + race tests for the other raw-SQL row locks:
///  - FacilityStaffService.AssignReservationUnitV1Async (check-in V1): "SELECT * FROM core.storage_units WHERE id = .. FOR UPDATE"
///  - CustomerRentalService.RequestUnitTransferAsync: "... LIMIT 1 FOR UPDATE SKIP LOCKED"
/// </summary>
[Collection(PostgresServiceCollection.Name)]
[Trait("Category", "PostgresIntegration")]
public sealed class CheckInAndRentalServicePgTests
{
    private readonly PostgresServiceFixture _fx;
    private readonly ITestOutputHelper _out;

    public CheckInAndRentalServicePgTests(PostgresServiceFixture fx, ITestOutputHelper output)
    {
        _fx = fx;
        _out = output;
    }

    /// <summary>Creates a pending reservation through the real service, then confirms it (pending -> confirmed is an allowed transition).</summary>
    private async Task<CreateReservationResponse> ConfirmedReservationAsync(Site site, long customerId, long? unitId = null)
    {
        CreateReservationResponse r;
        await using (var s = Svc.Reservation(_fx))
        {
            r = await s.Service.CreateReservationAsync(customerId, new CreateReservationRequest
            {
                FacilityId = site.FacilityId,
                UnitTypeId = site.UnitTypeId,
                StorageUnitId = unitId,
                StartDate = SvcSeed.FutureStart,
                DurationMonths = 2,
            });
        }

        await SvcSeed.ExecAsync(_fx, "UPDATE core.reservations SET status = 'confirmed', confirmed_at = now() WHERE id = $1", r.ReservationId);
        return r;
    }

    private Task<string> UnitStatusAsync(long unitId)
        => SvcSeed.ScalarAsync<string>(_fx, "SELECT physical_status FROM core.storage_units WHERE id = $1", unitId);

    private void Log<T>(string title, IEnumerable<Outcome<T>> outcomes)
    {
        _out.WriteLine(title);
        foreach (var o in outcomes)
        {
            _out.WriteLine("  " + o);
        }
    }

    // ---------------------------------------------------------------- check-in (staff) ----------
    [Fact]
    public async Task CheckIn_AssignReservationUnit_ForUpdatePath_MovesHoldToNewUnit()
    {
        var site = await SvcSeed.SiteAsync(_fx, units: 2);
        var cust = await SvcSeed.CustomersAsync(_fx, 1);
        var staff = await SvcSeed.StaffAsync(_fx, site.FacilityId);
        var rsv = await ConfirmedReservationAsync(site, cust[0], unitId: site.UnitIds[0]);

        AssignReservationUnitResponse res;
        await using (var s = Svc.Staff(_fx))
        {
            res = await s.Service.AssignReservationUnitV1Async(staff, rsv.ReservationId,
                new AssignReservationUnitRequest(site.UnitIds[1], "pg integration test"));
        }

        Assert.Equal(rsv.ReservationId, res.ReservationId);
        Assert.Equal(site.UnitIds[0], res.OldUnitId);
        Assert.Equal(site.UnitIds[1], res.NewUnitId);
        Assert.Equal("reserved", res.UnitStatus);
        Assert.Equal(site.UnitIds[1], await SvcSeed.ScalarAsync<long>(_fx,
            "SELECT storage_unit_id FROM core.unit_allocations WHERE reservation_id = $1 AND status = 'active'", rsv.ReservationId));
        Assert.Equal("available", await UnitStatusAsync(site.UnitIds[0]));
        Assert.Equal("reserved", await UnitStatusAsync(site.UnitIds[1]));
    }

    [Fact]
    public async Task CheckIn_AssignReservationUnit_WaitsForTargetUnitRowLock()
    {
        var site = await SvcSeed.SiteAsync(_fx, units: 2);
        var cust = await SvcSeed.CustomersAsync(_fx, 1);
        var staff = await SvcSeed.StaffAsync(_fx, site.FacilityId);
        var rsv = await ConfirmedReservationAsync(site, cust[0], unitId: site.UnitIds[0]);
        Task<AssignReservationUnitResponse> call;

        await using (var holder = await PgTx.BeginAsync(_fx.DataSource))
        {
            await holder.ExecAsync("SELECT 1 FROM core.storage_units WHERE id = $1 FOR UPDATE", site.UnitIds[1]);
            call = Task.Run(async () =>
            {
                await using var s = Svc.Staff(_fx);
                return await s.Service.AssignReservationUnitV1Async(staff, rsv.ReservationId, new AssignReservationUnitRequest(site.UnitIds[1]));
            });
            await Task.Delay(1500);
            Assert.False(call.IsCompleted, $"check-in FOR UPDATE did not block (status {call.Status}: {call.Exception?.GetBaseException()})");
        }

        var res = await call.WaitAsync(TimeSpan.FromSeconds(20));
        Assert.Equal(site.UnitIds[1], res.NewUnitId);
    }

    [Fact]
    public async Task Rental_RequestUnitTransfer_SkipsLockedTargetUnit()
    {
        var site = await SvcSeed.SiteAsync(_fx, units: 1);
        var rented = await RentedAsync(site);

        await using var holder = await PgTx.BeginAsync(_fx.DataSource);
        await holder.ExecAsync("SELECT 1 FROM core.storage_units WHERE id = $1 FOR UPDATE", site.UnitIds[0]);

        await using var s = Svc.Rental(_fx);
        var ex = await Assert.ThrowsAnyAsync<Exception>(() =>
            s.Service.RequestUnitTransferAsync(rented.CustomerId, rented.AgreementId, SameTier(site)).WaitAsync(TimeSpan.FromSeconds(10)));
        Assert.True(ex is IHasAppError, ex.ToString());
        Assert.Equal(RentalErrors.TargetUnitUnavailable.Code, ((IHasAppError)ex).Error.Code);
    }

    [Fact]
    public async Task CheckIn_TwoStaffAssignSameUnitConcurrently_OneWins_OtherStaffUnitNotAvailable()
    {
        for (var it = 0; it < 3; it++)
        {
            var site = await SvcSeed.SiteAsync(_fx, units: 3);
            var cust = await SvcSeed.CustomersAsync(_fx, 2);
            var staff = await SvcSeed.StaffAsync(_fx, site.FacilityId);
            var r0 = await ConfirmedReservationAsync(site, cust[0], site.UnitIds[0]);
            var r1 = await ConfirmedReservationAsync(site, cust[1], site.UnitIds[1]);
            var rsvIds = new[] { r0.ReservationId, r1.ReservationId };
            var target = site.UnitIds[2];

            var outcomes = await Concurrently.RunAsync(2, async i =>
            {
                await using var s = Svc.Staff(_fx);
                return await s.Service.AssignReservationUnitV1Async(staff, rsvIds[i], new AssignReservationUnitRequest(target, "race"));
            });
            Log($"iteration {it}", outcomes);

            Assert.All(outcomes.Where(o => !o.Ok), o => Assert.True(o.Error is IHasAppError, $"raw exception escaped: {o.Error}"));
            Assert.Single(outcomes, o => o.Ok);
            Assert.Equal(StaffErrors.UnitNotAvailable.Code, outcomes.Single(o => !o.Ok).ErrorCode);
            Assert.Equal(1L, await SvcSeed.ScalarAsync<long>(_fx,
                "SELECT count(*) FROM core.unit_allocations WHERE storage_unit_id = $1 AND status = 'active'", target));
        }
    }

    // ---------------------------------------------------------------- rental transfer -----------
    private sealed record Rented(long CustomerId, long AgreementId, long FromUnitId, long AllocationId);

    /// <summary>
    /// Committed: converted reservation + ACTIVE agreement (started 5 days ago, 6 months) + occupied unit with an
    /// active 'rental' allocation, at the site's facility/unit type/rate (so a same-tier transfer costs 0).
    /// </summary>
    private async Task<Rented> RentedAsync(Site site)
    {
        await using var tx = await PgTx.BeginAsync(_fx.DataSource);
        var w = new PgWorld(tx);
        var customer = await w.CustomerAsync();
        var start = SvcSeed.VnToday.AddDays(-5);
        var end = start.AddMonths(6);
        var rsv = await w.ReservationAsync(customer, site.FacilityId, site.UnitTypeId, site.RateId, start, end, status: "converted");

        // one shared policy version for the whole collection (policy versions of one type may not overlap: SS004)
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
        // unlisted so a transfer that frees this unit can never make it a candidate for a concurrent transfer (race flake)
        var unit = await w.UnitAsync(site.FacilityId, site.UnitTypeId, status: "occupied", listed: false);
        var alloc = await w.AllocationAsync(unit, null, ag, "rental", start, end);
        await tx.CommitAsync();
        return new Rented(customer, ag, unit, alloc);
    }

    private static CreateTransferRequest SameTier(Site site)
        => new(site.UnitTypeId, site.FacilityId, SvcSeed.VnToday, SvcSeed.VnToday, "pg integration test");

    [Fact]
    public async Task Rental_RequestUnitTransfer_SkipLockedPath_SameTierTransferCompletes()
    {
        var site = await SvcSeed.SiteAsync(_fx, units: 1);
        var rented = await RentedAsync(site);
        var target = site.UnitIds[0];

        UnitTransferRequestDto dto;
        await using (var s = Svc.Rental(_fx))
        {
            dto = await s.Service.RequestUnitTransferAsync(rented.CustomerId, rented.AgreementId, SameTier(site));
        }

        Assert.Equal("completed", dto.Status);
        Assert.Equal(0m, dto.TotalPaidAmount);
        Assert.Equal(target, await SvcSeed.ScalarAsync<long>(_fx, "SELECT to_unit_id FROM core.unit_transfer_requests WHERE id = $1", dto.Id));
        Assert.Equal("released", await SvcSeed.ScalarAsync<string>(_fx, "SELECT status FROM core.unit_allocations WHERE id = $1", rented.AllocationId));
        Assert.Equal(target, await SvcSeed.ScalarAsync<long>(_fx,
            "SELECT storage_unit_id FROM core.unit_allocations WHERE agreement_id = $1 AND status = 'active'", rented.AgreementId));
        Assert.Equal("occupied", await UnitStatusAsync(target));
        Assert.Equal("available", await UnitStatusAsync(rented.FromUnitId));
    }

    [Fact]
    public async Task Rental_TwoConcurrentTransfersToLastUnit_OneWins_OtherTargetUnitUnavailable()
    {
        for (var it = 0; it < 3; it++)
        {
            var site = await SvcSeed.SiteAsync(_fx, units: 1);
            var a = await RentedAsync(site);
            var b = await RentedAsync(site);
            var rented = new[] { a, b };

            var outcomes = await Concurrently.RunAsync(2, async i =>
            {
                await using var s = Svc.Rental(_fx);
                return await s.Service.RequestUnitTransferAsync(rented[i].CustomerId, rented[i].AgreementId, SameTier(site));
            });
            Log($"iteration {it}", outcomes);

            Assert.All(outcomes.Where(o => !o.Ok), o => Assert.True(o.Error is IHasAppError, $"raw exception escaped: {o.Error}"));
            Assert.Single(outcomes, o => o.Ok);
            Assert.Equal(RentalErrors.TargetUnitUnavailable.Code, outcomes.Single(o => !o.Ok).ErrorCode);
            Assert.Equal(1L, await SvcSeed.ScalarAsync<long>(_fx,
                "SELECT count(*) FROM core.unit_allocations WHERE storage_unit_id = $1 AND status = 'active'", site.UnitIds[0]));
        }
    }
}
