import test from "node:test";
import assert from "node:assert/strict";
import { buildBookingQrOrder, buildSePayQrUrl, buildVietQrFallbackUrl } from "../../constants/sepayConfig.js";

test("buildSePayQrUrl builds valid SePay QR URL with bank, account, amount and memo", () => {
  const url = new URL(buildSePayQrUrl({ amount: 1768000, description: "RSV2026120612345" }));
  assert.equal(url.origin, "https://qr.sepay.vn");
  assert.equal(url.pathname, "/img");
  assert.equal(url.searchParams.get("bank"), "Techcombank");
  assert.equal(url.searchParams.get("acc"), "19072510876018");
  assert.equal(url.searchParams.get("amount"), "1768000");
  assert.equal(url.searchParams.get("des"), "RSV2026120612345");
});

test("buildVietQrFallbackUrl includes holder and qronly template", () => {
  const url = new URL(buildVietQrFallbackUrl({ amount: 500000, description: "RSV001" }));
  assert.equal(url.origin, "https://vietqr.app");
  assert.equal(url.searchParams.get("template"), "qronly");
  assert.equal(url.searchParams.get("amount"), "500000");
  assert.equal(url.searchParams.get("des"), "RSV001");
  assert.ok(url.searchParams.get("holder"));
});

test("buildBookingQrOrder preserves customer, storage unit and breakdown details", () => {
  const order = buildBookingQrOrder({
    draft: {
      service: "dropoff",
      name: "Nguyen Van A",
      email: "a@example.test",
      phone: "0901234567",
      duration: "3 tháng",
      date: new Date("2026-12-10T00:00:00Z"),
      time: "09:00 - 11:00",
      volume: "4.5",
      ac: true,
    },
    facility: { id: 1, name: "GoBox Thủ Đức", code: "TD-01", address: "123 Võ Văn Ngân", city: "TP.HCM" },
    selectedSize: { id: "s", name: "Kho S", dimensions: "1.5 × 2 × 2.5 m" },
    serviceName: "Giao tại kho",
    quote: { storage: 900000, shipping: 0, subtotal: 900000, tax: 90000, deposit: 900000, discount: 0, total: 1890000 },
    promoCode: "",
  });

  assert.match(order.code, /^RSV\d{8}\d{5}$/);
  assert.equal(order.amount, 1890000);
  assert.equal(order.customer.name, "Nguyen Van A");
  assert.equal(order.customer.phone, "0901234567");
  assert.equal(order.storage.facilityName, "GoBox Thủ Đức");
  assert.equal(order.storage.facilityAddress, "123 Võ Văn Ngân, TP.HCM");
  assert.equal(order.storage.ac, true);
  assert.equal(order.breakdown.total, 1890000);
});
