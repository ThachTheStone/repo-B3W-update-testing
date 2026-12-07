import test from "node:test";
import assert from "node:assert/strict";
import { refundBank, hasRefundBank, requireRefundPayout, uploadRefundProof } from "./refundPayout.js";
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
