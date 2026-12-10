// Early move-out unused rent refund policy:
// >= 15 days before endDate: 50%, 7-14 days: 30%, < 7 days: 0% (deposit is still 100% refundable less debt/damage).

export const EARLY_MOVE_OUT_NOTICE = {
  vi: "Trả kho trước hạn: hoàn 50% tiền thuê chưa sử dụng nếu báo trước ≥ 15 ngày, 30% nếu 7–14 ngày, 0% nếu dưới 7 ngày (tiền cọc vẫn hoàn đủ sau khi trừ công nợ/hư hại).",
  en: "Early move-out policy: 50% unused rent refund if ≥ 15 days early, 30% if 7–14 days, 0% if under 7 days (deposit is refunded after deducting debt/damages).",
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

export function earlyMoveOutRefundPercent(days) {
  if (days >= 15) return 50;
  if (days >= 7) return 30;
  return 0;
}

export function earlyMoveOutWarning(days, lang) {
  if (!days) return "";
  const pct = earlyMoveOutRefundPercent(days);
  if (lang === "en") {
    return pct > 0
      ? `You are moving out ${days} day${days === 1 ? "" : "s"} early: eligible for a ${pct}% refund on paid unused rent.`
      : `You are moving out ${days} day${days === 1 ? "" : "s"} early (under 7 days): unused rent is not refunded (0%).`;
  }
  return pct > 0
    ? `Bạn trả kho sớm ${days} ngày: được hoàn ${pct}% tiền thuê chưa sử dụng đã thanh toán.`
    : `Bạn trả kho sớm ${days} ngày (dưới 7 ngày): không hoàn tiền thuê còn lại (0%).`;
}
