import { useLanguage } from "../context/LanguageContext";
import { appUrl, siteUrl } from "../config/portals";
import { BrandMark } from "./BrandLogo";
import { SUPPORT_EMAIL, SUPPORT_HOTLINE } from "../constants/brand";

// Shared footer on every page that has one: brand + tagline, three short link columns
// (Dịch vụ, Hỗ trợ, Liên hệ) and a copyright line, on the navy band.
// Links use siteUrl()/appUrl() so they work from both the public site and the customer app.
const SUPPORT_PHONE = SUPPORT_HOTLINE.replace(/\s/g, "");
const SUPPORT_PHONE_DISPLAY = SUPPORT_HOTLINE;

function Column({ title, items }) {
  return (
    <div>
      <h2 className="text-[12px] font-semibold uppercase tracking-wide text-[#85B8FF]">{title}</h2>
      <ul className="mt-3 flex flex-col gap-2.5">
        {items.map(([text, href]) => (
          <li key={text} className="text-[14px] leading-snug text-[#DFE1E6]">
            {href ? <a href={href} className="transition hover:text-white hover:underline">{text}</a> : text}
          </li>
        ))}
      </ul>
    </div>
  );
}

// `expanded` is still accepted from older pages; every footer now shows the same content.
// eslint-disable-next-line no-unused-vars
function Footer({ expanded = false }) {
  const { lang } = useLanguage();
  const label = (vi, en) => (lang === "vi" ? vi : en);

  const columns = [
    {
      title: label("Dịch vụ", "Services"),
      items: [
        [label("Xem kho", "View units"), appUrl("/storage")],
        [label("Đặt kho ngay", "Book now"), appUrl("/customer/booking")],
        [label("Bảng giá", "Pricing"), appUrl("/storage")],
      ],
    },
    {
      title: label("Hỗ trợ", "Help"),
      items: [
        [label("Trung tâm trợ giúp", "Help centre"), appUrl("/help")],
        [label("Gửi yêu cầu hỗ trợ", "Submit a request"), appUrl("/customer/support")],
        [label("Liên hệ", "Contact"), siteUrl("/contact")],
      ],
    },
    {
      title: label("Liên hệ", "Contact"),
      items: [
        [SUPPORT_PHONE_DISPLAY, `tel:${SUPPORT_PHONE}`],
        [SUPPORT_EMAIL, `mailto:${SUPPORT_EMAIL}`],
        [label("07:00 – 21:00 mỗi ngày", "07:00 – 21:00 daily")],
      ],
    },
  ];

  return (
    <footer className="ds-footer bg-ds-navy text-white">
      <div className="mx-auto max-w-[1280px] px-6 pb-8 pt-10 sm:px-16">
        <div className="grid gap-10 sm:grid-cols-2 lg:grid-cols-4">
          <div>
            <a href={siteUrl("/home")} className="inline-flex items-center gap-2 text-white" aria-label="GoBox Self Storage">
              <BrandMark className="h-9 w-9 text-white" />
              <span className="flex flex-col leading-none">
                <span className="font-display text-[18px] font-bold">GoBox</span>
                <span className="mt-0.5 text-[10px] text-[#DFE1E6]">Self Storage</span>
              </span>
            </a>
            <p className="mt-3 max-w-[230px] text-[14px] leading-relaxed text-[#DFE1E6]">
              {label(
                "Kho tự quản lý trực tuyến: đặt chỗ, thanh toán và mở kho trên một tài khoản.",
                "Self storage managed online: book, pay and open your unit from one account."
              )}
            </p>
          </div>
          {columns.map((col) => <Column key={col.title} title={col.title} items={col.items} />)}
        </div>
        <p className="mt-10 text-[12px] text-[#B3D4FF]">© 2026 GoBox Self Storage · SWP391</p>
      </div>
    </footer>
  );
}

export default Footer;
