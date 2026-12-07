using SelfStorageSystem.Domain.Constants;
using SelfStorageSystem.Domain.Exceptions;

namespace SelfStorageSystem.Tests;

public class BookingGoodsRulesTests
{
    [Theory]
    [InlineData("Burgundy sofa")]
    [InlineData("Drugstore display shelf")]
    [InlineData("Red furniture and documents")]
    [InlineData("Thực phẩm bổ sung")]
    [InlineData("quả sung")]
    [InlineData("hàng cam")]
    [InlineData("thuc pham bo sung")]
    [InlineData("qua sung")]
    [InlineData("hang cam")]
    public void ValidGoods_DoNotMatchSubstrings(string text) =>
        Assert.False(BookingGoodsRules.ContainsProhibitedContent(text));

    [Theory]
    [InlineData("Ma túy")]
    [InlineData("Ma tuý")]
    [InlineData("ma tuy")]
    [InlineData("MA   TUY")]
    [InlineData("ma-tuý")]
    [InlineData("ma tu\u0301y")]
    [InlineData("súng")]
    [InlineData("su\u0301ng")]
    [InlineData("hàng cấm")]
    [InlineData("guns")]
    [InlineData("drugs")]
    [InlineData("weapons")]
    [InlineData("gun, documents")]
    [InlineData("a drug.")]
    [InlineData("chất nổ")]
    public void ProhibitedGoods_MatchWholeWordsAfterNormalization(string text) =>
        Assert.True(BookingGoodsRules.ContainsProhibitedContent(text));

    [Fact]
    public void DescriptionLimitAndLegacyRecords()
    {
        Assert.Throws<AppValidationException>(() => BookingGoodsRules.Validate(new[] { "other" }, new string('x', 1001)));
        Assert.Empty(new SelfStorageSystem.Domain.Entities.Reservation().GoodsCategories);
    }
}
