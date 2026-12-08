using Microsoft.EntityFrameworkCore;
using Microsoft.EntityFrameworkCore.Diagnostics;
using Microsoft.Extensions.Caching.Memory;
using Microsoft.Extensions.Logging.Abstractions;
using Microsoft.Extensions.Options;
using SelfStorageSystem.Application.Settings;
using SelfStorageSystem.Contracts.Staff;
using SelfStorageSystem.Domain.Constants;
using SelfStorageSystem.Domain.Entities;
using SelfStorageSystem.Infrastructure.Common;
using SelfStorageSystem.Infrastructure.Persistence;
using SelfStorageSystem.Infrastructure.Services;
using Xunit;

namespace SelfStorageSystem.Tests;

// #72, decision 08/12 (BR-FIN-02): refund = deposit - unpaid rent - damage.
// Unpaid rent is taken from the deposit first, then damage; unused rent is never refunded.
public class MoveOutDebtSettlementTests
{
    private static readonly DateTimeOffset Now = new(2026, 12, 8, 3, 0, 0, TimeSpan.Zero);

    private static Invoice NewInvoice(long id, decimal total, decimal paid, string status, DateOnly due, string? period = "2026-12") => new()
    {
        Id = id, InvoiceNo = $"INV-{id}", CustomerId = 10, AgreementId = 600, BillingPeriod = period,
        IssueDate = due, DueDate = due, Currency = "VND",
        SubtotalAmount = total, TotalAmount = total, PaidAmount = paid, Status = status,
        CreatedAt = Now, UpdatedAt = Now
    };

    [Fact]
    public void ApplyDepositToDebt_PaysOldestFirst_AndLeavesRestAsPartiallyPaid()
    {
        var older = NewInvoice(1, 80_000m, 0m, InvoiceStatusConstants.Overdue, new DateOnly(2026, 11, 1));
        var newer = NewInvoice(2, 100_000m, 20_000m, InvoiceStatusConstants.PartiallyPaid, new DateOnly(2026, 12, 1));

        var used = MoveOutDebtSettlement.ApplyDepositToDebt(100_000m, new[] { newer, older }, Now);

        Assert.Equal(100_000m, used);
        Assert.Equal(InvoiceStatusConstants.Paid, older.Status);
        Assert.Equal(80_000m, older.PaidAmount);
        Assert.Equal(InvoiceStatusConstants.PartiallyPaid, newer.Status);
        Assert.Equal(40_000m, newer.PaidAmount); // 20,000 already paid + 20,000 left of the deposit
    }

    [Fact]
    public void ApplyDepositToDebt_NoDeposit_ChangesNothing()
    {
        var invoice = NewInvoice(1, 50_000m, 0m, InvoiceStatusConstants.Open, new DateOnly(2026, 12, 1));

        var used = MoveOutDebtSettlement.ApplyDepositToDebt(0m, new[] { invoice }, Now);

        Assert.Equal(0m, used);
        Assert.Equal(InvoiceStatusConstants.Open, invoice.Status);
        Assert.Equal(0m, invoice.PaidAmount);
    }

    [Fact]
    public void IsUnpaidRentInvoice_ExcludesPaidVoidedOtherAgreementsAndTransferInvoices()
    {
        var invoices = new[]
        {
            NewInvoice(1, 10m, 0m, InvoiceStatusConstants.Open, new DateOnly(2026, 12, 1)),
            NewInvoice(2, 10m, 0m, InvoiceStatusConstants.Overdue, new DateOnly(2026, 12, 1)),
            NewInvoice(3, 10m, 5m, InvoiceStatusConstants.PartiallyPaid, new DateOnly(2026, 12, 1)),
            NewInvoice(4, 10m, 10m, InvoiceStatusConstants.Paid, new DateOnly(2026, 12, 1)),
            NewInvoice(5, 10m, 0m, InvoiceStatusConstants.Voided, new DateOnly(2026, 12, 1)),
            NewInvoice(6, 10m, 0m, InvoiceStatusConstants.Open, new DateOnly(2026, 12, 1), TransferConstants.BillingPeriodPrefix + "1"),
        };
        invoices[0].AgreementId = 999;

        var ids = invoices.AsQueryable().Where(MoveOutDebtSettlement.IsUnpaidRentInvoice(600)).Select(i => i.Id).ToList();

        Assert.Equal(new long[] { 2, 3 }, ids);
    }

    // ---- Staff settlement (SubmitInspectionReportAsync) ----

    private static SelfStorageDbContext CreateDb() => new(new DbContextOptionsBuilder<SelfStorageDbContext>()
        .UseInMemoryDatabase(Guid.NewGuid().ToString())
        .ConfigureWarnings(x => x.Ignore(InMemoryEventId.TransactionIgnoredWarning))
        .Options);

