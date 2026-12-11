// Events are hints: re-fetch authoritative payment status; never trust event data as proof of payment.
export function subscribePaymentRefresh(subscribe, order, refresh) {
  const handler = (data) => {
    const matches = ["paymentId", "reservationId", "invoiceId"].some(key =>
      order?.[key] != null && data?.[key] != null && String(order[key]) === String(data[key]));
    if (matches) refresh();
  };
  const off = ["PaymentConfirmed", "PaymentSucceeded", "ReservationConfirmed", "PaymentPartialReceived"]
    .map(event => subscribe(event, handler));
  return () => off.forEach(unsubscribe => unsubscribe?.());
}
