using System.Globalization;
using SelfStorageSystem.Application.Settings;
using SelfStorageSystem.Domain.Constants;

namespace SelfStorageSystem.Infrastructure.Common;

public static class VietQrUrlBuilder
{
    public static string Build(VietQrConfig? config, decimal amount, string? content)
    {
        if (config == null)
        {
            return string.Empty;
        }

        var accountNo = config.AccountNo?.Trim();
        if (string.IsNullOrWhiteSpace(accountNo) ||
            accountNo.StartsWith("__SET_", StringComparison.OrdinalIgnoreCase) ||
            accountNo.Contains("CHANGE_ME", StringComparison.OrdinalIgnoreCase))
        {
            return string.Empty;
        }

        var baseUrl = string.IsNullOrWhiteSpace(config.BaseUrl) ? SePayConstants.DefaultBaseUrl : config.BaseUrl.TrimEnd('/');
        var bank = string.IsNullOrWhiteSpace(config.BankCode) ? SePayConstants.DefaultBankCode : config.BankCode.Trim();
        var template = string.IsNullOrWhiteSpace(config.Template) ? SePayConstants.DefaultTemplate : config.Template.Trim();
        var accountName = config.AccountName?.Trim() ?? string.Empty;

        var url = $"{baseUrl}?bank={Uri.EscapeDataString(bank)}&acc={Uri.EscapeDataString(accountNo)}&template={Uri.EscapeDataString(template)}&showinfo={(config.ShowInfo ? "true" : "false")}&holder={Uri.EscapeDataString(accountName)}";
        if (amount > 0)
        {
            url += $"&amount={((long)amount).ToString(CultureInfo.InvariantCulture)}";
        }
        if (!string.IsNullOrWhiteSpace(content))
        {
            url += $"&des={Uri.EscapeDataString(content)}";
        }
        return url;
    }
}