    private static async Task SeedAgreementAsync(SelfStorageDbContext db, decimal deposit, decimal unpaidRent)
    {
        var today = DateOnly.FromDateTime(DateTime.UtcNow);
        db.Users.AddRange(
            new User { Id = 3, Email = "staff@example.test", PasswordHash = "hash", Status = "active" },
            new User { Id = 10, Email = "cust@example.test", PasswordHash = "hash", Status = "active" });
        db.EmployeeProfiles.Add(new EmployeeProfile { UserId = 3, EmployeeCode = "EMP-003", FullName = "Staff A", EmploymentStatus = "active" });
        db.CustomerProfiles.Add(new CustomerProfile { UserId = 10, FullName = "Customer Test" });
        db.Facilities.Add(new Facility { Id = 1, Code = "FAC-01", Name = "Facility 1", AddressLine = "Addr 1", City = "HCM", Timezone = "Asia/Ho_Chi_Minh", Status = "active" });
        db.StorageUnits.Add(new StorageUnit { Id = 601, FacilityId = 1, UnitTypeId = 1, UnitCode = "U-601", PhysicalStatus = StorageUnitStatusConstants.Occupied, IsListed = false });
        db.RentalAgreements.Add(new RentalAgreement
        {
            Id = 600, AgreementNo = "AGR-600", CustomerId = 10, FacilityId = 1, PolicyVersionId = 1,
            StartDate = today.AddMonths(-1), EndDate = today.AddMonths(1),
            MonthlyRateSnapshot = 100_000m, DepositSnapshot = deposit, DepositBalance = deposit,
            Status = RentalAgreementStatusConstants.MoveOutScheduled,
            CreatedAt = DateTimeOffset.UtcNow, UpdatedAt = DateTimeOffset.UtcNow
        });
        db.UnitAllocations.Add(new UnitAllocation
        {
            Id = 601, AgreementId = 600, StorageUnitId = 601, AllocationKind = AllocationKindConstants.Rental,
            AllocationStartDate = today.AddMonths(-1), AllocationEndDate = today.AddMonths(1),
            Status = AllocationStatusConstants.Active, CreatedAt = DateTimeOffset.UtcNow
        });
        db.MoveOutRequests.Add(new MoveOutRequest
        {
            Id = 501, AgreementId = 600, RequestedBy = 10, RequestedMoveOutDate = today,
            Status = MoveOutStatusConstants.Requested, CreatedAt = DateTimeOffset.UtcNow, UpdatedAt = DateTimeOffset.UtcNow
        });
        db.Inspections.Add(new Inspection
        {
            Id = 700, AgreementId = 600, FacilityId = 1, StorageUnitId = 601, InspectedBy = 3,
            InspectionType = "check_out", OverallCondition = "good", Status = "pending", CreatedAt = DateTimeOffset.UtcNow
        });
        db.StaffFacilityAssignments.Add(new StaffFacilityAssignment { Id = 303, EmployeeId = 3, FacilityId = 1, AssignmentRole = "staff", StartsAt = DateTimeOffset.UtcNow.AddDays(-5) });
        if (unpaidRent > 0m)
            db.Invoices.Add(NewInvoice(900, unpaidRent, 0m, InvoiceStatusConstants.Overdue, today.AddDays(-3)));
        await db.SaveChangesAsync();
    }

    private static Task<StaffInspectionResultDto> SubmitAsync(SelfStorageDbContext db, decimal damage) =>
        new FacilityStaffService(db).SubmitInspectionReportAsync(3, 700, new StaffSubmitInspectionReportRequest
        {
            OverallCondition = damage > 0m ? "damaged" : "good",
            Summary = "Move-out inspection",
            DamageCost = damage
        });

    [Theory]
    // deposit, unpaid rent, damage -> refund, extra invoice
    [InlineData(200_000, 0, 0, 200_000, 0)]           // nothing owed: full deposit
    [InlineData(200_000, 100_000, 30_000, 70_000, 0)] // design doc example
    [InlineData(200_000, 100_000, 0, 100_000, 0)]     // debt only
    [InlineData(100_000, 80_000, 50_000, 0, 30_000)]  // debt + damage > deposit: rest invoiced
    public async Task SubmitInspectionReport_TakesUnpaidRentThenDamageFromDeposit(
        decimal deposit, decimal unpaidRent, decimal damage, decimal expectedRefund, decimal expectedPenalty)
    {
        await using var db = CreateDb();
        await SeedAgreementAsync(db, deposit, unpaidRent);

        var result = await SubmitAsync(db, damage);

        Assert.Equal(expectedRefund, result.RefundAmount);
        Assert.Equal(expectedPenalty, result.ExtraPenalty);
        Assert.Equal(deposit, result.OriginalDeposit);

        var moveOut = await db.MoveOutRequests.SingleAsync(m => m.Id == 501);
        Assert.Equal(unpaidRent, moveOut.OverdueDeductionAmount);
        Assert.Equal(expectedRefund, moveOut.NetRefundAmount);

        if (unpaidRent > 0m)
        {
            var debtInvoice = await db.Invoices.SingleAsync(i => i.Id == 900);
            Assert.Equal(InvoiceStatusConstants.Paid, debtInvoice.Status);
            Assert.Equal(unpaidRent, debtInvoice.PaidAmount);
        }

        if (expectedRefund > 0m)
        {
            var refund = await db.Refunds.SingleAsync(r => r.AgreementId == 600);
            Assert.Equal(expectedRefund, refund.Amount);
        }
    }

