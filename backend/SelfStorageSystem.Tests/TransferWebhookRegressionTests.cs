using System.Reflection;
using System.Text.Json;
using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.Configuration;
using Microsoft.Extensions.DependencyInjection;
using Microsoft.Extensions.Logging.Abstractions;
using Microsoft.Extensions.Options;
using Moq;
using SelfStorageSystem.Application.Interfaces;
using SelfStorageSystem.Application.Settings;
using SelfStorageSystem.Contracts.Customer.Payments;
using SelfStorageSystem.Contracts.Customer.Rentals;
using SelfStorageSystem.Contracts.Manager;
using SelfStorageSystem.Domain.Constants;
using SelfStorageSystem.Domain.Entities;
using SelfStorageSystem.Infrastructure.BackgroundJobs;
using SelfStorageSystem.Infrastructure.Persistence;
using SelfStorageSystem.Infrastructure.Services;

namespace SelfStorageSystem.Tests;

public class TransferWebhookRegressionTests
{
    [Theory]
    [InlineData(6067, false)]
    [InlineData(1000, false)]
    [InlineData(6067, true)]
    public async Task VoidedTransferWebhook_RecordsMoneyForReconciliation_WithoutReopeningTransfer(decimal amount, bool pendingExists)
    {
        using var db = new SelfStorageDbContext(new DbContextOptionsBuilder<SelfStorageDbContext>()
            .UseInMemoryDatabase(Guid.NewGuid().ToString()).Options);
        db.CustomerProfiles.Add(new CustomerProfile
        {
            UserId = 7, FullName = "Webhook Test",
            User = new User { Id = 7, Email = "webhook@example.com", PasswordHash = "test", Status = "active" }
        });
        var invoice = new Invoice
        {
            Id = 49332, InvoiceNo = "INV-TRF-TEST", CustomerId = 7,
            Status = "voided", Currency = "VND", TotalAmount = 6067, BillingPeriod = "TRANSFER:8"
        };
        db.Invoices.Add(invoice);
        db.UnitTransferRequests.Add(new UnitTransferRequest { Id = 8, AgreementId = 1, Reason = "Transfer", Status = "cancelled" });
        if (pendingExists)
        {
            db.Payments.Add(new Payment
            {
                CustomerId = 7, TargetInvoiceId = invoice.Id, Amount = amount,
                Currency = "VND", Method = "bank_transfer", Provider = "SePay",
                Status = "pending", IdempotencyKey = "existing", Metadata = "{}",
                ProviderTransactionId = "FT-REGRESSION"
            });
        }
        await db.SaveChangesAsync();
        var service = new CustomerPaymentService(db, Mock.Of<IEmailService>(),
            Options.Create(new PaymentSettings { SePay = new SePayConfig { InvoicePrefix = "DH" } }),
            NullLogger<CustomerPaymentService>.Instance);
        var payload = new SePayWebhookPayload
        {
            Id = 97619134, TransferAmount = amount, TransferType = "in",
            Content = "DH49332", ReferenceCode = "FT-REGRESSION"
        };

        Assert.True(await service.ProcessSePayWebhookAsync(payload));
        Assert.True(await service.ProcessSePayWebhookAsync(payload));
        var payment = Assert.Single(await db.Payments.ToListAsync());
        Assert.Equal("succeeded", payment.Status);
        Assert.Equal(amount, payment.Amount);
        Assert.NotNull(payment.PaidAt);
        Assert.True(JsonDocument.Parse(payment.Metadata).RootElement.GetProperty("requiresReconciliation").GetBoolean());
        Assert.Empty(await db.PaymentAllocations.ToListAsync());
        Assert.Equal("voided", invoice.Status);
        Assert.Equal(0, invoice.PaidAmount);
        Assert.Equal("cancelled", (await db.UnitTransferRequests.FindAsync(8L))!.Status);
        Assert.True(Assert.Single(await service.GetMyPaymentHistoryAsync(7)).RequiresReconciliation);
    }

