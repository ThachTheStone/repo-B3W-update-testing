using System.Globalization;
using System.Security.Claims;
using Microsoft.AspNetCore.Mvc;
using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.Options;
using SelfStorageSystem.Application.Interfaces;
using SelfStorageSystem.Application.Settings;
using SelfStorageSystem.Contracts.Common;
using SelfStorageSystem.Contracts.Customer.Payments;
using SelfStorageSystem.Domain.Constants;
using SelfStorageSystem.Infrastructure.Persistence;

namespace SelfStorageSystem.Controllers;

/// <summary>
/// Development-only helper endpoints to simulate third-party payment callbacks locally without an external webhook tunnel.
/// Disabled automatically in non-Development environments (returns 404).
/// </summary>
[ApiController]
public sealed class DevPaymentsController(
    IHostEnvironment environment,
    SelfStorageDbContext dbContext,
    ICustomerPaymentService paymentService,
    IOptions<PaymentSettings> paymentOptions) : ControllerBase
{
    [HttpPost("api/v1/dev/sepay/simulate-paid/{invoiceId:long}")]
    [ProducesResponseType(typeof(ApiResponse<SePayWebhookResultDto>), StatusCodes.Status200OK)]
    [ProducesResponseType(typeof(ApiResponse), StatusCodes.Status401Unauthorized)]
    [ProducesResponseType(typeof(ApiResponse), StatusCodes.Status403Forbidden)]
    [ProducesResponseType(typeof(ApiResponse), StatusCodes.Status404NotFound)]
    [ProducesResponseType(typeof(ApiResponse), StatusCodes.Status422UnprocessableEntity)]
    public async Task<IActionResult> SimulateSePayPaid(long invoiceId, CancellationToken ct)
    {
        if (!environment.IsDevelopment())
            return NotFound();

        if (User.Identity?.IsAuthenticated != true || !TryGetCustomerId(out var customerId))
            return Unauthorized(ApiResponse.Fail("Cannot identify customer identity from token.", "Auth.UserTokenInvalid"));

        if (!User.IsInRole(RoleConstants.Customer))
            return StatusCode(StatusCodes.Status403Forbidden, ApiResponse.Fail("Customer role required.", "Auth.Forbidden"));

        var invoice = await dbContext.Invoices
            .AsNoTracking()
            .FirstOrDefaultAsync(i => i.Id == invoiceId, ct);

        if (invoice is null)
            return NotFound(ApiResponse.Fail("Invoice not found.", "Invoice.NotFound"));

        if (invoice.CustomerId != customerId)
            return StatusCode(StatusCodes.Status403Forbidden, ApiResponse.Fail("You do not have permission to simulate payment for this invoice.", "Payment.Forbidden"));

        if (invoice.Status == InvoiceStatusConstants.Voided)
            return UnprocessableEntity(ApiResponse.Fail("Cannot simulate payment for a voided invoice.", "Invoice.Voided"));

        var remaining = Math.Max(0m, invoice.TotalAmount - invoice.PaidAmount);
        if (invoice.Status == InvoiceStatusConstants.Paid || remaining <= 0m)
        {
            return Ok(ApiResponse<SePayWebhookResultDto>.Ok(new SePayWebhookResultDto
            {
                Processed = true,
                Action = "already_paid",
                InvoiceId = invoice.Id,
                ReservationId = invoice.ReservationId
            }, "Invoice is already paid."));
        }

        var prefix = !string.IsNullOrWhiteSpace(paymentOptions.Value.SePay.InvoicePrefix)
            ? paymentOptions.Value.SePay.InvoicePrefix.Trim()
            : SePayConstants.DefaultInvoicePrefix;
        var transferContent = $"{prefix}{invoice.Id}";
        var uniqueSuffix = Guid.NewGuid().ToString("N")[..12].ToUpperInvariant();

        var payload = new SePayWebhookPayload
        {
            Id = Random.Shared.NextInt64(100_000_000L, 999_999_999_999L),
            Gateway = string.IsNullOrWhiteSpace(paymentOptions.Value.VietQr.BankCode)
                ? SePayConstants.DefaultBankCode
                : paymentOptions.Value.VietQr.BankCode,
            TransactionDate = DateTimeOffset.UtcNow.ToString("yyyy-MM-dd HH:mm:ss", CultureInfo.InvariantCulture),
            AccountNumber = paymentOptions.Value.VietQr.AccountNo ?? string.Empty,
            Code = transferContent,
            Content = $"{transferContent} DEV SIMULATE",
            Description = $"Local dev SePay simulation for invoice {invoice.InvoiceNo}",
            TransferType = SePayConstants.TransferTypeIn,
            TransferAmount = remaining,
            ReferenceCode = $"DEV-SIM-{invoice.Id}-{uniqueSuffix}"
        };

        var result = await paymentService.ProcessSePayWebhookWithResultAsync(payload, ct);
        return Ok(ApiResponse<SePayWebhookResultDto>.Ok(result, "Simulated SePay transfer processed successfully."));
    }

    private bool TryGetCustomerId(out long customerId)
    {
        customerId = 0;
        var claim = User.FindFirstValue(ClaimTypes.NameIdentifier);
        return !string.IsNullOrEmpty(claim) && long.TryParse(claim, out customerId);
    }
}
