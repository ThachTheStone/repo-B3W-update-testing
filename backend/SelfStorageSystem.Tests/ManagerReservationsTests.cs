using System;
using System.Linq;
using System.Threading.Tasks;
using Microsoft.EntityFrameworkCore;
using Microsoft.EntityFrameworkCore.Diagnostics;
using Microsoft.Extensions.Logging.Abstractions;
using SelfStorageSystem.Contracts.Manager;
using SelfStorageSystem.Domain.Constants;
using SelfStorageSystem.Domain.Entities;
using SelfStorageSystem.Domain.Exceptions;
using SelfStorageSystem.Infrastructure.Persistence;
using SelfStorageSystem.Infrastructure.Services;
using Xunit;

namespace SelfStorageSystem.Tests;

/// <summary>
/// Issue #62: Facility Manager must see customer reservations before the customer pays.
/// </summary>
public class ManagerReservationsTests
{
    private const long FacilityHcm = 1L;
    private const long FacilityHn = 2L;
    private const long ManagerHcm = 10L;
    private const long CustomerId = 20L;

    private static SelfStorageDbContext CreateDb()
    {
        var options = new DbContextOptionsBuilder<SelfStorageDbContext>()
            .UseInMemoryDatabase(Guid.NewGuid().ToString())
            .ConfigureWarnings(x => x.Ignore(InMemoryEventId.TransactionIgnoredWarning))
            .Options;
        return new SelfStorageDbContext(options);
    }

    private static async Task SeedAsync(SelfStorageDbContext db)
    {
        var now = DateTimeOffset.UtcNow;
        foreach (var id in new[] { FacilityHcm, FacilityHn })
        {
            db.Facilities.Add(new Facility
            {
                Id = id,
                Code = $"FAC-{id}",
                Name = $"Facility {id}",
                AddressLine = "1 Street",
                City = "City",
                Timezone = "Asia/Ho_Chi_Minh",
                Status = "active",
                CreatedAt = now,
                UpdatedAt = now
            });
        }

        db.Users.Add(new User { Id = ManagerHcm, Email = "manager.hcm@example.test", PasswordHash = "hash", Status = UserStatusConstants.Active, CreatedAt = now });
        db.EmployeeProfiles.Add(new EmployeeProfile
        {
            UserId = ManagerHcm,
            EmployeeCode = "EMP-MGR-10",
            FullName = "Manager HCM",
            HireDate = new DateOnly(2024, 1, 1),
            EmploymentStatus = "active"
        });
        db.StaffFacilityAssignments.Add(new StaffFacilityAssignment
        {
            Id = 1L,
            FacilityId = FacilityHcm,
            EmployeeId = ManagerHcm,
            AssignmentRole = RoleConstants.FacilityManager,
            StartsAt = now.AddDays(-10),
            CreatedAt = now
        });

        var custUser = new User { Id = CustomerId, Email = "customer.one@example.test", PhoneNumber = "0901234567", PasswordHash = "hash", Status = "active" };
        db.Users.Add(custUser);
        db.CustomerProfiles.Add(new CustomerProfile { UserId = CustomerId, FullName = "Customer One", User = custUser });

        db.UnitTypes.Add(new UnitType { Id = 1L, Code = "UT-S", Name = "Kho nhỏ", WidthM = 2, LengthM = 2, HeightM = 2, IsActive = true });

        var today = DateOnly.FromDateTime(DateTime.UtcNow.AddHours(7));
        db.Reservations.AddRange(
            NewReservation(101L, "RSV-PENDING", FacilityHcm, ReservationStatusConstants.Pending, today.AddDays(5), now.AddMinutes(-3)),
            NewReservation(102L, "RSV-AWAIT", FacilityHcm, ReservationStatusConstants.AwaitingDeposit, today.AddDays(9), now.AddMinutes(-2)),
            NewReservation(103L, "RSV-CONFIRMED", FacilityHcm, ReservationStatusConstants.Confirmed, today.AddDays(2), now.AddMinutes(-1)),
            NewReservation(104L, "RSV-OLD-CONFIRMED", FacilityHcm, ReservationStatusConstants.Confirmed, today.AddDays(-3), now.AddDays(-5)),
            NewReservation(201L, "RSV-HANOI", FacilityHn, ReservationStatusConstants.Pending, today.AddDays(5), now));

        db.Invoices.AddRange(
            NewInvoice(1L, 101L, total: 3_000_000m, paid: 0m, InvoiceStatusConstants.Open),
            NewInvoice(2L, 103L, total: 3_000_000m, paid: 3_000_000m, InvoiceStatusConstants.Paid));

        await db.SaveChangesAsync();
    }

    private static Reservation NewReservation(long id, string code, long facilityId, string status, DateOnly start, DateTimeOffset createdAt) => new()
    {
        Id = id,
        ReservationCode = code,
        CustomerId = CustomerId,
        FacilityId = facilityId,
        UnitTypeId = 1L,
        FacilityRateId = 1L,
        StartDate = start,
        EndDate = start.AddMonths(1),
        MonthlyRateSnapshot = 1_500_000m,
        DepositSnapshot = 1_500_000m,
        QuotedTotal = 3_000_000m,
        HoldUntil = createdAt.AddMinutes(30),
        Status = status,
        CreatedAt = createdAt,
        UpdatedAt = createdAt
    };