    [Theory]
    [InlineData(true)]
    [InlineData(false)]
    public async Task Lifecycle_DoesNotExpireFreshTransferHold_BasedOnPreviousUtcDate(bool hasBillingMarker)
    {
        var services = new ServiceCollection();
        var name = Guid.NewGuid().ToString();
        services.AddDbContext<SelfStorageDbContext>(options => options.UseInMemoryDatabase(name));
        using var provider = services.BuildServiceProvider();
        using (var scope = provider.CreateScope())
        {
            var db = scope.ServiceProvider.GetRequiredService<SelfStorageDbContext>();
            db.Invoices.Add(new Invoice
            {
                Id = 1, InvoiceNo = "INV-TRF-TEST", CustomerId = 7, Status = "open", Currency = "VND",
                TotalAmount = 6067, DueDate = DateOnly.FromDateTime(DateTime.UtcNow).AddDays(-1),
                BillingPeriod = hasBillingMarker ? "TRANSFER:8" : null, CreatedAt = DateTimeOffset.UtcNow
            });
            db.Invoices.Add(new Invoice
            {
                Id = 2, InvoiceNo = "INV-NORMAL", CustomerId = 7, Status = "open", Currency = "VND",
                TotalAmount = 1000, DueDate = DateOnly.FromDateTime(DateTime.UtcNow).AddDays(-1)
            });
            db.UnitTransferRequests.Add(new UnitTransferRequest
            {
                Id = 8, AgreementId = 1, Reason = "Transfer", Status = "pending_payment", CreatedAt = DateTimeOffset.UtcNow
            });
            await db.SaveChangesAsync();
        }
        var factory = provider.GetRequiredService<IServiceScopeFactory>();
        var worker = new StorageLifecycleBackgroundService(factory, new ConfigurationBuilder().Build(),
            NullLogger<StorageLifecycleBackgroundService>.Instance);
        await (Task)typeof(StorageLifecycleBackgroundService).GetMethod("ProcessLifecycleAsync", BindingFlags.Instance | BindingFlags.NonPublic)!
            .Invoke(worker, new object[] { CancellationToken.None })!;

        var expiry = new TransferExpiryWorker(factory, Options.Create(new RentalSettings()), NullLogger<TransferExpiryWorker>.Instance);
        await (Task)typeof(TransferExpiryWorker).GetMethod("SweepAsync", BindingFlags.Instance | BindingFlags.NonPublic)!
            .Invoke(expiry, new object[] { CancellationToken.None })!;
        using var verification = provider.CreateScope();
        var result = verification.ServiceProvider.GetRequiredService<SelfStorageDbContext>();
        Assert.Equal("open", (await result.Invoices.FindAsync(1L))!.Status);
        Assert.Equal("overdue", (await result.Invoices.FindAsync(2L))!.Status);
        Assert.Equal("pending_payment", (await result.UnitTransferRequests.FindAsync(8L))!.Status);
    }

    [Fact]
    public async Task TransferExpiryWorker_ConcurrentPaymentWebhookBeforeWrite_DoesNotCancelOrReleaseDestinationUnit_Issue20()
    {
        var services = new ServiceCollection();
        var dbName = Guid.NewGuid().ToString();
        services.AddDbContext<SelfStorageDbContext>(o => o.UseInMemoryDatabase(dbName));
        using var provider = services.BuildServiceProvider();

        using (var seedScope = provider.CreateScope())
        {
            var db = seedScope.ServiceProvider.GetRequiredService<SelfStorageDbContext>();
            db.StorageUnits.Add(new StorageUnit
            {
                Id = 501, FacilityId = 1, UnitTypeId = 1, UnitCode = "DST-501",
                PhysicalStatus = StorageUnitStatusConstants.Reserved,
                CreatedAt = DateTimeOffset.UtcNow, UpdatedAt = DateTimeOffset.UtcNow
            });
            db.Invoices.Add(new Invoice
            {
                Id = 601, InvoiceNo = "INV-TRF-201", CustomerId = 7, AgreementId = 1,
                BillingPeriod = "TRANSFER:201", Currency = "VND", Status = InvoiceStatusConstants.Open,
                TotalAmount = 50000m, PaidAmount = 0m,
                IssueDate = DateOnly.FromDateTime(DateTime.UtcNow),
                DueDate = DateOnly.FromDateTime(DateTime.UtcNow),
                CreatedAt = DateTimeOffset.UtcNow.AddMinutes(-30), UpdatedAt = DateTimeOffset.UtcNow.AddMinutes(-30)
            });
            db.UnitTransferRequests.Add(new UnitTransferRequest
            {
                Id = 201, AgreementId = 1, FromUnitId = 100, ToUnitId = 501,
                RequestedUnitTypeId = 1, RequestedFacilityId = 1, RequestedBy = 7,
                Reason = "Upgrade", Status = TransferRequestStatusConstants.PendingPayment,
                MoveOutDate = DateOnly.FromDateTime(DateTime.UtcNow.AddDays(2)),
                MoveInDate = DateOnly.FromDateTime(DateTime.UtcNow.AddDays(2)),
                CreatedAt = DateTimeOffset.UtcNow.AddMinutes(-30)
            });
            await db.SaveChangesAsync();
        }

        var worker = new TransferExpiryWorker(
            provider.GetRequiredService<IServiceScopeFactory>(),
            Options.Create(new RentalSettings { TransferUnpaidHoldMinutes = 15 }),
            NullLogger<TransferExpiryWorker>.Instance);

        var (expiredUnpaid, expiredOverdue, _) = await worker.SweepOnceAsync(
            CancellationToken.None,
            beforeApplyHook: async (transferId, ct) =>
            {
                // Simulate concurrent SePay webhook paying the transfer right after worker loaded candidates.
                using var webhookScope = provider.CreateScope();
                var webhookDb = webhookScope.ServiceProvider.GetRequiredService<SelfStorageDbContext>();
                var tr = await webhookDb.UnitTransferRequests.FindAsync(new object[] { transferId }, ct);
                var inv = await webhookDb.Invoices.FindAsync(new object[] { 601L }, ct);
                tr!.Status = TransferRequestStatusConstants.Paid;
                inv!.Status = InvoiceStatusConstants.Paid;
                inv.PaidAmount = inv.TotalAmount;
                await webhookDb.SaveChangesAsync(ct);
            });

        Assert.Equal(0, expiredUnpaid);
        Assert.Equal(0, expiredOverdue);

        using var verifyScope = provider.CreateScope();
        var verifyDb = verifyScope.ServiceProvider.GetRequiredService<SelfStorageDbContext>();
        Assert.Equal(TransferRequestStatusConstants.Paid, (await verifyDb.UnitTransferRequests.FindAsync(201L))!.Status);
        Assert.Equal(InvoiceStatusConstants.Paid, (await verifyDb.Invoices.FindAsync(601L))!.Status);
        Assert.Equal(StorageUnitStatusConstants.Reserved, (await verifyDb.StorageUnits.FindAsync(501L))!.PhysicalStatus);
    }

