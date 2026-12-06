import test from 'node:test';
import assert from 'node:assert/strict';
import { getBookingQuotePreview } from '../../data/bookingQuotePreview.js';
test('air conditioning adds 200000 per rental month and toggles off without changing other fees', () => {
  for (const duration of ['1 tháng', '3 tháng', '6 tháng', '1+ năm', 'unknown', 'Dưới 1 tháng']) {
    const months = duration === '1+ năm' ? 12 : parseInt(duration, 10) || 1;
    for (const pickup of [false, true]) {
      for (const promo of [false, true]) {
        const args = { duration, pickup, promo, shippingReady: true };
        const off = getBookingQuotePreview(args);
        const on = getBookingQuotePreview({ ...args, ac: true });
        assert.equal(on.total - off.total, months * 200000);
        assert.equal(on.subtotal - off.subtotal, months * 200000);
        assert.equal(on.airConditioning, months * 200000);
        assert.equal(on.tax, off.tax);
        assert.equal(on.deposit, off.deposit);
        assert.deepEqual(getBookingQuotePreview({ ...args, ac: false }), off);
      }
    }
  }
});
test('air conditioning does not bypass an unfinished shipping estimate', () => {
  const quote = getBookingQuotePreview({ pickup: true, shippingReady: false, ac: true, duration: '3 tháng' });
  assert.equal(quote.total, null);
  assert.equal(quote.subtotal, null);
  assert.equal(quote.airConditioning, 600000);
});
