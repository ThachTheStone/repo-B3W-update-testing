using SelfStorageSystem.Infrastructure.Common;
using SelfStorageSystem.Domain.Entities;
using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.DependencyInjection;
using Microsoft.Extensions.Hosting;
using Microsoft.Extensions.Logging;
using Microsoft.Extensions.Options;
using SelfStorageSystem.Application.Settings;
using SelfStorageSystem.Domain.Constants;
using SelfStorageSystem.Infrastructure.Persistence;

namespace SelfStorageSystem.Infrastructure.BackgroundJobs;

/// <summary>Releases unpaid transfer holds and applies the agreed PA3 expiry calculation.</summary>
public sealed class TransferExpiryWorker : BackgroundService
{
    private readonly IServiceScopeFactory _scopeFactory;
    private readonly RentalSettings _rentalSettings;
    private readonly ILogger<TransferExpiryWorker> _logger;

    public TransferExpiryWorker(
        IServiceScopeFactory scopeFactory,
        IOptions<RentalSettings> rentalOptions,
        ILogger<TransferExpiryWorker> logger)
    {
        _scopeFactory = scopeFactory;
        _rentalSettings = rentalOptions.Value ?? new RentalSettings();
        _logger = logger;
    }

    protected override async Task ExecuteAsync(CancellationToken stoppingToken)
    {
        try
        {
            var intervalMinutes = Math.Max(1, _rentalSettings.TransferExpiryCheckIntervalMinutes);
            _logger.LogInformation("TransferExpiryWorker started (Interval: {Interval}m, Unpaid hold: {Hold}m)",
                intervalMinutes, _rentalSettings.TransferUnpaidHoldMinutes);

            while (!stoppingToken.IsCancellationRequested)
            {
                try
                {
                    await SweepAsync(stoppingToken);
                }
                catch (OperationCanceledException) when (stoppingToken.IsCancellationRequested)
                {
                    break;
                }
                catch (Exception ex)
                {
                    _logger.LogError(ex, "Transfer expiry sweep failed: {Message}", ex.Message);
                }

                try
                {
                    await Task.Delay(TimeSpan.FromMinutes(intervalMinutes), stoppingToken);
                }
                catch (OperationCanceledException)
                {
                    break;
                }
            }

            _logger.LogInformation("TransferExpiryWorker stopped.");
        }
        catch (OperationCanceledException)
        {
            _logger.LogInformation("TransferExpiryWorker canceled.");
        }
        catch (Exception ex)
        {
            _logger.LogCritical(ex, "FATAL unhandled exception in TransferExpiryWorker: {Message}", ex.Message);
        }
    }

    private Task SweepAsync(CancellationToken cancellationToken)
        => SweepOnceAsync(cancellationToken, beforeApplyHook: null);