    [Fact]
    public async Task TransferExpiryWorker_ConcurrentStaffMoveOutBeforeWrite_DoesNotCancelOverdueTransfer_Issue20()
    {
        var services = new ServiceCollection();
        var dbName = Guid.NewGuid().ToString();
        services.AddDbContext<SelfStorageDbContext>(o => o.UseInMemoryDatabase(dbName));
        using var provider = services.BuildServiceProvider();

        using (var seedScope = provider.CreateScope())
        {
            var db = seedScope.ServiceProvider.GetRequiredService<SelfStorageDbContext>();
            db.StorageUnits.Add(new StorageUnit
            {
                Id = 502, FacilityId = 1, UnitTypeId = 1, UnitCode = "DST-502",
                PhysicalStatus = StorageUnitStatusConstants.Reserved,
                CreatedAt = DateTimeOffset.UtcNow, UpdatedAt = DateTimeOffset.UtcNow
            });
            db.UnitTransferRequests.Add(new UnitTransferRequest
            {
                Id = 202, AgreementId = 1, FromUnitId = 100, ToUnitId = 502,
                RequestedUnitTypeId = 1, RequestedFacilityId = 1, RequestedBy = 7,
                Reason = "Upgrade", Status = TransferRequestStatusConstants.Paid,
                DiffRentAmount = 100000m, DiffDepositAmount = 50000m,
                MoveOutDate = DateOnly.FromDateTime(DateTime.UtcNow.AddDays(-2)),
                MoveInDate = DateOnly.FromDateTime(DateTime.UtcNow.AddDays(-2)),
                CreatedAt = DateTimeOffset.UtcNow.AddDays(-3)
            });
            await db.SaveChangesAsync();
        }

        var worker = new TransferExpiryWorker(
            provider.GetRequiredService<IServiceScopeFactory>(),
            Options.Create(new RentalSettings()),
            NullLogger<TransferExpiryWorker>.Instance);

        var (_, expiredOverdue, _) = await worker.SweepOnceAsync(
            CancellationToken.None,
            beforeApplyHook: async (transferId, ct) =>
            {
                // Simulate concurrent staff move-out confirmation right after worker loaded candidates.
                using var staffScope = provider.CreateScope();
                var staffDb = staffScope.ServiceProvider.GetRequiredService<SelfStorageDbContext>();
                var tr = await staffDb.UnitTransferRequests.FindAsync(new object[] { transferId }, ct);
                tr!.Status = TransferRequestStatusConstants.MovedOutInTransit;
                await staffDb.SaveChangesAsync(ct);
            });

        Assert.Equal(0, expiredOverdue);

        using var verifyScope = provider.CreateScope();
        var verifyDb = verifyScope.ServiceProvider.GetRequiredService<SelfStorageDbContext>();
        var finalTransfer = await verifyDb.UnitTransferRequests.FindAsync(202L);
        Assert.Equal(TransferRequestStatusConstants.MovedOutInTransit, finalTransfer!.Status);
        Assert.Equal(0m, finalTransfer.PenaltyAmount);
        Assert.Equal(StorageUnitStatusConstants.Reserved, (await verifyDb.StorageUnits.FindAsync(502L))!.PhysicalStatus);
    }

