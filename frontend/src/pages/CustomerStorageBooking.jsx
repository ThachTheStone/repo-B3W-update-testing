import { useCustomerText } from "../hooks/useCustomerText";
import { getLiveBookingQuote } from "../domain/usecases/liveBookingQuote";
import { canLeaveSpaceStep } from "../domain/usecases/catalogBooking";
import { useEffect, useRef, useState } from "react";
import { useNavigate, useSearchParams } from "react-router-dom";
import { Package, Truck, MapPin, ShieldCheck, Box, Clock, User, CalendarDays, Banknote, Warehouse, BadgeCheck } from "lucide-react";
import BookingQuote from "../components/BookingQuote";
import BookingComplete from "../components/BookingComplete";
import BookingServiceReveal from "../components/BookingServiceReveal";
import Header from "../components/Header";
import { Calendar } from "../components/ui/Calendar";
import { useAuth } from "../context/AuthContext";
import facilityService from "../api/facilityService";
import { getStorageUnitPhoto } from "../constants/assets";
import { bookingSizes, durations, timeSlots } from "../data/bookingOptions";
import { TYPE_INFO, num } from "../data/storageCatalog";
import catalogApi from "../services/api/catalogApi";
import reservationApi from "../services/api/reservationApi";
import paymentApi from "../services/api/paymentApi";
import { SEPAY_ORDER_STORAGE_KEY, buildBookingQrOrder, durationToMonths, toLocalIsoDate } from "../constants/sepayConfig";
import "../styles/booking.css";

