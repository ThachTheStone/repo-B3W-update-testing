// SePay / VietQR third-party QR configuration for customer QR checkout.
// Override any field in fe/.env.local using VITE_SEPAY_* variables.
export const SEPAY_ORDER_STORAGE_KEY = "gobox:qr-payment-order";

const env = (typeof import.meta !== "undefined" && import.meta.env) || {};

export const SEPAY_CONFIG = Object.freeze({
  qrBaseUrl: (env.VITE_SEPAY_QR_BASE_URL || "https://qr.sepay.vn/img").replace(/\/+$/, ""),
  fallbackBaseUrl: "https://vietqr.app/img",
  bankCode: env.VITE_SEPAY_BANK_CODE || "Techcombank",
  bankDisplayName: env.VITE_SEPAY_BANK_NAME || "Techcombank (Ngân hàng Kỹ Thương Việt Nam)",
  accountNo: env.VITE_SEPAY_ACCOUNT_NO || "19072510876018",
  accountName: env.VITE_SEPAY_ACCOUNT_NAME || "NGUYEN TAN DUNG",
  template: env.VITE_SEPAY_QR_TEMPLATE || "compact",
});

export function buildSePayQrUrl({ amount, description, bankCode, accountNo, template } = {}) {
  const params = new URLSearchParams({
    acc: accountNo || SEPAY_CONFIG.accountNo,
    bank: bankCode || SEPAY_CONFIG.bankCode,
    template: template || SEPAY_CONFIG.template,
  });
  const cleanAmount = Math.round(Number(amount) || 0);
  if (cleanAmount > 0) params.set("amount", String(cleanAmount));
  if (description) params.set("des", String(description));
  return `${SEPAY_CONFIG.qrBaseUrl}?${params.toString()}`;
}

export function buildVietQrFallbackUrl({ amount, description, bankCode, accountNo, accountName } = {}) {
  const params = new URLSearchParams({
    bank: bankCode || SEPAY_CONFIG.bankCode,
    acc: accountNo || SEPAY_CONFIG.accountNo,
    template: "qronly",
    showinfo: "false",
    holder: accountName || SEPAY_CONFIG.accountName,
  });
  const cleanAmount = Math.round(Number(amount) || 0);
  if (cleanAmount > 0) params.set("amount", String(cleanAmount));
  if (description) params.set("des", String(description));
  return `${SEPAY_CONFIG.fallbackBaseUrl}?${params.toString()}`;
}

export function buildBookingQrOrder({ draft, facility, selectedSize, serviceName, quote, promoCode }) {
  const d = draft?.date ? new Date(draft.date) : null;
  const stamp = d
    ? `${d.getFullYear()}${String(d.getMonth() + 1).padStart(2, "0")}${String(d.getDate()).padStart(2, "0")}`
    : "";
  const randomSuffix = String(Math.floor(Math.random() * 100000)).padStart(5, "0");
  const durationLabel = draft?.duration === "unknown" ? "Chưa xác định" : draft?.duration || "";
  const dateLabel = d ? `${d.toLocaleDateString("vi-VN")}${draft?.time ? ` · ${draft.time}` : ""}` : "";
  const now = Date.now();
  const isPickup = draft?.service === "pickup";

  return {
    code: `RSV${stamp}${randomSuffix}`,
    amount: quote?.total || 0,
    createdAt: now,
    expiresAt: now + 15 * 60 * 1000,
    facility: isPickup ? "Lấy hàng tận nhà" : facility?.name || "",
    size: selectedSize?.name || "",
    duration: durationLabel,
    date: dateLabel,
    email: draft?.email?.trim() || "",
    customer: {
      name: draft?.name?.trim() || "",
      email: draft?.email?.trim() || "",
      phone: draft?.phone?.trim() || "",
      pickupAddress: isPickup ? (draft?.pickupAddress || "").trim() : "",
    },
    storage: {
      serviceId: draft?.service || "",
      serviceName: serviceName || (isPickup ? "Lấy hàng tận nhà" : "Giao tại kho"),
      facilityName: facility?.name || "",
      facilityCode: facility?.code || "",
      facilityAddress: [facility?.address, facility?.city].filter(Boolean).join(", "),
      sizeName: selectedSize?.name || "",
      dimensions: selectedSize?.dimensions || "",
      volume: draft?.volume || "",
      ac: Boolean(draft?.ac),
      duration: durationLabel,
      date: dateLabel,
    },
    breakdown: quote
      ? {
          storage: quote.storage,
          shipping: quote.shipping,
          subtotal: quote.subtotal,
          tax: quote.tax,
          deposit: quote.deposit,
          discount: quote.discount,
          promoCode: promoCode || "",
          total: quote.total,
        }
      : null,
  };
}
