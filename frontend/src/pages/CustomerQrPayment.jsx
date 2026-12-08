import { useSignalR } from "../context/SignalRContext";
import { subscribePaymentRefresh } from "../domain/usecases/paymentRealtime.js";
import { useCustomerText } from "../hooks/useCustomerText";
import { useEffect, useMemo, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { Link, useLocation, useNavigate } from "react-router-dom";
import Header from "../components/Header";
import paymentApi from "../services/api/paymentApi";
import {
  SEPAY_ORDER_STORAGE_KEY,
  isConfirmedPaidStatus,
  resolveOrderQrCandidates,
} from "../constants/sepayConfig";

// QR payment page opened from the tx("Thuê ô kho") flow when the customer picks
// tx("Thanh toán QR, MoMo Banking"). The booking summary arrives in router state.
const HOLD_SECONDS = 15 * 60;

// Payment-confirmed popup, styled like the sign-in popup (components/auth/AuthModal.jsx).
// D13/D16: check-in has no QR, so the popup tells the customer to bring the email and an ID card.
function PaidDialog({ code, lang, tx, onClose }) {
  const dialogRef = useRef(null);
  const closeRef = useRef(onClose);
  useEffect(() => { closeRef.current = onClose; }, [onClose]);
  const L = (vi, en) => (lang === "en" ? en : vi);
  useEffect(() => {
    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    dialogRef.current?.querySelector("a, button")?.focus();
    const onKey = (e) => {
      if (e.key === "Escape") { e.preventDefault(); closeRef.current(); return; }
      if (e.key !== "Tab" || !dialogRef.current) return;
      const items = [...dialogRef.current.querySelectorAll("a, button")];
      const first = items[0], last = items[items.length - 1];
      if (e.shiftKey && document.activeElement === first) { e.preventDefault(); last.focus(); }
      else if (!e.shiftKey && document.activeElement === last) { e.preventDefault(); first.focus(); }
    };
    document.addEventListener("keydown", onKey);
    return () => { document.removeEventListener("keydown", onKey); document.body.style.overflow = previousOverflow; };
  }, []);
  return createPortal(
    <div className="fixed inset-0 z-[80] flex items-start justify-center overflow-y-auto bg-[rgba(9,30,66,0.54)] px-4 py-6 sm:items-center sm:py-10"
      onMouseDown={(e) => { if (e.target === e.currentTarget) onClose(); }} data-lenis-prevent>
      <div ref={dialogRef} role="dialog" aria-modal="true" aria-labelledby="paid-dialog-title"
        className="relative w-full max-w-[460px] rounded-[6px] border border-ds-hairline bg-white p-6 text-center text-ds-ink shadow-[0_8px_16px_rgba(9,30,66,0.15)] sm:p-8 dark:border-zinc-700 dark:bg-zinc-900 dark:text-zinc-100">
        <button type="button" onClick={onClose} aria-label={L("Đóng", "Close")}
          className="absolute right-3 top-3 flex h-10 w-10 items-center justify-center rounded-[6px] text-ds-muted transition hover:bg-ds-sunken hover:text-ds-ink dark:text-zinc-400 dark:hover:bg-zinc-800">
          <span className="material-symbols-outlined text-[22px]" aria-hidden="true">close</span>
        </button>
        <span className="mx-auto flex h-14 w-14 items-center justify-center rounded-full bg-[#DCFFF1] text-[#216E4E] dark:bg-[#164B35] dark:text-[#7EE2B8]">
          <span className="material-symbols-outlined text-[32px]" aria-hidden="true">check_circle</span>
        </span>
        <h2 id="paid-dialog-title" className="mt-4 font-display text-[24px] font-semibold">{tx("Đã ghi nhận thanh toán")}</h2>
        <p className="mt-2 text-[15px] text-ds-muted dark:text-zinc-400">
          {L("Đã xác nhận thanh toán cho đơn", "Payment confirmed for booking")} <strong className="text-ds-ink dark:text-zinc-100">{code}</strong>. {L("Hợp đồng đã có trong Kho của tôi, chờ nhân viên làm thủ tục nhận kho.", "Your agreement is in My Units, awaiting staff check-in.")}
        </p>
        <div className="mt-5 flex items-start gap-3 rounded-[6px] border-l-4 border-ds-primary bg-ds-sunken px-4 py-3 text-left dark:bg-zinc-800">
          <span className="material-symbols-outlined text-[22px] text-ds-primary" aria-hidden="true">badge</span>
          <div className="text-[14px]">
            <p className="font-semibold">{L("Khi đến nhận kho", "When you come to collect your unit")}</p>
            <p className="mt-1 text-ds-muted dark:text-zinc-400">{L(
              "Mang theo email xác nhận đặt kho và CCCD. Nhân viên sẽ kiểm tra CCCD và bàn giao ô kho cho bạn.",
              "Bring your booking confirmation email and your ID card. Staff will check your ID and hand over the unit."
            )}</p>
          </div>
        </div>
        <div className="mt-6 flex flex-col gap-3 sm:flex-row">
          <Link to="/customer/my-units" className="inline-flex h-12 flex-1 items-center justify-center rounded-[6px] border border-ds-primary bg-ds-primary px-4 text-[16px] font-semibold text-white transition hover:bg-ds-primary-hover">{tx("Kho của tôi")}</Link>
          <Link to="/customer/dashboard" className="inline-flex h-12 flex-1 items-center justify-center rounded-[6px] border border-ds-line bg-white px-4 text-[16px] font-semibold text-ds-ink transition hover:bg-ds-sunken dark:border-zinc-700 dark:bg-zinc-900 dark:text-zinc-100 dark:hover:bg-zinc-800">{tx("Về trang chủ")}</Link>
        </div>
      </div>
    </div>,
    document.body
  );
}

export default function CustomerQrPayment() {
  const { tx, lang, money: localizedMoney } = useCustomerText();
  const { state } = useLocation();
  const navigate = useNavigate();
  const { subscribe } = useSignalR();
  const [order] = useState(() => {
    if (state?.order?.isLiveOrder) return state.order;
    try { return JSON.parse(sessionStorage.getItem(SEPAY_ORDER_STORAGE_KEY) || "null"); } catch { return null; }
  });
  const qrCandidates = useMemo(() => resolveOrderQrCandidates(order), [order]);
  const [qrIndex, setQrIndex] = useState(0);
  const [qrFailed, setQrFailed] = useState(false);
  const qrSrc = !qrFailed && qrIndex < qrCandidates.length ? qrCandidates[qrIndex] : "";
  const transferMemo = order?.transferContent || order?.code || "";

  const [left, setLeft] = useState(() => order?.expiresAt ? Math.max(0, Math.floor((order.expiresAt - Date.now()) / 1000)) : HOLD_SECONDS);
  const [copied, setCopied] = useState(false);
  const [paid, setPaid] = useState(false);
  const [checking, setChecking] = useState(false);
  const [simulating, setSimulating] = useState(false);
  const [statusError, setStatusError] = useState("");
  const acceptStatus = (result) => {
    if (isConfirmedPaidStatus(result)) {
      setPaid(true);
      setStatusError("");
      return true;
    }
    return false;
  };
  const describePendingStatus = (result) => {
    if (result?.requiresReconciliation) {
      return lang === "en"
        ? "Payment received and queued for manual reconciliation by the facility manager."
        : "Thanh toán đã ghi nhận và đang chờ Quản lý cơ sở đối chiếu thủ công.";
    }
    const invStatus = String(result?.invoiceStatus || "").toLowerCase();
    if (invStatus === "partially_paid") {
      return lang === "en"
        ? "Partial payment received. Please transfer the remaining balance."
        : "Hệ thống mới nhận thanh toán một phần. Vui lòng chuyển đủ số tiền còn lại.";
    }
    return lang === "en"
      ? "Waiting for payment confirmation."
      : "Đang chờ xác nhận thanh toán từ hệ thống.";
  };

  useEffect(() => {
    if (!order?.paymentId || paid) return;
    let active = true;
    const check = () => paymentApi.getPaymentStatus(order.paymentId).then(result => { if (active) acceptStatus(result); }).catch(() => {});
    const unsubscribe = subscribePaymentRefresh(subscribe, order, check);
    check(); const timer = setInterval(check, 5000);
    return () => { active = false; unsubscribe(); clearInterval(timer); };
  }, [order, paid, subscribe]);

  const checkPaymentStatus = async () => {
    if (checking || simulating || !order?.paymentId) return;
    setChecking(true); setStatusError("");
    try {
      const result = await paymentApi.getPaymentStatus(order.paymentId);
      if (!acceptStatus(result)) setStatusError(describePendingStatus(result));
    } catch (err) { setStatusError(err.message || "Không kiểm tra được trạng thái thanh toán."); }
    finally { setChecking(false); }
  };

  const simulateDevPayment = async () => {
    if (!import.meta.env.DEV || checking || simulating || !order?.paymentId || !order?.invoiceId) return;
    setSimulating(true); setStatusError("");
    try {
      await paymentApi.simulateDevSePay(order.invoiceId);
      const result = await paymentApi.getPaymentStatus(order.paymentId);
      if (!acceptStatus(result)) setStatusError(describePendingStatus(result));
    } catch (err) { setStatusError(err.message || "Không thể giả lập thanh toán SePay."); }
    finally { setSimulating(false); }
  };

  const handleQrError = () => {
    if (qrIndex + 1 < qrCandidates.length) {
      setQrIndex((idx) => idx + 1);
    } else {
      setQrFailed(true);
    }
  };

  const retryQrImage = () => {
    setQrIndex(0);
    setQrFailed(false);
  };

  useEffect(() => {
    if (!order || paid || left <= 0) return undefined;
    const t = setTimeout(() => setLeft((s) => s - 1), 1000);
    return () => clearTimeout(t);
  }, [order, paid, left]);

  const copyCode = async () => {
    if (!transferMemo) return;
    try { await navigator.clipboard.writeText(transferMemo); setCopied(true); setTimeout(() => setCopied(false), 1500); }
    catch { /* clipboard blocked: the memo stays visible to copy by hand */ }
  };

  const card = "mx-auto mt-5 max-w-[490px] rounded-[24px] border border-[#dfe7f5] bg-white p-6 text-center shadow-[0_12px_32px_rgba(15,23,42,0.06)]";
  const primary = "inline-flex items-center justify-center gap-2 rounded-[12px] bg-ds-primary px-6 py-3 text-[14px] font-bold text-white transition hover:bg-ds-primary-hover";
  const secondary = "inline-flex items-center justify-center gap-2 rounded-[12px] border border-[#dfe7f5] bg-white px-6 py-3 text-[14px] font-bold text-[#0b1c30] transition hover:bg-[#f8faff]";

  let body;
  if (!order) {
    body = <div className={card}>
      <h1 className="text-[19px] font-black text-[#0b1c30]">{tx("Chưa có đơn cần thanh toán")}</h1>
      <p className="mt-2 text-[14px] text-[#58657a]">{tx("Vui lòng chọn ô kho và phương thức thanh toán QR trước.")}</p>
      <Link to="/customer/booking" className={`${primary} mt-5`}>{tx("Thuê ô kho")}</Link>
    </div>;
  } else if (left <= 0 && !paid) {
    body = <div className={card}>
      <span className="material-symbols-outlined text-[56px] text-[#d92d20]" aria-hidden="true">timer_off</span>
      <h1 className="mt-2 text-[20px] font-black text-[#b42318]">{tx("Hết thời gian giữ chỗ")}</h1>
      <p className="mt-2 text-[14px] text-[#58657a]">{tx("Mã QR của đơn")} {order.code} {tx("đã hết hạn. Vui lòng đặt lại.")}</p>
      <Link to="/customer/booking" className={`${primary} mt-5`}>{tx("Đặt lại")}</Link>
    </div>;
  } else {
    const mm = String(Math.floor(left / 60)).padStart(2, "0");
    const ss = String(left % 60).padStart(2, "0");
    const rows = [
      [tx("Ngân hàng"), order.bankCode],
      [tx("Số tài khoản"), order.accountNo],
      [tx("Chủ tài khoản"), order.accountName],
      [tx("Kho"), order.facility],
      [tx("Kích thước"), order.size],
      [tx("Thời gian thuê"), order.duration],
      [tx("Ngày gửi"), order.date],
    ].filter(([, v]) => v);
    body = <>
      {paid && <PaidDialog code={order.code} lang={lang} tx={tx} onClose={() => navigate("/customer/my-units")} />}
      <div className="mx-auto max-w-[490px] overflow-hidden rounded-[20px] border border-[#fedf89] bg-[#fffcf5] p-4 shadow-sm">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2 text-[14px] font-bold text-[#b54708]"><span className="material-symbols-outlined animate-pulse text-[20px] text-[#f79009]" aria-hidden="true">timer</span>{tx("Hạn thanh toán:")}</div>
          <div className="font-mono text-[20px] font-black tracking-wider text-[#b54708]" aria-live="off">{mm}:{ss}</div>
        </div>
        <div className="mt-3 h-1.5 w-full overflow-hidden rounded-full bg-[#fef0c7]"><div className="h-full bg-gradient-to-r from-[#f79009] to-[#d92d20] transition-all duration-1000" style={{ width: `${(left / HOLD_SECONDS) * 100}%` }} /></div>
      </div>
      <div className={card}>
        <h1 className="text-[19px] font-black text-[#0b1c30]">{lang === "en" ? "SePay QR payment" : "Thanh toán QR SePay"}</h1>
        <div className="mt-1 text-[13px] text-[#58657a]">{tx("Mã số:")} <span className="font-bold text-[#0b1c30]">{order.code}</span></div>
        <div className="mt-4 flex flex-col items-center">
          <div className="flex h-[290px] w-[290px] items-center justify-center overflow-hidden rounded-[18px] border-2 border-[#dfe7f5] bg-white p-2.5 shadow-sm">
            {qrSrc ? (
              <img
                key={qrSrc}
                src={qrSrc}
                onError={handleQrError}
                alt={`${lang === "en" ? "Payment QR code for booking" : "Mã QR thanh toán đơn"} ${order.code}`}
                className="h-full w-full object-contain"
              />
            ) : (
              <div role="alert" className="flex flex-col items-center justify-center gap-2 px-4 text-center text-xs text-[#b42318]">
                <span className="material-symbols-outlined text-[32px]" aria-hidden="true">qr_code_2</span>
                <p className="font-semibold">
                  {qrCandidates.length === 0
                    ? (lang === "en"
                      ? "Bank QR is unavailable because the receiving bank account is not configured."
                      : "Không thể hiển thị mã QR do hệ thống chưa cấu hình tài khoản ngân hàng nhận tiền.")
                    : (lang === "en"
                      ? "Could not load the bank QR image. Please try again or transfer manually."
                      : "Không tải được ảnh mã QR chuyển khoản. Vui lòng thử lại hoặc chuyển khoản thủ công.")}
                </p>
                {qrCandidates.length > 0 && (
                  <button
                    type="button"
                    onClick={retryQrImage}
                    className="rounded-md border border-[#fecdca] bg-[#fffbfa] px-3 py-1 text-[11px] font-bold text-[#b42318] hover:bg-[#fee4e2]"
                  >
                    {lang === "en" ? "Retry QR" : "Tải lại QR"}
                  </button>
                )}
              </div>
            )}
          </div>
          <div className="mt-2 flex items-center gap-1.5 text-[11px] text-[#8996a9]"><span className="material-symbols-outlined text-[14px] text-emerald-600" aria-hidden="true">verified</span>{tx("Phương thức thanh toán")}</div>
          <div className="mt-3 text-[14px] font-bold text-[#0b1c30]">{tx("Thanh toán QR, MoMo Banking")}</div>
          <div className="text-[26px] font-black text-zinc-900">{localizedMoney(order.amount)}</div>
          <div className="mt-4 w-full space-y-2.5 rounded-[16px] border border-[#e8effd] bg-[#f8faff] p-4 text-left text-[12px]">
            <div className="flex items-center justify-between">
              <span className="text-[#64748b]">{tx("Nội dung chuyển khoản:")}</span>
              <span className="flex items-center gap-2"><span className="font-mono text-[13px] font-bold text-[#0b1c30]">{transferMemo}</span>
                <button type="button" onClick={copyCode} className="rounded-md border border-[#dfe7f5] bg-white px-2 py-0.5 text-[11px] font-semibold hover:bg-[#edf3ff]">{copied ? tx("Đã chép") : tx("Sao chép")}</button></span>
            </div>
            {rows.map(([k, v]) => <div key={k} className="flex items-center justify-between border-t border-[#edf2fc] pt-2"><span className="text-[#64748b]">{k}:</span><span className="font-bold text-[#0b1c30]">{tx(v)}</span></div>)}
          </div>
          <p className="mt-4 text-[12px] text-[#58657a]">{tx("Mở ứng dụng ngân hàng hoặc MoMo, quét mã QR và giữ nguyên nội dung chuyển khoản.")}</p>
          {statusError && <p role="alert" className="mt-3 text-sm font-medium text-red-600">{statusError}</p>}
          <div className="mt-5 flex w-full gap-3">
            <button type="button" onClick={() => navigate("/customer/booking")} className={`${secondary} flex-1`}>{tx("Hủy thanh toán")}</button>
            <button type="button" disabled={checking || simulating} onClick={checkPaymentStatus} className={`${primary} flex-1`}>
              {checking ? tx("Đang kiểm tra…") : (lang === "en" ? "Check payment status" : "Tôi đã chuyển khoản")}
            </button>
          </div>
          {import.meta.env.DEV && order.invoiceId && (
            <div className="mt-3 w-full rounded-[12px] border border-dashed border-amber-300 bg-amber-50/70 p-3 text-center">
              <p className="text-[11px] text-amber-900">
                {lang === "en"
                  ? "Local test only: simulate SePay webhook without a real bank transfer."
                  : "Chỉ dùng test local: giả lập webhook SePay, không chuyển tiền ngân hàng."}
              </p>
              <button
                type="button"
                disabled={checking || simulating}
                onClick={simulateDevPayment}
                className="mt-2 inline-flex items-center justify-center rounded-[10px] border border-amber-400 bg-white px-4 py-1.5 text-[12px] font-bold text-amber-900 transition hover:bg-amber-100 disabled:opacity-50"
              >
                {simulating
                  ? (lang === "en" ? "Simulating..." : "Đang giả lập...")
                  : (lang === "en" ? "Simulate SePay (Dev)" : "Giả lập SePay (Dev)")}
              </button>
            </div>
          )}
        </div>
      </div>
    </>;
  }

  return <div className="min-h-screen bg-white"><Header /><main className="px-4 py-10">{body}</main></div>;
}
