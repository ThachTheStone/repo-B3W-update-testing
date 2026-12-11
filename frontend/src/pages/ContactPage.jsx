import { useState } from "react";
import { useLocation } from "react-router-dom";
import { useAuth } from "../hooks/useAuth";
import { useHome } from "../hooks/useHome";
import { useLanguage } from "../context/LanguageContext";
import { appUrl } from "../config/portals";
import Header from "../components/Header";
import Footer from "../components/Footer";
import PageBackground from "../components/PageBackground";
import { HomeFacilities } from "../components/HomeSections";
import aboutWarehouse from "../assets/gobox-about-warehouse.png";
import { SUPPORT_CONTACT } from "../data/helpTopics";

// Contact page. Layout: hero with hotline/email, quick-action strip, contact details + message
// form, facility map. Styling follows docs/trello.com-DESIGN.md (navy band, #0065FF actions,
// 6px corners, hairline borders, flat cards with hover lift).
// There is no public contact API, so the form composes an email in the visitor's mail app.

const focusRing = "focus-visible:outline-none focus-visible:shadow-[0_0_0_0.2rem_rgba(122,134,154,0.5)]";
const inputCls =
  "h-12 w-full rounded-[6px] border border-ds-line bg-white px-3.5 text-[15px] text-ds-ink outline-none transition placeholder:text-[#8590A2] " +
  "hover:bg-ds-sunken focus:border-transparent focus:bg-white focus:shadow-[inset_0_0_0_2px_#388BFF] dark:border-zinc-700 dark:bg-zinc-900 dark:text-zinc-100 dark:hover:bg-zinc-800";

const TOPICS = [
  ["rent", "Tư vấn thuê kho", "Storage enquiry"],
  ["price", "Giá & thanh toán", "Pricing & payment"],
  ["business", "Doanh nghiệp / hợp tác", "Business / partnership"],
  ["other", "Khác", "Other"],
];

function buildPickupPrefill(state, user, label) {
  if (state?.topic !== "pickup_consultation") {
    return {
      name: user?.fullName || user?.name || "",
      email: user?.email || "",
      phone: user?.phone || user?.phoneNumber || "",
      topic: "rent",
      message: "",
    };
  }
  const lines = [
    label("Yêu cầu tư vấn lấy hàng tận nhà", "Home pickup consultation request"),
    state.facilityName ? `${label("Cơ sở", "Facility")}: ${state.facilityName}` : "",
    state.unitTypeName ? `${label("Loại kho", "Unit size")}: ${state.unitTypeName}` : "",
    state.startDate ? `${label("Ngày dự kiến thuê", "Planned start date")}: ${state.startDate}` : "",
    state.durationMonths ? `${label("Thời hạn thuê", "Duration")}: ${state.durationMonths} ${label("tháng", "months")}` : "",
    state.pickupAddress ? `${label("Địa chỉ lấy hàng", "Pickup address")}: ${state.pickupAddress}` : "",
    state.pickupNote ? `${label("Ghi chú lấy hàng", "Pickup notes")}: ${state.pickupNote}` : "",
  ].filter(Boolean);
  return {
    name: user?.fullName || user?.name || "",
    email: user?.email || "",
    phone: user?.phone || user?.phoneNumber || "",
    topic: "rent",
    message: lines.join("\n"),
  };
}

