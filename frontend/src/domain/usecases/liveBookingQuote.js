// Keep the full contract breakdown separate from the amount due at checkout.
export function getLiveBookingQuote(pricing) {
  return {
    storage: pricing.rentSubtotal,
    months: pricing.durationMonths,
    shipping: 0,
    airConditioning: 0,
    subtotal: pricing.rentSubtotal,
    tax: pricing.totalTaxAmount,
    deposit: pricing.depositAmount,
    discount: pricing.discountAmount,
    bookingFee: pricing.bookingFee,
    total: pricing.totalContractAmount,
    firstPayment: pricing.firstPaymentAmount,
  };
}
