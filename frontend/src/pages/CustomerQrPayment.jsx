import { useCustomerText } from "../hooks/useCustomerText";
import { useEffect, useState } from "react";
import { Link, useLocation, useNavigate } from "react-router-dom";
import QRCode from "qrcode";
import Header from "../components/Header";
import { useSignalR } from "../context/SignalRContext";
import paymentApi from "../services/api/paymentApi";
import reservationApi from "../services/api/reservationApi";
import { SEPAY_CONFIG, SEPAY_ORDER_STORAGE_KEY } from "../constants/sepayConfig";

const HOLD_SECONDS = 15 * 60;

function clearStoredOrder() {
  try {
    sessionStorage.removeItem(SEPAY_ORDER_STORAGE_KEY);
  } catch {
    /* ignore storage errors */
  }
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
  const [qrSrc, setQrSrc] = useState("");
  const [left, setLeft] = useState(() => order?.expiresAt ? Math.max(0, Math.floor((order.expiresAt - Date.now()) / 1000)) : HOLD_SECONDS);
  const [copiedKey, setCopiedKey] = useState("");
  const [paid, setPaid] = useState(false);
  const [checkInToken, setCheckInToken] = useState("");
  const [checkInImage, setCheckInImage] = useState("");
  const [checking, setChecking] = useState(false);
  const [simulatingDev, setSimulatingDev] = useState(false);
  const [cancelling, setCancelling] = useState(false);
  const [statusError, setStatusError] = useState("");

  const transferContent = order?.transferContent || order?.code || "";
  const bankName = order?.bankName || SEPAY_CONFIG.bankDisplayName;
  const accountNo = order?.accountNo || SEPAY_CONFIG.accountNo;
  const accountName = order?.accountName || SEPAY_CONFIG.accountName;

  const acceptStatus = (result) => {
    const status = String(result?.paymentStatus || result?.invoiceStatus || result?.status || "").toLowerCase();
    if (["succeeded", "paid"].includes(status)) {
      clearStoredOrder();
      setPaid(true);
      if (result?.checkInQrToken) setCheckInToken(result.checkInQrToken);
      return true;
    }
    return false;
  };

  useEffect(() => {
    if (!order?.isLiveOrder || paid) return undefined;
    const handleEvent = (data) => {
      if (data?.paymentId === order.paymentId || data?.reservationId === order.reservationId) {
        clearStoredOrder();
        setPaid(true);
        if (data?.checkInQrToken) setCheckInToken(data.checkInQrToken);
      }
    };
    const u1 = subscribe("PaymentConfirmed", handleEvent);
    const u2 = subscribe("ReservationConfirmed", handleEvent);
    return () => {
      u1?.();
      u2?.();
    };
  }, [order?.isLiveOrder, order?.paymentId, order?.reservationId, paid, subscribe]);

  useEffect(() => {
    if (!order?.paymentId || paid) return;
    let active = true;
    const check = () => paymentApi.getPaymentStatus(order.paymentId).then((result) => { if (active) acceptStatus(result); }).catch(() => {});
    check();
    const timer = setInterval(check, 5000);
    return () => { active = false; clearInterval(timer); };
  }, [order?.paymentId, paid]);

  useEffect(() => {
    let active = true;
    if (checkInToken) QRCode.toDataURL(checkInToken, { width: 240, margin: 1 }).then((url) => { if (active) setCheckInImage(url); }).catch(() => {});
    return () => { active = false; };
  }, [checkInToken]);

  const checkPaymentStatus = async () => {
    if (checking || !order?.paymentId) return;
    setChecking(true); setStatusError("");
    try {
      const result = await paymentApi.getPaymentStatus(order.paymentId);
      if (!acceptStatus(result)) {
        setStatusError(lang === "en" ? `Waiting for SePay confirmation (${transferContent}).` : `Đang chờ SePay xác nhận thanh toán (${transferContent}).`);
      }
    } catch (err) {
      setStatusError(err.message || "Không xác nhận được thanh toán.");
    } finally {
      setChecking(false);
    }
  };

  const canSimulateDev = Boolean(import.meta.env.DEV && order?.isLiveOrder && order?.invoiceId);

  const simulateDevPayment = async () => {
    if (!canSimulateDev || simulatingDev) return;
    setSimulatingDev(true); setStatusError("");
    try {
      await paymentApi.simulateDevSePay(order.invoiceId);
      if (order.paymentId) {
        const result = await paymentApi.getPaymentStatus(order.paymentId);
        if (acceptStatus(result)) return;
      }
      clearStoredOrder();
      setPaid(true);
    } catch (err) {
      setStatusError(err.message || "Không giả lập được webhook SePay.");
    } finally {
      setSimulatingDev(false);
    }
  };

  const cancelPayment = async () => {
    if (cancelling) return;
    if (order?.isLiveOrder && order?.reservationId) {
      setCancelling(true);
      try {
        await reservationApi.cancelReservation(order.reservationId, "Khách hàng hủy thanh toán QR");
      } catch {
        /* continue clearing local state */
      } finally {
        setCancelling(false);
      }
    }
    clearStoredOrder();
    navigate("/customer/booking");
  };

  useEffect(() => {
    if (!order) return undefined;
    let active = true;
    if (order.qrImageUrl) { setQrSrc(order.qrImageUrl); return undefined; }
    const payload = transferContent || order.code;
    QRCode.toDataURL(payload, { width: 270, margin: 1, errorCorrectionLevel: "M" })
      .then((url) => { if (active) setQrSrc(url); })
      .catch(() => { if (active) setQrSrc(""); });
    return () => { active = false; };
  }, [order, transferContent]);

  useEffect(() => {
    if (!order || paid || left <= 0) return undefined;
    const t = setTimeout(() => setLeft((s) => s - 1), 1000);
    return () => clearTimeout(t);
  }, [order, paid, left]);

  const copyValue = async (key, value) => {
    try {
      await navigator.clipboard.writeText(String(value));
      setCopiedKey(key);
      setTimeout(() => setCopiedKey(""), 1500);
    } catch {
      /* clipboard blocked: value remains visible to copy manually */
    }
  };

  const card = "mx-auto mt-5 max-w-[520px] rounded-[24px] border border-[#dfe7f5] bg-white p-6 text-center shadow-[0_12px_32px_rgba(15,23,42,0.06)] dark:border-zinc-800 dark:bg-zinc-900";
  const primary = "inline-flex items-center justify-center gap-2 rounded-[12px] bg-ds-primary px-6 py-3 text-[14px] font-bold text-white transition hover:bg-ds-primary-hover disabled:opacity-50";
  const secondary = "inline-flex items-center justify-center gap-2 rounded-[12px] border border-[#dfe7f5] bg-white px-6 py-3 text-[14px] font-bold text-[#0b1c30] transition hover:bg-[#f8faff] disabled:opacity-50 dark:border-zinc-700 dark:bg-zinc-800 dark:text-zinc-100 dark:hover:bg-zinc-700";

  let body;
  if (!order) {
    body = <div className={card}>
      <h1 className="text-[19px] font-black text-[#0b1c30] dark:text-zinc-100">{tx("Chưa có đơn cần thanh toán")}</h1>
      <p className="mt-2 text-[14px] text-[#58657a] dark:text-zinc-300">{tx("Vui lòng chọn ô kho và phương thức thanh toán QR trước.")}</p>
      <Link to="/customer/booking" className={`${primary} mt-5`}>{tx("Thuê ô kho")}</Link>
    </div>;
  } else if (paid) {
    body = <div className={card}>
      <span className="material-symbols-outlined text-[56px] text-emerald-600" aria-hidden="true">check_circle</span>
      <h1 className="mt-2 text-[20px] font-black text-[#0b1c30] dark:text-zinc-100">{lang === "en" ? "Payment successful!" : "Thanh toán thành công!"}</h1>
      <p className="mt-2 text-[14px] text-[#58657a] dark:text-zinc-300">{lang === "en" ? "Payment confirmed for booking" : "Đã xác nhận thanh toán cho đơn"} <strong>{order.code}</strong>. {lang === "en" ? "Your agreement is in My Units, awaiting staff check-in." : "Hợp đồng đã có trong Kho của tôi, chờ nhân viên làm thủ tục nhận kho."}</p>
      {checkInToken && (
        <div className="mt-4 rounded-[16px] border border-[#e8effd] bg-[#f8faff] p-4 dark:border-zinc-700 dark:bg-zinc-800/70">
          <p className="text-[13px] font-bold text-[#0b1c30] dark:text-zinc-100">{lang === "en" ? "Show this QR to staff at check-in" : "Xuất trình mã QR này cho nhân viên khi nhận kho"}</p>
          {checkInImage && <img className="mx-auto my-3 h-48 w-48 rounded-lg border border-[#dfe7f5] bg-white p-2" src={checkInImage} alt="Check-in QR" />}
          <p className="break-all font-mono text-[11px] text-[#58657a] dark:text-zinc-300">{checkInToken}</p>
          <button type="button" onClick={() => copyValue("checkin", checkInToken)} className="mt-2 rounded-md border border-[#dfe7f5] bg-white px-3 py-1 text-[11px] font-semibold text-[#0b1c30] hover:bg-[#edf3ff] dark:border-zinc-600 dark:bg-zinc-700 dark:text-zinc-100">
            {copiedKey === "checkin" ? tx("Đã chép") : (lang === "en" ? "Copy Check-in Token" : "Sao chép mã Check-in")}
          </button>
        </div>
      )}
      <div className="mt-5 flex flex-wrap justify-center gap-3">
        {order.reservationId && <Link to={`/customer/reservations/${order.reservationId}`} className={primary}>{lang === "en" ? "View Reservation" : "Xem chi tiết đơn"}</Link>}
        <Link to="/customer/my-units" className={order.reservationId ? secondary : primary}>{tx("Kho của tôi")}</Link>
        <Link to="/customer/dashboard" className={secondary}>{tx("Về trang chủ")}</Link>
      </div>
    </div>;
  } else if (left <= 0) {
    body = <div className={card}>
      <span className="material-symbols-outlined text-[56px] text-[#d92d20]" aria-hidden="true">timer_off</span>
      <h1 className="mt-2 text-[20px] font-black text-[#b42318] dark:text-red-400">{tx("Hết thời gian giữ chỗ")}</h1>
      <p className="mt-2 text-[14px] text-[#58657a] dark:text-zinc-300">{tx("Mã QR của đơn")} {order.code} {tx("đã hết hạn. Vui lòng đặt lại.")}</p>
      <Link to="/customer/booking" onClick={clearStoredOrder} className={`${primary} mt-5`}>{tx("Đặt lại")}</Link>
    </div>;
  } else {
    const mm = String(Math.floor(left / 60)).padStart(2, "0");
    const ss = String(left % 60).padStart(2, "0");
    const rows = [
      [tx("Kho"), order.facility],
      [tx("Ô kho được gán"), order.storage?.unitCode],
      [tx("Kích thước"), order.size],
      [tx("Thời gian thuê"), order.duration],
      [tx("Ngày gửi"), order.date],
    ].filter(([, v]) => v);
    body = <>
      <div className="mx-auto max-w-[520px] overflow-hidden rounded-[20px] border border-[#fedf89] bg-[#fffcf5] p-4 shadow-sm">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2 text-[14px] font-bold text-[#b54708]"><span className="material-symbols-outlined animate-pulse text-[20px] text-[#f79009]" aria-hidden="true">timer</span>{tx("Hạn thanh toán:")}</div>
          <div className="font-mono text-[20px] font-black tracking-wider text-[#b54708]" aria-live="off">{mm}:{ss}</div>
        </div>
        <div className="mt-3 h-1.5 w-full overflow-hidden rounded-full bg-[#fef0c7]"><div className="h-full bg-gradient-to-r from-[#f79009] to-[#d92d20] transition-all duration-1000" style={{ width: `${(left / HOLD_SECONDS) * 100}%` }} /></div>
      </div>
      <div className={card}>
        <h1 className="text-[19px] font-black text-[#0b1c30] dark:text-zinc-100">{lang === "en" ? "SePay VietQR Payment" : "Thanh toán QR SePay"}</h1>
        <div className="mt-1 text-[13px] text-[#58657a] dark:text-zinc-300">{tx("Mã số:")} <span className="font-bold text-[#0b1c30] dark:text-zinc-100">{order.code}</span>{order.invoiceNo ? ` · ${order.invoiceNo}` : ""}</div>
        <div className="mt-4 flex flex-col items-center">
          <div className="flex h-[290px] w-[290px] items-center justify-center overflow-hidden rounded-[18px] border-2 border-[#dfe7f5] bg-white p-2.5 shadow-sm">
            {qrSrc ? <img src={qrSrc} alt={`${lang === "en" ? "Payment QR code for booking" : "Mã QR thanh toán đơn"} ${order.code}`} className="h-full w-full object-contain" />
              : <span className="text-xs text-[#8996a9]">{tx("Đang tạo mã QR…")}</span>}
          </div>
          <div className="mt-2 flex items-center gap-1.5 text-[11px] text-[#8996a9] dark:text-zinc-400"><span className="material-symbols-outlined text-[14px] text-emerald-600" aria-hidden="true">verified</span>SePay VietQR {order.isLiveOrder ? "(Live API)" : ""}</div>
          <div className="mt-3 text-[26px] font-black text-zinc-900 dark:text-zinc-100">{localizedMoney(order.amount)}</div>
          <div className="mt-4 w-full space-y-2.5 rounded-[16px] border border-[#e8effd] bg-[#f8faff] p-4 text-left text-[12px] dark:border-zinc-700 dark:bg-zinc-800/70">
            <div className="flex items-center justify-between">
              <span className="text-[#64748b] dark:text-zinc-400">{lang === "en" ? "Bank:" : "Ngân hàng:"}</span>
              <span className="font-bold text-[#0b1c30] dark:text-zinc-100">{bankName}</span>
            </div>
            <div className="flex items-center justify-between border-t border-[#edf2fc] pt-2 dark:border-zinc-700">
              <span className="text-[#64748b] dark:text-zinc-400">{lang === "en" ? "Account No:" : "Số tài khoản:"}</span>
              <span className="flex items-center gap-2"><span className="font-mono text-[13px] font-bold text-[#0b1c30] dark:text-zinc-100">{accountNo}</span>
                <button type="button" onClick={() => copyValue("acc", accountNo)} className="rounded-md border border-[#dfe7f5] bg-white px-2 py-0.5 text-[11px] font-semibold text-[#0b1c30] hover:bg-[#edf3ff] dark:border-zinc-600 dark:bg-zinc-700 dark:text-zinc-100">{copiedKey === "acc" ? tx("Đã chép") : tx("Sao chép")}</button></span>
            </div>
            <div className="flex items-center justify-between border-t border-[#edf2fc] pt-2 dark:border-zinc-700">
              <span className="text-[#64748b] dark:text-zinc-400">{lang === "en" ? "Account Name:" : "Chủ tài khoản:"}</span>
              <span className="font-bold text-[#0b1c30] dark:text-zinc-100">{accountName}</span>
            </div>
            <div className="flex items-center justify-between border-t border-[#edf2fc] pt-2 dark:border-zinc-700">
              <span className="text-[#64748b] dark:text-zinc-400">{tx("Nội dung chuyển khoản:")}</span>
              <span className="flex items-center gap-2"><span className="font-mono text-[13px] font-bold text-[#0b1c30] dark:text-zinc-100">{transferContent}</span>
                <button type="button" onClick={() => copyValue("memo", transferContent)} className="rounded-md border border-[#dfe7f5] bg-white px-2 py-0.5 text-[11px] font-semibold text-[#0b1c30] hover:bg-[#edf3ff] dark:border-zinc-600 dark:bg-zinc-700 dark:text-zinc-100">{copiedKey === "memo" ? tx("Đã chép") : tx("Sao chép")}</button></span>
            </div>
            {rows.map(([k, v]) => <div key={k} className="flex items-center justify-between border-t border-[#edf2fc] pt-2 dark:border-zinc-700"><span className="text-[#64748b] dark:text-zinc-400">{k}:</span><span className="font-bold text-[#0b1c30] dark:text-zinc-100">{tx(v)}</span></div>)}
          </div>
          <p className="mt-4 text-[12px] text-[#58657a] dark:text-zinc-300">{tx("Mở ứng dụng ngân hàng hoặc MoMo, quét mã QR và giữ nguyên nội dung chuyển khoản.")}</p>
          {statusError && <p role="alert" className="mt-3 text-xs font-medium text-red-600 dark:text-red-400">{statusError}</p>}
          <div className="mt-5 flex w-full gap-3">
            <button type="button" disabled={cancelling || simulatingDev} onClick={cancelPayment} className={`${secondary} flex-1`}>{cancelling ? (lang === "en" ? "Cancelling…" : "Đang hủy…") : tx("Hủy thanh toán")}</button>
            <button type="button" disabled={checking || simulatingDev} onClick={checkPaymentStatus} className={`${primary} flex-1`}>{checking ? (lang === "en" ? "Checking…" : "Đang kiểm tra…") : (lang === "en" ? "Check payment" : "Kiểm tra thanh toán")}</button>
          </div>
          {canSimulateDev && (
            <button
              type="button"
              disabled={simulatingDev || cancelling}
              onClick={simulateDevPayment}
              className="mt-3 inline-flex w-full items-center justify-center gap-2 rounded-[12px] border border-dashed border-amber-400 bg-amber-50 px-4 py-2.5 text-[13px] font-bold text-amber-800 transition hover:bg-amber-100 disabled:opacity-50 dark:border-amber-500/60 dark:bg-amber-950/40 dark:text-amber-300 dark:hover:bg-amber-950/70"
            >
              <span className="material-symbols-outlined text-[18px]" aria-hidden="true">bolt</span>
              {simulatingDev ? (lang === "en" ? "Simulating SePay…" : "Đang giả lập SePay…") : (lang === "en" ? "Simulate SePay Paid (Dev)" : "Giả lập SePay đã nhận tiền (Dev)")}
            </button>
          )}
        </div>
      </div>
    </>;
  }

  return <div className="min-h-screen bg-[#f8faff] dark:bg-zinc-950"><Header /><main className="px-4 py-10">{body}</main></div>;
}
