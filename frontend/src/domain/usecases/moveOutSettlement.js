// BR-FIN-02 (quyết định 08/12, issue #72): khi quyết toán trả kho, tiền thuê chưa trả
// được trừ vào cọc trước, sau đó mới trừ chi phí hư hại. Backend làm cùng phép tính này.
export function settleDepositWithUnpaidRent(deposit, unpaidRent) {
  const originalDeposit = Math.max(0, Number(deposit) || 0);
  const debt = Math.max(0, Number(unpaidRent) || 0);
  const debtDeduction = Math.min(originalDeposit, debt);
  return {
    originalDeposit,
    debtDeduction,
    depositAfterDebt: originalDeposit - debtDeduction,
  };
}
