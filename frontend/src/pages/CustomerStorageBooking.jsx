import { useEffect, useMemo, useRef, useState } from "react";
import { useNavigate, useSearchParams } from "react-router-dom";
import { Package, Truck, MapPin, ShieldCheck, Box, Clock, User, CalendarDays, Banknote, Warehouse, BadgeCheck } from "lucide-react";
import BookingQuote from "../components/BookingQuote";
import BookingComplete from "../components/BookingComplete";
import { getBookingQuotePreview, quoteMoney } from "../data/bookingQuotePreview";
import BookingServiceReveal from "../components/BookingServiceReveal";
import Header from "../components/Header";
import { Calendar } from "../components/ui/Calendar";
import { useAuth } from "../context/AuthContext";
import facilityService from "../api/facilityService";
import catalogApi from "../services/api/catalogApi";
import reservationApi from "../services/api/reservationApi";
import paymentApi from "../services/api/paymentApi";
import { getStorageUnitPhoto } from "../constants/assets";
import { bookingSizes, durations, timeSlots } from "../data/bookingOptions";
import { TYPE_INFO, num } from "../data/storageCatalog";
import {
  SEPAY_ORDER_STORAGE_KEY,
  buildBookingQrOrder,
  durationToMonths,
  toLocalIsoDate,
} from "../constants/sepayConfig";
import "../styles/booking.css";

const steps = ["service", "space", "details", "quote", "complete"];
const titles = ["Dịch vụ & địa điểm", "Chọn kích thước", "Thông tin & lịch gửi", "Xem báo giá", "Hoàn tất"];
const services = [
  { id: "dropoff", name: "Giao tại kho", icon: Package, photo: getStorageUnitPhoto("S-DRY"), description: "Tôi tự mang đồ đến. Tôi muốn truy cập 24/7 với chìa khóa riêng để chủ động quản lý đồ đạc của mình." },
  { id: "pickup", name: "Lấy hàng tận nhà", icon: Truck, photo: getStorageUnitPhoto("XL-CLIMATE"), description: "Tôi muốn GoBox đến lấy. Tôi muốn các bạn thu gom, lưu trữ và trả lại đồ trong khi tôi tập trung vào việc khác." },
];

function Panel({ title, icon: Icon, children }) {
  return <section className="booking-panel">{title && <h2>{Icon && <Icon size={23} />}{title}</h2>}{children}</section>;
}

