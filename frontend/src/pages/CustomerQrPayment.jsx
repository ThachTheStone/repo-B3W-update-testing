import { useSignalR } from "../context/SignalRContext";
import { subscribePaymentRefresh } from "../domain/usecases/paymentRealtime.js";
import { useCustomerText } from "../hooks/useCustomerText";
import { useEffect, useState } from "react";
import { Link, useLocation, useNavigate } from "react-router-dom";
import QRCode from "qrcode";
import Header from "../components/Header";
import paymentApi from "../services/api/paymentApi";
import { SEPAY_ORDER_STORAGE_KEY } from "../constants/sepayConfig";

// QR payment page opened from the tx("Thuê ô kho") flow when the customer picks
// tx("Thanh toán QR, MoMo Banking"). The booking summary arrives in router state.
const HOLD_SECONDS = 15 * 60;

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
  const [copied, setCopied] = useState(false);
  const [paid, setPaid] = useState(false);
  const [checkInToken, setCheckInToken] = useState("");
  const [checkInImage, setCheckInImage] = useState("");
  const [checking, setChecking] = useState(false);
  const [statusError, setStatusError] = useState("");
  const acceptStatus = (result) => {
    const status = String(result?.paymentStatus || result?.status || "").toLowerCase();
    if (["succeeded", "paid"].includes(status)) { setPaid(true); setCheckInToken(result?.checkInQrToken || ""); return true; }
    return false;
  };
  useEffect(() => {
    if (!order?.paymentId || paid) return;
    let active = true;
    const check = () => paymentApi.getPaymentStatus(order.paymentId).then(result => { if (active) acceptStatus(result); }).catch(() => {});
    const unsubscribe = subscribePaymentRefresh(subscribe, order, check);
    check(); const timer = setInterval(check, 5000);
    return () => { active = false; unsubscribe(); clearInterval(timer); };
  }, [order, paid, subscribe]);
  useEffect(() => {
    let active = true;
    if (checkInToken) QRCode.toDataURL(checkInToken, { width: 240, margin: 1 }).then(url => { if (active) setCheckInImage(url); }).catch(() => {});
    return () => { active = false; };
  }, [checkInToken]);
  const confirmPayment = async () => {
    if (checking || !order?.paymentId) return;
    setChecking(true); setStatusError("");
    try {
      if (import.meta.env.DEV && order.invoiceId) await paymentApi.simulateDevSePay(order.invoiceId);
      const result = await paymentApi.getPaymentStatus(order.paymentId);
      if (!acceptStatus(result)) setStatusError(lang === "en" ? "Waiting for payment confirmation." : "Đang chờ xác nhận thanh toán từ hệ thống.");
    } catch (err) { setStatusError(err.message || "Không xác nhận được thanh toán."); }
    finally { setChecking(false); }
  };

  useEffect(() => {
    if (!order) return undefined;
    let active = true;
    if (order.qrImageUrl) { setQrSrc(order.qrImageUrl); return undefined; }
    const payload = order.transferContent || order.code;
    QRCode.toDataURL(payload, { width: 270, margin: 1, errorCorrectionLevel: "M" })
      .then((url) => { if (active) setQrSrc(url); })
      .catch(() => { if (active) setQrSrc(""); });
    return () => { active = false; };
  }, [order]);

  useEffect(() => {
    if (!order || paid || left <= 0) return undefined;
    const t = setTimeout(() => setLeft((s) => s - 1), 1000);
    return () => clearTimeout(t);
  }, [order, paid, left]);

  const copyCode = async () => {
    try { await navigator.clipboard.writeText(order.code); setCopied(true); setTimeout(() => setCopied(false), 1500); }
    catch { /* clipboard blocked: the code stays visible to copy by hand */ }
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
  } else if (paid) {
    body = <div className={card}>
      <span className="material-symbols-outlined text-[56px] text-emerald-600" aria-hidden="true">check_circle</span>
      <h1 className="mt-2 text-[20px] font-black text-[#0b1c30]">{tx("Đã ghi nhận thanh toán")}</h1>
      <p className="mt-2 text-[14px] text-[#58657a]">{lang === "en" ? "Payment confirmed for booking" : "Đã xác nhận thanh toán cho đơn"} <strong>{order.code}</strong>. {lang === "en" ? "Your agreement is in My Units, awaiting staff check-in." : "Hợp đồng đã có trong Kho của tôi, chờ nhân viên làm thủ tục nhận kho."}</p>
      {checkInImage && <div className="mt-4"><p>{lang === "en" ? "Show this QR to staff at check-in" : "Xuất trình mã QR này cho nhân viên khi nhận kho"}</p><img className="mx-auto" src={checkInImage} alt="Check-in QR" /></div>}<div className="mt-5 flex justify-center gap-3"><Link to="/customer/dashboard" className={primary}>{tx("Về trang chủ")}</Link><Link to="/customer/my-units" className={secondary}>{tx("Kho của tôi")}</Link></div>
    </div>;
  } else if (left <= 0) {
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
      [tx("Kho"), order.facility], [tx("Kích thước"), order.size], [tx("Thời gian thuê"), order.duration], [tx("Ngày gửi"), order.date],
    ].filter(([, v]) => v);
    body = <>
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
            {qrSrc ? <img src={qrSrc} alt={`${lang === "en" ? "Payment QR code for booking" : "Mã QR thanh toán đơn"} ${order.code}`} className="h-full w-full object-contain" />
              : <span className="text-xs text-[#8996a9]">{tx("Đang tạo mã QR…")}</span>}
          </div>
          <div className="mt-2 flex items-center gap-1.5 text-[11px] text-[#8996a9]"><span className="material-symbols-outlined text-[14px] text-emerald-600" aria-hidden="true">verified</span>{tx("Phương thức thanh toán")}</div>
          <div className="mt-3 text-[14px] font-bold text-[#0b1c30]">{tx("Thanh toán QR, MoMo Banking")}</div>
          <div className="text-[26px] font-black text-zinc-900">{localizedMoney(order.amount)}</div>
          <div className="mt-4 w-full space-y-2.5 rounded-[16px] border border-[#e8effd] bg-[#f8faff] p-4 text-left text-[12px]">
            <div className="flex items-center justify-between">
              <span className="text-[#64748b]">{tx("Nội dung chuyển khoản:")}</span>
              <span className="flex items-center gap-2"><span className="font-mono text-[13px] font-bold text-[#0b1c30]">{order.code}</span>
                <button type="button" onClick={copyCode} className="rounded-md border border-[#dfe7f5] bg-white px-2 py-0.5 text-[11px] font-semibold hover:bg-[#edf3ff]">{copied ? tx("Đã chép") : tx("Sao chép")}</button></span>
            </div>
            {rows.map(([k, v]) => <div key={k} className="flex items-center justify-between border-t border-[#edf2fc] pt-2"><span className="text-[#64748b]">{k}:</span><span className="font-bold text-[#0b1c30]">{tx(v)}</span></div>)}
          </div>
          <p className="mt-4 text-[12px] text-[#58657a]">{tx("Mở ứng dụng ngân hàng hoặc MoMo, quét mã QR và giữ nguyên nội dung chuyển khoản.")}</p>
          {import.meta.env.DEV && <p className="mt-3 text-sm">{lang === "en" ? "Local test: this button simulates SePay confirmation; no bank transfer is made." : "Test local: nút bên dưới giả lập xác nhận SePay, không chuyển tiền ngân hàng."}</p>}
          {statusError && <p role="alert" className="mt-3 text-red-600">{statusError}</p>}
          <div className="mt-5 flex w-full gap-3">
            <button type="button" onClick={() => navigate("/customer/booking")} className={`${secondary} flex-1`}>{tx("Hủy thanh toán")}</button>
            <button type="button" disabled={checking} onClick={confirmPayment} className={`${primary} flex-1`}>{tx("Tôi đã chuyển khoản")}</button>
          </div>
        </div>
      </div>
    </>;
  }

  return <div className="min-h-screen bg-white"><Header /><main className="px-4 py-10">{body}</main></div>;
}
