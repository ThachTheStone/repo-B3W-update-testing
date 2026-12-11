// Decision 08/12 (issue #72, BR-FIN-02): moving out before the contract end date does not refund
// the rent of the remaining days. The customer is told at the quote step and on the move-out form.

export const EARLY_MOVE_OUT_NOTICE = {
  vi: "Trả kho trước hạn sẽ không được hoàn tiền thuê của thời gian còn lại.",
  en: "Moving out before the end date does not refund the rent for the remaining time.",
};

// Whole days between the chosen move-out date and the contract end date (both YYYY-MM-DD).
// 0 when the date is missing, invalid, on or after the end date.
export function earlyMoveOutDays(moveOutDate, endDate) {
  const iso = /^\d{4}-\d{2}-\d{2}$/;
  if (!iso.test(String(moveOutDate || "")) || !iso.test(String(endDate || ""))) return 0;
  const from = Date.UTC(...moveOutDate.split("-").map((v, i) => Number(v) - (i === 1 ? 1 : 0)));
  const to = Date.UTC(...endDate.split("-").map((v, i) => Number(v) - (i === 1 ? 1 : 0)));
  if (Number.isNaN(from) || Number.isNaN(to)) return 0;
  return Math.max(0, Math.round((to - from) / 86_400_000));
}

export function earlyMoveOutWarning(days, lang) {
  if (!days) return "";
  return lang === "en"
    ? `You are moving out ${days} day${days === 1 ? "" : "s"} early. The rent for ${days === 1 ? "this day" : "these days"} is not refunded.`
    : `Bạn trả kho sớm ${days} ngày. Tiền thuê của ${days} ngày này không được hoàn.`;
}