    [Fact]
    public async Task TransferExpiryWorker_UnpaidExpiredTransfer_CancelsAndRespectsOtherUnitHold_Issue20()
    {
        var services = new ServiceCollection();
        var dbName = Guid.NewGuid().ToString();
        services.AddDbContext<SelfStorageDbContext>(o => o.UseInMemoryDatabase(dbName));
        using var provider = services.BuildServiceProvider();

        using (var seedScope = provider.CreateScope())
        {
            var db = seedScope.ServiceProvider.GetRequiredService<SelfStorageDbContext>();
            db.StorageUnits.AddRange(
                new StorageUnit { Id = 503, FacilityId = 1, UnitTypeId = 1, UnitCode = "DST-503", PhysicalStatus = StorageUnitStatusConstants.Reserved, CreatedAt = DateTimeOffset.UtcNow, UpdatedAt = DateTimeOffset.UtcNow },
                new StorageUnit { Id = 504, FacilityId = 1, UnitTypeId = 1, UnitCode = "DST-504", PhysicalStatus = StorageUnitStatusConstants.Reserved, CreatedAt = DateTimeOffset.UtcNow, UpdatedAt = DateTimeOffset.UtcNow });
            db.Invoices.Add(new Invoice
            {
                Id = 603, InvoiceNo = "INV-TRF-203", CustomerId = 7, AgreementId = 1,
                BillingPeriod = "TRANSFER:203", Currency = "VND", Status = InvoiceStatusConstants.Open,
                TotalAmount = 50000m, PaidAmount = 0m,
                IssueDate = DateOnly.FromDateTime(DateTime.UtcNow), DueDate = DateOnly.FromDateTime(DateTime.UtcNow),
                CreatedAt = DateTimeOffset.UtcNow.AddMinutes(-30), UpdatedAt = DateTimeOffset.UtcNow.AddMinutes(-30)
            });
            db.UnitTransferRequests.AddRange(
                new UnitTransferRequest
                {
                    Id = 203, AgreementId = 1, FromUnitId = 100, ToUnitId = 503,
                    RequestedUnitTypeId = 1, RequestedFacilityId = 1, RequestedBy = 7,
                    Reason = "Expired free unit", Status = TransferRequestStatusConstants.PendingPayment,
                    MoveOutDate = DateOnly.FromDateTime(DateTime.UtcNow.AddDays(2)),
                    MoveInDate = DateOnly.FromDateTime(DateTime.UtcNow.AddDays(2)),
                    CreatedAt = DateTimeOffset.UtcNow.AddMinutes(-30)
                },
                new UnitTransferRequest
                {
                    Id = 204, AgreementId = 2, FromUnitId = 101, ToUnitId = 504,
                    RequestedUnitTypeId = 1, RequestedFacilityId = 1, RequestedBy = 8,
                    Reason = "Expired shared unit", Status = TransferRequestStatusConstants.PendingPayment,
                    MoveOutDate = DateOnly.FromDateTime(DateTime.UtcNow.AddDays(2)),
                    MoveInDate = DateOnly.FromDateTime(DateTime.UtcNow.AddDays(2)),
                    CreatedAt = DateTimeOffset.UtcNow.AddMinutes(-30)
                },
                new UnitTransferRequest
                {
                    Id = 205, AgreementId = 3, FromUnitId = 102, ToUnitId = 504,
                    RequestedUnitTypeId = 1, RequestedFacilityId = 1, RequestedBy = 9,
                    Reason = "Active paid hold on same unit", Status = TransferRequestStatusConstants.Paid,
                    MoveOutDate = DateOnly.FromDateTime(DateTime.UtcNow.AddDays(5)),
                    MoveInDate = DateOnly.FromDateTime(DateTime.UtcNow.AddDays(5)),
                    CreatedAt = DateTimeOffset.UtcNow.AddMinutes(-5)
                });
            await db.SaveChangesAsync();
        }

        var worker = new TransferExpiryWorker(
            provider.GetRequiredService<IServiceScopeFactory>(),
            Options.Create(new RentalSettings { TransferUnpaidHoldMinutes = 15 }),
            NullLogger<TransferExpiryWorker>.Instance);

        var (expiredUnpaid, _, _) = await worker.SweepOnceAsync(CancellationToken.None);
        Assert.Equal(2, expiredUnpaid);

        using var verifyScope = provider.CreateScope();
        var verifyDb = verifyScope.ServiceProvider.GetRequiredService<SelfStorageDbContext>();
        Assert.Equal(TransferRequestStatusConstants.Cancelled, (await verifyDb.UnitTransferRequests.FindAsync(203L))!.Status);
        Assert.Equal(InvoiceStatusConstants.Voided, (await verifyDb.Invoices.FindAsync(603L))!.Status);
        Assert.Equal(StorageUnitStatusConstants.Available, (await verifyDb.StorageUnits.FindAsync(503L))!.PhysicalStatus);
        // Unit 504 still has active Paid transfer #205, so it must stay Reserved.
        Assert.Equal(TransferRequestStatusConstants.Cancelled, (await verifyDb.UnitTransferRequests.FindAsync(204L))!.Status);
        Assert.Equal(StorageUnitStatusConstants.Reserved, (await verifyDb.StorageUnits.FindAsync(504L))!.PhysicalStatus);
    }

