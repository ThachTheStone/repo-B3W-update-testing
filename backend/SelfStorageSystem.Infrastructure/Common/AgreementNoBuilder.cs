using System.Globalization;
using System.Text.RegularExpressions;
using SelfStorageSystem.Domain.Constants;

namespace SelfStorageSystem.Infrastructure.Common;

public static partial class AgreementNoBuilder
{
    [GeneratedRegex(@"[^A-Z0-9-]+", RegexOptions.Compiled)]
    private static partial Regex InvalidFacilityCodeCharsRegex();

    [GeneratedRegex(@"-{2,}", RegexOptions.Compiled)]
    private static partial Regex RepeatedHyphensRegex();

    public static string Build(string? facilityCode, DateTimeOffset timestamp, long reservationId)
    {
        return Build(facilityCode, timestamp, reservationId.ToString("D4", CultureInfo.InvariantCulture));
    }

    public static string Build(string? facilityCode, DateTimeOffset timestamp, string suffix)
    {
        var datePart = timestamp.ToString("yyyyMMdd", CultureInfo.InvariantCulture);
        var normalizedFacility = NormalizeFacilityCode(facilityCode);

        return string.IsNullOrEmpty(normalizedFacility)
            ? $"{StaffConstants.AgreementPrefix}{datePart}-{suffix}"
            : $"{StaffConstants.AgreementPrefix}{normalizedFacility}-{datePart}-{suffix}";
    }

    private static string NormalizeFacilityCode(string? facilityCode)
    {
        if (string.IsNullOrWhiteSpace(facilityCode))
            return string.Empty;

        var upper = facilityCode.Trim().ToUpperInvariant();
        var cleaned = InvalidFacilityCodeCharsRegex().Replace(upper, "-");
        cleaned = RepeatedHyphensRegex().Replace(cleaned, "-").Trim('-');
        return cleaned;
    }
}
