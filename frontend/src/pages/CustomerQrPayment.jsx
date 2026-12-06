import { useEffect, useMemo, useState } from "react";
import { Link, useLocation, useNavigate } from "react-router-dom";
import QRCode from "qrcode";
import Header from "../components/Header";
import { useAuth } from "../context/AuthContext";
import { useSignalR } from "../context/SignalRContext";
import paymentApi from "../services/api/paymentApi";
import reservationApi from "../services/api/reservationApi";
import {
  SEPAY_CONFIG,
  SEPAY_ORDER_STORAGE_KEY,
  buildSePayQrUrl,
  buildVietQrFallbackUrl,
} from "../constants/sepayConfig";

const HOLD_SECONDS = 15 * 60;
const money = (v) => `${new Intl.NumberFormat("vi-VN").format(Number(v) || 0)} đ`;

function readStoredOrder() {
  try {
    const raw = sessionStorage.getItem(SEPAY_ORDER_STORAGE_KEY);
    return raw ? JSON.parse(raw) : null;
  } catch {
    return null;
  }
}

function clearStoredOrder() {
  try {
    sessionStorage.removeItem(SEPAY_ORDER_STORAGE_KEY);
  } catch {
    /* ignore storage errors */
  }
}

function computeInitialSeconds(order) {
  if (!order?.expiresAt) return HOLD_SECONDS;
  const remaining = Math.floor((Number(order.expiresAt) - Date.now()) / 1000);
  return Math.max(0, Math.min(HOLD_SECONDS, remaining));
}

function parsePaymentState(res) {
  const raw = String(res?.paymentStatus || res?.invoiceStatus || res?.status || "").toLowerCase();
  if (raw === "succeeded" || raw === "paid") {
    return { state: "paid", raw, checkInQrToken: res?.checkInQrToken || "" };
  }
  if (raw === "failed" || raw === "cancelled" || raw === "voided") {
    return { state: "cancelled", raw, checkInQrToken: "" };
  }
  return { state: "pending", raw: raw || "pending", checkInQrToken: "" };
}

function InfoRow({ label, value, mono = false }) {
  if (!value) return null;
  return (
    <div className="flex items-start justify-between gap-3 border-t border-[#edf2fc] pt-2.5 first:border-t-0 first:pt-0 dark:border-zinc-700">
      <span className="shrink-0 text-[#64748b] dark:text-zinc-400">{label}</span>
      <span className={`text-right font-semibold text-[#0b1c30] dark:text-zinc-100 ${mono ? "font-mono" : ""}`}>{value}</span>
    </div>
  );
}