function ContactForm({ label, initialForm }) {
  const [form, setForm] = useState(initialForm);
  const [error, setError] = useState("");
  const [sent, setSent] = useState(false);
  const patch = (key) => (e) => { setSent(false); setForm((f) => ({ ...f, [key]: e.target.value })); };

  const submit = (e) => {
    e.preventDefault();
    setError("");
    if (!form.name.trim() || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(form.email.trim()) || !/^[+\d ()-]{8,20}$/.test(form.phone.trim())) {
      setError(label("Vui lòng nhập họ tên, email và số điện thoại hợp lệ.", "Please enter your name, a valid email and phone number."));
      return;
    }
    const topic = TOPICS.find(([v]) => v === form.topic);
    const subject = `[GoBox] ${label(topic[1], topic[2])} – ${form.name.trim()}`;
    const body = [
      `${label("Họ tên", "Name")}: ${form.name.trim()}`,
      `Email: ${form.email.trim()}`,
      `${label("Số điện thoại", "Phone")}: ${form.phone.trim()}`,
      "",
      form.message.trim(),
    ].join("\n");
    window.location.href = `mailto:${SUPPORT_CONTACT.email}?subject=${encodeURIComponent(subject)}&body=${encodeURIComponent(body)}`;
    setSent(true);
  };

  return (
    <form onSubmit={submit} noValidate className="rounded-[6px] border border-ds-hairline bg-white p-6 sm:p-8 dark:border-zinc-800 dark:bg-zinc-900">
      <h2 className="text-[21px] font-medium text-ds-ink dark:text-zinc-100">{label("Gửi tin nhắn cho GoBox", "Send GoBox a message")}</h2>
      <p className="mt-1 text-[15px] text-ds-muted dark:text-zinc-400">
        {label("Đội ngũ GoBox luôn sẵn sàng giải đáp thắc mắc của bạn.", "The GoBox team is happy to answer your questions.")}
      </p>
      {error && <p role="alert" className="mt-4 rounded-[6px] border-l-4 border-[#E34935] bg-ds-sunken px-3 py-2 text-[14px] text-[#AE2E24] dark:bg-zinc-800 dark:text-[#FD9891]">{error}</p>}
      {sent && <p role="status" className="mt-4 rounded-[6px] border-l-4 border-ds-primary bg-ds-sunken px-3 py-2 text-[14px] text-ds-primary-active dark:bg-zinc-800 dark:text-[#579DFF]">
        {label(`Ứng dụng email đã được mở với nội dung bạn điền. Nếu chưa thấy, hãy gửi trực tiếp tới ${SUPPORT_CONTACT.email}.`, `Your mail app should now be open with your message. If not, write to ${SUPPORT_CONTACT.email}.`)}
      </p>}
      <div className="mt-5 grid gap-4 sm:grid-cols-2">
        <label className="block text-[14px] font-semibold text-ds-ink dark:text-zinc-100 sm:col-span-2">
          {label("Họ và tên", "Full name")} <span className="text-[#AE2E24]" aria-hidden="true">*</span>
          <input required autoComplete="name" value={form.name} onChange={patch("name")} className={`${inputCls} mt-1.5 font-normal`} />
        </label>
        <label className="block text-[14px] font-semibold text-ds-ink dark:text-zinc-100">
          Email <span className="text-[#AE2E24]" aria-hidden="true">*</span>
          <input required type="email" autoComplete="email" value={form.email} onChange={patch("email")} className={`${inputCls} mt-1.5 font-normal`} />
        </label>
        <label className="block text-[14px] font-semibold text-ds-ink dark:text-zinc-100">
          {label("Số điện thoại", "Phone")} <span className="text-[#AE2E24]" aria-hidden="true">*</span>
          <input required type="tel" inputMode="tel" autoComplete="tel" value={form.phone} onChange={patch("phone")} className={`${inputCls} mt-1.5 font-normal`} />
        </label>
        <fieldset className="sm:col-span-2">
          <legend className="text-[14px] font-semibold text-ds-ink dark:text-zinc-100">{label("Bạn cần hỗ trợ về", "Your enquiry is about")}</legend>
          <div className="mt-1.5 flex flex-wrap gap-2">
            {TOPICS.map(([value, vi, en]) => (
              <label key={value} className={`cursor-pointer rounded-[6px] border px-3 py-2 text-[14px] transition has-[:focus-visible]:shadow-[0_0_0_0.2rem_rgba(122,134,154,0.5)] ${form.topic === value
                ? "border-ds-primary bg-ds-primary-soft font-semibold text-ds-primary-active dark:bg-[#1C2B41] dark:text-[#579DFF]"
                : "border-ds-line text-ds-ink hover:bg-ds-sunken dark:border-zinc-700 dark:text-zinc-200 dark:hover:bg-zinc-800"}`}>
                <input type="radio" name="contact-topic" value={value} checked={form.topic === value} onChange={patch("topic")} className="sr-only" />
                {label(vi, en)}
              </label>
            ))}
          </div>
        </fieldset>
        <label className="block text-[14px] font-semibold text-ds-ink dark:text-zinc-100 sm:col-span-2">
          {label("Tin nhắn", "Message")}
          <textarea rows={5} value={form.message} onChange={patch("message")}
            className={`${inputCls} mt-1.5 h-auto py-3 font-normal`} placeholder={label("Ví dụ: Tôi cần thuê kho 6 m² ở Thủ Đức trong 3 tháng…", "e.g. I need a 6 m² unit in Thu Duc for 3 months…")} />
        </label>
      </div>
      <button type="submit"
        className={`mt-5 inline-flex h-[52px] w-full items-center justify-center gap-2 rounded-[6px] border border-ds-primary bg-ds-primary px-6 text-[16px] font-medium text-white transition hover:border-ds-primary-hover hover:bg-ds-primary-hover active:bg-ds-primary-active sm:w-auto ${focusRing}`}>
        <span className="material-symbols-outlined text-[20px]" aria-hidden="true">send</span>
        {label("Gửi", "Send")}
      </button>
      <p className="mt-3 text-[13px] text-ds-muted dark:text-zinc-400">
        {label("Nút Gửi mở ứng dụng email của bạn với nội dung đã điền. Khách đã có tài khoản nên ", "Send opens your mail app with this message. Existing customers should ")}
        <a href={appUrl("/customer/support")} className="font-semibold text-ds-primary-active hover:underline dark:text-[#579DFF]">{label("gửi yêu cầu hỗ trợ", "submit a support request")}</a>
        {label(" để theo dõi tiến độ xử lý.", " to track progress.")}
      </p>
    </form>
  );
}