    /// <summary>
    /// Runs one expiry sweep. <paramref name="beforeApplyHook"/> is an optional test seam invoked
    /// after candidate IDs are loaded and before each conditional status transition.
    /// </summary>
    public async Task<(int ExpiredUnpaid, int ExpiredOverdue, int AlertedStalled)> SweepOnceAsync(
        CancellationToken cancellationToken = default,
        Func<long, CancellationToken, Task>? beforeApplyHook = null)
    {
        var now = DateTimeOffset.UtcNow;
        var today = DateOnly.FromDateTime(TimeZoneInfo.ConvertTime(now, TimeZoneHelper.ResolveTimeZone(_rentalSettings.DefaultTimezone)).DateTime);
        var holdCutoff = now.AddMinutes(-Math.Max(1, _rentalSettings.TransferUnpaidHoldMinutes));

        List<(long Id, long? ToUnitId)> unpaidCandidates;
        List<(long Id, long? ToUnitId, decimal DiffRentAmount, decimal DiffDepositAmount)> overdueCandidates;

        using (var readScope = _scopeFactory.CreateScope())
        {
            var readDb = readScope.ServiceProvider.GetRequiredService<SelfStorageDbContext>();

            var unpaidRows = await readDb.UnitTransferRequests
                .AsNoTracking()
                .Where(t => t.Status == TransferRequestStatusConstants.PendingPayment && t.CreatedAt <= holdCutoff)
                .Select(t => new { t.Id, t.ToUnitId })
                .ToListAsync(cancellationToken);
            unpaidCandidates = unpaidRows.Select(x => (x.Id, x.ToUnitId)).ToList();

            var overdueRows = await readDb.UnitTransferRequests
                .AsNoTracking()
                .Where(t => t.Status == TransferRequestStatusConstants.Paid && t.MoveOutDate < today)
                .Select(t => new { t.Id, t.ToUnitId, t.DiffRentAmount, t.DiffDepositAmount })
                .ToListAsync(cancellationToken);
            overdueCandidates = overdueRows.Select(x => (x.Id, x.ToUnitId, x.DiffRentAmount, x.DiffDepositAmount)).ToList();
        }

        int expiredUnpaid = 0;
        foreach (var candidate in unpaidCandidates)
        {
            if (beforeApplyHook != null)
                await beforeApplyHook(candidate.Id, cancellationToken);

            if (await TryExpireUnpaidTransferAsync(candidate.Id, candidate.ToUnitId, holdCutoff, now, cancellationToken))
                expiredUnpaid++;
        }

        int expiredOverdue = 0;
        foreach (var candidate in overdueCandidates)
        {
            if (beforeApplyHook != null)
                await beforeApplyHook(candidate.Id, cancellationToken);

            if (await TryExpireOverdueTransferAsync(candidate.Id, candidate.ToUnitId, candidate.DiffRentAmount, candidate.DiffDepositAmount, today, now, cancellationToken))
                expiredOverdue++;
        }

        // 3. Stalled in-transit transfers past 48h after MoveOutDate (warn destination facility manager)
        int alertedCount = 0;
        using (var alertScope = _scopeFactory.CreateScope())
        {
            var db = alertScope.ServiceProvider.GetRequiredService<SelfStorageDbContext>();
            var inTransitCutoff = today.AddDays(-2);
            var stalledTransfers = await db.UnitTransferRequests
                .AsNoTracking()
                .Include(t => t.ToUnit)
                .Include(t => t.Agreement)
                .Where(t => t.Status == TransferRequestStatusConstants.MovedOutInTransit && t.MoveOutDate <= inTransitCutoff)
                .ToListAsync(cancellationToken);

            foreach (var transfer in stalledTransfers)
            {
                var destinationFacilityId = transfer.RequestedFacilityId > 0 ? transfer.RequestedFacilityId : (transfer.ToUnit?.FacilityId ?? transfer.Agreement?.FacilityId ?? 0L);
                var alertKey = $"[ALERT-TRANSIT-STALLED-{transfer.Id}]";
                var alreadyAlerted = await db.SupportTickets.AnyAsync(st => st.Subject.Contains(alertKey), cancellationToken);

                if (!alreadyAlerted && destinationFacilityId > 0)
                {
                    var customerId = transfer.Agreement?.CustomerId ?? 0;
                    if (customerId > 0)
                    {
                        db.SupportTickets.Add(new SupportTicket
                        {
                            TicketNo = TicketConstants.GenerateTicketNo(),
                            CustomerId = customerId,
                            FacilityId = destinationFacilityId,
                            AgreementId = transfer.AgreementId,
                            StorageUnitId = transfer.ToUnitId,
                            Category = TicketCategoryConstants.Other,
                            Priority = TicketPriorityConstants.Urgent,
                            Subject = $"[INTERNAL] {alertKey} Cảnh báo chuyển kho quá hạn check-in",
                            Description = $"Yêu cầu chuyển kho #{transfer.Id} (Kho đích: {transfer.ToUnit?.UnitCode}) đã trả kho cũ từ ngày {transfer.MoveOutDate:yyyy-MM-dd} (quá 48h) nhưng khách hàng chưa đến check-in nhận kho mới. Quản lý cơ sở cần kiểm tra liên hệ khách hàng hoặc giải phóng kho đích.",
                            Status = TicketStatusConstants.Open,
                            CreatedAt = now,
                            UpdatedAt = now
                        });
                        alertedCount++;
                    }
                }
            }

            if (alertedCount > 0)
                await db.SaveChangesAsync(cancellationToken);
        }

        if (expiredUnpaid + expiredOverdue + alertedCount > 0)
        {
            _logger.LogInformation("Expired {UnpaidCount} unpaid, {OverdueCount} overdue, and alerted {AlertedCount} stalled in-transit transfer requests.",
                expiredUnpaid, expiredOverdue, alertedCount);
        }

        return (expiredUnpaid, expiredOverdue, alertedCount);
    }

