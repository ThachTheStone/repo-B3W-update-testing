import test from "node:test";
import assert from "node:assert/strict";
import {
  buildBookingQrOrder,
  buildSePayQrUrl,
  buildVietQrFallbackUrl,
  durationToMonths,
  isConfirmedPaidStatus,
  isUsableQrImageUrl,
  resolveOrderQrCandidates,
  SEPAY_CONFIG,
  toLocalIsoDate,
  todayInTimeZone,
} from "../../constants/sepayConfig.js";

test("buildSePayQrUrl builds valid SePay QR URL with bank, account, amount and memo", () => {
  const url = new URL(buildSePayQrUrl({ amount: 1768000, accountNo: "0123456789", description: "RSV2026120612345" }));
  assert.equal(url.origin, "https://qr.sepay.vn");
  assert.equal(url.pathname, "/img");
  assert.equal(url.searchParams.get("bank"), "Techcombank");
  assert.equal(url.searchParams.get("acc"), "0123456789");
  assert.equal(url.searchParams.get("amount"), "1768000");
  assert.equal(url.searchParams.get("des"), "RSV2026120612345");
});

test("buildVietQrFallbackUrl includes holder and qronly template", () => {
  const url = new URL(buildVietQrFallbackUrl({ amount: 500000, description: "RSV001", accountNo: "0123456789", accountName: "GOBOX TEST" }));
  assert.equal(url.origin, "https://vietqr.app");
  assert.equal(url.searchParams.get("template"), "qronly");
  assert.equal(url.searchParams.get("amount"), "500000");
  assert.equal(url.searchParams.get("des"), "RSV001");
  assert.equal(url.searchParams.get("holder"), "GOBOX TEST");
});

test("#107: no account number or holder name is hard-coded as default", () => {
  assert.equal(SEPAY_CONFIG.accountNo, "");
  assert.equal(SEPAY_CONFIG.accountName, "");
  assert.deepEqual(resolveOrderQrCandidates({ transferContent: "DH1", bankCode: "Techcombank", accountNo: "", amount: 5000 }), []);
});

test("durationToMonths and toLocalIsoDate normalize booking inputs", () => {
  assert.equal(durationToMonths("Dưới 1 tháng"), 1);
  assert.equal(durationToMonths("3 tháng"), 3);
  assert.equal(durationToMonths("1+ năm"), 12);
  assert.equal(durationToMonths("unknown"), 1);
  assert.equal(toLocalIsoDate(new Date(2026, 11, 10)), "2026-12-10");
});

test("buildBookingQrOrder preserves live BE reservation, checkout, unitCode, and customer details", () => {
  const order = buildBookingQrOrder({
    draft: {
      service: "dropoff",
      name: "Nguyen Van A",
      email: "a@example.test",
      phone: "0901234567",
      duration: "3 tháng",
      date: new Date(2026, 11, 10),
      time: "09:00 – 10:30",
      volume: "7.5",
      ac: false,
    },
    facility: { id: 1, name: "GoBox Thủ Đức", code: "HCM-TD", address: "123 Võ Văn Ngân", city: "TP.HCM" },
    selectedSize: { id: "s", name: "Kho S", dimensions: "2 × 1.5 × 2.5 m" },
    serviceName: "Giao tại kho",
    quote: {
      baseMonthlyRate: 900000,
      rentSubtotal: 2700000,
      bookingFee: 50000,
      depositAmount: 900000,
      totalTaxAmount: 270000,
      discountAmount: 0,
      firstPaymentAmount: 3920000,
      totalContractAmount: 3920000,
    },
    reservation: {
      reservationId: 42,
      reservationCode: "RSV-20261206-00042",
      unitCode: "A-101",
      holdUntil: "2026-12-06T22:20:00Z",
    },
    checkout: {
      paymentId: 88,
      invoiceId: 77,
      invoiceNo: "INV-20261206-00077",
      amount: 3920000,
      vietQr: {
        bankCode: "Techcombank",
        accountNo: "0123456789",
        accountName: "GOBOX TEST",
        transferContent: "DH77",
        qrImageUrl: "https://qr.sepay.vn/img?bank=Techcombank&acc=0123456789&amount=3920000&des=DH77",
      },
    },
  });

  assert.equal(order.date, "10/12/2026");
  assert.equal(order.storage.date, "10/12/2026");
  assert.equal(order.isLiveOrder, true);
  assert.equal(order.code, "RSV-20261206-00042");
  assert.equal(order.transferContent, "DH77");
  assert.equal(order.paymentId, 88);
  assert.equal(order.storage.unitCode, "A-101");
  assert.equal(order.customer.name, "Nguyen Van A");
  assert.equal(order.breakdown.total, 3920000);
});