export default function ContactPage() {
  const { lang, formatCurrency } = useLanguage();
  const { user } = useAuth();
  const location = useLocation();
  const label = (vi, en) => (lang === "vi" ? vi : en);
  const { allFacilities } = useHome();
  const [selection, setSelection] = useState({ city: "", selectedId: null });
  const initialForm = buildPickupPrefill(location.state, user, label);

  const quick = [
    ["sell", label("Xem bảng giá", "See prices"), label("Kích thước & giá thuê", "Sizes & rates"), appUrl("/storage"), false],
    ["calendar_add_on", label("Đặt kho ngay", "Book now"), label("Giữ chỗ kho phù hợp", "Reserve a unit"), appUrl("/storage"), false],
    ["chat", label("Chat Zalo", "Zalo chat"), label("Nhắn tin trực tiếp với GoBox", "Message GoBox directly"), SUPPORT_CONTACT.zalo, true],
    ["support_agent", label("Trung tâm hỗ trợ", "Help centre"), label("Câu hỏi thường gặp & gửi yêu cầu", "FAQs & requests"), appUrl("/help"), false],
  ];

  const details = [
    ["call", label("Hotline", "Hotline"), SUPPORT_CONTACT.phoneDisplay, `tel:${SUPPORT_CONTACT.phone}`],
    ["mail", "Email", SUPPORT_CONTACT.email, `mailto:${SUPPORT_CONTACT.email}`],
    ["schedule", label("Giờ làm việc", "Opening hours"), label(SUPPORT_CONTACT.hours, "07:00 – 21:00 daily"), null],
    ["chat", "Zalo", SUPPORT_CONTACT.phoneDisplay, SUPPORT_CONTACT.zalo],
  ];

  return (
    <div className="g5-home relative flex min-h-screen flex-col text-[#0b1c30]">
      <PageBackground />
      <Header />

      {/* Hero */}
      <section className="bg-ds-navy text-white">
        <div className="mx-auto grid max-w-[1280px] items-center gap-10 px-6 py-12 lg:grid-cols-2 lg:py-16">
          <div>
            <p className="flex items-center gap-3 text-[12px] font-medium uppercase text-[#85B8FF]">
              <span className="h-px w-8 bg-[#85B8FF]" aria-hidden="true" />
              {label("Email · Điện thoại · Zalo", "Email · Phone · Zalo")}
            </p>
            <h1 className="mt-4 font-display text-[34px] font-medium leading-[1.12] sm:text-[40px] lg:text-[46px]">
              {label("Liên hệ ", "Contact ")}<span className="text-[#85B8FF]">GoBox</span>
            </h1>
            <p className="mt-5 max-w-[560px] text-[18px] leading-[1.625] text-[#DFE1E6] sm:text-[20px]">
              {label(
                "Bạn có câu hỏi về thuê kho tự quản, giá thuê hay cần tư vấn chọn kích thước? Hãy liên hệ GoBox qua điện thoại, email hoặc Zalo — đội ngũ của chúng tôi luôn sẵn sàng hỗ trợ.",
                "Questions about self storage, prices or which size to choose? Reach GoBox by phone, email or Zalo — our team is ready to help."
              )}
            </p>
            <ul className="mt-6 flex flex-wrap gap-2 text-[14px]">
              <li className="rounded-[6px] border border-white/20 px-3 py-1.5"><strong>{SUPPORT_CONTACT.phoneDisplay}</strong> <span className="text-[#B3B9C4]">hotline</span></li>
              <li className="rounded-[6px] border border-white/20 px-3 py-1.5"><strong>07:00 – 21:00</strong> <span className="text-[#B3B9C4]">{label("mỗi ngày", "daily")}</span></li>
            </ul>
            <div className="mt-6 flex flex-wrap gap-3">
              <a href={`tel:${SUPPORT_CONTACT.phone}`}
                className={`inline-flex h-[52px] items-center gap-2 rounded-[6px] border border-ds-primary bg-ds-primary px-6 text-[16px] font-medium text-white transition hover:border-ds-primary-hover hover:bg-ds-primary-hover ${focusRing}`}>
                <span className="material-symbols-outlined text-[20px]" aria-hidden="true">call</span>
                {label("Gọi", "Call")} {SUPPORT_CONTACT.phoneDisplay}
              </a>
              <a href={`mailto:${SUPPORT_CONTACT.email}`}
                className={`inline-flex h-[52px] items-center gap-2 rounded-[6px] border-[1.5px] border-white px-6 text-[16px] font-medium text-white transition hover:bg-white hover:text-ds-navy ${focusRing}`}>
                <span className="material-symbols-outlined text-[20px]" aria-hidden="true">mail</span>
                {SUPPORT_CONTACT.email}
              </a>
            </div>
          </div>
          <figure className="hidden overflow-hidden rounded-[6px] lg:block">
            <img src={aboutWarehouse} alt={label("Kho GoBox Self Storage", "GoBox Self Storage warehouse")} width="1448" height="1086" className="h-full w-full object-cover" />
          </figure>
        </div>
      </section>

      <main className="mx-auto w-full max-w-[1280px] flex-1 space-y-10 px-6 py-10">
        {/* Quick actions */}
        <nav aria-label={label("Thao tác nhanh", "Quick actions")} className="-mt-16 grid gap-3 sm:grid-cols-2 lg:-mt-20 lg:grid-cols-4">
          {quick.map(([icon, title, text, href, external]) => (
            <a key={title} href={href} {...(external ? { target: "_blank", rel: "noreferrer" } : {})}
              className={`group flex items-center gap-3 rounded-[6px] border border-ds-hairline bg-white p-4 shadow-[0_8px_16px_rgba(9,30,66,0.15)] transition hover:-translate-y-[5px] hover:border-ds-primary dark:border-zinc-800 dark:bg-zinc-900 ${focusRing}`}>
              <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-[6px] bg-ds-primary-soft text-ds-primary transition group-hover:bg-ds-primary group-hover:text-white dark:bg-[#1C2B41] dark:text-[#579DFF]" aria-hidden="true">
                <span className="material-symbols-outlined text-[24px]">{icon}</span>
              </span>
              <span className="min-w-0 flex-1">
                <span className="block text-[16px] font-medium text-ds-ink dark:text-zinc-100">{title}</span>
                <span className="block text-[13px] text-ds-muted dark:text-zinc-400">{text}</span>
              </span>
              <span className="material-symbols-outlined text-[20px] text-ds-muted transition group-hover:translate-x-0.5 group-hover:text-ds-primary" aria-hidden="true">chevron_right</span>
            </a>
          ))}
        </nav>

        {/* Details + form */}
        <div className="grid gap-6 lg:grid-cols-[minmax(0,5fr)_minmax(0,7fr)]">
          <section aria-labelledby="contact-info-title" className="rounded-[6px] border border-ds-hairline bg-white p-6 sm:p-8 dark:border-zinc-800 dark:bg-zinc-900">
            <p className="text-[12px] font-medium uppercase text-ds-primary-active dark:text-[#579DFF]">{label("Thông tin liên hệ", "Contact details")}</p>
            <h2 id="contact-info-title" className="mt-1 text-[21px] font-medium text-ds-ink dark:text-zinc-100">Công ty TNHH Lưu trữ GoBox Việt Nam</h2>
            <ul className="mt-6 divide-y divide-ds-hairline dark:divide-zinc-800">
              {details.map(([icon, title, value, href]) => (
                <li key={title} className="flex items-start gap-3 py-4">
                  <span className="material-symbols-outlined mt-0.5 text-[22px] text-ds-primary" aria-hidden="true">{icon}</span>
                  <span>
                    <span className="block text-[13px] font-semibold uppercase text-ds-muted dark:text-zinc-400">{title}</span>
                    {href
                      ? <a href={href} {...(href.startsWith("http") ? { target: "_blank", rel: "noreferrer" } : {})} className="text-[16px] font-semibold text-ds-ink hover:text-ds-primary hover:underline dark:text-zinc-100">{value}</a>
                      : <span className="text-[16px] font-semibold text-ds-ink dark:text-zinc-100">{value}</span>}
                  </span>
                </li>
              ))}
              <li className="flex items-start gap-3 py-4">
                <span className="material-symbols-outlined mt-0.5 text-[22px] text-ds-primary" aria-hidden="true">location_on</span>
                <span className="min-w-0">
                  <span className="block text-[13px] font-semibold uppercase text-ds-muted dark:text-zinc-400">{label("Cơ sở GoBox", "GoBox facilities")}</span>
                  {allFacilities.length ? (
                    <ul className="mt-1 space-y-1.5">
                      {allFacilities.map((f) => (
                        <li key={f.id} className="text-[15px] text-ds-ink dark:text-zinc-100">
                          <strong className="font-semibold">{f.name}</strong>
                          <span className="block text-ds-muted dark:text-zinc-400">{[f.address, f.city].filter(Boolean).join(", ")}</span>
                        </li>
                      ))}
                    </ul>
                  ) : <a href="#locations" className="text-[15px] font-semibold text-ds-ink hover:text-ds-primary hover:underline dark:text-zinc-100">{label("Xem bản đồ các cơ sở", "See the facility map")}</a>}
                </span>
              </li>
            </ul>
            <div className="mt-2 rounded-[6px] bg-ds-sunken p-4 text-[14px] text-ds-muted dark:bg-zinc-800 dark:text-zinc-300">
              {label("Đã thuê kho tại GoBox? Xem câu trả lời nhanh tại ", "Already a customer? Find quick answers in the ")}
              <a href={appUrl("/help")} className="font-semibold text-ds-primary-active hover:underline dark:text-[#579DFF]">{label("Trung tâm hỗ trợ", "Help centre")}</a>.
            </div>
          </section>

          <ContactForm label={label} initialForm={initialForm} />
        </div>

        {/* Facility map (same block as the home page) */}
        <HomeFacilities label={label} facilities={allFacilities} formatCurrency={formatCurrency} selection={selection} onSelect={setSelection} />
      </main>

      <Footer expanded />
    </div>
  );
}
