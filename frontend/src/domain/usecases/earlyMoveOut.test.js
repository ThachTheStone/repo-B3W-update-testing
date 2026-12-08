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

test("#72: warning names the number of days in both languages", () => {
  assert.equal(earlyMoveOutWarning(24, "vi"), "Bạn trả kho sớm 24 ngày. Tiền thuê của 24 ngày này không được hoàn.");
  assert.equal(earlyMoveOutWarning(1, "en"), "You are moving out 1 day early. The rent for this day is not refunded.");
  assert.match(earlyMoveOutWarning(5, "en"), /5 days early/);
  assert.match(EARLY_MOVE_OUT_NOTICE.vi, /không được hoàn tiền thuê/);
});