    [Fact]
    public async Task ReservationHoldExpiryService_ConcurrentWebhookConfirmBeforeWrite_DoesNotExpireOrReleaseUnit_Issue20()
    {
        var dbName = Guid.NewGuid().ToString();
        var opts = new DbContextOptionsBuilder<SelfStorageDbContext>()
            .UseInMemoryDatabase(dbName)
            .Options;

        await using (var seedDb = new SelfStorageDbContext(opts))
        {
            seedDb.StorageUnits.Add(new StorageUnit
            {
                Id = 701, FacilityId = 1, UnitTypeId = 1, UnitCode = "RSV-701",
                PhysicalStatus = StorageUnitStatusConstants.Reserved,
                CreatedAt = DateTimeOffset.UtcNow, UpdatedAt = DateTimeOffset.UtcNow
            });
            seedDb.Reservations.Add(new Reservation
            {
                Id = 801, CustomerId = 7, FacilityId = 1, UnitTypeId = 1, FacilityRateId = 1,
                ReservationCode = "RSV-RACE-801",
                StartDate = DateOnly.FromDateTime(DateTime.UtcNow.AddDays(1)),
                EndDate = DateOnly.FromDateTime(DateTime.UtcNow.AddMonths(1)),
                Status = ReservationStatusConstants.Pending,
                HoldUntil = DateTimeOffset.UtcNow.AddMinutes(-20),
                CreatedAt = DateTimeOffset.UtcNow.AddMinutes(-40), UpdatedAt = DateTimeOffset.UtcNow.AddMinutes(-40)
            });
            seedDb.UnitAllocations.Add(new UnitAllocation
            {
                Id = 901, ReservationId = 801, StorageUnitId = 701,
                AllocationKind = "hold", Status = AllocationStatusConstants.Active,
                AllocationStartDate = DateOnly.FromDateTime(DateTime.UtcNow.AddDays(1)),
                AllocationEndDate = DateOnly.FromDateTime(DateTime.UtcNow.AddMonths(1)),
                CreatedAt = DateTimeOffset.UtcNow.AddMinutes(-40)
            });
            seedDb.Invoices.Add(new Invoice
            {
                Id = 1001, ReservationId = 801, CustomerId = 7, InvoiceNo = "INV-RACE-801",
                Currency = "VND", TotalAmount = 100000m, PaidAmount = 0m,
                Status = InvoiceStatusConstants.Open,
                IssueDate = DateOnly.FromDateTime(DateTime.UtcNow), DueDate = DateOnly.FromDateTime(DateTime.UtcNow),
                CreatedAt = DateTimeOffset.UtcNow.AddMinutes(-40), UpdatedAt = DateTimeOffset.UtcNow.AddMinutes(-40)
            });
            await seedDb.SaveChangesAsync();
        }

        await using var workerDb = new SelfStorageDbContext(opts);
        var expiryService = new ReservationHoldExpiryService(
            workerDb,
            Options.Create(new ReservationSettings { HoldGracePeriodMinutes = 0 }),
            NullLogger<ReservationHoldExpiryService>.Instance);

        var released = await expiryService.ReleaseExpiredHoldsAsync(
            respectGracePeriod: false,
            beforeApplyHook: async (rsvId, ct) =>
            {
                // Simulate concurrent SePay webhook confirming the reservation in another DbContext.
                await using var webhookDb = new SelfStorageDbContext(opts);
                var rsv = await webhookDb.Reservations.FindAsync(new object[] { rsvId }, ct);
                var inv = await webhookDb.Invoices.FindAsync(new object[] { 1001L }, ct);
                rsv!.Status = ReservationStatusConstants.Confirmed;
                inv!.Status = InvoiceStatusConstants.Paid;
                inv.PaidAmount = inv.TotalAmount;
                await webhookDb.SaveChangesAsync(ct);
            });

        Assert.Equal(0, released);

        await using var verifyDb = new SelfStorageDbContext(opts);
        Assert.Equal(ReservationStatusConstants.Confirmed, (await verifyDb.Reservations.FindAsync(801L))!.Status);
        Assert.Equal(AllocationStatusConstants.Active, (await verifyDb.UnitAllocations.FindAsync(901L))!.Status);
        Assert.Equal(StorageUnitStatusConstants.Reserved, (await verifyDb.StorageUnits.FindAsync(701L))!.PhysicalStatus);
        Assert.Equal(InvoiceStatusConstants.Paid, (await verifyDb.Invoices.FindAsync(1001L))!.Status);
    }