    private async Task<bool> TryExpireUnpaidTransferAsync(
        long transferId,
        long? toUnitId,
        DateTimeOffset holdCutoff,
        DateTimeOffset now,
        CancellationToken cancellationToken)
    {
        using var scope = _scopeFactory.CreateScope();
        var db = scope.ServiceProvider.GetRequiredService<SelfStorageDbContext>();
        var billingPeriod = $"{TransferConstants.BillingPeriodPrefix}{transferId}";

        if (db.Database.IsSqlServer())
        {
            await using var tx = await db.Database.BeginTransactionAsync(cancellationToken);
            try
            {
                // Atomic conditional update: only cancel if still PendingPayment and invoice is not Paid.
                var affected = await db.UnitTransferRequests
                    .Where(t => t.Id == transferId
                        && t.Status == TransferRequestStatusConstants.PendingPayment
                        && t.CreatedAt <= holdCutoff
                        && !db.Invoices.Any(i => i.BillingPeriod == billingPeriod && i.Status == InvoiceStatusConstants.Paid))
                    .ExecuteUpdateAsync(s => s
                        .SetProperty(t => t.Status, TransferRequestStatusConstants.Cancelled),
                        cancellationToken);

                if (affected == 0)
                {
                    await tx.RollbackAsync(cancellationToken);
                    return false;
                }

                await db.Invoices
                    .Where(i => i.BillingPeriod == billingPeriod
                        && i.Status != InvoiceStatusConstants.Paid
                        && i.Status != InvoiceStatusConstants.Voided)
                    .ExecuteUpdateAsync(s => s
                        .SetProperty(i => i.Status, InvoiceStatusConstants.Voided)
                        .SetProperty(i => i.VoidedAt, now)
                        .SetProperty(i => i.UpdatedAt, now),
                        cancellationToken);

                if (toUnitId.HasValue)
                    await ReleaseDestinationUnitIfSafeSqlAsync(db, toUnitId.Value, transferId, now, cancellationToken);

                await tx.CommitAsync(cancellationToken);
                return true;
            }
            catch
            {
                await tx.RollbackAsync(cancellationToken);
                throw;
            }
        }

        // Non-SQL-Server fallback (EF InMemory in unit tests): re-read fresh state in an isolated scope.
        var transfer = await db.UnitTransferRequests
            .Include(t => t.ToUnit)
            .FirstOrDefaultAsync(t => t.Id == transferId, cancellationToken);

        if (transfer == null
            || transfer.Status != TransferRequestStatusConstants.PendingPayment
            || transfer.CreatedAt > holdCutoff)
        {
            return false;
        }

        var invoicePaid = await db.Invoices
            .AsNoTracking()
            .AnyAsync(i => i.BillingPeriod == billingPeriod && i.Status == InvoiceStatusConstants.Paid, cancellationToken);
        if (invoicePaid)
            return false;

        transfer.Status = TransferRequestStatusConstants.Cancelled;

        var invoice = await db.Invoices
            .FirstOrDefaultAsync(i => i.BillingPeriod == billingPeriod && i.Status != InvoiceStatusConstants.Paid, cancellationToken);
        if (invoice != null)
        {
            invoice.Status = InvoiceStatusConstants.Voided;
            invoice.VoidedAt = now;
            invoice.UpdatedAt = now;
        }

        if (transfer.ToUnit != null
            && transfer.ToUnit.PhysicalStatus == StorageUnitStatusConstants.Reserved
            && await CanReleaseDestinationUnitAsync(db, transfer.ToUnit.Id, transferId, now, cancellationToken))
        {
            transfer.ToUnit.PhysicalStatus = StorageUnitStatusConstants.Available;
            transfer.ToUnit.UpdatedAt = now;
        }

        await db.SaveChangesAsync(cancellationToken);
        return true;
    }

