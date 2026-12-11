import test from "node:test";
import assert from "node:assert/strict";
import { settleDepositWithUnpaidRent } from "./moveOutSettlement.js";

test("no unpaid rent keeps the full deposit", () => {
  assert.deepEqual(settleDepositWithUnpaidRent(100000, 0), {
    originalDeposit: 100000,
    debtDeduction: 0,
    depositAfterDebt: 100000,
  });
});

test("unpaid rent is taken from the deposit first", () => {
  assert.equal(settleDepositWithUnpaidRent(100000, 30000).depositAfterDebt, 70000);
});

test("debt larger than the deposit uses the whole deposit and never goes negative", () => {
  assert.deepEqual(settleDepositWithUnpaidRent(100000, 250000), {
    originalDeposit: 100000,
    debtDeduction: 100000,
    depositAfterDebt: 0,
  });
});

test("missing values count as zero", () => {
  assert.equal(settleDepositWithUnpaidRent(undefined, null).depositAfterDebt, 0);
});
