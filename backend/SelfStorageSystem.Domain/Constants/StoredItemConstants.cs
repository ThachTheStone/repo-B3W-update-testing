namespace SelfStorageSystem.Domain.Constants;

public static class StoredItemCategoryConstants
{
    public const string Furniture = "furniture";
    public const string Electronics = "electronics";
    public const string Documents = "documents";
    public const string Clothing = "clothing";
    public const string Household = "household";
    public const string Personal = "personal";
    public const string Commercial = "commercial";
    public const string Food = "food";
    public const string Other = "other";

    public static readonly string[] ColdOnly = { Food };
    public static readonly string[] All = { Furniture, Electronics, Documents, Clothing, Household, Personal, Commercial, Food, Other };
}

public static class ItemRiskClassificationConstants
{
    public const string Standard = "standard";
    public const string Fragile = "fragile";
    public const string HighValue = "high_value";
    public const string SpecialCare = "special_care";

    public static readonly string[] All = { Standard, Fragile, HighValue, SpecialCare };
}

public static class StoredItemRulesConstants
{
    // Folding these words erases meaning: sung can be a fruit/supplement; hang cam can be oranges;
    // phao is a life buoy; kiem is "kiểm" (check); ma tau can be "mã tàu".
    // Keep this list and ProhibitedKeywords equal to frontend/src/domain/usecases/bookingGoods.js
    // (checked by bookingGoods.test.js).
    public static readonly string[] DiacriticSensitiveKeywords = { "súng", "hàng cấm", "pháo", "kiếm", "mã tấu" };

    public static readonly string[] ProhibitedKeywords =
    {
        "explosive", "flammable", "weapon", "weapons", "gun", "guns", "drug", "drugs", "illegal", "chemical", "poison",
        "chất nổ", "chất dễ cháy", "vũ khí", "ma túy", "hàng cấm", "hóa chất độc hại", "súng",
        // #76 (Q6): gas and compressed gas
        "bình gas", "bình ga", "khí gas", "khí nén", "gas cylinder", "propane", "butane", "lpg",
        // fuel
        "xăng", "xăng dầu", "dầu hỏa", "nhiên liệu", "gasoline", "petrol", "diesel", "kerosene", "fuel",
        // fireworks and ammunition
        "pháo", "pháo hoa", "thuốc nổ", "đạn dược", "viên đạn", "fireworks", "firecracker", "firecrackers", "ammunition", "ammo",
        // knives and other weapons
        "dao găm", "mã tấu", "kiếm", "lưỡi lê", "dagger", "sword", "machete",
        // narcotics
        "thuốc phiện", "cần sa", "thuốc lắc", "heroin", "cocaine", "opium", "cannabis", "marijuana", "methamphetamine",
        // dangerous chemicals and radioactive material
        "axit", "acid", "thuốc trừ sâu", "thuốc diệt chuột", "pesticide", "toxic", "phóng xạ", "radioactive",
        // live animals
        "động vật sống", "live animal", "live animals"
    };
}

public static class StoredItemMessages
{
    public const string DeclaredSuccess = "Declared stored items successfully.";
    public const string RetrievedSuccess = "Retrieved declared stored items successfully.";
    public const string UpdatedSuccess = "Stored item updated successfully.";
    public const string DeletedSuccess = "Stored item deleted successfully.";
}