    private static Invoice NewInvoice(long id, long reservationId, decimal total, decimal paid, string status) => new()
    {
        Id = id,
        InvoiceNo = $"INV-{id}",
        CustomerId = CustomerId,
        ReservationId = reservationId,
        IssueDate = DateOnly.FromDateTime(DateTime.UtcNow),
        DueDate = DateOnly.FromDateTime(DateTime.UtcNow),
        Currency = "VND",
        SubtotalAmount = total,
        TotalAmount = total,
        PaidAmount = paid,
        Status = status,
        CreatedAt = DateTimeOffset.UtcNow,
        UpdatedAt = DateTimeOffset.UtcNow
    };

    [Fact]
    public async Task GetReservations_DefaultStatus_ReturnsUnpaidReservationsOfOwnFacilityOnly()
    {
        await using var db = CreateDb();
        await SeedAsync(db);
        var service = new FacilityManagerService(db, NullLogger<FacilityManagerService>.Instance);

        var result = await service.GetReservationsAsync(FacilityHcm, null, null, null, null, 1, 50, ManagerHcm, false);

        Assert.Equal(4, result.TotalCount);
        Assert.Contains(result.Items, r => r.ReservationCode == "RSV-PENDING");
        Assert.Contains(result.Items, r => r.ReservationCode == "RSV-AWAIT");
        Assert.DoesNotContain(result.Items, r => r.ReservationCode == "RSV-HANOI");
        Assert.Equal("RSV-CONFIRMED", result.Items.First().ReservationCode); // newest first

        var pending = result.Items.Single(r => r.ReservationCode == "RSV-PENDING");
        Assert.Equal("Customer One", pending.CustomerName);
        Assert.Equal("0901234567", pending.CustomerPhone);
        Assert.Equal("Kho nhỏ", pending.UnitTypeName);
        Assert.Equal(ManagerReservationPaymentStatus.Unpaid, pending.PaymentStatus);

        Assert.Equal(ManagerReservationPaymentStatus.NoInvoice, result.Items.Single(r => r.ReservationCode == "RSV-AWAIT").PaymentStatus);
        Assert.Equal(ManagerReservationPaymentStatus.Paid, result.Items.Single(r => r.ReservationCode == "RSV-CONFIRMED").PaymentStatus);
    }

    [Fact]
    public async Task GetReservations_AwaitingPaymentFilter_ReturnsPendingAndAwaitingDeposit()
    {
        await using var db = CreateDb();
        await SeedAsync(db);
        var service = new FacilityManagerService(db, NullLogger<FacilityManagerService>.Instance);

        var result = await service.GetReservationsAsync(
            FacilityHcm, ManagerReservationStatusFilter.AwaitingPayment, null, null, null, 1, 50, ManagerHcm, false);

        Assert.Equal(new[] { "RSV-AWAIT", "RSV-PENDING" }, result.Items.Select(r => r.ReservationCode).ToArray());
    }

    [Fact]
    public async Task GetReservations_UpcomingFilter_ExcludesPastStartDates()
    {
        await using var db = CreateDb();
        await SeedAsync(db);
        var service = new FacilityManagerService(db, NullLogger<FacilityManagerService>.Instance);

        var result = await service.GetReservationsAsync(
            FacilityHcm, ManagerReservationStatusFilter.Upcoming, null, null, null, 1, 50, ManagerHcm, false);

        var item = Assert.Single(result.Items);
        Assert.Equal("RSV-CONFIRMED", item.ReservationCode);
    }

    [Fact]
    public async Task GetReservations_DateRangeAndSearch_AreApplied()
    {
        await using var db = CreateDb();
        await SeedAsync(db);
        var service = new FacilityManagerService(db, NullLogger<FacilityManagerService>.Instance);
        var today = DateOnly.FromDateTime(DateTime.UtcNow.AddHours(7));

        var byDate = await service.GetReservationsAsync(
            FacilityHcm, "all", today.AddDays(4), today.AddDays(10), null, 1, 50, ManagerHcm, false);
        Assert.Equal(new[] { "RSV-AWAIT", "RSV-PENDING" }, byDate.Items.Select(r => r.ReservationCode).ToArray());

        var bySearch = await service.GetReservationsAsync(
            FacilityHcm, null, null, null, "rsv-pend", 1, 50, ManagerHcm, false);
        Assert.Equal("RSV-PENDING", Assert.Single(bySearch.Items).ReservationCode);
    }

    [Fact]
    public async Task GetReservations_ManagerNotAssignedToFacility_IsRejected()
    {
        await using var db = CreateDb();
        await SeedAsync(db);
        var service = new FacilityManagerService(db, NullLogger<FacilityManagerService>.Instance);

        // EnsureFacilityAccessAsync throws AppForbiddenException (403), a subclass of AppException.
        await Assert.ThrowsAsync<AppForbiddenException>(() =>
            service.GetReservationsAsync(FacilityHn, null, null, null, null, 1, 50, ManagerHcm, false));
    }
}