    [Fact]
    public async Task RequestUnitTransferAsync_FreeTransfer_HoldsTargetUnitWithoutReleasingOriginUnit_Issue25()
    {
        var opts = new DbContextOptionsBuilder<SelfStorageDbContext>()
            .UseInMemoryDatabase(Guid.NewGuid().ToString())
            .Options;
        await using var db = new SelfStorageDbContext(opts);

        var today = DateOnly.FromDateTime(DateTime.UtcNow);
        var facility = new Facility { Id = 1, Code = "HN-CG", Name = "Cau Giay", AddressLine = "CG", City = "HN", Timezone = "Asia/Ho_Chi_Minh", Status = "active" };
        var smallType = new UnitType { Id = 10, Code = "SM", Name = "Small", IsActive = true };
        var largeType = new UnitType { Id = 11, Code = "LG", Name = "Large", IsActive = true };
        var fromUnit = new StorageUnit { Id = 101, FacilityId = 1, UnitTypeId = 11, UnitCode = "CG-LG-1", PhysicalStatus = StorageUnitStatusConstants.Occupied, IsListed = true };
        var toUnit = new StorageUnit { Id = 102, FacilityId = 1, UnitTypeId = 10, UnitCode = "CG-SM-1", PhysicalStatus = StorageUnitStatusConstants.Available, IsListed = true };
        var agreement = new RentalAgreement
        {
            Id = 501, AgreementNo = "AGR-HN-CG-0501", CustomerId = 7, FacilityId = 1,
            Status = RentalAgreementStatusConstants.Active,
            StartDate = today.AddDays(-5), EndDate = today.AddDays(25),
            MonthlyRateSnapshot = 200000m, DepositSnapshot = 200000m, DepositBalance = 200000m,
            CheckedInAt = DateTimeOffset.UtcNow.AddDays(-5)
        };
        var alloc = new UnitAllocation
        {
            Id = 1, AgreementId = 501, StorageUnitId = 101,
            AllocationKind = AllocationKindConstants.Rental, Status = AllocationStatusConstants.Active,
            AllocationStartDate = today.AddDays(-5), AllocationEndDate = today.AddDays(25)
        };
        var rate = new FacilityRate
        {
            Id = 1, FacilityId = 1, UnitTypeId = 10,
            MonthlyRate = 100000m, DepositAmount = 100000m, BookingFee = 0m,
            ValidFrom = today.AddDays(-30)
        };

        db.Facilities.Add(facility);
        db.UnitTypes.AddRange(smallType, largeType);
        db.StorageUnits.AddRange(fromUnit, toUnit);
        db.RentalAgreements.Add(agreement);
        db.UnitAllocations.Add(alloc);
        db.FacilityRates.Add(rate);
        await db.SaveChangesAsync();

        var rentalService = new CustomerRentalService(
            db,
            new Microsoft.Extensions.Caching.Memory.MemoryCache(new Microsoft.Extensions.Caching.Memory.MemoryCacheOptions()),
            Options.Create(new JwtSettings { Secret = "SuperSecretKeyForTestingPurposesMustBeLongEnough123456!", Issuer = "SelfStorageSystem", Audience = "SelfStorageSystemClient", AccessTokenMinutes = 60 }),
            NullLogger<CustomerRentalService>.Instance,
            Options.Create(new RentalSettings()));

        var dto = await rentalService.RequestUnitTransferAsync(
            7,
            501,
            new CreateTransferRequest(10, 1, today.AddDays(3), today.AddDays(3), "Downgrade later"),
            CancellationToken.None);

        Assert.Equal(TransferRequestStatusConstants.Paid, dto.Status);
        var savedTransfer = await db.UnitTransferRequests.FindAsync(dto.Id);
        Assert.NotNull(savedTransfer);
        Assert.Equal(TransferRequestStatusConstants.Paid, savedTransfer.Status);
        Assert.Null(savedTransfer.CompletedAt);

        // Origin unit and active allocation must NOT be released before physical move-out handover.
        Assert.Equal(StorageUnitStatusConstants.Occupied, (await db.StorageUnits.FindAsync(101L))!.PhysicalStatus);
        Assert.Equal(AllocationStatusConstants.Active, (await db.UnitAllocations.FindAsync(1L))!.Status);
        // Destination unit is held as Reserved (not Occupied yet).
        Assert.Equal(StorageUnitStatusConstants.Reserved, (await db.StorageUnits.FindAsync(102L))!.PhysicalStatus);
        Assert.Single(await db.UnitAllocations.Where(a => a.AgreementId == 501 && a.Status == AllocationStatusConstants.Active).ToListAsync());
    }

