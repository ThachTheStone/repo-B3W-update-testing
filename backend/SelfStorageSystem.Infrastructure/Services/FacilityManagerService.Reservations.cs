using Microsoft.EntityFrameworkCore;
using SelfStorageSystem.Contracts.Common;
using SelfStorageSystem.Contracts.Manager;
using SelfStorageSystem.Domain.Constants;
using SelfStorageSystem.Domain.Entities;

namespace SelfStorageSystem.Infrastructure.Services;

public partial class FacilityManagerService
{
    // ==========================================
    // Issue #62: Danh sách đơn đặt kho (reservation) cho Facility Manager
    // FM phải thấy đơn ngay khi khách tạo, kể cả khi khách chưa thanh toán
    // (RentalAgreement chỉ được tạo sau khi thanh toán được xác nhận).
    // ==========================================

    public async Task<PagedResult<ManagerReservationSummaryDto>> GetReservationsAsync(
        long facilityId,
        string? status,
        DateOnly? from,
        DateOnly? to,
        string? search,
        int pageNumber,
        int pageSize,
        long currentUserId,
        bool isSystemAdmin,
        CancellationToken cancellationToken = default)
    {
        await EnsureFacilityAccessAsync(facilityId, currentUserId, isSystemAdmin, cancellationToken);

        pageNumber = pageNumber < 1 ? AdminConstants.DefaultPageNumber : pageNumber;
        pageSize = pageSize < 1
            ? AdminConstants.DefaultPageSize
            : Math.Min(pageSize, AdminConstants.MaxPageSize);

        var query = _dbContext.Reservations
            .AsNoTracking()
            .Where(r => r.FacilityId == facilityId);

        var normalizedStatus = string.IsNullOrWhiteSpace(status)
            ? ManagerReservationStatusFilter.All
            : status.Trim().ToLowerInvariant();

        if (normalizedStatus == ManagerReservationStatusFilter.AwaitingPayment)
        {
            query = query.Where(r =>
                r.Status == ReservationStatusConstants.Pending ||
                r.Status == ReservationStatusConstants.AwaitingDeposit);
        }
        else if (normalizedStatus == ManagerReservationStatusFilter.Upcoming)
        {
            var today = DateOnly.FromDateTime(DateTime.UtcNow.AddHours(7));
            query = query.Where(r => r.Status == ReservationStatusConstants.Confirmed && r.StartDate >= today);
        }
        else if (normalizedStatus != ManagerReservationStatusFilter.All)
        {
            var statuses = normalizedStatus
                .Split(',', StringSplitOptions.RemoveEmptyEntries | StringSplitOptions.TrimEntries)
                .ToList();
            query = query.Where(r => statuses.Contains(r.Status.ToLower()));
        }

        if (from.HasValue)
            query = query.Where(r => r.StartDate >= from.Value);

        if (to.HasValue)
            query = query.Where(r => r.StartDate <= to.Value);

        if (!string.IsNullOrWhiteSpace(search))
        {
            var term = search.Trim().ToLowerInvariant();
            query = query.Where(r =>
                r.ReservationCode.ToLower().Contains(term) ||
                r.Customer.FullName.ToLower().Contains(term) ||
                (r.Customer.User != null && r.Customer.User.PhoneNumber != null && r.Customer.User.PhoneNumber.Contains(term)) ||
                (r.Customer.User != null && r.Customer.User.Email.ToLower().Contains(term)) ||
                (r.UnitAllocation != null && r.UnitAllocation.StorageUnit.UnitCode.ToLower().Contains(term)));
        }

        var totalCount = await query.CountAsync(cancellationToken);

        var rows = await query
            .Include(r => r.Customer).ThenInclude(c => c.User)
            .Include(r => r.UnitType)
            .Include(r => r.AssignedStaff)
            .Include(r => r.UnitAllocation).ThenInclude(a => a!.StorageUnit)
            .Include(r => r.Invoices)
            .Include(r => r.RentalAgreement)
            .OrderByDescending(r => r.CreatedAt)
            .ThenByDescending(r => r.Id)
            .Skip((pageNumber - 1) * pageSize)
            .Take(pageSize)
            .ToListAsync(cancellationToken);

        var items = rows.Select(MapReservationSummary).ToList();
        return new PagedResult<ManagerReservationSummaryDto>(items, totalCount, pageNumber, pageSize);
    }

    private static ManagerReservationSummaryDto MapReservationSummary(Reservation r)
    {
        var invoices = r.Invoices
            .Where(i => !string.Equals(i.Status, InvoiceStatusConstants.Voided, StringComparison.OrdinalIgnoreCase))
            .ToList();
        var invoiced = invoices.Sum(i => i.TotalAmount);
        var paid = invoices.Sum(i => i.PaidAmount);

        return new ManagerReservationSummaryDto
        {
            Id = r.Id,
            ReservationCode = r.ReservationCode,
            CustomerId = r.CustomerId,
            CustomerName = r.Customer?.FullName ?? string.Empty,
            CustomerPhone = r.Customer?.User?.PhoneNumber,
            CustomerEmail = r.Customer?.User?.Email,
            FacilityId = r.FacilityId,
            UnitTypeId = r.UnitTypeId,
            UnitTypeName = r.UnitType?.Name ?? string.Empty,
            AssignedUnitId = r.UnitAllocation?.StorageUnitId,
            AssignedUnitCode = r.UnitAllocation?.StorageUnit?.UnitCode,
            StartDate = r.StartDate,
            EndDate = r.EndDate,
            Status = r.Status,
            PaymentStatus = ResolveReservationPaymentStatus(invoices.Count, invoiced, paid),
            QuotedTotal = r.QuotedTotal,
            DepositSnapshot = r.DepositSnapshot,
            InvoicedAmount = invoiced,
            PaidAmount = paid,
            HoldUntil = r.HoldUntil,
            CreatedAt = r.CreatedAt,
            ConfirmedAt = r.ConfirmedAt,
            CancelledAt = r.CancelledAt,
            AgreementId = r.RentalAgreement?.Id,
            AgreementNo = r.RentalAgreement?.AgreementNo,
            AssignedStaffId = r.AssignedStaffId,
            AssignedStaffName = r.AssignedStaff?.FullName
        };
    }

    private static string ResolveReservationPaymentStatus(int invoiceCount, decimal invoiced, decimal paid)
    {
        if (invoiceCount == 0)
            return ManagerReservationPaymentStatus.NoInvoice;
        if (invoiced > 0 && paid >= invoiced)
            return ManagerReservationPaymentStatus.Paid;
        if (paid > 0)
            return ManagerReservationPaymentStatus.PartiallyPaid;
        return ManagerReservationPaymentStatus.Unpaid;
    }
}
