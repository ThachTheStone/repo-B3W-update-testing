export function refundBank(refund) {
  return { bankName: (refund.bankName || "").trim(), accountNumber: (refund.bankAccountNumber || "").trim(), accountHolder: (refund.bankAccountHolder || "").trim() };
}
export function hasRefundBank(refund) {
  return Object.values(refundBank(refund)).every(Boolean);
}
export function requireRefundPayout(refund, transactionRef) {
  if (!hasRefundBank(refund)) throw new Error("Khách chưa cung cấp đầy đủ tài khoản ngân hàng.");
  if (!transactionRef?.trim()) throw new Error("Vui lòng nhập mã giao dịch ngân hàng thực tế.");
}
export async function uploadRefundProof(file, upload) {
  if (!file) return "";
  const result = await upload(file);
  const url = result?.url?.trim() || "";
  if (!/^https?:\/\//i.test(url)) throw new Error("Chưa tải được chứng từ lên máy chủ. Vui lòng thử lại.");
  return url;
}

// Issue #103: only move-out deposit settlements are "deposit minus deductions".
// Cancellation / late / overpayment refunds must be paid exactly as the server priced them.
const NON_DEPOSIT_REFUND_TYPES = new Set(["cancellation", "payment_adjustment"]);

export function isDepositSettlementRefund(refund) {
  const type = String(refund?.refundType || "").trim().toLowerCase();
  if (type) return !NON_DEPOSIT_REFUND_TYPES.has(type);
  // Legacy payloads without refundType: a refund larger than the deposit cannot be a deposit return.
  const amount = Number(refund?.amount || 0);
  const deposit = Number(refund?.originalDeposit || 0);
  return !(deposit > 0 && amount > deposit);
}

export function resolveRefundDisplay(refund) {
  const amount = Math.max(0, Number(refund?.amount || 0));
  const originalDeposit = Math.max(0, Number(refund?.originalDeposit || 0));
  if (!isDepositSettlementRefund(refund)) {
    return { isDepositSettlement: false, baseAmount: amount, deductions: 0, netRefund: amount };
  }
  const recommended = Number(refund?.recommendedRefundAmount);
  const netRefund = Number.isFinite(recommended) && recommended > 0
    ? recommended
    : amount > 0 ? amount : originalDeposit;
  let deductions = Math.max(0, Number(refund?.estimatedDeductions || 0));
  if (deductions === 0 && originalDeposit > netRefund) deductions = originalDeposit - netRefund;
  return { isDepositSettlement: true, baseAmount: originalDeposit, deductions, netRefund };
}