    [Fact]
    public async Task SePayWebhook_PaidTransferInvoice_MovesToPaidWithoutReleasingOriginUnit_Issue25()
    {
        var opts = new DbContextOptionsBuilder<SelfStorageDbContext>()
            .UseInMemoryDatabase(Guid.NewGuid().ToString())
            .Options;
        await using var db = new SelfStorageDbContext(opts);

        var today = DateOnly.FromDateTime(DateTime.UtcNow);
        var user = new User { Id = 7, Email = "trf25@example.com", PasswordHash = "hash", Status = "active" };
        db.CustomerProfiles.Add(new CustomerProfile { UserId = 7, FullName = "Customer 25", User = user });
        db.StorageUnits.AddRange(
            new StorageUnit { Id = 201, FacilityId = 1, UnitTypeId = 10, UnitCode = "CG-SM-1", PhysicalStatus = StorageUnitStatusConstants.Occupied },
            new StorageUnit { Id = 202, FacilityId = 1, UnitTypeId = 11, UnitCode = "CG-LG-1", PhysicalStatus = StorageUnitStatusConstants.Reserved });
        db.RentalAgreements.Add(new RentalAgreement
        {
            Id = 601, AgreementNo = "AGR-HN-CG-0601", CustomerId = 7, FacilityId = 1,
            Status = RentalAgreementStatusConstants.Active,
            StartDate = today.AddDays(-5), EndDate = today.AddDays(25),
            MonthlyRateSnapshot = 100000m, DepositSnapshot = 100000m, DepositBalance = 100000m
        });
        db.UnitAllocations.Add(new UnitAllocation
        {
            Id = 21, AgreementId = 601, StorageUnitId = 201,
            AllocationKind = AllocationKindConstants.Rental, Status = AllocationStatusConstants.Active,
            AllocationStartDate = today.AddDays(-5), AllocationEndDate = today.AddDays(25)
        });
        db.UnitTransferRequests.Add(new UnitTransferRequest
        {
            Id = 301, AgreementId = 601, FromUnitId = 201, ToUnitId = 202,
            RequestedUnitTypeId = 11, RequestedFacilityId = 1, RequestedBy = 7,
            MoveOutDate = today.AddDays(3), MoveInDate = today.AddDays(3),
            DiffRentAmount = 100000m, DiffDepositAmount = 100000m, TotalPaidAmount = 200000m,
            Reason = "Upgrade", Status = TransferRequestStatusConstants.PendingPayment,
            CreatedAt = DateTimeOffset.UtcNow
        });
        db.Invoices.Add(new Invoice
        {
            Id = 701, InvoiceNo = "INV-TRF-301", CustomerId = 7, AgreementId = 601,
            BillingPeriod = "TRANSFER:301", Currency = "VND", Status = InvoiceStatusConstants.Open,
            TotalAmount = 200000m, PaidAmount = 0m, IssueDate = today, DueDate = today
        });
        await db.SaveChangesAsync();

        var paymentService = new CustomerPaymentService(
            db,
            Mock.Of<IEmailService>(),
            Options.Create(new PaymentSettings { SePay = new SePayConfig { InvoicePrefix = "DH" } }),
            NullLogger<CustomerPaymentService>.Instance);

        var processed = await paymentService.ProcessSePayWebhookAsync(new SePayWebhookPayload
        {
            Id = 250001,
            TransferAmount = 200000m,
            TransferType = "in",
            Content = "DH701",
            ReferenceCode = "FT-ISSUE-25"
        });

        Assert.True(processed);
        var transfer = await db.UnitTransferRequests.FindAsync(301L);
        Assert.Equal(TransferRequestStatusConstants.Paid, transfer!.Status);
        Assert.Null(transfer.CompletedAt);
        Assert.Equal(InvoiceStatusConstants.Paid, (await db.Invoices.FindAsync(701L))!.Status);
        // Origin unit and active allocation remain intact until staff handover.
        Assert.Equal(StorageUnitStatusConstants.Occupied, (await db.StorageUnits.FindAsync(201L))!.PhysicalStatus);
        Assert.Equal(AllocationStatusConstants.Active, (await db.UnitAllocations.FindAsync(21L))!.Status);
        Assert.Equal(StorageUnitStatusConstants.Reserved, (await db.StorageUnits.FindAsync(202L))!.PhysicalStatus);
    }

