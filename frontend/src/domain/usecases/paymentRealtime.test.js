import test from "node:test";
import assert from "node:assert/strict";
import { subscribePaymentRefresh } from "./paymentRealtime.js";
test("matching payment events refresh status; unrelated events do not; cleanup unsubscribes", () => {
  const handlers = new Map(); let refreshed = 0;
  const stop = subscribePaymentRefresh((event,fn) => {handlers.set(event,fn); return () => handlers.delete(event);}, {paymentId:12,invoiceId:34,reservationId:56}, () => refreshed++);
  handlers.get("PaymentSucceeded")({paymentId:999});
  handlers.get("ReservationConfirmed")({});
  assert.equal(refreshed,0);
  handlers.get("PaymentSucceeded")({paymentId:"12",status:"paid"});
  handlers.get("ReservationConfirmed")({reservationId:56});
  handlers.get("PaymentConfirmed")({invoiceId:34});
  handlers.get("PaymentPartialReceived")({paymentId:12});
  assert.equal(refreshed,4);
  stop(); assert.equal(handlers.size,0);
});
