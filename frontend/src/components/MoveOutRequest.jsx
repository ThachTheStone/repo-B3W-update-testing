import DatePicker from "@/components/ui/date-picker";
import { useCallback, useEffect, useId, useRef, useState } from "react";
import RefundPreview from "./RefundPreview";
import rentalService from "../api/customerRentalService";
import { useLanguage } from "../context/LanguageContext";
import { apiErrorText } from "../domain/usecases/apiErrorText";
import { earlyMoveOutDays, earlyMoveOutWarning } from "../domain/usecases/earlyMoveOut";

const REFUND_DONE = new Set(["completed", "succeeded"]);

// Local calendar date (YYYY-MM-DD).
function todayIso() {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
}

const POPULAR_BANKS = [
  "Vietcombank (VCB)",
  "Techcombank (TCB)",
  "BIDV",
  "VietinBank",
  "Agribank",
  "MB Bank",
  "ACB",
  "VPBank",
  "TPBank",
  "Sacombank",
  "HDBank",
  "VIB",
  "SHB",
  "MSB",
  "SeABank",
  "OCB",
];

export default function MoveOutRequest({ agreementId }) {
  const id = useId();
  const lock = useRef(false);
  const { t, lang, formatCurrency, formatDate, translateStatus } = useLanguage();
  const L = (vi, en) => (lang === "en" ? en : vi);

  const [date, setDate] = useState("");
  const [reason, setReason] = useState("");
  const [bankName, setBankName] = useState("Vietcombank (VCB)");
  const [accountNumber, setAccountNumber] = useState("");
  const [accountHolder, setAccountHolder] = useState("");

  const [sending, setSending] = useState(false);
  const [error, setError] = useState("");

  // Issue #60 (3): move-out, bank details and refund state come from the server (rental detail), never from localStorage.
  const [moveOut, setMoveOut] = useState(null);
  const [rentalStart, setRentalStart] = useState("");
  const [rentalEnd, setRentalEnd] = useState("");

  // Issue #60 (2): only dates inside the contract period, and never in the past, can be picked.
  const today = todayIso();
  const minDate = rentalStart && rentalStart > today ? rentalStart : today;
  const maxDate = rentalEnd || undefined;
  // Decision 08/12 (#72): early move-out does not refund the remaining rent; warn before sending.
  const earlyDays = earlyMoveOutDays(date, rentalEnd);

  const loadDetail = useCallback(async (isActive = () => true) => {
    if (!agreementId) return;
    try {
      const detail = await rentalService.getRentalDetail(agreementId);
      if (!isActive()) return;
      setRentalStart(String(detail?.startDate || "").slice(0, 10));
      setRentalEnd(String(detail?.endDate || "").slice(0, 10));
      const pending = detail?.pendingMoveOut || null;
      setMoveOut(pending);
      if (pending) {
        if (pending.bankName) setBankName(pending.bankName);
        setAccountNumber(pending.bankAccountNo || "");
        setAccountHolder(pending.bankAccountHolder || "");
      }
    } catch {
      // The form still works without the detail; the server re-checks the date.
    }
  }, [agreementId]);

  useEffect(() => {
    let active = true;
    setRentalStart("");
    setRentalEnd("");
    setMoveOut(null);
    loadDetail(() => active);
    return () => { active = false; };
  }, [loadDetail]);

  const refundStatus = String(moveOut?.refundStatus || "").toLowerCase();
  const payoutCompleted = moveOut && REFUND_DONE.has(refundStatus) ? moveOut : null;
  const bankSubmitted = Boolean(moveOut);

  async function submit(event) {
    event.preventDefault();
    if (lock.current) return;
    setError("");

    if (!date) {
      setError(L("Vui lòng chọn ngày trả kho.", "Please choose a move-out date."));
      return;
    }
    if (date < today) {
      setError(L("Ngày trả kho phải từ hôm nay trở đi.", "The move-out date must be today or later."));
      return;
    }
    if (date < minDate) {
      setError(L("Ngày trả kho không được trước ngày bắt đầu hợp đồng.", "The move-out date cannot be before the contract start date."));
      return;
    }
    if (maxDate && date > maxDate) {
      setError(L("Ngày trả kho không được sau ngày hết hạn hợp đồng.", "The move-out date cannot be after the contract end date."));
      return;
    }

    const cleanAccount = accountNumber.replace(/\s+/g, "");
    if (!bankName.trim() || !cleanAccount || !accountHolder.trim()) {
      setError(L("Vui lòng nhập đầy đủ thông tin ngân hàng.", "Please fill in your bank details."));
      return;
    }
    if (!/^\d{6,20}$/.test(cleanAccount)) {
      setError(L("Số tài khoản chỉ gồm chữ số (6–20 số).", "The account number must be 6–20 digits."));
      return;
    }

    lock.current = true;
    setSending(true);

    try {
      // Issue #60 (1): ask the server first. If it rejects, nothing is shown as sent and the error is shown.
      const resp = await rentalService.requestMoveOut(agreementId, {
        requestedMoveOutDate: date,
        reason: reason.trim(),
        bankName: bankName.trim(),
        bankAccountNumber: cleanAccount,
        bankAccountHolder: accountHolder.trim().toUpperCase(),
      });
      setMoveOut(resp || null);
      await loadDetail();
    } catch (err) {
      const code = err?.raw?.errorCode ?? err?.errorCode;
      if (err?.status === 409 || code === "Rental.MoveOutAlreadyRequested") {
        // A request already exists on the server: show that one instead of the form.
        await loadDetail();
      }
      setError(apiErrorText(err, lang, err?.message || L("Không gửi được yêu cầu trả kho. Vui lòng thử lại.", "Could not send the move-out request. Please try again.")));
    } finally {
      lock.current = false;
      setSending(false);
    }
  }

  return (
    <details className="text-xs group">
      <summary className="cursor-pointer font-semibold text-zinc-900 dark:text-zinc-100 hover:text-blue-600 dark:hover:text-blue-400 flex items-center justify-between transition-colors select-none py-0.5">
        <span className="flex items-center gap-2">
          <span className="material-symbols-outlined text-[18px] text-amber-600">output</span>
          <span className="font-bold text-slate-800 dark:text-zinc-200">{t("moveout.preview", "Báo trả kho & Xem trước hoàn cọc")}</span>
        </span>
        <span className="material-symbols-outlined text-[18px] text-slate-400 group-open:rotate-180 transition-transform">expand_more</span>
      </summary>
      <div className="pt-3 border-t border-slate-100 dark:border-zinc-800 mt-2.5">
        <div className="mb-2.5 rounded-xl border border-blue-200 bg-blue-50/70 p-2.5 text-[11px] text-slate-700 dark:border-blue-900/50 dark:bg-blue-950/20 dark:text-zinc-300 space-y-1">
          <p className="font-bold text-slate-900 dark:text-zinc-100">
            {L("Chính sách hoàn tiền trả kho trước hạn", "Early Move-Out Refund Policy")}
          </p>
          <ul className="list-disc pl-4 space-y-0.5">
            <li>{L("Báo trả sớm ≥ 15 ngày: hoàn 50% tiền thuê chưa sử dụng đã thanh toán.", "≥ 15 days early: 50% refund on paid unused rent.")}</li>
            <li>{L("Báo trả sớm 7–14 ngày: hoàn 30% tiền thuê chưa sử dụng đã thanh toán.", "7–14 days early: 30% refund on paid unused rent.")}</li>
            <li>{L("Dưới 7 ngày: 0% tiền thuê còn lại. Tiền cọc vẫn hoàn 100% sau khi trừ công nợ & hư hại.", "Under 7 days: 0% rent refund. Deposit is 100% refunded less debt & damages.")}</li>
          </ul>
        </div>
        <RefundPreview agreementId={agreementId} requestedMoveOutDate={date} />

      {payoutCompleted ? (
        <div className="mt-3 rounded-xl border border-emerald-300 bg-emerald-50/90 p-3.5 text-xs text-emerald-950 space-y-3 shadow-xs">
          <div className="flex items-center gap-2">
            <span className="material-symbols-outlined text-emerald-600 text-[22px]">verified</span>
            <div>
              <h4 className="font-bold text-sm text-emerald-900">{t("status.refunded", "Refund Completed")}</h4>
            </div>
          </div>

          <div className="grid grid-cols-2 gap-2 rounded-lg bg-white/90 p-2.5 border border-emerald-200">
            <div>
              <span className="text-[10px] text-slate-500 block">{t("common.net_refund", "Refund Amount")}:</span>
              <span className="font-bold text-emerald-700 text-xs">
                {formatCurrency(payoutCompleted.refundAmount)}
              </span>
            </div>
            {payoutCompleted.bankName && (
              <div>
                <span className="text-[10px] text-slate-500 block">{t("common.account_number", "Account")}:</span>
                <span className="font-semibold text-slate-700 text-xs">{payoutCompleted.bankName} - {payoutCompleted.bankAccountNo}</span>
              </div>
            )}
            {payoutCompleted.refundedAt && (
              <div>
                <span className="text-[10px] text-slate-500 block">{t("common.date", "Date")}:</span>
                <span className="text-slate-600 text-xs">{formatDate(payoutCompleted.refundedAt)}</span>
              </div>
            )}
          </div>

        </div>
      ) : bankSubmitted ? (
        <div className="mt-3 rounded-xl border border-blue-200 bg-blue-50/80 p-3.5 text-xs text-blue-950 space-y-2.5">
          <div className="flex items-start gap-2.5">
            <span className="material-symbols-outlined text-blue-600 text-[20px] mt-0.5">mark_email_read</span>
            <div>
              <p className="font-bold text-blue-950 text-xs leading-snug">
                {t("moveout.request_submitted", "Bank details submitted")}
              </p>
            </div>
          </div>

          <div className="rounded-lg bg-white/90 p-2.5 border border-blue-100 space-y-1.5 text-slate-700">
            <p className="font-semibold text-slate-800 text-[11px]">{t("common.bank_info", "Bank Information")}:</p>
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-2 text-xs">
              <div>
                <span className="text-slate-400 block text-[10px]">{t("common.bank_name", "Bank")}:</span>
                <strong className="text-slate-800">{bankName || "—"}</strong>
              </div>
              <div>
                <span className="text-slate-400 block text-[10px]">{t("common.account_number", "Account")}:</span>
                <strong className="text-slate-800 font-mono">{accountNumber || "—"}</strong>
              </div>
              <div>
                <span className="text-slate-400 block text-[10px]">{t("common.account_holder", "Holder")}:</span>
                <strong className="text-slate-800 uppercase">{accountHolder || "—"}</strong>
              </div>
            </div>
          </div>

          <div className="flex items-center justify-between border-t border-blue-200/60 pt-2 text-[11px]">
            <span className="text-blue-700 font-medium flex items-center gap-1">
              <span className="material-symbols-outlined text-[14px]">schedule</span>
              {translateStatus(refundStatus || moveOut?.status || "requested")}
            </span>
          </div>
        </div>
      ) : (
        <form onSubmit={submit} aria-busy={sending} className="mt-3 space-y-3">
          <fieldset disabled={sending} className="space-y-3 text-xs">
            <div>
              <label htmlFor={`${id}-date`} className="mb-1 block font-semibold text-slate-700">
                {t("moveout.expected_date", "Expected Move-out Date")} *
              </label>
              <DatePicker id={`${id}-date`} required min={minDate} max={maxDate} value={date} onChange={(event) => { setDate(event.target.value); setError(""); }} />
              {earlyDays > 0 && (
                <p role="note" className="mt-1.5 flex items-start gap-1.5 rounded-lg border border-amber-200 bg-amber-50 px-2.5 py-2 text-[11px] font-medium text-amber-900">
                  <span className="material-symbols-outlined text-[16px] text-amber-600" aria-hidden="true">warning</span>
                  <span>{earlyMoveOutWarning(earlyDays, lang)}</span>
                </p>
              )}
            </div>

            <div>
              <label htmlFor={`${id}-reason`} className="mb-1 block font-semibold text-slate-700">
                {t("moveout.reason", "Reason (Optional)")}
              </label>
              <textarea
                id={`${id}-reason`}
                rows={2}
                value={reason}
                onChange={(event) => setReason(event.target.value)}
                placeholder={t("common.notes", "Notes...")}
                className="w-full rounded-lg border border-[#dfe7f5] bg-[#f8faff] p-2 text-xs outline-none focus:border-zinc-900 dark:border-zinc-100"
              />
            </div>

            <div className="rounded-xl border border-indigo-100 bg-indigo-50/50 p-3 space-y-2.5">
              <div className="flex items-center gap-1.5 font-bold text-slate-800 text-xs">
                <span className="material-symbols-outlined text-zinc-900 dark:text-zinc-100 text-[18px]">account_balance</span>
                <span>{t("common.bank_info", "Bank Account for Refund")} *</span>
              </div>

              <div className="space-y-2 pt-1">
                <div>
                  <label htmlFor={`${id}-bank`} className="mb-1 block text-[11px] font-semibold text-slate-700">
                    {t("common.bank_name", "Beneficiary Bank")} *
                  </label>
                  <select
                    id={`${id}-bank`}
                    required
                    value={bankName}
                    onChange={(e) => setBankName(e.target.value)}
                    className="w-full rounded-lg border border-[#dfe7f5] bg-white p-2 text-xs outline-none focus:border-zinc-900 dark:border-zinc-100 cursor-pointer"
                  >
                    {POPULAR_BANKS.map((b) => (
                      <option key={b} value={b}>
                        {b}
                      </option>
                    ))}
                  </select>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                  <div>
                    <label htmlFor={`${id}-acc`} className="mb-1 block text-[11px] font-semibold text-slate-700">
                      {t("common.account_number", "Account Number")} *
                    </label>
                    <input
                      id={`${id}-acc`}
                      type="text"
                      inputMode="numeric"
                      autoComplete="off"
                      required
                      value={accountNumber}
                      onChange={(e) => setAccountNumber(e.target.value)}
                      placeholder={t("common.account_number", "Account number")}
                      className="w-full rounded-lg border border-[#dfe7f5] bg-white p-2 text-xs outline-none focus:border-zinc-900 dark:border-zinc-100 font-mono"
                    />
                  </div>

                  <div>
                    <label htmlFor={`${id}-holder`} className="mb-1 block text-[11px] font-semibold text-slate-700">
                      {t("common.account_holder", "Account Holder")} *
                    </label>
                    <input
                      id={`${id}-holder`}
                      type="text"
                      required
                      value={accountHolder}
                      onChange={(e) => setAccountHolder(e.target.value)}
                      placeholder={t("common.account_holder", "Holder name")}
                      className="w-full rounded-lg border border-[#dfe7f5] bg-white p-2 text-xs outline-none focus:border-zinc-900 dark:border-zinc-100 uppercase"
                    />
                  </div>
                </div>
              </div>
            </div>

            {error && <p role="alert" className="text-red-600 text-xs">{error}</p>}

            <button
              type="submit"
              disabled={sending || !date || !bankName || !accountNumber || !accountHolder}
              className="w-full rounded-lg bg-zinc-900 text-white hover:bg-blue-700 p-2.5 font-bold text-white transition disabled:opacity-50 text-xs shadow-xs cursor-pointer"
            >
              {sending ? t("common.loading", "Submitting...") : t("moveout.send_bank", "Submit Bank Account")}
            </button>
          </fieldset>
        </form>
      )}
      </div>
    </details>
  );
}