    [Fact]
    public async Task DecideTransferRequestAsync_ManagerApprove_SchedulesWithoutReleasingOriginUnit_Issue25()
    {
        var opts = new DbContextOptionsBuilder<SelfStorageDbContext>()
            .UseInMemoryDatabase(Guid.NewGuid().ToString())
            .Options;
        await using var db = new SelfStorageDbContext(opts);

        var today = DateOnly.FromDateTime(DateTime.UtcNow);
        db.Facilities.Add(new Facility { Id = 1, Code = "HN-CG", Name = "Cau Giay", AddressLine = "CG", City = "HN", Timezone = "Asia/Ho_Chi_Minh", Status = "active" });
        db.UnitTypes.Add(new UnitType { Id = 10, Code = "SM", Name = "Small", IsActive = true });
        var customerUser = new User { Id = 7, Email = "c25@example.com", PhoneNumber = "0901234567", PasswordHash = "hash", Status = "active" };
        db.CustomerProfiles.Add(new CustomerProfile { UserId = 7, FullName = "Customer 25", User = customerUser });
        db.StorageUnits.AddRange(
            new StorageUnit { Id = 301, FacilityId = 1, UnitTypeId = 10, UnitCode = "CG-SM-1", PhysicalStatus = StorageUnitStatusConstants.Occupied },
            new StorageUnit { Id = 302, FacilityId = 1, UnitTypeId = 10, UnitCode = "CG-SM-2", PhysicalStatus = StorageUnitStatusConstants.Available });
        db.RentalAgreements.Add(new RentalAgreement
        {
            Id = 701, AgreementNo = "AGR-HN-CG-0701", CustomerId = 7, FacilityId = 1,
            Status = RentalAgreementStatusConstants.Active,
            StartDate = today.AddDays(-5), EndDate = today.AddDays(25),
            MonthlyRateSnapshot = 100000m, DepositSnapshot = 100000m, DepositBalance = 100000m
        });
        db.UnitAllocations.Add(new UnitAllocation
        {
            Id = 31, AgreementId = 701, StorageUnitId = 301,
            AllocationKind = AllocationKindConstants.Rental, Status = AllocationStatusConstants.Active,
            AllocationStartDate = today.AddDays(-5), AllocationEndDate = today.AddDays(25)
        });
        db.UnitTransferRequests.Add(new UnitTransferRequest
        {
            Id = 401, AgreementId = 701, FromUnitId = 301,
            RequestedUnitTypeId = 10, RequestedFacilityId = 1, RequestedBy = 7,
            MoveOutDate = today.AddDays(2), MoveInDate = today.AddDays(2),
            Reason = "Manual transfer", Status = "pending",
            CreatedAt = DateTimeOffset.UtcNow
        });
        await db.SaveChangesAsync();

        var managerService = new FacilityManagerService(db, NullLogger<FacilityManagerService>.Instance);
        var dto = await managerService.DecideTransferRequestAsync(
            401,
            new ManagerDecideTransferRequest { Decision = "approved", TargetUnitId = 302, ReviewNotes = "Approved for move-out date" },
            currentUserId: 1,
            isSystemAdmin: true);

        Assert.Equal(TransferRequestStatusConstants.Scheduled, dto.Status);
        var saved = await db.UnitTransferRequests.FindAsync(401L);
        Assert.Equal(TransferRequestStatusConstants.Scheduled, saved!.Status);
        Assert.Null(saved.CompletedAt);
        Assert.Equal(302L, saved.ToUnitId);
        // Origin unit & active allocation remain intact; destination unit is Reserved awaiting handover.
        Assert.Equal(StorageUnitStatusConstants.Occupied, (await db.StorageUnits.FindAsync(301L))!.PhysicalStatus);
        Assert.Equal(AllocationStatusConstants.Active, (await db.UnitAllocations.FindAsync(31L))!.Status);
        Assert.Equal(StorageUnitStatusConstants.Reserved, (await db.StorageUnits.FindAsync(302L))!.PhysicalStatus);
    }
}