function QrPaymentSession({ order, user }) {
  const navigate = useNavigate();
  const { subscribe } = useSignalR();
  const [fallbackQrUrl, setFallbackQrUrl] = useState("");
  const [checkInQrImg, setCheckInQrImg] = useState("");
  const [qrStage, setQrStage] = useState(0); // 0: BE/SePay, 1: VietQR fallback, 2: local QR
  const [left, setLeft] = useState(() => computeInitialSeconds(order));
  const [copiedKey, setCopiedKey] = useState("");
  const [paid, setPaid] = useState(false);
  const [cancelled, setCancelled] = useState(false);
  const [cancelling, setCancelling] = useState(false);
  const [checkingStatus, setCheckingStatus] = useState(false);
  const [simulatingDevPay, setSimulatingDevPay] = useState(false);
  const [statusNotice, setStatusNotice] = useState("");
  const [checkInQrToken, setCheckInQrToken] = useState("");

  const bankCode = order?.bankCode || SEPAY_CONFIG.bankCode;
  const bankDisplayName = order?.bankName || SEPAY_CONFIG.bankDisplayName;
  const accountNo = order?.accountNo || SEPAY_CONFIG.accountNo;
  const accountName = order?.accountName || SEPAY_CONFIG.accountName;
  const transferContent = order?.transferContent || order?.code || "";

  const sepayQrUrl = useMemo(() => {
    if (!order) return "";
    if (order.qrImageUrl) return order.qrImageUrl;
    return buildSePayQrUrl({
      amount: order.amount,
      description: transferContent,
      bankCode,
      accountNo,
    });
  }, [order, transferContent, bankCode, accountNo]);

  const vietQrFallbackUrl = useMemo(() => {
    if (!order) return "";
    return buildVietQrFallbackUrl({
      amount: order.amount,
      description: transferContent,
      bankCode,
      accountNo,
      accountName,
    });
  }, [order, transferContent, bankCode, accountNo, accountName]);

  useEffect(() => {
    if (!order) return undefined;
    let active = true;
    const payload = `SEPAY|${bankCode}|${accountNo}|${order.amount}|${transferContent}`;
    QRCode.toDataURL(payload, { width: 280, margin: 1, errorCorrectionLevel: "M" })
      .then((url) => {
        if (active) setFallbackQrUrl(url);
      })
      .catch(() => {
        if (active) setFallbackQrUrl("");
      });
    return () => { active = false; };
  }, [order, bankCode, accountNo, transferContent]);

  useEffect(() => {
    if (!checkInQrToken) return undefined;
    let active = true;
    QRCode.toDataURL(checkInQrToken, { width: 220, margin: 2, errorCorrectionLevel: "M" })
      .then((url) => {
        if (active) setCheckInQrImg(url);
      })
      .catch(() => {
        if (active) setCheckInQrImg("");
      });
    return () => { active = false; };
  }, [checkInQrToken]);

  useEffect(() => {
    if (!order || paid || cancelled || left <= 0) return undefined;
    const t = setTimeout(() => setLeft((s) => s - 1), 1000);
    return () => clearTimeout(t);
  }, [order, paid, cancelled, left]);

  // Listen for live SignalR confirmation on real BE orders.
  useEffect(() => {
    if (!order?.isLiveOrder || paid || cancelled) return undefined;
    const handleEvent = (data) => {
      if (data?.paymentId === order.paymentId || data?.reservationId === order.reservationId) {
        if (data?.checkInQrToken) setCheckInQrToken(data.checkInQrToken);
        clearStoredOrder();
        setPaid(true);
      }
    };
    const u1 = subscribe("PaymentConfirmed", handleEvent);
    const u2 = subscribe("ReservationConfirmed", handleEvent);
    return () => {
      u1?.();
      u2?.();
    };
  }, [order, paid, cancelled, subscribe]);

  // Poll backend payment status every 3s for live BE orders.
  useEffect(() => {
    if (!order?.isLiveOrder || !order?.paymentId || paid || cancelled || left <= 0) return undefined;
    let active = true;
    let timer = null;

    const poll = async () => {
      try {
        const res = await paymentApi.getPaymentStatus(order.paymentId);
        if (!active || !res) return;
        const parsed = parsePaymentState(res);
        if (parsed.state === "paid") {
          if (parsed.checkInQrToken) setCheckInQrToken(parsed.checkInQrToken);
          clearStoredOrder();
          setPaid(true);
          return;
        }
        if (parsed.state === "cancelled") {
          clearStoredOrder();
          setCancelled(true);
          return;
        }
      } catch {
        /* ignore transient network poll errors */
      }
      if (active) timer = setTimeout(poll, 3000);
    };

    timer = setTimeout(poll, 3000);
    return () => {
      active = false;
      if (timer) clearTimeout(timer);
    };
  }, [order, paid, cancelled, left]);

  const copyValue = async (key, value) => {
    try {
      await navigator.clipboard.writeText(String(value));
      setCopiedKey(key);
      setTimeout(() => setCopiedKey(""), 1500);
    } catch {
      /* clipboard blocked: value remains visible for manual copy */
    }
  };

  const handleCancel = async () => {
    if (order?.isLiveOrder && order?.reservationId) {
      setCancelling(true);
      setStatusNotice("");
      try {
        await reservationApi.cancelReservation(order.reservationId, "Khách hàng hủy thanh toán QR");
      } catch {
        /* proceed to clear local checkout state */
      } finally {
        setCancelling(false);
      }
    }
    clearStoredOrder();
    navigate("/unknown-storage");
  };

  const handleConfirmTransferred = async () => {
    if (!order?.isLiveOrder || !order?.paymentId) {
      clearStoredOrder();
      setPaid(true);
      return;
    }

    setCheckingStatus(true);
    setStatusNotice("");
    try {
      const res = await paymentApi.getPaymentStatus(order.paymentId);
      const parsed = parsePaymentState(res);
      if (parsed.state === "paid") {
        if (parsed.checkInQrToken) setCheckInQrToken(parsed.checkInQrToken);
        clearStoredOrder();
        setPaid(true);
      } else {
        setStatusNotice(`Hệ thống đang chờ SePay xác nhận giao dịch (${transferContent}). Trạng thái hiện tại: ${parsed.raw}.`);
      }
    } catch {
      setStatusNotice("Chưa kiểm tra được trạng thái từ máy chủ. Hệ thống sẽ tự động kiểm tra lại sau vài giây.");
    } finally {
      setCheckingStatus(false);
    }
  };

  const canSimulateDevPay = Boolean(import.meta.env.DEV && order?.isLiveOrder && order?.invoiceId);

  const handleSimulateDevPay = async () => {
    if (!canSimulateDevPay || simulatingDevPay) return;
    setSimulatingDevPay(true);
    setStatusNotice("");
    try {
      await paymentApi.simulateDevSePay(order.invoiceId);
      if (order.paymentId) {
        const res = await paymentApi.getPaymentStatus(order.paymentId);
        const parsed = parsePaymentState(res);
        if (parsed.checkInQrToken) setCheckInQrToken(parsed.checkInQrToken);
      }
      clearStoredOrder();
      setPaid(true);
    } catch (err) {
      setStatusNotice(err?.message || "Không thể giả lập webhook SePay ở môi trường Dev.");
    } finally {
      setSimulatingDevPay(false);
    }
  };

  const customer = {
    name: order?.customer?.name || user?.fullName || "",
    email: order?.customer?.email || order?.email || user?.email || "",
    phone: order?.customer?.phone || user?.phoneNumber || "",
    pickupAddress: order?.customer?.pickupAddress || "",
  };

  const storage = {
    serviceName: order?.storage?.serviceName || "",
    facilityName: order?.storage?.facilityName || order?.facility || "",
    facilityCode: order?.storage?.facilityCode || "",
    facilityAddress: order?.storage?.facilityAddress || "",
    unitCode: order?.storage?.unitCode || "",
    sizeName: order?.storage?.sizeName || order?.size || "",
    dimensions: order?.storage?.dimensions || "",
    volume: order?.storage?.volume || "",
    ac: order?.storage?.ac,
    duration: order?.storage?.duration || order?.duration || "",
    date: order?.storage?.date || order?.date || "",
  };

  const breakdown = order?.breakdown || null;
  const activeQrSrc = qrStage === 0 ? sepayQrUrl : qrStage === 1 ? vietQrFallbackUrl : fallbackQrUrl;

  const card = "rounded-[24px] border border-[#dfe7f5] bg-white p-6 shadow-[0_12px_32px_rgba(15,23,42,0.06)] dark:border-zinc-800 dark:bg-zinc-900";
  const singleCard = `mx-auto mt-5 max-w-[540px] ${card} text-center`;
  const primary = "inline-flex items-center justify-center gap-2 rounded-[12px] bg-ds-primary px-6 py-3 text-[14px] font-bold text-white transition hover:bg-ds-primary-hover disabled:opacity-50";
  const secondary = "inline-flex items-center justify-center gap-2 rounded-[12px] border border-[#dfe7f5] bg-white px-6 py-3 text-[14px] font-bold text-[#0b1c30] transition hover:bg-[#f8faff] disabled:opacity-50 dark:border-zinc-700 dark:bg-zinc-800 dark:text-zinc-100 dark:hover:bg-zinc-700";

  if (!order) {
    return (
      <div className={singleCard}>
        <span className="material-symbols-outlined text-[48px] text-[#64748b] dark:text-zinc-400" aria-hidden="true">qr_code_2</span>
        <h1 className="mt-2 text-[19px] font-black text-[#0b1c30] dark:text-zinc-100">Chưa có đơn cần thanh toán</h1>
        <p className="mt-2 text-[14px] text-[#58657a] dark:text-zinc-300">Vui lòng chọn ô kho và phương thức thanh toán QR Code trước.</p>
        <Link to="/unknown-storage" className={`${primary} mt-5`}>Thuê ô kho</Link>
      </div>
    );
  }

  if (paid) {
    return (
      <div className={singleCard}>
        <span className="material-symbols-outlined text-[56px] text-emerald-600" aria-hidden="true">check_circle</span>
        <h1 className="mt-2 text-[20px] font-black text-[#0b1c30] dark:text-zinc-100">
          {order.isLiveOrder ? "Thanh toán thành công!" : "Đã ghi nhận thanh toán SePay QR"}
        </h1>
        <p className="mt-2 text-[14px] text-[#58657a] dark:text-zinc-300">
          {order.isLiveOrder
            ? `Đơn ${order.code} (${money(order.amount)}) đã được xác nhận và giữ ô kho thành công.`
            : `GoBox đang đối soát giao dịch ${order.code} (${money(order.amount)}).`}
        </p>
        <div className="mt-5 rounded-[16px] border border-[#e8effd] bg-[#f8faff] p-4 text-left text-[13px] space-y-2 dark:border-zinc-700 dark:bg-zinc-800/70">
          <InfoRow label="Khách hàng" value={customer.name} />
          <InfoRow label="Số điện thoại" value={customer.phone} />
          <InfoRow label="Kho lưu trữ" value={storage.facilityName} />
          <InfoRow label="Mã ô kho được gán" value={storage.unitCode} mono />
          <InfoRow label="Kích thước ô kho" value={storage.sizeName} />
          <InfoRow label="Ngày & giờ nhận kho" value={storage.date} />
        </div>
        {checkInQrToken && (
          <div className="mt-5 rounded-[16px] border border-[#dfe7f5] bg-[#f8faff] p-4 text-center dark:border-zinc-700 dark:bg-zinc-800/70">
            <div className="text-[13px] font-bold text-[#0b1c30] dark:text-zinc-100">Mã QR Check-in tại quầy</div>
            {checkInQrImg && (
              <img
                src={checkInQrImg}
                alt="Check-in QR"
                className="mx-auto my-3 h-44 w-44 rounded-lg border border-[#dfe7f5] bg-white p-2"
              />
            )}
            <p className="break-all font-mono text-[11px] text-[#58657a] dark:text-zinc-300">{checkInQrToken}</p>
          </div>
        )}
        <div className="mt-5 flex flex-wrap justify-center gap-3">
          {order.reservationId && (
            <Link to={`/reservations/${order.reservationId}`} className={primary}>Xem chi tiết đơn</Link>
          )}
          <Link to="/my-units" className={order.reservationId ? secondary : primary}>Kho của tôi</Link>
          <Link to="/dashboard" className={secondary}>Về trang chủ</Link>
        </div>
      </div>
    );
  }

  if (cancelled || left <= 0) {
    return (
      <div className={singleCard}>
        <span className="material-symbols-outlined text-[56px] text-[#d92d20]" aria-hidden="true">timer_off</span>
        <h1 className="mt-2 text-[20px] font-black text-[#b42318] dark:text-red-400">
          {cancelled ? "Đơn thanh toán đã bị hủy" : "Hết thời gian giữ chỗ"}
        </h1>
        <p className="mt-2 text-[14px] text-[#58657a] dark:text-zinc-300">Mã QR SePay của đơn {order.code} không còn hiệu lực. Vui lòng đặt lại.</p>
        <Link to="/unknown-storage" onClick={clearStoredOrder} className={`${primary} mt-5`}>Đặt lại</Link>
      </div>
    );
  }

  const mm = String(Math.floor(left / 60)).padStart(2, "0");
  const ss = String(left % 60).padStart(2, "0");

  return (
    <div className="mx-auto max-w-[980px] space-y-5">
      <div className="overflow-hidden rounded-[20px] border border-[#fedf89] bg-[#fffcf5] p-4 shadow-sm">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2 text-[14px] font-bold text-[#b54708]">
            <span className="material-symbols-outlined animate-pulse text-[20px] text-[#f79009]" aria-hidden="true">timer</span>
            Thời gian giữ chỗ &amp; thanh toán SePay QR:
          </div>
          <div className="font-mono text-[20px] font-black tracking-wider text-[#b54708]" aria-live="off">{mm}:{ss}</div>
        </div>
        <div className="mt-3 h-1.5 w-full overflow-hidden rounded-full bg-[#fef0c7]">
          <div
            className="h-full bg-gradient-to-r from-[#f79009] to-[#d92d20] transition-all duration-1000"
            style={{ width: `${(left / HOLD_SECONDS) * 100}%` }}
          />
        </div>
      </div>

      <div className="grid gap-5 lg:grid-cols-12 lg:items-start">
        <section className={`${card} text-center lg:col-span-6`}>
          <div className="inline-flex items-center gap-1.5 rounded-full bg-[#ecfdf3] px-3 py-1 text-[11px] font-bold text-[#027a48]">
            <span className="material-symbols-outlined text-[14px]" aria-hidden="true">verified</span>
            Cổng thanh toán bên thứ 3 · SePay VietQR {order.isLiveOrder ? "(Live API)" : ""}
          </div>
          <h1 className="mt-3 text-[20px] font-black text-[#0b1c30] dark:text-zinc-100">Quét mã QR để thanh toán</h1>
          <div className="mt-1 text-[13px] text-[#58657a] dark:text-zinc-300">
            Mã đơn đặt chỗ: <span className="font-mono font-bold text-[#0b1c30] dark:text-zinc-100">{order.code}</span>
            {order.invoiceNo ? ` · Hóa đơn: ${order.invoiceNo}` : ""}
          </div>

          <div className="mt-4 flex flex-col items-center">
            <div className="flex h-[280px] w-[280px] items-center justify-center overflow-hidden rounded-[18px] border-2 border-[#dfe7f5] bg-white p-2.5 shadow-sm">
              {activeQrSrc ? (
                <img
                  src={activeQrSrc}
                  alt={`Mã SePay VietQR thanh toán đơn ${order.code}`}
                  className="h-full w-full object-contain"
                  onError={() => setQrStage((stage) => (stage < 2 ? stage + 1 : stage))}
                />
              ) : (
                <span className="text-xs text-[#8996a9]">Đang tạo mã QR SePay…</span>
              )}
            </div>

            <div className="mt-3 text-[13px] font-semibold text-[#58657a] dark:text-zinc-300">Số tiền cần chuyển</div>
            <div className="text-[28px] font-black text-[#0b1c30] dark:text-zinc-100">{money(order.amount)}</div>

            <div className="mt-4 w-full space-y-2.5 rounded-[16px] border border-[#e8effd] bg-[#f8faff] p-4 text-left text-[12px] dark:border-zinc-700 dark:bg-zinc-800/70">
              <InfoRow label="Ngân hàng:" value={bankDisplayName} />
              <div className="flex items-center justify-between gap-2 border-t border-[#edf2fc] pt-2.5 dark:border-zinc-700">
                <span className="text-[#64748b] dark:text-zinc-400">Số tài khoản:</span>
                <span className="flex items-center gap-2">
                  <span className="font-mono text-[13px] font-bold text-[#0b1c30] dark:text-zinc-100">{accountNo}</span>
                  <button
                    type="button"
                    onClick={() => copyValue("acc", accountNo)}
                    className="rounded-md border border-[#dfe7f5] bg-white px-2 py-0.5 text-[11px] font-semibold text-[#0b1c30] hover:bg-[#edf3ff] dark:border-zinc-600 dark:bg-zinc-700 dark:text-zinc-100"
                  >
                    {copiedKey === "acc" ? "Đã chép" : "Sao chép"}
                  </button>
                </span>
              </div>
              <InfoRow label="Chủ tài khoản:" value={accountName} />
              <div className="flex items-center justify-between gap-2 border-t border-[#edf2fc] pt-2.5 dark:border-zinc-700">
                <span className="text-[#64748b] dark:text-zinc-400">Nội dung CK:</span>
                <span className="flex items-center gap-2">
                  <span className="font-mono text-[13px] font-bold text-[#0b1c30] dark:text-zinc-100">{transferContent}</span>
                  <button
                    type="button"
                    onClick={() => copyValue("code", transferContent)}
                    className="rounded-md border border-[#dfe7f5] bg-white px-2 py-0.5 text-[11px] font-semibold text-[#0b1c30] hover:bg-[#edf3ff] dark:border-zinc-600 dark:bg-zinc-700 dark:text-zinc-100"
                  >
                    {copiedKey === "code" ? "Đã chép" : "Sao chép"}
                  </button>
                </span>
              </div>
            </div>

            {order.isLiveOrder && (
              <div className="mt-3 flex items-center justify-center gap-2 text-[12px] text-[#58657a] dark:text-zinc-300">
                <span className="material-symbols-outlined animate-spin text-[16px] text-ds-primary" aria-hidden="true">sync</span>
                Đang lắng nghe xác nhận giao dịch từ SePay…
              </div>
            )}

            {statusNotice && (
              <p className="mt-3 rounded-[12px] border border-[#fedf89] bg-[#fffcf5] p-3 text-[12px] font-medium text-[#b54708]" role="status">
                {statusNotice}
              </p>
            )}

            <p className="mt-4 text-[12px] leading-relaxed text-[#58657a] dark:text-zinc-300">
              Mở ứng dụng ngân hàng bất kỳ hoặc ví hỗ trợ VietQR, quét mã QR và giữ nguyên nội dung chuyển khoản{" "}
              <strong className="font-mono text-[#0b1c30] dark:text-zinc-100">{transferContent}</strong> để SePay tự động đối soát.
            </p>

            <div className="mt-5 flex w-full gap-3">
              <button type="button" disabled={cancelling || simulatingDevPay} onClick={handleCancel} className={`${secondary} flex-1`}>
                {cancelling ? "Đang hủy…" : "Hủy thanh toán"}
              </button>
              <button type="button" disabled={checkingStatus || simulatingDevPay} onClick={handleConfirmTransferred} className={`${primary} flex-1`}>
                {checkingStatus ? "Đang kiểm tra…" : order.isLiveOrder ? "Kiểm tra thanh toán" : "Tôi đã chuyển khoản"}
              </button>
            </div>

            {canSimulateDevPay && (
              <button
                type="button"
                disabled={simulatingDevPay || cancelling}
                onClick={handleSimulateDevPay}
                className="mt-3 inline-flex w-full items-center justify-center gap-2 rounded-[12px] border border-dashed border-amber-400 bg-amber-50 px-4 py-2.5 text-[13px] font-bold text-amber-800 transition hover:bg-amber-100 disabled:opacity-50 dark:border-amber-500/60 dark:bg-amber-950/40 dark:text-amber-300 dark:hover:bg-amber-950/70"
              >
                <span className="material-symbols-outlined text-[18px]" aria-hidden="true">bolt</span>
                {simulatingDevPay ? "Đang giả lập SePay…" : "Giả lập SePay đã nhận tiền (Dev)"}
              </button>
            )}
          </div>
        </section>

        <div className="space-y-5 lg:col-span-6">
          <section className={card}>
            <h2 className="flex items-center gap-2 text-[16px] font-black text-[#0b1c30] dark:text-zinc-100">
              <span className="material-symbols-outlined text-[20px] text-ds-primary" aria-hidden="true">person</span>
              Thông tin khách hàng
            </h2>
            <div className="mt-3 space-y-2.5 text-[13px]">
              <InfoRow label="Họ và tên" value={customer.name || "Khách hàng GoBox"} />
              <InfoRow label="Email" value={customer.email} />
              <InfoRow label="Số điện thoại" value={customer.phone} mono />
              <InfoRow label="Địa chỉ lấy hàng" value={customer.pickupAddress} />
            </div>
          </section>

          <section className={card}>
            <h2 className="flex items-center gap-2 text-[16px] font-black text-[#0b1c30] dark:text-zinc-100">
              <span className="material-symbols-outlined text-[20px] text-ds-primary" aria-hidden="true">warehouse</span>
              Thông tin kho lưu trữ
            </h2>
            <div className="mt-3 space-y-2.5 text-[13px]">
              <InfoRow label="Hình thức dịch vụ" value={storage.serviceName} />
              <InfoRow
                label="Cơ sở kho"
                value={
                  storage.facilityCode && storage.facilityName
                    ? `${storage.facilityName} (${storage.facilityCode})`
                    : storage.facilityName
                }
              />
              <InfoRow label="Địa chỉ kho" value={storage.facilityAddress} />
              <InfoRow label="Mã ô kho được gán" value={storage.unitCode} mono />
              <InfoRow label="Loại / Kích thước ô kho" value={storage.sizeName} />
              <InfoRow label="Kích thước chi tiết (D×R×C)" value={storage.dimensions} />
              <InfoRow label="Thể tích" value={storage.volume ? `${storage.volume} m³` : ""} />
              {typeof storage.ac === "boolean" && (
                <InfoRow label="Điều hòa nhiệt độ" value={storage.ac ? "Có điều hòa" : "Không điều hòa"} />
              )}
              <InfoRow label="Thời hạn thuê" value={storage.duration} />
              <InfoRow label="Ngày & khung giờ gửi" value={storage.date} />
            </div>
          </section>

          {breakdown && (
            <section className={card}>
              <h2 className="flex items-center gap-2 text-[16px] font-black text-[#0b1c30] dark:text-zinc-100">
                <span className="material-symbols-outlined text-[20px] text-ds-primary" aria-hidden="true">receipt_long</span>
                Chi tiết thanh toán
              </h2>
              <div className="mt-3 space-y-2.5 text-[13px]">
                <InfoRow label="Phí lưu trữ" value={money(breakdown.storage)} />
                {breakdown.shipping > 0 && <InfoRow label="Phí vận chuyển & bốc xếp" value={money(breakdown.shipping)} />}
                {breakdown.bookingFee > 0 && <InfoRow label="Phí đặt chỗ" value={money(breakdown.bookingFee)} />}
                <InfoRow label="Thuế VAT" value={money(breakdown.tax)} />
                <InfoRow label="Tiền cọc (1 tháng)" value={money(breakdown.deposit)} />
                {breakdown.discount > 0 && (
                  <InfoRow
                    label={`Khuyến mãi${breakdown.promoCode ? ` (${breakdown.promoCode})` : ""}`}
                    value={`−${money(breakdown.discount)}`}
                  />
                )}
                <div className="flex items-center justify-between border-t border-[#dfe7f5] pt-3 text-[15px] font-black text-[#0b1c30] dark:border-zinc-700 dark:text-zinc-100">
                  <span>Tổng thanh toán</span>
                  <span>{money(breakdown.total)}</span>
                </div>
              </div>
            </section>
          )}
        </div>
      </div>
    </div>
  );
}

export default function CustomerQrPayment() {
  const { state } = useLocation();
  const { user } = useAuth();
  const order = useMemo(() => state?.order || readStoredOrder(), [state]);

  return (
    <div className="min-h-screen bg-[#f8faff] dark:bg-zinc-950">
      <Header />
      <main className="px-4 py-8">
        <QrPaymentSession key={order?.code || "empty"} order={order} user={user} />
      </main>
    </div>
  );
}