    [Fact]
    public async Task SubmitInspectionReport_DebtLargerThanDeposit_KeepsRestOfDebtOpen()
    {
        await using var db = CreateDb();
        await SeedAgreementAsync(db, deposit: 100_000m, unpaidRent: 150_000m);

        var result = await SubmitAsync(db, damage: 0m);

        Assert.Equal(0m, result.RefundAmount);
        var debtInvoice = await db.Invoices.SingleAsync(i => i.Id == 900);
        Assert.Equal(InvoiceStatusConstants.PartiallyPaid, debtInvoice.Status);
        Assert.Equal(100_000m, debtInvoice.PaidAmount); // 50,000 still owed on the invoice
        Assert.False(await db.Refunds.AnyAsync(r => r.AgreementId == 600));
    }

    [Fact]
    public async Task RefundPreview_MatchesSettlement_WhenThereIsNoDamage()
    {
        await using var db = CreateDb();
        await SeedAgreementAsync(db, deposit: 200_000m, unpaidRent: 100_000m);

        var customerService = new CustomerRentalService(
            db,
            new MemoryCache(new MemoryCacheOptions()),
            Options.Create(new JwtSettings { Secret = "SuperSecretKeyForTestingPurposesMustBeLongEnough123456!", Issuer = "t", Audience = "t", AccessTokenMinutes = 60 }),
            NullLogger<CustomerRentalService>.Instance,
            Options.Create(new RentalSettings()));
        var preview = await customerService.GetRefundPreviewAsync(10, 600, DateOnly.FromDateTime(DateTime.UtcNow));

        var settlement = await SubmitAsync(db, damage: 0m);

        Assert.Equal(100_000m, preview.EstimatedNetRefund);
        Assert.Equal(preview.EstimatedNetRefund, settlement.RefundAmount);
    }

    [Fact]
    public async Task GetAssignedInspections_ShowsUnpaidRentBeforeSettlement_AndZeroAfter()
    {
        await using var db = CreateDb();
        await SeedAgreementAsync(db, deposit: 200_000m, unpaidRent: 100_000m);
        var service = new FacilityStaffService(db);

        var before = Assert.Single(await service.GetAssignedInspectionsAsync(3, 1));
        Assert.Equal("pending", before.Status);
        Assert.Equal(200_000m, before.DepositAmount);
        Assert.Equal(100_000m, before.UnpaidRentDebt);

        await SubmitAsync(db, damage: 0m);

        var after = Assert.Single(await service.GetAssignedInspectionsAsync(3, 1));
        Assert.Equal("completed", after.Status);
        Assert.Equal(200_000m, after.DepositAmount);
        Assert.Equal(100_000m, after.UnpaidRentDebt);
        Assert.Equal(100_000m, after.RefundAmount);
        Assert.False(after.HasDamage);
    }

    [Theory]
    // #77: the card after settlement shows the settled amounts, not a recomputation
    // from the already reduced deposit balance.
    // deposit, unpaid rent, damage -> refund, penalty
    [InlineData(100_000, 0, 30_000, 70_000, 0)]
    [InlineData(200_000, 100_000, 30_000, 70_000, 0)]
    [InlineData(100_000, 80_000, 50_000, 0, 30_000)]
    public async Task GetAssignedInspections_AfterSettlement_ShowsSettledResult(
        int deposit, int unpaidRent, int damage, int expectedRefund, int expectedPenalty)
    {
        await using var db = CreateDb();
        await SeedAgreementAsync(db, deposit, unpaidRent);
        await SubmitAsync(db, damage);

        var card = Assert.Single(await new FacilityStaffService(db).GetAssignedInspectionsAsync(3, 1));

        Assert.Equal("completed", card.Status);
        Assert.Equal(deposit, card.DepositAmount);
        Assert.Equal(unpaidRent, card.UnpaidRentDebt);
        Assert.True(card.HasDamage);
        Assert.Equal(expectedRefund, card.RefundAmount);
        Assert.Equal(expectedPenalty, card.PenaltyAmount);
    }
}
