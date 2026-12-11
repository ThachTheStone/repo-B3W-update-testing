using System.Globalization;
using System.Text;
using System.Text.RegularExpressions;
using SelfStorageSystem.Domain.Common;
using SelfStorageSystem.Domain.Exceptions;

namespace SelfStorageSystem.Domain.Constants;

public static class BookingGoodsRules
{
    public const int MaxDescriptionLength = 1000;

    public static string NormalizeSearch(string text)
    {
        var result = new StringBuilder();
        foreach (var c in text.Normalize(NormalizationForm.FormD).ToLowerInvariant())
            if (CharUnicodeInfo.GetUnicodeCategory(c) != UnicodeCategory.NonSpacingMark)
                result.Append(c == 'đ' ? 'd' : c);
        return Regex.Replace(result.ToString(), @"[^\p{L}\p{N}]+", " ").Trim();
    }

    public static bool ContainsProhibitedContent(string? text)
    {
        var words = " " + Regex.Replace((text ?? "").Normalize(NormalizationForm.FormC).ToLowerInvariant(), @"[^\p{L}\p{N}]+", " ").Trim() + " ";
        var folded = " " + NormalizeSearch(text ?? "") + " ";
        return StoredItemRulesConstants.ProhibitedKeywords.Any(keyword =>
            StoredItemRulesConstants.DiacriticSensitiveKeywords.Contains(keyword)
                ? words.Contains(" " + keyword + " ", StringComparison.Ordinal)
                : folded.Contains(" " + NormalizeSearch(keyword) + " ", StringComparison.Ordinal));
    }

    public static string[] Validate(IReadOnlyCollection<string>? categories, string? description, string? storageMode)
    {
        var validated = ValidateBasics(categories, description);
        ValidateStorageMode(validated, storageMode);
        return validated;
    }

    public static string[] Validate(IReadOnlyCollection<string>? categories, string? description) =>
        ValidateBasics(categories, description);

    public static void ValidateStorageMode(IReadOnlyCollection<string>? categories, string? storageMode)
    {
        if (categories != null
            && categories.Any(c => StoredItemCategoryConstants.ColdOnly.Contains(c))
            && !string.Equals(storageMode?.Trim(), "frozen", StringComparison.OrdinalIgnoreCase))
        {
            Fail("RequiresFrozenStorage", "Thực phẩm chỉ gửi được ở kho đông lạnh. Vui lòng chọn kho đông lạnh / Food can only be stored in a frozen unit.");
        }
    }

    private static string[] ValidateBasics(IReadOnlyCollection<string>? categories, string? description)
    {
        if (categories == null || categories.Count == 0)
            Fail("Required", "Vui lòng chọn ít nhất một loại hàng / Select at least one goods category.");
        if (categories!.Count > StoredItemCategoryConstants.All.Length ||
            categories.Any(c => c == null || !StoredItemCategoryConstants.All.Contains(c)))
            Fail("InvalidCategory", "Loại hàng không hợp lệ / Invalid goods category.");
        if (description?.Length > MaxDescriptionLength)
            Fail("DescriptionTooLong", "Mô tả tối đa 1000 ký tự / Description must not exceed 1000 characters.");
        if (categories.Contains(StoredItemCategoryConstants.Other) && string.IsNullOrWhiteSpace(description))
            Fail("DescriptionRequired", "Vui lòng mô tả hàng khác / Describe the other goods you plan to store.");
        if (ContainsProhibitedContent(description))
            Fail("ProhibitedContent", "Mô tả có từ khóa hàng cấm. Vui lòng kiểm tra lại / Description contains prohibited goods keywords. Please review it.");
        return categories.Distinct().ToArray();
    }

    private static void Fail(string code, string message) =>
        throw AppException.FromError(Error.Validation("BookingGoods." + code, message));
}
