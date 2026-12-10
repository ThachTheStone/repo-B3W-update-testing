using SelfStorageSystem.Application.Settings;
using SelfStorageSystem.Domain.Constants;
using SelfStorageSystem.Domain.Entities;

namespace SelfStorageSystem.Infrastructure.Common;

/// <summary>
/// Shared percentage-based refund policy calculations for:
/// Flow 1 (reservation cancellation), Flow 3A (early move-out), and Flow 3B (unit transfer).
/// </summary>
public static class RefundPolicyCalculator
{
    public static (decimal Percent, int DaysBeforeStart) CalculateCancellationRefundPercent(
        DateOnly startDate,
        DateOnly today,
        RentalSettings settings)
    {
        var daysBeforeStart = startDate.DayNumber - today.DayNumber;
        if (daysBeforeStart >= settings.CancelFullRefundMinDays)
            return (100m, daysBeforeStart);
        if (daysBeforeStart >= settings.CancelPartialRefundMinDays)
            return (settings.CancelPartialRefundPercent, daysBeforeStart);
        return (settings.CancelSameDayRefundPercent, daysBeforeStart);
    }

    public static decimal ComputePaidRentTotal(IEnumerable<Invoice> invoices, decimal depositSnapshot)
    {
        var totalPaid = invoices
            .Where(i => i.Status is InvoiceStatusConstants.Paid or InvoiceStatusConstants.PartiallyPaid
                        && (i.InvoiceNo == null || !i.InvoiceNo.StartsWith("INV-PEN-")))
            .Sum(i => i.PaidAmount);
        return Math.Max(0m, totalPaid - Math.Max(0m, depositSnapshot));
    }

    public static (decimal RefundAmount, decimal RefundPercent, int EarlyDays) CalculateEarlyMoveOutRentRefund(
        decimal monthlyRateSnapshot,
        decimal paidRentTotal,
        DateOnly endDate,
        DateOnly moveOutDate,
        RentalSettings settings)
    {
        var earlyDays = Math.Max(0, endDate.DayNumber - moveOutDate.DayNumber);
        if (earlyDays <= 0 || monthlyRateSnapshot <= 0m || paidRentTotal <= 0m)
            return (0m, 0m, earlyDays);

        decimal percent;
        if (earlyDays >= settings.EarlyMoveOutHighRefundMinDays)
            percent = settings.EarlyMoveOutHighRefundPercent;
        else if (earlyDays >= settings.EarlyMoveOutMidRefundMinDays)
            percent = settings.EarlyMoveOutMidRefundPercent;
        else
            return (0m, 0m, earlyDays);

        var proratedUnusedRent = Math.Min(
            paidRentTotal,
            decimal.Round(monthlyRateSnapshot * earlyDays / 30m, 0, MidpointRounding.AwayFromZero));
        var refundAmount = decimal.Round(proratedUnusedRent * percent / 100m, 0, MidpointRounding.AwayFromZero);
        return (refundAmount, percent, earlyDays);
    }

    public static (
        decimal DiffRent,
        decimal DiffDeposit,
        decimal CleaningFee,
        decimal TotalDue,
        decimal RefundRent,
        decimal RefundDeposit,
        decimal EstimatedRefund,
        decimal RentRefundPercent,
        decimal DepositRefundPercent,
        bool IsDowngrade)
        CalculateTransferBreakdown(
            decimal currentMonthlyRate,
            decimal currentDepositBalance,
            decimal targetMonthlyRate,
            decimal targetDeposit,
            int remainingDays,
            bool isCrossFacility,
            RentalSettings settings)
    {
        var days = Math.Max(0, remainingDays);
        var diffRent = targetMonthlyRate > currentMonthlyRate
            ? decimal.Round((targetMonthlyRate - currentMonthlyRate) * days / 30m, 0, MidpointRounding.AwayFromZero)
            : 0m;

        var refundRentPercent = targetMonthlyRate < currentMonthlyRate ? settings.TransferDowngradeRentRefundPercent : 0m;
        var refundRent = targetMonthlyRate < currentMonthlyRate
            ? decimal.Round((currentMonthlyRate - targetMonthlyRate) * days / 30m * refundRentPercent / 100m, 0, MidpointRounding.AwayFromZero)
            : 0m;

        var diffDeposit = targetDeposit > currentDepositBalance
            ? targetDeposit - currentDepositBalance
            : 0m;

        var refundDepositPercent = targetDeposit < currentDepositBalance ? settings.TransferDowngradeDepositRefundPercent : 0m;
        var refundDeposit = targetDeposit < currentDepositBalance
            ? decimal.Round((currentDepositBalance - targetDeposit) * refundDepositPercent / 100m, 0, MidpointRounding.AwayFromZero)
            : 0m;

        var cleaningFee = isCrossFacility ? settings.CrossFacilityCleaningFee : 0m;
        var grossPayable = diffRent + diffDeposit + cleaningFee;
        var grossRefund = refundRent + refundDeposit;

        var totalDue = grossPayable >= grossRefund ? grossPayable - grossRefund : 0m;
        var estimatedRefund = grossRefund > grossPayable ? grossRefund - grossPayable : 0m;
        var isDowngrade = targetMonthlyRate < currentMonthlyRate || targetDeposit < currentDepositBalance;

        return (
            diffRent,
            diffDeposit,
            cleaningFee,
            totalDue,
            refundRent,
            refundDeposit,
            estimatedRefund,
            refundRentPercent,
            refundDepositPercent,
            isDowngrade);
    }
}
