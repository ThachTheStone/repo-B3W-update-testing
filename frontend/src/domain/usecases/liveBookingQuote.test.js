import test from 'node:test';
import assert from 'node:assert/strict';
import { getLiveBookingQuote } from './liveBookingQuote.js';

test('multi-month quote shows contract total separately from first payment, including a promotion', () => {
  const result = getLiveBookingQuote({
    baseMonthlyRate: 850000, durationMonths: 3, rentSubtotal: 2550000,
    depositAmount: 850000, bookingFee: 50000, discountAmount: 100000,
    taxAmount: 64000, totalTaxAmount: 200000,
    firstPaymentAmount: 1714000, totalContractAmount: 3550000,
  });
  assert.equal(result.total, result.storage + result.deposit + result.bookingFee + result.tax - result.discount);
  assert.equal(result.total, 3550000);
  assert.equal(result.firstPayment, 1714000);
  assert.notEqual(result.firstPayment, result.total);
});
