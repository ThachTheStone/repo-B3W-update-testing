// Frontend fixtures only. Replace this adapter with a BE quote response; no pricing formula here.
export function getBookingQuotePreview({ pickup, shippingReady, promo }) {
  return {
    storage: 850000,
    shipping: pickup ? (shippingReady ? 250000 : null) : 0,
    subtotal: pickup ? (shippingReady ? 1100000 : null) : 850000,
    tax: pickup ? (shippingReady ? 88000 : null) : 68000,
    deposit: 850000,
    discount: promo ? 100000 : 0,
    total: pickup ? (shippingReady ? (promo ? 1938000 : 2038000) : null) : (promo ? 1668000 : 1768000),
  };
}
export const quoteMoney = (value) => value == null ? "Chờ ước tính" : `${new Intl.NumberFormat("vi-VN").format(value)} đ`;
