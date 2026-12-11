export const GOODS_CATEGORIES = [
  { id: "furniture", vi: "Đồ nội thất", en: "Furniture", keywords: "ban ghe tu giuong sofa table chair cabinet bed" },
  { id: "electronics", vi: "Thiết bị điện tử", en: "Electronics", keywords: "may tinh tivi laptop computer tv" },
  { id: "documents", vi: "Tài liệu, hồ sơ", en: "Documents", keywords: "sach giay to books files papers" },
  { id: "clothing", vi: "Quần áo", en: "Clothing", keywords: "giay dep ao quan shoes clothes" },
  { id: "household", vi: "Đồ gia dụng", en: "Household goods", keywords: "bep noi chen bat appliances kitchen" },
  { id: "personal", vi: "Đồ dùng cá nhân", en: "Personal belongings", keywords: "vali hanh ly luggage suitcase" },
  { id: "commercial", vi: "Hàng kinh doanh", en: "Commercial goods", keywords: "hang hoa ban hang stock inventory merchandise" },
  { id: "food", vi: "Thực phẩm đông lạnh", en: "Frozen food", keywords: "thuc pham hai san thit ca dong lanh food seafood meat frozen", coldOnly: true },
  { id: "other", vi: "Khác", en: "Other", keywords: "khac other" },
];
export const isCategoryAllowedForStorage = (category, storageMode) =>
  !category?.coldOnly || storageMode === "frozen";
export const normalizeGoodsSearch = (value) => String(value || "").normalize("NFD")
  .replace(/[\u0300-\u036f]/g, "").replace(/đ/g, "d").replace(/Đ/g, "D").toLowerCase().trim();
export function filterGoodsCategories(query) {
  const words = normalizeGoodsSearch(query).split(/\s+/).filter(Boolean);
  return GOODS_CATEGORIES.filter(c => words.every(word => normalizeGoodsSearch(`${c.vi} ${c.en} ${c.keywords}`).includes(word)));
}
// Early feedback only; the backend validates every reservation independently.
export const PROHIBITED_GOODS_KEYWORDS = [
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
  "động vật sống", "live animal", "live animals",
];
// Keep ambiguous Vietnamese words accent-sensitive, matching BookingGoodsRules in BE.
export const DIACRITIC_SENSITIVE_KEYWORDS = new Set(["súng", "hàng cấm", "pháo", "kiếm", "mã tấu"]);
const normalizeGoodsWords = value => normalizeGoodsSearch(value).replace(/[^\p{L}\p{N}]+/gu, " ").trim();
export function containsProhibitedGoods(description) {
  const words = ` ${String(description || "").normalize("NFC").toLowerCase().replace(/[^\p{L}\p{N}]+/gu, " ").trim()} `;
  const folded = ` ${normalizeGoodsWords(description)} `;
  return PROHIBITED_GOODS_KEYWORDS.some(keyword => DIACRITIC_SENSITIVE_KEYWORDS.has(keyword)
    ? words.includes(` ${keyword} `)
    : folded.includes(` ${normalizeGoodsWords(keyword)} `));
}
export function getGoodsError(categories, description, lang = "vi", storageMode) {
  const en = lang === "en";
  if (!Array.isArray(categories) || !categories.length) return en ? "Select at least one goods category." : "Vui lòng chọn ít nhất một loại hàng.";
  if (categories.some(id => !GOODS_CATEGORIES.some(c => c.id === id))) return en ? "Invalid goods category." : "Loại hàng không hợp lệ.";
  const hasColdOnly = categories.some(id => GOODS_CATEGORIES.find(c => c.id === id)?.coldOnly);
  if (hasColdOnly && storageMode !== undefined && storageMode !== "frozen") {
    return en
      ? "Frozen food can only be stored in a frozen unit. Please choose frozen storage."
      : "Thực phẩm chỉ gửi được ở kho đông lạnh. Vui lòng chọn kho đông lạnh.";
  }
  if (categories.includes("other") && !description?.trim()) return en ? "Describe the other goods you plan to store." : "Vui lòng mô tả hàng bạn muốn gửi ở mục Khác.";
  if (description?.length > 1000) return en ? "Description must not exceed 1000 characters." : "Mô tả tối đa 1000 ký tự.";
  if (containsProhibitedGoods(description)) return en
    ? "The description contains a prohibited goods keyword. Please review your declaration before continuing."
    : "Mô tả có từ khóa hàng cấm. Vui lòng kiểm tra lại khai báo trước khi tiếp tục.";
  return "";
}
