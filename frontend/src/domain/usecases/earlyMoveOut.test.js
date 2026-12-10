import test from "node:test";
import assert from "node:assert/strict";
import { EARLY_MOVE_OUT_NOTICE, earlyMoveOutDays, earlyMoveOutWarning } from "./earlyMoveOut.js";

test("#72: counts the unused days when moving out before the end date", () => {
  assert.equal(earlyMoveOutDays("2026-12-15", "2027-01-08"), 24);
  assert.equal(earlyMoveOutDays("2026-12-08", "2027-01-08"), 31);
  assert.equal(earlyMoveOutDays("2027-01-07", "2027-01-08"), 1);
});

test("#72: no warning on or after the end date, or without dates", () => {
  assert.equal(earlyMoveOutDays("2027-01-08", "2027-01-08"), 0);
  assert.equal(earlyMoveOutDays("2027-01-09", "2027-01-08"), 0);
  assert.equal(earlyMoveOutDays("", "2027-01-08"), 0);
  assert.equal(earlyMoveOutDays("2026-12-15", ""), 0);
  assert.equal(earlyMoveOutWarning(0, "vi"), "");
});

test("early move-out warning shows tiered % refund in both languages", () => {
  assert.equal(earlyMoveOutWarning(24, "vi"), "Bạn trả kho sớm 24 ngày: được hoàn 50% tiền thuê chưa sử dụng đã thanh toán.");
  assert.equal(earlyMoveOutWarning(10, "vi"), "Bạn trả kho sớm 10 ngày: được hoàn 30% tiền thuê chưa sử dụng đã thanh toán.");
  assert.equal(earlyMoveOutWarning(5, "vi"), "Bạn trả kho sớm 5 ngày (dưới 7 ngày): không hoàn tiền thuê còn lại (0%).");
  assert.equal(earlyMoveOutWarning(1, "en"), "You are moving out 1 day early (under 7 days): unused rent is not refunded (0%).");
  assert.match(earlyMoveOutWarning(15, "en"), /50% refund/);
  assert.match(EARLY_MOVE_OUT_NOTICE.vi, /50%/);
});
