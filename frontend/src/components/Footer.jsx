import { useContext } from "react";
import { CustomerPortalContext } from "../context/CustomerPortalContext";
import { useLanguage } from "../context/LanguageContext";
import { appUrl, siteUrl } from "../config/portals";
import { BrandMark } from "./BrandLogo";

// Shared footer: navy band with brand + contact details, four link columns and a bottom bar
// (docs/trello.com-DESIGN.md: footer on surface-alt #172B4D, primary blue accents).
// Links use siteUrl()/appUrl() so they work from both the public site and the customer app.
const SUPPORT_PHONE = "0945419867";
const SUPPORT_PHONE_DISPLAY = "0945 419 867";
const SUPPORT_EMAIL = "hotrogobox@gmail.com";

function Column({ title, links }) {
  return (
    <div>
      <h2 className="font-display text-[14px] font-bold uppercase text-white">{title}</h2>
      <span className="mt-3 block h-0.5 w-8 bg-ds-primary" aria-hidden="true" />
      <ul className="mt-5 flex flex-col gap-3.5">
        {links.map(([text, href]) => (
          <li key={text}>
            <a href={href} className="text-[15px] leading-snug text-[#DFE1E6] transition hover:text-white hover:underline">
              {text}
            </a>
          </li>
        ))}
      </ul>
    </div>
  );
}

function Footer({ expanded = false }) {
  const { t, lang } = useLanguage();
  const label = (vi, en) => (lang === "vi" ? vi : en);

  const columns = [
    {
      title: label("Dịch vụ", "Services"),
      links: [
        [label("Tủ lưu trữ cá nhân · 1 m²", "Personal locker · 1 m²"), siteUrl("/home#sizes")],
        [label("Kho tiêu chuẩn S · 3 m²", "Standard S · 3 m²"), siteUrl("/home#sizes")],
        [label("Kho tiêu chuẩn M · 6 m²", "Standard M · 6 m²"), siteUrl("/home#sizes")],
        [label("Kho tiêu chuẩn L · 10 m²", "Standard L · 10 m²"), siteUrl("/home#sizes")],
        [label("Kho doanh nghiệp XL · 16 m²", "Business XL · 16 m²"), siteUrl("/home#sizes")],
      ],
    },
    {
      title: label("Tài khoản", "Account"),
      links: [
        [label("Đăng nhập", "Sign in"), appUrl("/login")],
        [label("Đăng ký", "Register"), appUrl("/register")],
        [t("nav.my_units", "Kho của tôi"), appUrl("/my-units")],
        [t("nav.pin_code", "Mã PIN mở kho"), appUrl("/access-control")],
        [t("nav.billing", "Hóa đơn & thanh toán"), appUrl("/billing")],
      ],
    },
    {
      title: "GoBox",
      links: [
        [label("Về GoBox", "About GoBox"), siteUrl("/home#about")],
        [label("Giải pháp lưu trữ", "Storage solutions"), siteUrl("/home#storage-ideas")],
        [label("Hệ thống kho", "Locations"), siteUrl("/home#locations")],
        [label("Liên hệ", "Contact"), siteUrl("/contact")],
      ],
    },
    {
      title: label("Hỗ trợ", "Help"),
      links: [
        [t("auth.help_center", "Trung tâm trợ giúp"), appUrl("/help")],
        [label("Gửi yêu cầu hỗ trợ", "Submit a request"), appUrl("/support")],
        [t("auth.terms_service", "Điều khoản dịch vụ"), appUrl("/login")],
        [t("auth.privacy_policy", "Chính sách bảo mật"), appUrl("/login")],
      ],
    },
  ];

  const contact = [
    ["call", label("Hotline", "Hotline"), SUPPORT_PHONE_DISPLAY, `tel:${SUPPORT_PHONE}`],
    ["mail", "Email", SUPPORT_EMAIL, `mailto:${SUPPORT_EMAIL}`],
    ["schedule", label("Giờ mở cửa", "Opening hours"), label("07:00 – 21:00 mỗi ngày", "07:00 – 21:00 daily"), siteUrl("/home#locations")],
  ];

  return (
    <footer className="ds-footer bg-ds-navy text-white">
      {expanded && <div className="mx-auto grid max-w-[1280px] gap-12 px-6 pb-12 pt-16 lg:grid-cols-[minmax(0,1.3fr)_repeat(4,minmax(0,1fr))] lg:gap-10">
        {/* Brand + contact */}
        <div className="flex flex-col gap-6">
          <a href={siteUrl("/home")} className="flex items-center gap-3 text-white" aria-label="GoBox">
            <BrandMark className="h-10 w-10 text-white" />
            <span className="flex flex-col leading-none">
              <span className="font-display text-[24px] font-bold">GoBox</span>
              <span className="mt-1 text-[12px] uppercase text-[#B3D4FF]">Self Storage</span>
            </span>
          </a>
          {/* Placeholder company name for the student project; replace with the real legal name if there is one. */}
          <p className="flex max-w-[320px] items-start gap-3 text-[15px] font-medium leading-snug text-white">
            <span className="material-symbols-outlined text-[20px] text-[#85B8FF]" aria-hidden="true">apartment</span>
            {label("Công ty TNHH Lưu trữ GoBox Việt Nam", "GoBox Storage Vietnam Co., Ltd.")}
          </p>
          <ul className="flex flex-col gap-3.5">
            {contact.map(([icon, name, text, href]) => (
              <li key={name} className="flex items-center gap-3">
                <span className="material-symbols-outlined text-[20px] text-[#85B8FF]" aria-hidden="true">{icon}</span>
                <a href={href} className="text-[15px] text-white transition hover:underline">
                  <span className="sr-only">{name}: </span>
                  {text}
                </a>
              </li>
            ))}
          </ul>
        </div>

        {/* Link columns */}
        <div className="grid grid-cols-2 gap-10 sm:grid-cols-4 lg:contents">
          {columns.map((col) => (
            <Column key={col.title} title={col.title} links={col.links} />
          ))}
        </div>
      </div>}

      {/* Bottom bar */}
      <div className="border-t border-[#2C4A7A]">
        <div className="mx-auto flex max-w-[1280px] flex-col items-center justify-between gap-3 px-6 py-5 text-[13px] text-[#B3D4FF] sm:flex-row">
          <span>
            © 2026 <span className="font-bold text-white">GoBox</span> - Self Storage. {t("auth.all_rights_reserved", "Bảo lưu mọi quyền.")}
          </span>
          <a href="#top" onClick={(e) => { e.preventDefault(); window.scrollTo({ top: 0, behavior: "smooth" }); }} className="inline-flex items-center gap-1 text-white hover:underline">
            {label("Lên đầu trang", "Back to top")}
            <span className="material-symbols-outlined text-[18px]" aria-hidden="true">arrow_upward</span>
          </a>
        </div>
      </div>
    </footer>
  );
}

export default function PortalAwareFooter(props) {
  const inPortal = useContext(CustomerPortalContext);
  return inPortal ? null : <Footer {...props} />;
}
