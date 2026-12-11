import test from "node:test";
import assert from "node:assert/strict";
import { refundBank, hasRefundBank, requireRefundPayout, uploadRefundProof, isDepositSettlementRefund, resolveRefundDisplay } from "./refundPayout.js";
const bank = { bankName: " VCB ", bankAccountNumber: " 0123456789 ", bankAccountHolder: " CUSTOMER TEST " };
test("payout requires server bank fields and real transaction reference", () => {
  assert.equal(hasRefundBank({ customerName: "Customer", reason: '{"acc":"fake"}' }), false);
  assert.equal(hasRefundBank({ ...bank, bankAccountNumber: " " }), false);
  assert.throws(() => requireRefundPayout({}, "TX-123"));
  assert.throws(() => requireRefundPayout(bank, " "));
  assert.doesNotThrow(() => requireRefundPayout(bank, " TX-123 "));
  assert.equal(refundBank(bank).accountNumber, "0123456789");
});
test("failed or invalid uploads never become payout proof", async () => {
  await assert.rejects(uploadRefundProof({}, async () => { throw new Error("offline"); }));
  for (const url of ["", "local://proof.png", "data:image/png;base64,abc", "blob:preview"]) {
    await assert.rejects(uploadRefundProof({}, async () => ({ url })));
  }
  assert.equal(await uploadRefundProof({}, async () => ({ url: "https://cdn.example.test/proof.png" })), "https://cdn.example.test/proof.png");
  assert.equal(await uploadRefundProof(null, () => { throw new Error("must not upload"); }), "");
});
test("#103: cancellation refund above deposit is shown and paid at its full amount", () => {
  const cancel = { refundType: "cancellation", amount: 250000, originalDeposit: 100000, estimatedDeductions: 0, recommendedRefundAmount: 100000 };
  assert.equal(isDepositSettlementRefund(cancel), false);
  assert.deepEqual(resolveRefundDisplay(cancel), { isDepositSettlement: false, baseAmount: 250000, deductions: 0, netRefund: 250000 });
  const legacy = { amount: 250000, originalDeposit: 100000, recommendedRefundAmount: 100000 };
  assert.equal(resolveRefundDisplay(legacy).netRefund, 250000);
  assert.equal(resolveRefundDisplay({ refundType: "payment_adjustment", amount: 50000, originalDeposit: 100000 }).netRefund, 50000);
});
test("#103: move-out deposit settlement still uses deposit minus deductions", () => {
  const moveOut = { refundType: "deposit_settlement", amount: 1000000, originalDeposit: 1000000, estimatedDeductions: 200000, recommendedRefundAmount: 800000 };
  assert.deepEqual(resolveRefundDisplay(moveOut), { isDepositSettlement: true, baseAmount: 1000000, deductions: 200000, netRefund: 800000 });
  const recorded = { refundType: "deposit_settlement", amount: 70000, originalDeposit: 100000, estimatedDeductions: 0, recommendedRefundAmount: 70000 };
  assert.equal(resolveRefundDisplay(recorded).deductions, 30000);
});
