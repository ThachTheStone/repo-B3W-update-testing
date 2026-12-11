import { test } from "node:test";
import assert from "node:assert/strict";
import {
  activeCustomerNavKey,
  canAccessStorageAgreement,
  canFetchAccessCredentials,
  canFetchStoredItems,
  isAwaitingHandoverRental,
  isEndedAgreementStatus,
  isSuspendedStorageRental,
  parseValidAgreementId,
} from "./storageEntryAccess.js";

test("parseValidAgreementId accepts positive safe integers and rejects malformed inputs", () => {
  assert.equal(parseValidAgreementId(13), 13);
  assert.equal(parseValidAgreementId("13"), 13);
  assert.equal(parseValidAgreementId(" 42 "), 42);
  assert.equal(parseValidAgreementId(""), null);
  assert.equal(parseValidAgreementId(null), null);
  assert.equal(parseValidAgreementId(undefined), null);
  assert.equal(parseValidAgreementId(0), null);
  assert.equal(parseValidAgreementId(-5), null);
  assert.equal(parseValidAgreementId("0"), null);
  assert.equal(parseValidAgreementId("-1"), null);
  assert.equal(parseValidAgreementId("13.5"), null);
  assert.equal(parseValidAgreementId("1e2"), null);
  assert.equal(parseValidAgreementId("13abc"), null);
  assert.equal(parseValidAgreementId(Number.MAX_SAFE_INTEGER + 1), null);
});

test("canAccessStorageAgreement aligns My Units entry button and useAccessControl with backend lifecycle", () => {
  for (const status of ["active", "expiring_soon", "extended", "move_out_scheduled", "draft", "scheduled", "overdue", "defaulted", "suspended"]) {
    assert.equal(canAccessStorageAgreement({ agreementId: 1, status }), true, `Expected ${status} to be eligible`);
  }

  for (const status of ["checkout_pending", "terminated", "completed", "ended", "cancelled", ""]) {
    assert.equal(canAccessStorageAgreement({ agreementId: 1, status }), false, `Expected ${status} to be excluded`);
  }

  assert.equal(canAccessStorageAgreement({ agreementId: 1, status: "active", isReservationFallback: true }), false);
  assert.equal(canAccessStorageAgreement(null), false);
});

test("isEndedAgreementStatus treats cancelled alongside terminated/completed/ended", () => {
  for (const status of ["terminated", "completed", "ended", "cancelled"]) {
    assert.equal(isEndedAgreementStatus(status), true);
  }
  assert.equal(isEndedAgreementStatus("checkout_pending"), false);
  assert.equal(isEndedAgreementStatus("active"), false);
});

test("handover, suspension, credentials, and stored-item gating follow unlock rules", () => {
  const activeRental = { agreementId: 13, status: "active", checkedInAt: "2026-12-01T00:00:00Z" };
  const expiringRental = { agreementId: 14, status: "expiring_soon", checkedInAt: "2026-12-01T00:00:00Z" };
  const moveOutScheduledRental = { agreementId: 15, status: "move_out_scheduled", checkedInAt: "2026-12-01T00:00:00Z" };
  const draftRental = { agreementId: 12, status: "draft", checkedInAt: null };
  const scheduledRental = { agreementId: 16, status: "scheduled", checkedInAt: null };
  const overdueRental = { agreementId: 17, status: "overdue", checkedInAt: "2026-12-01T00:00:00Z", hasOverdueDebt: true };
  const checkoutPendingRental = { agreementId: 18, status: "checkout_pending", checkedInAt: "2026-12-01T00:00:00Z" };

  assert.equal(isAwaitingHandoverRental(draftRental), true);
  assert.equal(isAwaitingHandoverRental(scheduledRental), true);
  assert.equal(isAwaitingHandoverRental(activeRental), false);

  assert.equal(canFetchAccessCredentials(activeRental), true);
  assert.equal(canFetchAccessCredentials(expiringRental), true);
  assert.equal(canFetchAccessCredentials(moveOutScheduledRental), true);
  assert.equal(canFetchAccessCredentials(draftRental), false);
  assert.equal(canFetchAccessCredentials(scheduledRental), false);
  assert.equal(canFetchAccessCredentials(checkoutPendingRental), false);

  assert.equal(canFetchStoredItems(activeRental, false), false);
  assert.equal(canFetchStoredItems(activeRental, true), true);
  assert.equal(canFetchStoredItems(expiringRental, true), true);
  assert.equal(canFetchStoredItems(draftRental, true), false);
  assert.equal(canFetchStoredItems(checkoutPendingRental, true), false);
  assert.equal(canFetchStoredItems(null, true), false);

  assert.equal(isSuspendedStorageRental(overdueRental), true);
  assert.equal(isSuspendedStorageRental(activeRental, { status: "suspended" }), true);
  assert.equal(isSuspendedStorageRental(activeRental, { status: "revoked" }), true);
  assert.equal(isSuspendedStorageRental(activeRental, { status: "active" }), false);
});

test("activeCustomerNavKey highlights My Units on /customer/storage-pass and Rent on /storage", () => {
  assert.equal(activeCustomerNavKey("/customer/my-units"), "my-units");
  assert.equal(activeCustomerNavKey("/customer/storage-pass"), "my-units");
  assert.equal(activeCustomerNavKey("/customer/storage-pass/13"), "my-units");
  assert.equal(activeCustomerNavKey("/customer/dashboard"), "dashboard");
  assert.equal(activeCustomerNavKey("/customer/booking"), "rent");
  assert.equal(activeCustomerNavKey("/customer/qr-payment"), "rent");
  assert.equal(activeCustomerNavKey("/storage"), "rent");
});
