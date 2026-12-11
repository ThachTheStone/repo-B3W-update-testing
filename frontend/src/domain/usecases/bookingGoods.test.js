import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { GOODS_CATEGORIES, PROHIBITED_GOODS_KEYWORDS, DIACRITIC_SENSITIVE_KEYWORDS, containsProhibitedGoods, filterGoodsCategories, getGoodsError } from "./bookingGoods.js";
test("goods use the nine categories including frozen food and bilingual accent-insensitive search", () => {
  assert.equal(GOODS_CATEGORIES.length, 9);
  assert.deepEqual(filterGoodsCategories("QUAN AO").map(c => c.id), ["clothing"]);
  assert.deepEqual(filterGoodsCategories("dong lanh").map(c => c.id), ["food"]);
  assert.deepEqual(filterGoodsCategories("furniture").map(c => c.id), ["furniture"]);
  assert.deepEqual(filterGoodsCategories("hồ sơ").map(c => c.id), ["documents"]);
  assert.deepEqual(filterGoodsCategories("zzzzz"), []);
});
test("food requires frozen storage and allows other categories on frozen", () => {
  assert.equal(getGoodsError(["food"], "", "vi", "frozen"), "");
  assert.equal(getGoodsError(["furniture"], "", "vi", "frozen"), "");
  assert.match(getGoodsError(["food"], "", "vi", "standard"), /kho đông lạnh/);
  assert.match(getGoodsError(["food"], "", "en", null), /frozen unit/);
});
test("goods require a category and a nonblank description for Other", () => {
  assert.ok(getGoodsError([], ""));
  assert.ok(getGoodsError(["other"], "   "));
  assert.ok(getGoodsError(["unknown"], ""));
  assert.equal(getGoodsError(["furniture", "other"], "Burgundy sofa"), "");
  assert.equal(getGoodsError(["documents"], ""), "");
  assert.ok(getGoodsError(["other"], "a".repeat(1001)));
});

test("prohibited goods match whole words and Vietnamese spelling variants", () => {
  for (const text of ["Ma túy", "Ma tuý", "ma tuy", "MA   TUY", "ma-tuý", "ma tu\u0301y", "súng", "su\u0301ng", "hàng cấm", "guns", "drugs", "weapons", "a drug."]) {
    assert.match(getGoodsError(["other"], text), /hàng cấm/, text);
    assert.match(getGoodsError(["other"], text, "en"), /prohibited/, text);
  }
  for (const text of ["Burgundy sofa", "Drugstore", "Drugstore display shelf", "Thực phẩm bổ sung", "quả sung", "hàng cam", "thuc pham bo sung", "qua sung", "hang cam"]) {
    assert.equal(getGoodsError(["other"], text), "", text);
  }
});

test("#76: new prohibited keywords block dangerous goods and keep common goods", () => {
  for (const text of ["Bình gas", "binh ga mini", "xăng dầu", "can xang 20 lit", "thuốc phiện", "dao găm", "Pháo hoa Tết", "thanh kiếm cổ", "cần sa khô", "đạn dược", "axit sunfuric", "thuốc trừ sâu", "động vật sống", "propane tank", "diesel"])
    assert.equal(containsProhibitedGoods(text), true, text);
  for (const text of ["Phao cứu sinh và áo phao", "Kiểm tra hộp sách cũ", "Máy nén khí mini", "Bộ dao kéo nhà bếp", "Đồ chơi cho thú cưng", "Tủ lạnh, máy giặt"])
    assert.equal(containsProhibitedGoods(text), false, text);
});

test("#76: keyword lists match the backend StoredItemRulesConstants", () => {
  const cs = readFileSync(new URL("../../../../backend/SelfStorageSystem.Domain/Constants/StoredItemConstants.cs", import.meta.url), "utf8");
  const strings = block => [...block.matchAll(/"([^"]*)"/g)].map(m => m[1]);
  const keywords = strings(cs.match(/ProhibitedKeywords\s*=\s*\{([\s\S]*?)\};/)[1].replace(/\/\/.*$/gm, ""));
  const sensitive = strings(cs.match(/DiacriticSensitiveKeywords\s*=\s*\{([^}]*)\}/)[1]);
  assert.deepEqual(PROHIBITED_GOODS_KEYWORDS, keywords);
  assert.deepEqual([...DIACRITIC_SENSITIVE_KEYWORDS], sensitive);
});