    private async Task<bool> TryExpireOverdueTransferAsync(
        long transferId,
        long? toUnitId,
        decimal diffRentAmount,
        decimal diffDepositAmount,
        DateOnly today,
        DateTimeOffset now,
        CancellationToken cancellationToken)
    {
        using var scope = _scopeFactory.CreateScope();
        var db = scope.ServiceProvider.GetRequiredService<SelfStorageDbContext>();

        var penaltyAmount = decimal.Round(diffRentAmount * _rentalSettings.TransferOverduePenaltyRate, 0, MidpointRounding.AwayFromZero);
        var creditAmount = (diffRentAmount - penaltyAmount) + diffDepositAmount;

        if (db.Database.IsSqlServer())
        {
            await using var tx = await db.Database.BeginTransactionAsync(cancellationToken);
            try
            {
                // Atomic conditional update: only expire if still Paid and past MoveOutDate.
                var affected = await db.UnitTransferRequests
                    .Where(t => t.Id == transferId
                        && t.Status == TransferRequestStatusConstants.Paid
                        && t.MoveOutDate < today)
                    .ExecuteUpdateAsync(s => s
                        .SetProperty(t => t.Status, TransferRequestStatusConstants.CancelledOverdueMoveOut)
                        .SetProperty(t => t.PenaltyAmount, penaltyAmount)
                        .SetProperty(t => t.CreditAmount, creditAmount),
                        cancellationToken);

                if (affected == 0)
                {
                    await tx.RollbackAsync(cancellationToken);
                    return false;
                }

                if (toUnitId.HasValue)
                    await ReleaseDestinationUnitIfSafeSqlAsync(db, toUnitId.Value, transferId, now, cancellationToken);

                await tx.CommitAsync(cancellationToken);
                return true;
            }
            catch
            {
                await tx.RollbackAsync(cancellationToken);
                throw;
            }
        }

        var transfer = await db.UnitTransferRequests
            .Include(t => t.ToUnit)
            .FirstOrDefaultAsync(t => t.Id == transferId, cancellationToken);

        if (transfer == null
            || transfer.Status != TransferRequestStatusConstants.Paid
            || transfer.MoveOutDate >= today)
        {
            return false;
        }

        transfer.Status = TransferRequestStatusConstants.CancelledOverdueMoveOut;
        transfer.PenaltyAmount = penaltyAmount;
        transfer.CreditAmount = creditAmount;

        if (transfer.ToUnit != null
            && transfer.ToUnit.PhysicalStatus == StorageUnitStatusConstants.Reserved
            && await CanReleaseDestinationUnitAsync(db, transfer.ToUnit.Id, transferId, now, cancellationToken))
        {
            transfer.ToUnit.PhysicalStatus = StorageUnitStatusConstants.Available;
            transfer.ToUnit.UpdatedAt = now;
        }

        await db.SaveChangesAsync(cancellationToken);
        return true;
    }

    private static async Task ReleaseDestinationUnitIfSafeSqlAsync(
        SelfStorageDbContext db,
        long unitId,
        long excludingTransferId,
        DateTimeOffset now,
        CancellationToken cancellationToken)
    {
        if (!await CanReleaseDestinationUnitAsync(db, unitId, excludingTransferId, now, cancellationToken))
            return;

        await db.StorageUnits
            .Where(u => u.Id == unitId && u.PhysicalStatus == StorageUnitStatusConstants.Reserved)
            .ExecuteUpdateAsync(s => s
                .SetProperty(u => u.PhysicalStatus, StorageUnitStatusConstants.Available)
                .SetProperty(u => u.UpdatedAt, now),
                cancellationToken);
    }

    private static async Task<bool> CanReleaseDestinationUnitAsync(
        SelfStorageDbContext db,
        long unitId,
        long excludingTransferId,
        DateTimeOffset now,
        CancellationToken cancellationToken)
    {
        var hasOtherActiveTransfer = await db.UnitTransferRequests
            .AsNoTracking()
            .AnyAsync(t => t.Id != excludingTransferId
                && t.ToUnitId == unitId
                && (t.Status == TransferRequestStatusConstants.PendingPayment
                    || t.Status == TransferRequestStatusConstants.Paid
                    || t.Status == TransferRequestStatusConstants.MovedOutInTransit),
                cancellationToken);
        if (hasOtherActiveTransfer)
            return false;

        var hasOtherActiveAllocation = await db.UnitAllocations
            .AsNoTracking()
            .AnyAsync(ua => ua.StorageUnitId == unitId
                && ua.Status == AllocationStatusConstants.Active
                && (ua.AgreementId != null
                    || (ua.Reservation != null
                        && (ua.Reservation.Status == ReservationStatusConstants.Confirmed
                            || ua.Reservation.Status == ReservationStatusConstants.Converted
                            || ((ua.Reservation.Status == ReservationStatusConstants.Pending
                                || ua.Reservation.Status == ReservationStatusConstants.AwaitingDeposit)
                                && ua.Reservation.HoldUntil > now)))),
                cancellationToken);
        if (hasOtherActiveAllocation)
            return false;

        var hasOpenMaintenance = await db.MaintenanceWorkOrders
            .AsNoTracking()
            .AnyAsync(m => m.StorageUnitId == unitId
                && m.Status != "completed"
                && m.Status != "cancelled",
                cancellationToken);

        return !hasOpenMaintenance;
    }
}
