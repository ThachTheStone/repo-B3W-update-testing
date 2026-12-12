namespace SelfStorageSystem.Contracts.Manager;

/// <summary>
/// Issue #62: one reservation row in the Facility Manager "Đơn đặt kho" list.
/// Covers reservations before payment (pending / awaiting_deposit) as well as after.
/// </summary>
public class ManagerReservationSummaryDto
{
    public long Id { get; set; }
    public string ReservationCode { get; set; } = string.Empty;

    public long CustomerId { get; set; }
    public string CustomerName { get; set; } = string.Empty;
    public string? CustomerPhone { get; set; }
    public string? CustomerEmail { get; set; }

    public long FacilityId { get; set; }
    public long UnitTypeId { get; set; }
    public string UnitTypeName { get; set; } = string.Empty;
    public long? AssignedUnitId { get; set; }
    public string? AssignedUnitCode { get; set; }

    public DateOnly StartDate { get; set; }
    public DateOnly EndDate { get; set; }

    /// <summary>Reservation status (pending, awaiting_deposit, confirmed, checked_in, converted, ...).</summary>
    public string Status { get; set; } = string.Empty;

    /// <summary>Derived from the reservation invoices: no_invoice | unpaid | partially_paid | paid.</summary>
    public string PaymentStatus { get; set; } = string.Empty;
    public decimal QuotedTotal { get; set; }
    public decimal DepositSnapshot { get; set; }
    public decimal InvoicedAmount { get; set; }
    public decimal PaidAmount { get; set; }

    public DateTimeOffset HoldUntil { get; set; }
    public DateTimeOffset CreatedAt { get; set; }
    public DateTimeOffset? ConfirmedAt { get; set; }
    public DateTimeOffset? CancelledAt { get; set; }

    public long? AgreementId { get; set; }
    public string? AgreementNo { get; set; }

    public long? AssignedStaffId { get; set; }
    public string? AssignedStaffName { get; set; }
}

public static class ManagerReservationPaymentStatus
{
    public const string NoInvoice = "no_invoice";
    public const string Unpaid = "unpaid";
    public const string PartiallyPaid = "partially_paid";
    public const string Paid = "paid";
}

/// <summary>Status filter aliases accepted by GET /api/manager/facilities/{id}/reservations.</summary>
public static class ManagerReservationStatusFilter
{
    /// <summary>pending + awaiting_deposit (khách chưa thanh toán xong).</summary>
    public const string AwaitingPayment = "awaiting_payment";

    /// <summary>confirmed and StartDate &gt;= today (sắp nhận kho).</summary>
    public const string Upcoming = "upcoming";

    public const string All = "all";
}
