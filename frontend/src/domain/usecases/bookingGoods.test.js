import test from "node:test";
import assert from "node:assert/strict";
import { GOODS_CATEGORIES, filterGoodsCategories, getGoodsError } from "./bookingGoods.js";
test("goods use the existing eight categories and bilingual accent-insensitive search", () => {
  assert.equal(GOODS_CATEGORIES.length, 8);
  assert.deepEqual(filterGoodsCategories("QUAN AO").map(c => c.id), ["clothing"]);
  assert.deepEqual(filterGoodsCategories("furniture").map(c => c.id), ["furniture"]);
  assert.deepEqual(filterGoodsCategories("hồ sơ").map(c => c.id), ["documents"]);
  assert.deepEqual(filterGoodsCategories("zzzzz"), []);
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
  for (const text of ["Ma túy", "Ma tuý", "ma tuy", "MA   TUY", "ma-tuý", "ma tu\u0301y", "súng", "a drug."]) {
    assert.match(getGoodsError(["other"], text), /hàng cấm/, text);
    assert.match(getGoodsError(["other"], text, "en"), /prohibited/, text);
  }
  for (const text of ["Burgundy sofa", "Drugstore", "Drugstore display shelf"]) {
    assert.equal(getGoodsError(["other"], text), "", text);
  }
});