const steps = ["service", "space", "details", "quote", "complete"];
function Panel({ title, icon: Icon, children }) {
  return <section className="booking-panel">{title && <h2>{Icon && <Icon size={23} />}{title}</h2>}{children}</section>;
}
export default function CustomerStorageBooking() {
  const { tx, lang, money: localizedMoney } = useCustomerText();
const titles = [tx("Dịch vụ & địa điểm"), tx("Chọn kích thước"), tx("Thông tin & lịch gửi"), tx("Xem báo giá"), tx("Hoàn tất")];
const services = [
  { id: "dropoff", name: tx("Giao tại kho"), icon: Package, photo: getStorageUnitPhoto("S-DRY"), description: tx("Tôi tự mang đồ đến. Tôi muốn truy cập 24/7 với chìa khóa riêng để chủ động quản lý đồ đạc của mình.") },
  { id: "pickup", name: tx("Lấy hàng tận nhà"), icon: Truck, photo: getStorageUnitPhoto("XL-CLIMATE"), description: tx("Tôi muốn GoBox đến lấy. Tôi muốn các bạn thu gom, lưu trữ và trả lại đồ trong khi tôi tập trung vào việc khác.") },
];

  const { user } = useAuth();
  const [params, setParams] = useSearchParams();
  const step = Math.max(0, steps.indexOf(params.get("step")));
  const [draft, setDraft] = useState({ service: "", facility: "", size: "", volume: "", ac: false, name: user?.fullName || "", email: user?.email || "", phone: user?.phoneNumber || "", duration: "1 tháng", date: undefined, time: "", paymentTiming: "now", paymentMethod: "qr", pickupAddress: "", promoCode: "", salesContact: false });
  const [facilities, setFacilities] = useState([]);
  const [types, setTypes] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [retry, setRetry] = useState(0);
  const [shipping, setShipping] = useState(null);
  const [promo, setPromo] = useState(null);
  const [livePricing, setLivePricing] = useState(null);
  const [pricingError, setPricingError] = useState("");
  const [pricingRetry, setPricingRetry] = useState(0);
  const [submitting, setSubmitting] = useState(false);
  const [submitError, setSubmitError] = useState("");
  const reservationRef = useRef(null);
  const [completed, setCompleted] = useState(false);
  // Catalogue bookings start at details with the selected storage and facility.
  const [prefillPending, setPrefillPending] = useState(() => Boolean(params.get("facilityId") && params.get("unitTypeId")));
  const [chosen, setChosen] = useState(null);
  const navigate = useNavigate();
  const form = useRef(null);
  const heading = useRef(null);
  const patch = (values) => { setCompleted(false); setDraft((old) => ({ ...old, ...values })); };
  const today = new Date(); today.setHours(0, 0, 0, 0);
  const validLocation = draft.service === "pickup" || facilities.some((f) => String(f.id) === draft.facility);
  const selectedCatalogType = chosen?.size === draft.size ? chosen.type : types.find(t => t.code === bookingSizes.find(s => s.id === draft.size)?.code);
  const validSpace = canLeaveSpaceStep(selectedCatalogType?.volumeM3);
  // Volume shown after the size step: what the customer typed, otherwise the chosen unit's capacity.
  const shownVolume = draft.volume || selectedCatalogType?.volumeM3 || "—";
  const validDetails = draft.name.trim() && /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(draft.email) && /^[+\d ()-]{8,20}$/.test(draft.phone) && draft.date >= today && draft.time && draft.duration;
  const maxStep = !draft.service || !validLocation ? 0 : !validSpace ? 1 : !validDetails ? 2 : completed ? 4 : 3;
  useEffect(() => {
    let active = true;
    Promise.all([facilityService.getFacilities(), facilityService.getUnitTypes()]).then(([f, t]) => {
      if (active) { setFacilities(f); setTypes(t); }
    }).catch(() => { if (active) setError("Không tải được danh sách kho. Vui lòng thử lại."); }).finally(() => { if (active) setLoading(false); });
    return () => { active = false; };
  }, [retry]);
  useEffect(() => {
    if (!prefillPending || loading || error) return;
    setPrefillPending(false);
    const type = types.find((t) => String(t.id) === params.get("unitTypeId"));
    const place = facilities.find((f) => String(f.id) === params.get("facilityId"));
    if (!type || !place) { setParams({ step: steps[0] }, { replace: true }); return; }
    const area = Number(type.areaM2) || 0;
    const size = bookingSizes.find((s) => s.code === type.code)
      || [...bookingSizes].sort((a, b) => Math.abs(a.area - area) - Math.abs(b.area - area))[0];
    const months = Number(params.get("months"));
    const duration = months >= 12 ? "1+ năm" : durations.includes(`${months} tháng`) ? `${months} tháng` : undefined;
    setDraft((old) => ({ ...old, ...(duration ? { duration } : {}), service: "dropoff", facility: String(place.id), size: size.id, volume: String(type.volumeM3), ac: false }));
    setChosen({ type, facility: String(place.id), size: size.id, name: `${TYPE_INFO[type.code]?.vi || type.name} · ${num(area)} m²`, place: place.name });
    setParams({ step: "details" }, { replace: true });
  }, [prefillPending, loading, error, types, facilities, params, setParams]);
  useEffect(() => {
    if (loading || prefillPending) return;
    if (step > maxStep) setParams({ step: steps[maxStep] }, { replace: true });
  }, [step, maxStep, setParams, loading, prefillPending]);
  const fromCatalog = chosen && draft.facility === chosen.facility && draft.size === chosen.size;
  useEffect(() => { heading.current?.focus({ preventScroll: true }); window.scrollTo({ top: 0 }); }, [step]);
  const go = (index) => setParams({ step: steps[index] });
  const pricingKey = JSON.stringify([draft.service, draft.facility, selectedCatalogType?.id, toLocalIsoDate(draft.date), draft.duration, promo?.code, pricingRetry]);
  const liveQuote = step === 3 && !pricingError && livePricing?.key === pricingKey ? livePricing.data : null;
  const quote = liveQuote ? getLiveBookingQuote(liveQuote) : null;
  useEffect(() => {
    setLivePricing(null);
    setPricingError("");
    if (step !== 3 || draft.service !== "dropoff" || !selectedCatalogType?.id || !draft.date) return;
    let active = true;
    catalogApi.getPricingQuote({ facilityId: Number(draft.facility), unitTypeId: Number(selectedCatalogType.id),
      startDate: toLocalIsoDate(draft.date), durationMonths: durationToMonths(draft.duration), promotionCode: promo?.code || undefined })
      .then(data => { if (active) setLivePricing({key: pricingKey, data}); })
      .catch(err => { if (active) setPricingError(err.message || "Không tải được báo giá / Unable to load quote"); });
    return () => { active = false; };
  }, [step, pricingKey, draft.service, draft.facility, selectedCatalogType?.id, draft.date, draft.duration, promo?.code]);
  const canConfirm = !submitting && !!liveQuote && draft.service === "dropoff" && !draft.ac && draft.paymentTiming === "now" && draft.paymentMethod === "qr";
  const payByQr = async () => {
    if (submitting || !canConfirm) return;
    setSubmitting(true); setSubmitError("");
    try {
      if (!reservationRef.current || reservationRef.current.key !== pricingKey) {
        reservationRef.current = { key: pricingKey, idempotencyKey: crypto.randomUUID() };
      }
      const pending = reservationRef.current;
      const reservation = pending.reservation || await reservationApi.createReservation({
        facilityId: Number(draft.facility), unitTypeId: Number(selectedCatalogType.id),
        startDate: toLocalIsoDate(draft.date), durationMonths: durationToMonths(draft.duration),
        promotionCode: promo?.code || undefined, idempotencyKey: pending.idempotencyKey,
      });
      pending.reservation = reservation;
      const checkout = await paymentApi.createCheckout({ reservationId: reservation.reservationId, paymentMethod: "bank_transfer" });
      const order = buildBookingQrOrder({ draft, facility, selectedSize, serviceName: service?.name, quote: liveQuote, reservation, checkout });
      sessionStorage.setItem(SEPAY_ORDER_STORAGE_KEY, JSON.stringify(order));
      navigate("/customer/qr-payment", { state: { order } });
    } catch (err) { setSubmitError(err.message || "Không tạo được đơn. Vui lòng thử lại."); }
    finally { setSubmitting(false); }
  };
  const next = (event) => {
    event.preventDefault();
    if (step === 2 && !validDetails) { form.current?.reportValidity(); return; }
    if (step === 3 && canConfirm && draft.paymentTiming === "now" && draft.paymentMethod === "qr") { payByQr(); return; }
    if (step === 3) return;
    if (step < maxStep) go(step + 1);
  };
  const sizes = bookingSizes.flatMap((size) => {
    const type = chosen?.size === size.id ? chosen.type : types.find((t) => t.code === size.code);
    if (!type || ![type.widthM, type.lengthM, type.heightM, type.volumeM3].every((n) => Number(n) > 0)) return [];
    return [{ ...size, name: tx(size.name), description: tx(size.description), area: Number(type.areaM2), volume: Number(type.volumeM3),
      dimensions: `${type.lengthM} × ${type.widthM} × ${type.heightM} m` }];
  });
  const selectedSize = sizes.find((s) => s.id === draft.size);
  const requestedVolume = Number(draft.volume);
  const recommendedSize = Number.isFinite(requestedVolume) && requestedVolume > 0
    ? [...sizes].sort((a, b) => a.volume - b.volume).find((size) => size.volume >= requestedVolume)
    : undefined;
  const previewSize = selectedSize || recommendedSize;
  const service = services.find((s) => s.id === draft.service);
  const facility = facilities.find((f) => String(f.id) === draft.facility);
  return <div className="booking-page"><Header /><main className="booking-main">
    <div className="booking-progress"><div><strong>{tx("BƯỚC")} {step + 1} {tx("TRÊN")} {steps.length}</strong><span>{titles[step]}</span></div><progress value={step + 1} max={steps.length} aria-label={tx("Tiến độ đặt kho")} /></div>
    <h1 ref={heading} tabIndex={-1}>{[<span key="welcome">{tx("Sẵn sàng tìm cho đồ đạc")} <em>{tx("một mái nhà mới?")}</em></span>, tx("Đồ của bạn cần bao nhiêu không gian?"), fromCatalog ? <span key="details">{tx("Giữ chỗ")} <em>{`${tx(TYPE_INFO[chosen.type.code]?.vi || chosen.type.name)} · ${num(chosen.type.areaM2)} m²`}</em></span> : <em key="details">{tx("Sắp xong rồi!")}</em>, tx("Xem báo giá của bạn"), tx("Cảm ơn bạn đã đặt chỗ!")][step]}</h1>
    <p className="booking-intro">{[tx("Chọn cách lưu trữ phù hợp với cuộc sống của bạn."), tx("Chọn kích thước phù hợp hoặc nhập thể tích bạn cần."), fromCatalog ? (lang === "en" ? `Your unit at ${chosen.place} is ready. Enter your contact details, rental duration and move-in date to review your quote in the next step.` : `Ô kho tại ${chosen.place} đang chờ bạn. Cho GoBox biết thông tin liên hệ, thời gian thuê và ngày bạn muốn mang đồ đến — chúng tôi sẽ giữ chỗ và lập báo giá ngay ở bước sau.`) : tx("Chỉ vài thông tin nữa để chuẩn bị cho lần gửi đồ của bạn."),tx("Vui lòng xem lại chi tiết đặt chỗ và chọn phương thức thanh toán."), tx("Hành trình lưu trữ của bạn sắp bắt đầu.")][step]}</p>
    <form ref={form} id="booking-form" onSubmit={next}>
    {step === 0 && <div className="booking-two">{services.map(({ id, name, icon: Icon, photo, description }) => <button key={id} type="button" className={`booking-service ${draft.service === id ? "is-selected" : ""}`} aria-pressed={draft.service === id} aria-expanded={draft.service === id} aria-controls="booking-service-details" onClick={() => patch({ service: id, facility: draft.facility })}><img src={photo} alt="" /><div><h2><Icon />{name}</h2><p>{description}</p></div></button>)}</div>}
    {step === 0 && <BookingServiceReveal service={draft.service}>{(draft.service === "dropoff" ? <Panel title={tx("Bạn muốn gặp chúng tôi ở đâu?")} icon={MapPin}>
      {loading ? <p role="status">{tx("Đang tải địa chỉ kho…")}</p> : error ? <div role="alert">{tx(error)} <button type="button" onClick={() => { setLoading(true); setError(""); setRetry((n) => n + 1); }}>{tx("Thử lại")}</button></div> : facilities.length === 0 ? <p>{tx("Chưa có địa điểm kho để lựa chọn.")}</p> : <div className="booking-two">{facilities.map((f, i) => <button key={f.id} type="button" className={`booking-location ${draft.facility === String(f.id) ? "is-selected" : ""}`} aria-pressed={draft.facility === String(f.id)} onClick={() => patch({ facility: String(f.id) })}><img src={f.imageUrl || getStorageUnitPhoto(i ? "M-DRY" : "S-DRY")} alt={tx("Ảnh minh họa kho")} /><div><h3><MapPin size={20} />{f.name}</h3><p>{[f.address, f.city].filter(Boolean).join(", ")}</p>
        <div className="booking-location-info">
          {f.openingTime && f.closingTime && <span><Clock size={16} /><span>{tx("Giờ mở cửa")}<strong>{f.openingTime.slice(0, 5)} – {f.closingTime.slice(0, 5)}</strong></span></span>}
          {f.availableUnitCount != null && <span><Box size={16} /><span>{tx("Ô kho hiện có")}<strong>{f.availableUnitCount > 0 ? (lang === "en" ? `${f.availableUnitCount} units available` : `Còn ${f.availableUnitCount} ô trống`) : tx("Hiện hết chỗ")}</strong></span></span>}
          {f.minMonthlyRate != null && <span><Banknote size={16} /><span>{tx("Giá thuê từ")}<strong>{new Intl.NumberFormat("vi-VN").format(f.minMonthlyRate)} đ/tháng</strong></span></span>}
          {f.code && <span><Warehouse size={16} /><span>{tx("Mã cơ sở")}<strong>{f.code}</strong></span></span>}
        </div>
      </div></button>)}</div>}
    </Panel> : <section className="booking-benefits"><h2><ShieldCheck />{tx("Lưu trữ không lo lắng")}</h2><p>{tx("GoBox hỗ trợ thu gom, lưu trữ và giao trả đồ của bạn.")}</p><div className="booking-two">{[[Truck, tx("Thu gom tận nơi"), tx("Chúng tôi đến tận địa chỉ của bạn để lấy đồ.")], [Package, tx("Lấy đồ theo yêu cầu"), tx("Ghé thăm kho hoặc yêu cầu giao đồ khi cần.")], [Box, tx("Vật liệu đóng gói miễn phí"), tx("Thùng lưu trữ được bao gồm trong dịch vụ.")], [ShieldCheck, tx("An toàn & bảo mật"), tx("Bảo quản đồ đạc và giám sát kho 24/7.")]].map(([Icon, title, text]) => <div key={title}><Icon /><section><h3>{title}</h3><p>{text}</p></section></div>)}</div><p className="booking-blue">{tx("Cứ ngồi thư giãn — chúng tôi sẽ đến lấy và lo liệu mọi thứ!")}</p></section>)}</BookingServiceReveal>}
    {step === 1 && <Panel>{sizes.length === 0 && <p role="status">{loading ? tx("Đang tải kích thước kho…") : tx("Chưa tải được danh mục kích thước. Vui lòng quay lại và thử lại.")}</p>}<div className="booking-space-controls"><label>{tx("Thể tích đồ cần gửi (m³)")} <small style={{ color: "var(--bk-muted)", fontWeight: 400, whiteSpace: "nowrap" }}>{tx("(không bắt buộc)")}</small><input type="number" min="0.1" step="0.1" value={draft.volume} onChange={(e) => patch({ volume: e.target.value })} placeholder={tx("Nhập thể tích")} /></label></div><div className="booking-space"><div className="booking-size-grid">{sizes.map((s) => <button type="button" key={s.id} aria-pressed={draft.size === s.id} className={draft.size === s.id ? "is-selected" : ""} onClick={() => patch({ size: s.id })}><img src={`/images/booking/${s.id}.svg`} alt="" /><strong>{s.name}</strong>{recommendedSize?.id === s.id && <span className="booking-recommendation"><BadgeCheck size={15} />{tx("Đề xuất chọn")}</span>}<small>{s.area ? `${s.area} m² · ${s.volume} m³` : tx("Nhập thể tích riêng")}</small></button>)}</div><div className="booking-size-preview"><h2>{previewSize?.name || tx("Chọn kích thước kho")}</h2>{previewSize ? <img src={`/images/booking/${previewSize.id}.svg`} alt={tx("Minh họa sức chứa ô kho")} /> : <Box className="booking-size-placeholder" size={72} aria-hidden="true" />}<p>{previewSize?.description || tx("Chọn một trong 5 kích thước kho bên cạnh.")}</p><strong>{previewSize ? previewSize.volume : draft.volume || "—"} m³</strong><small aria-live="polite">{selectedSize && Number(draft.volume) > selectedSize.volume ? tx("Thể tích đồ lớn hơn sức chứa kho đã chọn. Bạn vẫn có thể tiếp tục, hoặc chọn kho lớn hơn.") : recommendedSize && !selectedSize ? (lang === "en" ? `Recommended: ${recommendedSize.name}. Select the unit card to confirm.` : `Đề xuất chọn ${recommendedSize.name}. Bấm vào thẻ kho để xác nhận.`) : Number(draft.volume) > 0 && !previewSize ? tx("Thể tích vượt sức chứa của kho lớn nhất. Vui lòng liên hệ GoBox để được tư vấn.") : ""}</small>{previewSize && <small>{tx("Dài × rộng × cao:")} {previewSize.dimensions}<br />{tx("Thể tích hình học; chừa khoảng trống để xếp và lấy đồ.")}</small>}</div></div></Panel>}
    {step === 2 && <><div className="booking-summary"><span><Box />{shownVolume} m³</span><span><Truck />{service?.name}{facility ? ` · ${facility.name}` : ""}</span></div><div className="booking-details"><div><Panel title={tx("Thông tin khách hàng")} icon={User}><label>{tx("Họ và tên *")}<input required autoComplete="name" value={draft.name} onChange={(e) => patch({ name: e.target.value })} /></label><div className="booking-two"><label>{tx("Địa chỉ email *")}<input required type="email" autoComplete="email" value={draft.email} onChange={(e) => patch({ email: e.target.value })} /></label><label>{tx("Số điện thoại *")}<input required type="tel" pattern="[+0-9 ()\-]{8,20}" autoComplete="tel" value={draft.phone} onChange={(e) => patch({ phone: e.target.value })} /></label></div></Panel><Panel title={tx("Bạn muốn gửi trong bao lâu?")} icon={Clock}><div className="booking-duration">{durations.map((duration) => <button type="button" key={duration} className={draft.duration === duration ? "active" : ""} aria-pressed={draft.duration === duration} onClick={() => patch({ duration })}>{tx(duration)}</button>)}</div><label className="booking-check"><input type="checkbox" checked={draft.duration === "unknown"} onChange={(e) => patch({ duration: e.target.checked ? "unknown" : "1 tháng" })} />{tx("Tôi chưa biết")}</label></Panel></div><Panel title={tx("Chọn ngày gửi hàng")} icon={CalendarDays}><Calendar mode="single" required selected={draft.date} onSelect={(date) => patch({ date })} disabled={{ before: today }} startMonth={today} /><fieldset className="booking-times"><legend>{tx("Thời gian nào tiện nhất? *")}</legend>{timeSlots.map((time, i) => <label key={time} className={draft.time === time ? "is-selected" : ""}><input required type="radio" name="time" value={time} checked={draft.time === time} onChange={() => patch({ time })} />{tx("Ca")} {i + 1}: {time}</label>)}</fieldset>{!draft.date && <p className="booking-hint">{tx("Vui lòng chọn ngày gửi hàng trên lịch.")}</p>}<div className="booking-contact"><p>{tx("Cần lấy hàng sớm hơn? Liên hệ GoBox để được hỗ trợ sắp xếp.")}</p><a href="https://zalo.me/0945419867" target="_blank" rel="noreferrer">{tx("Chat Zalo ngay ↗")}</a><a href="tel:0945419867">{tx("Gọi 0945 419 867")}</a></div></Panel></div></>}
    {step === 3 && pricingError && <Panel><div role="alert" className="quote-error"><p>{lang === "en" ? "Unable to load the quote. No payment has been created." : "Không tải được báo giá. Chưa tạo thanh toán."}</p><p>{pricingError}</p></div><button type="button" onClick={() => { setPricingError(""); setLivePricing(null); setPricingRetry(n => n + 1); }}>{lang === "en" ? "Retry" : "Thử lại"}</button></Panel>}
    {step === 3 && submitError && <p role="alert" className="quote-error">{submitError}</p>}
    {step === 3 && !quote && !pricingError && <Panel><p role="status">{draft.service === "pickup" ? (lang === "en" ? "Pickup quotes are not available yet. Please choose warehouse drop-off." : "Chưa hỗ trợ báo giá lấy hàng tận nhà. Vui lòng chọn giao tại kho.") : (lang === "en" ? "Loading quote…" : "Đang tải báo giá…")}</p></Panel>}
    {step === 3 && (draft.ac || draft.service === "pickup" || draft.paymentTiming !== "now" || draft.paymentMethod !== "qr") && <p role="status">{lang === "en" ? "Live checkout supports warehouse drop-off and SePay QR. Home pickup, extra air conditioning, card and COD are not connected yet." : "Luồng đặt thật hỗ trợ giao tại kho và QR SePay. Lấy hàng tại nhà, phụ phí điều hòa, thẻ và COD chưa được BE hỗ trợ trong luồng này."}</p>}
    {step === 3 && draft.service === "dropoff" && <BookingQuote draft={{ ...draft, volume: shownVolume }} patch={patch} facility={facility} size={selectedSize} quote={quote} isLive={true} shipping={shipping} setShipping={setShipping} promo={promo} setPromo={setPromo} />}
    {step === 4 && <BookingComplete draft={draft} />}
    </form>
  </main>{step < 4 && <div className="booking-bottom"><button type="button" disabled={step === 0} onClick={() => go(step - 1)}>{tx("← Quay lại")}</button><div><small>{tx("BƯỚC")} {step + 1}/{steps.length}</small><strong>{titles[step]}</strong></div><button className={`booking-next ${step === 3 && draft.paymentTiming === "now" ? "quote-pay-button" : ""}`} form="booking-form" type="submit" disabled={step === 3 ? !canConfirm : step >= maxStep}>{step === 3 ? draft.paymentTiming === "cod" ? tx("Xác nhận đặt chỗ →") : `${lang === "en" ? "Pay" : "Thanh toán"} ${quote ? localizedMoney(quote.firstPayment) : "—"} →` : step === 2 ? tx("Xem báo giá →") : tx("Tiếp tục →")}</button></div>}</div>;
}
