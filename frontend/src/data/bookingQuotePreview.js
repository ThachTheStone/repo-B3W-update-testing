// Preview pricing only; replace with the backend quote before real checkout.
export function getBookingQuotePreview({ pickup, shippingReady, promo, ac = false, duration = "1 tháng" }) {
  const months = duration === "1+ năm" ? 12 : duration === "unknown" || duration === "Dưới 1 tháng" ? 1 : Math.max(1, parseInt(duration, 10) || 1);
  const airConditioning = ac ? 200000 * months : 0;
  return {
    storage: 850000,
    airConditioning,
    months,
    shipping: pickup ? (shippingReady ? 250000 : null) : 0,
    subtotal: pickup ? (shippingReady ? 1100000 + airConditioning : null) : 850000 + airConditioning,
    tax: pickup ? (shippingReady ? 88000 : null) : 68000,
    deposit: 850000,
    discount: promo ? 100000 : 0,
    total: pickup ? (shippingReady ? (promo ? 1938000 : 2038000) + airConditioning : null) : (promo ? 1668000 : 1768000) + airConditioning,
  };
}
export const quoteMoney = (value) => value == null ? "Chờ ước tính" : `${new Intl.NumberFormat("vi-VN").format(value)} đ`;
