using System.Reflection;
using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.Logging.Abstractions;
using Microsoft.Extensions.Options;
using Moq;
using SelfStorageSystem.Application.Interfaces;
using SelfStorageSystem.Application.Settings;
using SelfStorageSystem.Contracts.Customer.Payments;
using SelfStorageSystem.Domain.Constants;
using SelfStorageSystem.Domain.Entities;
using SelfStorageSystem.Infrastructure.Persistence;
using SelfStorageSystem.Infrastructure.Services;
using Xunit;

namespace SelfStorageSystem.Tests;

/// <summary>
/// Reproduction tests for ERROR_STATUS E-15 (SePay webhook reconciliation).
/// Tests marked Quarantine fail on the current code and are skipped by CI;
/// remove the trait once the backend fix lands.
/// </summary>
public class SePayMatchingRegressionTests
{
    private const string InvoiceNoOfCustomerA = "INV-20261203-00015";

    private static SelfStorageDbContext CreateDb() =>
        new(new DbContextOptionsBuilder<SelfStorageDbContext>()
            .UseInMemoryDatabase($"SePayMatch_{Guid.NewGuid()}")
            .Options);

    private static CustomerPaymentService CreateService(SelfStorageDbContext db) =>
        new(db,
            Mock.Of<IEmailService>(),
            Options.Create(new PaymentSettings
            {
                SePay = new SePayConfig { ApiKey = "test-key", InvoicePrefix = "DH" }
            }),
            NullLogger<CustomerPaymentService>.Instance);

    private static async Task SeedInvoiceOfCustomerAAsync(SelfStorageDbContext db)
    {
        db.Users.Add(new User { Id = 1, Email = "customer-a@example.test", PasswordHash = "hash", Status = "active" });
        db.CustomerProfiles.Add(new CustomerProfile { UserId = 1, FullName = "Customer A", IdentityNumber = "000000000001" });
        db.Invoices.Add(new Invoice
        {
            Id = 15,
            InvoiceNo = InvoiceNoOfCustomerA,
            CustomerId = 1,
            TotalAmount = 500_000m,
            PaidAmount = 0m,
            Currency = PaymentConstants.CurrencyVnd,
            Status = InvoiceStatusConstants.Open,
            DueDate = DateOnly.FromDateTime(DateTime.UtcNow.AddDays(5))
        });
        await db.SaveChangesAsync();
    }

    // Guard: an exact invoice number must keep matching after the fix.
    [Fact]
    public async Task Webhook_ExactInvoiceNo_MatchesThatInvoice()
    {
        using var db = CreateDb();
        await SeedInvoiceOfCustomerAAsync(db);

        var result = await CreateService(db).ProcessSePayWebhookWithResultAsync(new SePayWebhookPayload
        {
            Id = 900001,
            Content = $"{InvoiceNoOfCustomerA} thanh toan",
            TransferAmount = 100_000m
        });

        Assert.True(result.Processed);
        Assert.Equal(15L, result.InvoiceId);
        var invoice = await db.Invoices.AsNoTracking().SingleAsync(i => i.Id == 15);
        Assert.Equal(100_000m, invoice.PaidAmount);
    }

    // E-15 (A): MatchInvoiceAsync falls back to InvoiceNo.Contains(matchedCode)
    // (CustomerPaymentService.cs:674). A transfer whose content is only a prefix of
    // someone else's invoice number (a mistyped/truncated code, or just the date part)
    // is booked against that invoice. Expected: no exact match => unmatched, invoice untouched.
    [Theory]
    [Trait("Category", "Quarantine")] // Quarantine: ERROR_STATUS E-15 (A) — remove when fixed.
    [InlineData("INV-20261203-0001 chuyen tien kho")] // one digit missing
    [InlineData("INV-20261203 chuyen tien kho")]      // date part only
    public async Task Webhook_PartialInvoiceCode_DoesNotBookPaymentOnAnotherInvoice(string content)
    {
        using var db = CreateDb();
        await SeedInvoiceOfCustomerAAsync(db);

        var result = await CreateService(db).ProcessSePayWebhookWithResultAsync(new SePayWebhookPayload
        {
            Id = 900002,
            Content = content,
            TransferAmount = 100_000m
        });

        var invoice = await db.Invoices.AsNoTracking().SingleAsync(i => i.Id == 15);
        Assert.Equal(0m, invoice.PaidAmount);
        Assert.Equal(InvoiceStatusConstants.Open, invoice.Status);
        Assert.False(await db.Payments.AnyAsync());
        Assert.False(result.Processed);
    }

    // E-15 (B): when SePay sends neither id nor referenceCode, ResolveExternalEventId
    // (CustomerPaymentService.cs:1653-1658) builds the idempotency key from
    // string.GetHashCode(). In .NET Core that hash is randomized per process, so after
    // an app restart the same transaction gets a different key and a replayed webhook
    // is not recognised as a duplicate. Expected: the key does not depend on it.
    [Fact]
    [Trait("Category", "Quarantine")] // Quarantine: ERROR_STATUS E-15 (B) — remove when fixed.
    public void ExternalEventId_WithoutIdOrReference_DoesNotUseProcessRandomizedHash()
    {
        var resolve = typeof(CustomerPaymentService).GetMethod(
            "ResolveExternalEventId", BindingFlags.NonPublic | BindingFlags.Static);
        Assert.NotNull(resolve);

        var payload = new SePayWebhookPayload
        {
            Id = 0,
            ReferenceCode = null,
            TransactionDate = "2026-12-03 10:15:00",
            TransferAmount = 500_000m,
            Content = "DH15 thanh toan"
        };

        var eventId = (string)resolve!.Invoke(null, new object[] { payload })!;

        Assert.DoesNotContain(
            payload.Content.GetHashCode().ToString(System.Globalization.CultureInfo.InvariantCulture),
            eventId);
    }
}
