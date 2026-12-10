using SelfStorageSystem.Application.Settings;
using SelfStorageSystem.Infrastructure.Common;
using Xunit;

namespace SelfStorageSystem.Tests;

public class RefundPolicyTests
{
    private readonly RentalSettings _settings = new();

    [Theory]
    [InlineData(5, 100)]
    [InlineData(3, 100)]
    [InlineData(2, 50)]
    [InlineData(1, 50)]
    [InlineData(0, 0)]
    [InlineData(-1, 0)]
    public void CancellationRefundPercent_MatchesTieredDaysBeforeStart(int daysBefore, decimal expectedPercent)
    {
        var today = new DateOnly(2026, 12, 10);
        var startDate = today.AddDays(daysBefore);

        var (percent, actualDays) = RefundPolicyCalculator.CalculateCancellationRefundPercent(startDate, today, _settings);

        Assert.Equal(daysBefore, actualDays);
        Assert.Equal(expectedPercent, percent);
    }

    [Theory]
    [InlineData(20, 1_500_000, 1_500_000, 500_000, 50)] // 20/30 * 1.5M = 1M, 50% = 500k
    [InlineData(15, 1_500_000, 1_500_000, 375_000, 50)] // 15/30 * 1.5M = 750k, 50% = 375k
    [InlineData(10, 1_500_000, 1_500_000, 150_000, 30)] // 10/30 * 1.5M = 500k, 30% = 150k
    [InlineData(6, 1_500_000, 1_500_000, 0, 0)]         // < 7 days => 0%
    [InlineData(20, 1_500_000, 0, 0, 50)]               // no paid rent => 0 refund
    public void EarlyMoveOutRentRefund_MatchesTieredPercentAndPaidCap(
        int earlyDays, decimal monthlyRate, decimal paidRent, decimal expectedRefund, decimal expectedPercent)
    {
        var moveOutDate = new DateOnly(2026, 12, 10);
        var endDate = moveOutDate.AddDays(earlyDays);

        var (refund, percent, actualDays) = RefundPolicyCalculator.CalculateEarlyMoveOutRentRefund(
            monthlyRate, paidRent, endDate, moveOutDate, _settings);

        Assert.Equal(earlyDays, actualDays);
        Assert.Equal(expectedRefund, refund);
        if (paidRent > 0)
            Assert.Equal(expectedPercent, percent);
    }

    [Fact]
    public void TransferBreakdown_DowngradeCrossFacility_Refunds70PercentRentDiffAnd100PercentDepositDiffLessCleaningFee()
    {
        // Current: 2,000,000/mo, deposit 2,000,000. Target: 1,000,000/mo, deposit 1,000,000. 15 days left, cross-facility (50,000 cleaning).
        // Rent diff: (2M - 1M) * 15/30 * 70% = 500,000 * 70% = 350,000
        // Deposit diff: (2M - 1M) * 100% = 1,000,000
        // Net refund: 1,350,000 - 50,000 = 1,300,000
        var result = RefundPolicyCalculator.CalculateTransferBreakdown(
            2_000_000m, 2_000_000m,
            1_000_000m, 1_000_000m,
            15, true, _settings);

        Assert.True(result.IsDowngrade);
        Assert.Equal(0m, result.TotalDue);
        Assert.Equal(350_000m, result.RefundRent);
        Assert.Equal(1_000_000m, result.RefundDeposit);
        Assert.Equal(50_000m, result.CleaningFee);
        Assert.Equal(1_300_000m, result.EstimatedRefund);
    }
}