export default function CustomerStorageBooking() {
  const { user } = useAuth();
  const [params, setParams] = useSearchParams();
  const step = Math.max(0, steps.indexOf(params.get("step")));
  const [draft, setDraft] = useState({
    service: "",
    facility: "",
    size: "",
    volume: "",
    ac: false,
    name: user?.fullName || "",
    email: user?.email || "",
    phone: user?.phoneNumber || "",
    duration: "1 tháng",
    date: undefined,
    time: "",
    paymentTiming: "now",
    paymentMethod: "qr",
    pickupAddress: "",
    promoCode: "",
    salesContact: false,
  });
  const [facilities, setFacilities] = useState([]);
  const [types, setTypes] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [retry, setRetry] = useState(0);
  const [shipping, setShipping] = useState(null);
  const [promo, setPromo] = useState(null);
  const [appliedPromoCode, setAppliedPromoCode] = useState("");
  const [liveQuoteState, setLiveQuoteState] = useState({ loading: false, error: "", data: null });
  const [submitting, setSubmitting] = useState(false);
  const [submitError, setSubmitError] = useState("");
  const [completed, setCompleted] = useState(false);
  const [prefillPending, setPrefillPending] = useState(() => Boolean(params.get("facilityId") && params.get("unitTypeId")));
  const [chosen, setChosen] = useState(null);
  const navigate = useNavigate();
  const form = useRef(null);
  const heading = useRef(null);

  const patch = (values) => {
    setCompleted(false);
    setSubmitError("");
    setDraft((old) => ({ ...old, ...values }));
  };

  const today = new Date();
  today.setHours(0, 0, 0, 0);
  const validLocation = draft.service === "pickup" || facilities.some((f) => String(f.id) === draft.facility);
  const validSpace = Number.isFinite(Number(draft.volume)) && Number(draft.volume) > 0 && bookingSizes.some((size) => size.id === draft.size);
  const validDetails = draft.name.trim() && /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(draft.email) && /^[+\d ()-]{8,20}$/.test(draft.phone) && draft.date >= today && draft.time && draft.duration;
  const maxStep = !draft.service || !validLocation ? 0 : !validSpace ? 1 : !validDetails ? 2 : completed ? 4 : 3;

  useEffect(() => {
    let active = true;
    Promise.all([facilityService.getFacilities(), facilityService.getUnitTypes()])
      .then(([f, t]) => {
        if (active) {
          setFacilities(f);
          setTypes(t);
        }
      })
      .catch(() => {
        if (active) setError("Không tải được danh sách kho. Vui lòng thử lại.");
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => { active = false; };
  }, [retry]);

  useEffect(() => {
    if (!prefillPending || loading) return;
    setPrefillPending(false);
    const type = types.find((t) => String(t.id) === params.get("unitTypeId"));
    const place = facilities.find((f) => String(f.id) === params.get("facilityId"));
    if (!type || !place) {
      setParams({ step: steps[0] }, { replace: true });
      return;
    }
    const area = Number(type.areaM2) || 0;
    const size = bookingSizes.find((s) => s.code === type.code)
      || [...bookingSizes].sort((a, b) => Math.abs(a.area - area) - Math.abs(b.area - area))[0];
    const volume = Number(type.volumeM3) || Number(type.widthM) * Number(type.lengthM) * Number(type.heightM) || area;
    const months = Number(params.get("months"));
    const duration = months >= 12 ? "1+ năm" : durations.includes(`${months} tháng`) ? `${months} tháng` : undefined;
    setDraft((old) => ({
      ...old,
      ...(duration ? { duration } : {}),
      service: "dropoff",
      facility: String(place.id),
      size: size.id,
      volume: String(volume),
      ac: /CLIMATE|WARM/i.test(type.code || ""),
    }));
    setChosen({
      facility: String(place.id),
      size: size.id,
      name: `${TYPE_INFO[type.code]?.vi || type.name} · ${num(area)} m²`,
      place: place.name,
    });
    setParams({ step: "details" }, { replace: true });
  }, [prefillPending, loading, types, facilities, params, setParams]);

  useEffect(() => {
    if (loading || prefillPending) return;
    if (step > maxStep) setParams({ step: steps[maxStep] }, { replace: true });
  }, [step, maxStep, setParams, loading, prefillPending]);

  const sizes = useMemo(() => bookingSizes.flatMap((size) => {
    const type = types.find((t) => t.code === size.code);
    if (!type || ![type.widthM, type.lengthM, type.heightM, type.volumeM3].every((n) => Number(n) > 0)) return [];
    return [{
      ...size,
      unitTypeId: type.id,
      unitTypeName: type.name,
      area: Number(type.areaM2),
      volume: Number(type.volumeM3),
      dimensions: `${type.lengthM} × ${type.widthM} × ${type.heightM} m`,
    }];
  }), [types]);

  const selectedSize = sizes.find((s) => s.id === draft.size);
  const service = services.find((s) => s.id === draft.service);
  const facility = facilities.find((f) => String(f.id) === draft.facility);
  const fromCatalog = chosen && draft.facility === chosen.facility && draft.size === chosen.size;

  useEffect(() => {
    heading.current?.focus({ preventScroll: true });
    window.scrollTo({ top: 0 });
  }, [step]);

  // Fetch live BE pricing quote on step 3 for dropoff bookings.
  useEffect(() => {
    if (step !== 3 || draft.service !== "dropoff" || !facility?.id || !selectedSize?.unitTypeId || !draft.date) {
      return undefined;
    }
    let active = true;
    const startDate = toLocalIsoDate(draft.date);
    const durationMonths = durationToMonths(draft.duration);
    setLiveQuoteState((prev) => ({ ...prev, loading: true, error: "" }));
    catalogApi
      .getPricingQuote({
        facilityId: Number(facility.id),
        unitTypeId: Number(selectedSize.unitTypeId),
        startDate,
        durationMonths,
        promotionCode: appliedPromoCode || undefined,
      })
      .then((data) => {
        if (!active) return;
        setLiveQuoteState({ loading: false, error: "", data });
        if (appliedPromoCode) {
          setPromo({
            code: appliedPromoCode,
            valid: true,
            message: `Đã áp dụng mã ${appliedPromoCode}: giảm ${quoteMoney(data.discountAmount)}.`,
          });
        }
      })
      .catch((err) => {
        if (!active) return;
        const msg = err?.message || "Không tính được báo giá từ hệ thống.";
        if (appliedPromoCode) {
          setPromo({ code: appliedPromoCode, valid: false, message: msg });
          setAppliedPromoCode("");
        } else {
          setLiveQuoteState({ loading: false, error: msg, data: null });
        }
      });
    return () => { active = false; };
  }, [step, draft.service, facility?.id, selectedSize?.unitTypeId, draft.date, draft.duration, appliedPromoCode]);

  const go = (index) => setParams({ step: steps[index] });
  const shippingReady = draft.service !== "pickup" || (draft.pickupAddress.trim().length >= 10 && shipping?.address === draft.pickupAddress.trim());
  const previewQuote = getBookingQuotePreview({ pickup: draft.service === "pickup", shippingReady, promo: promo?.valid });
  const liveQuote = draft.service === "dropoff" ? liveQuoteState.data : null;
  const displayTotal = liveQuote ? liveQuote.firstPaymentAmount : previewQuote.total;
  const canConfirm = shippingReady && !submitting && (draft.paymentTiming === "cod" || ["card", "qr"].includes(draft.paymentMethod));

  const handleApplyPromo = (code) => {
    if (draft.service === "dropoff" && facility?.id && selectedSize?.unitTypeId) {
      setAppliedPromoCode(code);
    } else {
      setPromo({ code, valid: code === "GOBOX100" });
    }
  };

  const handleClearPromo = () => {
    setPromo(null);
    if (appliedPromoCode) setAppliedPromoCode("");
  };

  const openQrPayment = async () => {
    setSubmitError("");
    const isDropoffLive = draft.service === "dropoff" && facility?.id && selectedSize?.unitTypeId && draft.date;

    if (!isDropoffLive) {
      const order = buildBookingQrOrder({
        draft,
        facility,
        selectedSize,
        serviceName: service?.name,
        quote: previewQuote,
        promoCode: promo?.valid ? promo.code : "",
      });
      try {
        sessionStorage.setItem(SEPAY_ORDER_STORAGE_KEY, JSON.stringify(order));
      } catch { /* ignore storage restrictions */ }
      navigate("/qr-payment", { state: { order } });
      return;
    }

    setSubmitting(true);
    try {
      const startDate = toLocalIsoDate(draft.date);
      const durationMonths = durationToMonths(draft.duration);
      const idempotencyKey = typeof crypto !== "undefined" && crypto.randomUUID
        ? crypto.randomUUID()
        : `rsv-${Date.now()}-${Math.floor(Math.random() * 10000)}`;

      // Flow 1 real call without storageUnitId (auto-select unit via E-68 fix).
      const reservation = await reservationApi.createReservation({
        facilityId: Number(facility.id),
        unitTypeId: Number(selectedSize.unitTypeId),
        startDate,
        durationMonths,
        promotionCode: appliedPromoCode || undefined,
        idempotencyKey,
      });

      const checkout = await paymentApi.createCheckout({
        reservationId: reservation.reservationId,
        paymentMethod: "bank_transfer",
      });

      const order = buildBookingQrOrder({
        draft,
        facility,
        selectedSize,
        serviceName: service?.name,
        quote: liveQuote || previewQuote,
        promoCode: appliedPromoCode,
        reservation,
        checkout,
      });

      try {
        sessionStorage.setItem(SEPAY_ORDER_STORAGE_KEY, JSON.stringify(order));
      } catch { /* ignore storage restrictions */ }

      navigate("/qr-payment", { state: { order } });
    } catch (err) {
      setSubmitError(err?.message || "Tạo đơn giữ chỗ thất bại. Vui lòng thử lại.");
    } finally {
      setSubmitting(false);
    }
  };

  const next = (event) => {
    event.preventDefault();
    if (step === 2 && !validDetails) {
      form.current?.reportValidity();
      return;
    }
    if (step === 3 && canConfirm && draft.paymentTiming === "now" && draft.paymentMethod === "qr") {
      openQrPayment();
      return;
    }
    if (step === 3 && canConfirm) {
      setCompleted(true);
      go(4);
      return;
    }
    if (step < maxStep) go(step + 1);
  };

  const requestedVolume = Number(draft.volume);
  const recommendedSize = Number.isFinite(requestedVolume) && requestedVolume > 0
    ? [...sizes].sort((a, b) => a.volume - b.volume).find((size) => size.volume >= requestedVolume)
    : undefined;
  const previewSize = selectedSize || recommendedSize;

  return (
    <div className="booking-page">
      <Header />
      <main className="booking-main">
        <div className="booking-progress">
          <div><strong>BƯỚC {step + 1} TRÊN {steps.length}</strong><span>{titles[step]}</span></div>
          <progress value={step + 1} max={steps.length} aria-label="Tiến độ đặt kho" />
        </div>
        <h1 ref={heading} tabIndex={-1}>
          {[
            <span key="welcome">Sẵn sàng tìm cho đồ đạc <em>một mái nhà mới?</em></span>,
            "Đồ của bạn cần bao nhiêu không gian?",
            fromCatalog ? <span key="details">Giữ chỗ <em>{chosen.name}</em></span> : <em key="details">Sắp xong rồi!</em>,
            "Xem báo giá của bạn",
            "Cảm ơn bạn đã đặt chỗ!",
          ][step]}
        </h1>
        <p className="booking-intro">
          {[
            "Chọn cách lưu trữ phù hợp với cuộc sống của bạn.",
            "Chọn kích thước phù hợp hoặc nhập thể tích bạn cần.",
            fromCatalog
              ? `Ô kho tại ${chosen.place} đang chờ bạn. Cho GoBox biết thông tin liên hệ, thời gian thuê và ngày bạn muốn mang đồ đến — chúng tôi sẽ giữ chỗ và lập báo giá ngay ở bước sau.`
              : "Chỉ vài thông tin nữa để chuẩn bị cho lần gửi đồ của bạn.",
            "Vui lòng xem lại chi tiết đặt chỗ và chọn phương thức thanh toán.",
            "Hành trình lưu trữ của bạn sắp bắt đầu.",
          ][step]}
        </p>

        <form ref={form} id="booking-form" onSubmit={next}>
          {step === 0 && (
            <div className="booking-two">
              {services.map(({ id, name, icon: Icon, photo, description }) => (
                <button
                  key={id}
                  type="button"
                  className={`booking-service ${draft.service === id ? "is-selected" : ""}`}
                  aria-pressed={draft.service === id}
                  aria-expanded={draft.service === id}
                  aria-controls="booking-service-details"
                  onClick={() => patch({ service: id, facility: draft.service === id ? draft.facility : "" })}
                >
                  <img src={photo} alt="" />
                  <div><h2><Icon />{name}</h2><p>{description}</p></div>
                </button>
              ))}
            </div>
          )}

          {step === 0 && (
            <BookingServiceReveal service={draft.service}>
              {draft.service === "dropoff" ? (
                <Panel title="Bạn muốn gặp chúng tôi ở đâu?" icon={MapPin}>
                  {loading ? (
                    <p role="status">Đang tải địa chỉ kho…</p>
                  ) : error ? (
                    <div role="alert">
                      {error}{" "}
                      <button type="button" onClick={() => { setLoading(true); setError(""); setRetry((n) => n + 1); }}>
                        Thử lại
                      </button>
                    </div>
                  ) : facilities.length === 0 ? (
                    <p>Chưa có địa điểm kho để lựa chọn.</p>
                  ) : (
                    <div className="booking-two">
                      {facilities.map((f, i) => (
                        <button
                          key={f.id}
                          type="button"
                          className={`booking-location ${draft.facility === String(f.id) ? "is-selected" : ""}`}
                          aria-pressed={draft.facility === String(f.id)}
                          onClick={() => patch({ facility: String(f.id) })}
                        >
                          <img src={f.imageUrl || getStorageUnitPhoto(i ? "M-DRY" : "S-DRY")} alt="Ảnh minh họa kho" />
                          <div>
                            <h3><MapPin size={20} />{f.name}</h3>
                            <p>{[f.address, f.city].filter(Boolean).join(", ")}</p>
                            <div className="booking-location-info">
                              {f.openingTime && f.closingTime && (
                                <span><Clock size={16} /><span>Giờ mở cửa<strong>{f.openingTime.slice(0, 5)} – {f.closingTime.slice(0, 5)}</strong></span></span>
                              )}
                              {f.availableUnitCount != null && (
                                <span><Box size={16} /><span>Ô kho hiện có<strong>{f.availableUnitCount > 0 ? `Còn ${f.availableUnitCount} ô trống` : "Hiện hết chỗ"}</strong></span></span>
                              )}
                              {f.minMonthlyRate != null && (
                                <span><Banknote size={16} /><span>Giá thuê từ<strong>{new Intl.NumberFormat("vi-VN").format(f.minMonthlyRate)} đ/tháng</strong></span></span>
                              )}
                              {f.code && (
                                <span><Warehouse size={16} /><span>Mã cơ sở<strong>{f.code}</strong></span></span>
                              )}
                            </div>
                          </div>
                        </button>
                      ))}
                    </div>
                  )}
                </Panel>
              ) : (
                <section className="booking-benefits">
                  <h2><ShieldCheck />Lưu trữ không lo lắng</h2>
                  <p>GoBox hỗ trợ thu gom, lưu trữ và giao trả đồ của bạn.</p>
                  <div className="booking-two">
                    {[
                      [Truck, "Thu gom tận nơi", "Chúng tôi đến tận địa chỉ của bạn để lấy đồ."],
                      [Package, "Lấy đồ theo yêu cầu", "Ghé thăm kho hoặc yêu cầu giao đồ khi cần."],
                      [Box, "Vật liệu đóng gói miễn phí", "Thùng lưu trữ được bao gồm trong dịch vụ."],
                      [ShieldCheck, "An toàn & bảo mật", "Bảo quản đồ đạc và giám sát kho 24/7."],
                    ].map(([Icon, title, text]) => (
                      <div key={title}><Icon /><section><h3>{title}</h3><p>{text}</p></section></div>
                    ))}
                  </div>
                  <p className="booking-blue">Cứ ngồi thư giãn — chúng tôi sẽ đến lấy và lo liệu mọi thứ!</p>
                </section>
              )}
            </BookingServiceReveal>
          )}

          {step === 1 && (
            <Panel>
              {sizes.length === 0 && (
                <p role="status">
                  {loading ? "Đang tải kích thước kho…" : "Chưa tải được danh mục kích thước. Vui lòng quay lại và thử lại."}
                </p>
              )}
              <div className="booking-space-controls">
                <label>
                  Thể tích lưu trữ (m³)
                  <input
                    type="number"
                    min="0.1"
                    step="0.1"
                    required
                    value={draft.volume}
                    onChange={(e) => patch({ volume: e.target.value, size: "" })}
                    placeholder="Nhập thể tích"
                  />
                </label>
                <fieldset>
                  <legend>Điều hòa</legend>
                  <div className="booking-toggle">
                    {[false, true].map((ac) => (
                      <button
                        key={String(ac)}
                        type="button"
                        aria-pressed={draft.ac === ac}
                        className={draft.ac === ac ? "active" : ""}
                        onClick={() => patch({ ac })}
                      >
                        {ac ? "Có" : "Không"}
                      </button>
                    ))}
                  </div>
                  {!draft.ac && <p className="booking-saving">Không điều hòa — giá tốt hơn</p>}
                </fieldset>
              </div>
              <div className="booking-space">
                <div className="booking-size-grid">
                  {sizes.map((s) => (
                    <button
                      key={s.id}
                      type="button"
                      aria-pressed={draft.size === s.id}
                      className={draft.size === s.id ? "is-selected" : ""}
                      onClick={() => patch({ size: s.id, ...(s.volume ? { volume: String(s.volume) } : {}) })}
                    >
                      <img src={`/images/booking/${s.id}.svg`} alt="" />
                      <strong>{s.name}</strong>
                      {recommendedSize?.id === s.id && (
                        <span className="booking-recommendation"><BadgeCheck size={15} />Đề xuất chọn</span>
                      )}
                      <small>{s.area ? `${s.area} m² · ${s.volume} m³` : "Nhập thể tích riêng"}</small>
                    </button>
                  ))}
                </div>
                <div className="booking-size-preview">
                  <h2>{previewSize?.name || "Chọn kích thước kho"}</h2>
                  {previewSize
                    ? <img src={`/images/booking/${previewSize.id}.svg`} alt="Minh họa sức chứa ô kho" />
                    : <Box className="booking-size-placeholder" size={72} aria-hidden="true" />}
                  <p>{previewSize?.description || "Chọn một trong 5 kích thước kho bên cạnh."}</p>
                  <strong>{previewSize ? previewSize.volume : draft.volume || "—"} m³</strong>
                  <small aria-live="polite">
                    {recommendedSize && !selectedSize
                      ? `Đề xuất chọn ${recommendedSize.name}. Bấm vào thẻ kho để xác nhận.`
                      : Number(draft.volume) > 0 && !previewSize
                      ? "Thể tích vượt sức chứa của kho lớn nhất. Vui lòng liên hệ GoBox để được tư vấn."
                      : ""}
                  </small>
                  {previewSize && (
                    <small>
                      Dài × rộng × cao: {previewSize.dimensions}
                      <br />
                      Thể tích hình học; chừa khoảng trống để xếp và lấy đồ.
                    </small>
                  )}
                </div>
              </div>
            </Panel>
          )}

          {step === 2 && (
            <>
              <div className="booking-summary">
                <span><Box />{draft.volume} m³ · {draft.ac ? "Có điều hòa" : "Không điều hòa"}</span>
                <span><Truck />{service?.name}{facility ? ` · ${facility.name}` : ""}</span>
              </div>
              <div className="booking-details">
                <div>
                  <Panel title="Thông tin khách hàng" icon={User}>
                    <label>
                      Họ và tên *
                      <input required autoComplete="name" value={draft.name} onChange={(e) => patch({ name: e.target.value })} />
                    </label>
                    <div className="booking-two">
                      <label>
                        Địa chỉ email *
                        <input required type="email" autoComplete="email" value={draft.email} onChange={(e) => patch({ email: e.target.value })} />
                      </label>
                      <label>
                        Số điện thoại *
                        <input required type="tel" pattern="(?:[0-9+ ]|\(|\)|-){8,20}" autoComplete="tel" value={draft.phone} onChange={(e) => patch({ phone: e.target.value })} />
                      </label>
                    </div>
                  </Panel>
                  <Panel title="Bạn muốn gửi trong bao lâu?" icon={Clock}>
                    <div className="booking-duration">
                      {durations.map((duration, i) => (
                        <button
                          key={duration}
                          type="button"
                          className={draft.duration === duration ? "active" : ""}
                          aria-pressed={draft.duration === duration}
                          onClick={() => patch({ duration })}
                        >
                          {duration}
                          {i > 2 && <small>Tiết kiệm {[10, 15, 20][i - 3]}%</small>}
                        </button>
                      ))}
                    </div>
                    <label className="booking-check">
                      <input
                        type="checkbox"
                        checked={draft.duration === "unknown"}
                        onChange={(e) => patch({ duration: e.target.checked ? "unknown" : "1 tháng" })}
                      />
                      Tôi chưa biết
                    </label>
                  </Panel>
                </div>
                <Panel title="Chọn ngày gửi hàng" icon={CalendarDays}>
                  <Calendar
                    mode="single"
                    required
                    selected={draft.date}
                    onSelect={(date) => patch({ date })}
                    disabled={{ before: today }}
                    startMonth={today}
                  />
                  <fieldset className="booking-times">
                    <legend>Thời gian nào tiện nhất? *</legend>
                    {timeSlots.map((time, i) => (
                      <label key={time} className={draft.time === time ? "is-selected" : ""}>
                        <input
                          required
                          type="radio"
                          name="time"
                          value={time}
                          checked={draft.time === time}
                          onChange={() => patch({ time })}
                        />
                        Ca {i + 1}: {time}
                      </label>
                    ))}
                  </fieldset>
                  {!draft.date && <p className="booking-hint">Vui lòng chọn ngày gửi hàng trên lịch.</p>}
                  <div className="booking-contact">
                    <p>Cần lấy hàng sớm hơn? Liên hệ GoBox để được hỗ trợ sắp xếp.</p>
                    <a href="https://zalo.me/0945419867" target="_blank" rel="noreferrer">Chat Zalo ngay ↗</a>
                    <a href="tel:0945419867">Gọi 0945 419 867</a>
                  </div>
                </Panel>
              </div>
            </>
          )}

          {step === 3 && (
            <>
              <BookingQuote
                draft={draft}
                patch={patch}
                facility={facility}
                size={selectedSize}
                quote={previewQuote}
                liveQuoteState={liveQuoteState}
                shipping={shipping}
                setShipping={setShipping}
                promo={promo}
                onApplyPromo={handleApplyPromo}
                onClearPromo={handleClearPromo}
              />
              {submitError && (
                <p className="quote-error mt-4" role="alert">
                  {submitError}
                </p>
              )}
            </>
          )}

          {step === 4 && <BookingComplete draft={draft} />}
        </form>
      </main>

      {step < 4 && (
        <div className="booking-bottom">
          <button type="button" disabled={step === 0 || submitting} onClick={() => go(step - 1)}>← Quay lại</button>
          <div><small>BƯỚC {step + 1}/{steps.length}</small><strong>{titles[step]}</strong></div>
          <button
            className={`booking-next ${step === 3 && draft.paymentTiming === "now" ? "quote-pay-button" : ""}`}
            form="booking-form"
            type="submit"
            disabled={step === 3 ? !canConfirm : step >= maxStep}
          >
            {submitting
              ? "Đang tạo giữ chỗ & mã QR…"
              : step === 3
              ? draft.paymentTiming === "cod"
                ? "Xác nhận đặt chỗ →"
                : draft.paymentMethod === "qr"
                ? `Thanh toán QR Code ${quoteMoney(displayTotal)} →`
                : `Thanh toán ${quoteMoney(displayTotal)} →`
              : step === 2
              ? "Xem báo giá →"
              : "Tiếp tục →"}
          </button>
        </div>
      )}
    </div>
  );
}
