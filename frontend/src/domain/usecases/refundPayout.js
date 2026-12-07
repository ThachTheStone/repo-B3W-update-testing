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
