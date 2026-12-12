using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.Logging;
using Microsoft.Extensions.Options;
using SelfStorageSystem.Application.Interfaces;
using SelfStorageSystem.Application.Settings;
using SelfStorageSystem.Domain.Constants;
using SelfStorageSystem.Domain.Entities;
using SelfStorageSystem.Infrastructure.Persistence;

namespace SelfStorageSystem.Infrastructure.Services;

public sealed class ReservationHoldExpiryService(
    SelfStorageDbContext dbContext,
    IOptions<ReservationSettings>? reservationOptions = null,
    ILogger<ReservationHoldExpiryService>? logger = null) : IReservationHoldExpiryService
{
    private readonly ReservationSettings _settings = reservationOptions?.Value ?? new ReservationSettings();

    public Task<int> ReleaseExpiredHoldsAsync(bool respectGracePeriod = true, CancellationToken cancellationToken = default)
        => ReleaseExpiredHoldsAsync(respectGracePeriod, beforeApplyHook: null, cancellationToken);

    /// <summary>
    /// Releases expired reservation holds atomically per reservation.
    /// <paramref name="beforeApplyHook"/> is an optional test seam invoked after candidate IDs are
    /// loaded and before each conditional status transition.
    /// </summary>
    public async Task<int> ReleaseExpiredHoldsAsync(
        bool respectGracePeriod,
        Func<long, CancellationToken, Task>? beforeApplyHook,
        CancellationToken cancellationToken = default)
    {
        var now = DateTimeOffset.UtcNow;
        var cutoff = respectGracePeriod
            ? now.AddMinutes(-Math.Max(0, _settings.HoldGracePeriodMinutes))
            : now;

        var candidateIds = await dbContext.Reservations
            .AsNoTracking()
            .Where(r => (r.Status == ReservationStatusConstants.Pending || r.Status == ReservationStatusConstants.AwaitingDeposit)
                     && r.HoldUntil < cutoff)
            .OrderBy(r => r.HoldUntil)
            .Take(50)
            .Select(r => r.Id)
            .ToListAsync(cancellationToken);

        if (candidateIds.Count == 0)
            return 0;

        var releasedCount = 0;

        foreach (var reservationId in candidateIds)
        {
            if (beforeApplyHook != null)
                await beforeApplyHook(reservationId, cancellationToken);

            var released = dbContext.Database.IsSqlServer()
                ? await TryReleaseSingleSqlAsync(reservationId, cutoff, now, cancellationToken)
                : await TryReleaseSingleInMemoryAsync(reservationId, cutoff, now, cancellationToken);

            if (released)
                releasedCount++;
        }

        if (releasedCount > 0)
            logger?.LogInformation("Released {Count} expired reservation holds.", releasedCount);

        return releasedCount;
    }

    private async Task<bool> TryReleaseSingleSqlAsync(
        long reservationId,
        DateTimeOffset cutoff,
        DateTimeOffset now,
        CancellationToken cancellationToken)
    {
        await using var transaction = await dbContext.Database.BeginTransactionAsync(cancellationToken);
        try
        {
            // Atomic conditional update: SQL Server acquires an X-lock on the row and only updates
            // if the reservation is still Pending/AwaitingDeposit and expired at write time.
            var affected = await dbContext.Reservations
                .Where(r => r.Id == reservationId
                    && (r.Status == ReservationStatusConstants.Pending || r.Status == ReservationStatusConstants.AwaitingDeposit)
                    && r.HoldUntil < cutoff)
                .ExecuteUpdateAsync(s => s
                    .SetProperty(r => r.Status, ReservationStatusConstants.Expired)
                    .SetProperty(r => r.UpdatedAt, now),
                    cancellationToken);

            if (affected == 0)
            {
                await transaction.RollbackAsync(cancellationToken);
                return false;
            }

            var reservationInfo = await dbContext.Reservations
                .AsNoTracking()
                .Where(r => r.Id == reservationId)
                .Select(r => new
                {
                    r.ReservationCode,
                    AllocationId = r.UnitAllocation != null ? (long?)r.UnitAllocation.Id : null,
                    UnitId = r.UnitAllocation != null ? (long?)r.UnitAllocation.StorageUnitId : null,
                    UnitStatus = r.UnitAllocation != null && r.UnitAllocation.StorageUnit != null
                        ? r.UnitAllocation.StorageUnit.PhysicalStatus
                        : null
                })
                .FirstOrDefaultAsync(cancellationToken);

            if (reservationInfo?.AllocationId is long allocId)
            {
                await dbContext.UnitAllocations
                    .Where(ua => ua.Id == allocId && ua.Status == AllocationStatusConstants.Active)
                    .ExecuteUpdateAsync(s => s
                        .SetProperty(ua => ua.Status, AllocationStatusConstants.Released)
                        .SetProperty(ua => ua.EndedAt, now),
                        cancellationToken);

                if (reservationInfo.UnitId is long unitId
                    && reservationInfo.UnitStatus == StorageUnitStatusConstants.Reserved)
                {
                    var canReleaseUnit = await CanReleaseUnitAsync(unitId, allocId, now, cancellationToken);
                    if (canReleaseUnit)
                    {
                        var unitUpdated = await dbContext.StorageUnits
                            .Where(u => u.Id == unitId && u.PhysicalStatus == StorageUnitStatusConstants.Reserved)
                            .ExecuteUpdateAsync(s => s
                                .SetProperty(u => u.PhysicalStatus, StorageUnitStatusConstants.Available)
                                .SetProperty(u => u.UpdatedAt, now),
                                cancellationToken);

                        if (unitUpdated > 0)
                        {
                            dbContext.UnitStatusHistories.Add(new UnitStatusHistory
                            {
                                StorageUnitId = unitId,
                                OldStatus = StorageUnitStatusConstants.Reserved,
                                NewStatus = StorageUnitStatusConstants.Available,
                                Reason = $"Reservation hold expired ({reservationInfo.ReservationCode}).",
                                ChangedAt = now
                            });
                            await dbContext.SaveChangesAsync(cancellationToken);
                        }
                    }
                }
            }

            await dbContext.Invoices
                .Where(i => i.ReservationId == reservationId
                    && (i.Status == InvoiceStatusConstants.Open || i.Status == InvoiceStatusConstants.Draft)
                    && i.PaidAmount == 0)
                .ExecuteUpdateAsync(s => s
                    .SetProperty(i => i.Status, InvoiceStatusConstants.Voided)
                    .SetProperty(i => i.VoidedAt, now)
                    .SetProperty(i => i.UpdatedAt, now),
                    cancellationToken);

            await dbContext.PromotionRedemptions
                .Where(p => p.ReservationId == reservationId
                    && p.Status == PromotionRedemptionStatusConstants.Reserved)
                .ExecuteUpdateAsync(s => s
                    .SetProperty(p => p.Status, PromotionRedemptionStatusConstants.Released),
                    cancellationToken);

            await transaction.CommitAsync(cancellationToken);
            return true;
        }
        catch (Exception ex)
        {
            await transaction.RollbackAsync(cancellationToken);
            logger?.LogError(ex, "Error releasing expired reservation {ReservationId}: {Message}", reservationId, ex.Message);
            throw;
        }
    }

    private async Task<bool> TryReleaseSingleInMemoryAsync(
        long reservationId,
        DateTimeOffset cutoff,
        DateTimeOffset now,
        CancellationToken cancellationToken)
    {
        var latest = await dbContext.Reservations
            .AsNoTracking()
            .Where(x => x.Id == reservationId)
            .Select(x => new { x.Status, x.HoldUntil })
            .FirstOrDefaultAsync(cancellationToken);

        if (latest == null
            || (latest.Status != ReservationStatusConstants.Pending && latest.Status != ReservationStatusConstants.AwaitingDeposit)
            || latest.HoldUntil >= cutoff)
        {
            return false;
        }

        var r = await dbContext.Reservations
            .Include(x => x.UnitAllocation)
                .ThenInclude(ua => ua!.StorageUnit)
            .Include(x => x.Invoices)
            .Include(x => x.PromotionRedemptions)
            .FirstOrDefaultAsync(x => x.Id == reservationId, cancellationToken);

        if (r == null)
            return false;

        await dbContext.Entry(r).ReloadAsync(cancellationToken);
        if ((r.Status != ReservationStatusConstants.Pending && r.Status != ReservationStatusConstants.AwaitingDeposit)
            || r.HoldUntil >= cutoff)
        {
            return false;
        }

        r.Status = ReservationStatusConstants.Expired;
        r.UpdatedAt = now;

        if (r.UnitAllocation != null)
        {
            r.UnitAllocation.Status = AllocationStatusConstants.Released;
            r.UnitAllocation.EndedAt = now;

            if (r.UnitAllocation.StorageUnit != null &&
                r.UnitAllocation.StorageUnit.PhysicalStatus == StorageUnitStatusConstants.Reserved)
            {
                var unitId = r.UnitAllocation.StorageUnit.Id;
                var allocId = r.UnitAllocation.Id;
                if (await CanReleaseUnitAsync(unitId, allocId, now, cancellationToken))
                {
                    var oldStatus = r.UnitAllocation.StorageUnit.PhysicalStatus;
                    r.UnitAllocation.StorageUnit.PhysicalStatus = StorageUnitStatusConstants.Available;
                    r.UnitAllocation.StorageUnit.UpdatedAt = now;

                    dbContext.UnitStatusHistories.Add(new UnitStatusHistory
                    {
                        StorageUnitId = unitId,
                        OldStatus = oldStatus,
                        NewStatus = StorageUnitStatusConstants.Available,
                        Reason = $"Reservation hold expired ({r.ReservationCode}).",
                        ChangedAt = now
                    });
                }
            }
        }

        foreach (var inv in r.Invoices.Where(i =>
            (i.Status == InvoiceStatusConstants.Open || i.Status == InvoiceStatusConstants.Draft) &&
            i.PaidAmount == 0))
        {
            inv.Status = InvoiceStatusConstants.Voided;
            inv.VoidedAt = now;
            inv.UpdatedAt = now;
        }

        foreach (var red in r.PromotionRedemptions.Where(p => p.Status == PromotionRedemptionStatusConstants.Reserved))
        {
            red.Status = PromotionRedemptionStatusConstants.Released;
        }

        await dbContext.SaveChangesAsync(cancellationToken);
        return true;
    }

    private async Task<bool> CanReleaseUnitAsync(long unitId, long excludingAllocationId, DateTimeOffset now, CancellationToken cancellationToken)
    {
        var hasOtherActiveAllocation = await dbContext.UnitAllocations
            .AsNoTracking()
            .AnyAsync(ua => ua.StorageUnitId == unitId &&
                            ua.Id != excludingAllocationId &&
                            ua.Status == AllocationStatusConstants.Active &&
                            (ua.AgreementId != null ||
                             (ua.Reservation != null &&
                              (ua.Reservation.Status == ReservationStatusConstants.Confirmed ||
                               ua.Reservation.Status == ReservationStatusConstants.Converted ||
                               ((ua.Reservation.Status == ReservationStatusConstants.Pending ||
                                 ua.Reservation.Status == ReservationStatusConstants.AwaitingDeposit) &&
                                ua.Reservation.HoldUntil > now)))),
                cancellationToken);

        if (hasOtherActiveAllocation)
            return false;

        var hasOpenMaintenance = await dbContext.MaintenanceWorkOrders
            .AsNoTracking()
            .AnyAsync(m => m.StorageUnitId == unitId &&
                           m.Status != "completed" &&
                           m.Status != "cancelled",
                cancellationToken);

        return !hasOpenMaintenance;
    }
}
