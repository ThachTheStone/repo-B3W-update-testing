import { useLanguage } from "../context/LanguageContext";
import { useAuth } from "../hooks/useAuth";
import { getDefaultRouteForUser } from "../constants/roles";
import { useLocation } from "react-router-dom";
import { appUrl, siteUrl } from "../config/portals";
import goboxWordmark from "../assets/brand/gobox-wordmark.png";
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

function Footer() {
  const { lang } = useLanguage();
  const { user } = useAuth();
  const { pathname } = useLocation();
  const sharedPage = /^\/(help|account)(\/|$)/.test(pathname);
  const isStorageRoute = pathname === "/storage" || pathname.startsWith("/storage/");
  let dashboard;
  if (pathname.startsWith("/customer/")) dashboard = "/customer/dashboard";
  else if (pathname.startsWith("/staff/")) dashboard = "/staff/dashboard";
  else if ((sharedPage || isStorageRoute) && user) dashboard = getDefaultRouteForUser(user);
  const isCustomer = dashboard === "/customer/dashboard";
  if (isCustomer) return null;
  const label = (vi, en) => (lang === "vi" ? vi : en);

  const columns = [
    {
      title: dashboard && !isCustomer ? label("Công việc", "Workspace") : label("Dịch vụ", "Services"),
      items: isCustomer ? [
        [label("Thuê ô kho", "Rent a unit"), "/storage"],
        [label("Kho của tôi", "My units"), "/customer/my-units"],
        [label("Thanh toán & hóa đơn", "Payments & invoices"), "/customer/billing"],
      ] : dashboard === "/staff/dashboard" ? [
        [label("Tổng quan", "Dashboard"), dashboard],
        [label("Lịch trực", "Shifts"), "/staff/shifts"],
        [label("Kiểm tra kho", "Inspections"), "/staff/inspections"],
      ] : dashboard ? [[label("Tổng quan", "Dashboard"), dashboard]] : [
        [label("Địa điểm kho", "Locations"), siteUrl("/locations")],
        [label("Đặt kho ngay", "Book now"), siteUrl("/storage")],
        [label("Bảng giá", "Pricing"), siteUrl("/storage")],
      ],
    },
    {
      title: label("Hỗ trợ", "Help"),
      items: [
        [label("Trung tâm trợ giúp", "Help centre"), dashboard ? "/help" : appUrl("/help")],
        ...(isCustomer ? [[label("Gửi yêu cầu hỗ trợ", "Submit a request"), "/customer/support"]] : []),
        [label("Liên hệ", "Contact"), dashboard ? `mailto:${SUPPORT_EMAIL}` : siteUrl("/contact")],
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
            <a href={dashboard || siteUrl("/home")} className="inline-flex items-center gap-2 text-white" aria-label={dashboard ? label("Về bảng điều khiển GoBox", "GoBox dashboard") : label("Trang chủ GoBox", "GoBox home")}>
              <img src={goboxWordmark} className="gobox-footer-wordmark" alt="GoBox — Hiring • Storage" width="2172" height="724" />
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
