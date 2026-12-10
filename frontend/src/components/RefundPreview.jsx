import { useId, useRef, useState } from "react";
import rentalService from "../api/customerRentalService";
import { useLanguage } from "../context/LanguageContext";

export default function RefundPreview({ agreementId, requestedMoveOutDate }) {
  const panelId = useId();
  const lock = useRef(false);
  const { t, formatCurrency, lang } = useLanguage();
  const en = lang === "en";
  const [preview, setPreview] = useState(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [opened, setOpened] = useState(false);

  // #74: explicit Vietnamese labels (the t() fallbacks were English). Unused rent refund and
  // early termination fee are always 0 since #72 (no rent refund on early move-out), so they are not shown.
  const fieldDefs = [
    { label: en ? "Original deposit" : "Tiền cọc ban đầu", key: "originalDeposit" },
    { label: en ? "Deposit balance" : "Số dư tiền cọc", key: "depositBalance" },
    {
      label: en
        ? `Unused rent refund (${preview?.unusedRentRefundPercent || 0}%)`
        : `Hoàn tiền thuê trả sớm (${preview?.unusedRentRefundPercent || 0}%)`,
      key: "estimatedUnusedRentRefund",
      showIfPositive: true,
    },
    { label: en ? "Unpaid rent / invoices" : "Tiền thuê / hóa đơn chưa thanh toán", key: "unpaidDebt" },
    { label: en ? "Cleaning fee (after inspection)" : "Phí vệ sinh (sau nghiệm thu)", key: "estimatedCleaningFee" },
    { label: en ? "Repair fee (after inspection)" : "Phí sửa chữa (sau nghiệm thu)", key: "estimatedRepairFee" },
    { label: en ? "Estimated net refund" : "Ước tính tổng tiền hoàn lại", key: "estimatedNetRefund", isBold: true },
  ];

  async function load() {
    if (lock.current) return;
    lock.current = true;
    setOpened(true);
    setLoading(true);
    setError("");
    setPreview(null);
    try {
      setPreview(await rentalService.getRefundPreview(agreementId, requestedMoveOutDate));
    } catch (err) {
      setError(err.status === 404 ? t("common.no_data", "Not found.") : err.message || t("common.error", "Failed to load."));
    } finally {
      lock.current = false;
      setLoading(false);
    }
  }

  return (
    <section className="mt-2 border-t border-[#dfe7f5] pt-2 text-xs">
      <button
        type="button"
        onClick={load}
        disabled={loading}
        aria-expanded={opened}
        aria-controls={panelId}
        className="font-semibold text-zinc-900 dark:text-zinc-100 hover:underline disabled:opacity-50 cursor-pointer"
      >
        {loading ? t("common.loading", "...") : t("moveout.estimate", "Ước tính tiền cọc hoàn lại")}
      </button>
      <div id={panelId} hidden={!opened} aria-busy={loading}>
        {loading && <p role="status" className="mt-1 text-slate-400">{t("common.loading", "Đang tải...")}</p>}
        {error && <p role="alert" className="mt-1 text-red-600">{error}</p>}
        {preview && (
          <div className="mt-2 rounded-lg bg-[#f8faff] p-2.5">
            <dl className="space-y-1 text-xs">
              {fieldDefs
                .filter(({ key, showIfPositive }) => !showIfPositive || (Number(preview?.[key]) > 0))
                .map(({ label, key, isBold }) => (
                <div
                  key={key}
                  className={`flex justify-between gap-2 ${
                    isBold
                      ? "border-t border-[#dfe7f5] pt-1 font-bold text-slate-900"
                      : "text-slate-600"
                  }`}
                >
                  <dt>{label}</dt>
                  <dd>
                    {typeof preview[key] === "number" && Number.isFinite(preview[key])
                      ? formatCurrency(preview[key])
                      : "—"}
                  </dd>
                </div>
              ))}
            </dl>
            <p className="mt-1.5 text-[10px] text-slate-400">
              *{t("moveout.estimate_note", "Chỉ mang tính chất ước tính dựa trên biên bản kiểm tra kho.")}
            </p>
            <p className="mt-1 text-[10px] text-slate-500 italic">
              {en
                ? (preview.note || "Final refund is decided after the on-site inspection. Early move-out refunds 50% unused rent (≥15 days) or 30% (7–14 days).")
                : (preview.unusedRentRefundPercent > 0
                    ? preview.note
                    : "Số tiền hoàn cuối cùng được chốt sau khi nghiệm thu kho. Trả kho sớm ≥15 ngày hoàn 50% tiền thuê chưa dùng, 7–14 ngày hoàn 30%, dưới 7 ngày hoàn 0% tiền thuê (vẫn hoàn cọc sau khi trừ nợ/hư hại).")}
            </p>
          </div>
        )}
      </div>
    </section>
  );
}