test("#78: todayInTimeZone uses the facility date, not the browser date", () => {
  // 00:50 on 08/12 in Vietnam is 17:50 UTC on 07/12.
  const now = new Date("2026-12-07T17:50:00Z");
  assert.equal(toLocalIsoDate(todayInTimeZone("Asia/Ho_Chi_Minh", now)), "2026-12-08");
  assert.equal(toLocalIsoDate(todayInTimeZone("UTC", now)), "2026-12-07");
  assert.equal(toLocalIsoDate(todayInTimeZone(undefined, now)), "2026-12-08");
  assert.equal(toLocalIsoDate(todayInTimeZone("Not/AZone", now)), "2026-12-08");
  const d = todayInTimeZone("Asia/Ho_Chi_Minh", now);
  assert.equal(d.getHours(), 0);
});

test("#66: live booking never falls back to personal account when checkout lacks bank details", () => {
  const order = buildBookingQrOrder({
    draft: { service: "dropoff", duration: "1 tháng", date: new Date(2026, 11, 8) },
    facility: { id: 1, name: "Cau Giay" },
    selectedSize: { id: "s", name: "Kho S" },
    reservation: { reservationId: 10, reservationCode: "RSV-20261208-01002" },
    checkout: {
      paymentId: 20,
      invoiceId: 2,
      amount: 250000,
      vietQr: {
        bankCode: "",
        accountNo: "",
        accountName: "",
        transferContent: "DH2",
        qrImageUrl: "https://vietqr.app/img?bank=MBBank&acc=&template=qronly&amount=250000&des=DH2",
      },
    },
  });

  assert.equal(order.isLiveOrder, true);
  assert.equal(order.accountNo, "");
  assert.equal(order.accountName, "");
  assert.equal(order.transferContent, "DH2");
  assert.equal(isUsableQrImageUrl(order.qrImageUrl), false);
  assert.deepEqual(resolveOrderQrCandidates(order), []);
});

test("#66: resolveOrderQrCandidates builds SePay primary + VietQR fallback using transferContent", () => {
  const candidates = resolveOrderQrCandidates({
    code: "RSV-20261208-01002",
    transferContent: "DH2",
    amount: 250000,
    bankCode: "MBBank",
    accountNo: "0000000000",
    accountName: "SELF STORAGE DEMO",
    qrImageUrl: "https://vietqr.app/img?bank=MBBank&acc=0000000000&template=qronly&showinfo=false&holder=SELF%20STORAGE%20DEMO&amount=250000&des=DH2",
  });

  assert.equal(candidates.length, 2);
  assert.ok(candidates[0].startsWith("https://qr.sepay.vn/img?"));
  assert.equal(new URL(candidates[0]).searchParams.get("des"), "DH2");
  assert.equal(new URL(candidates[0]).searchParams.get("acc"), "0000000000");
  assert.ok(candidates[1].startsWith("https://vietqr.app/img?"));
  assert.equal(new URL(candidates[1]).searchParams.get("des"), "DH2");
});

test("#66: isConfirmedPaidStatus blocks pending, partial, reconciliation, and expired states", () => {
  assert.equal(isConfirmedPaidStatus({ paymentStatus: "pending", invoiceStatus: "open", reservationStatus: "pending" }), false);
  assert.equal(isConfirmedPaidStatus({ paymentStatus: "succeeded", invoiceStatus: "partially_paid", reservationStatus: "pending" }), false);
  assert.equal(isConfirmedPaidStatus({ paymentStatus: "succeeded", invoiceStatus: "voided", reservationStatus: "expired", requiresReconciliation: true }), false);
  assert.equal(isConfirmedPaidStatus({ paymentStatus: "succeeded", invoiceStatus: "paid", reservationStatus: "confirmed", requiresReconciliation: true }), false);
  assert.equal(isConfirmedPaidStatus({ paymentStatus: "succeeded", invoiceStatus: "paid", reservationStatus: "confirmed", requiresReconciliation: false }), true);
});
