import { useEffect, useState } from "react";
import { Link, useNavigate, useLocation } from "react-router-dom";
import { useAuth } from "../hooks/useAuth";
import { useLanguage } from "../context/LanguageContext";
import { useSignalR } from "../context/SignalRContext";
import { appUrl, siteUrl } from "../config/portals";
import PublicAccount from "./PublicAccount";
import BrandLogo from "./BrandLogo";
import LanguageSwitcher from "./LanguageSwitcher";
import ThemeSwitcher from "./ThemeSwitcher";
import { ADMIN_ROLES, CUSTOMER_ROLES, MANAGER_ROLES, STAFF_ROLES, hasAnyRole } from "../constants/roles";

const NAV_DEFINITIONS = [
  { key: "rent", labelKey: "nav.rent", fallback: "Rent a Unit", to: "/unknown-storage", style: "soft" },
  { key: "my-units", labelKey: "nav.my_units", fallback: "My Units", to: "/my-units", style: "soft" },
  { key: "access", labelKey: "nav.pin_code", fallback: "PIN Code", to: "/access-control", style: "hard" },
];

const MARKETING_NAV = [
  { to: "#sizes", vi: "Các loại kho", en: "Storage types" },
  { to: "#about", vi: "Giới thiệu", en: "About us" },
  { to: "#storage-ideas", vi: "Các loại hình thuê kho", en: "Storage uses" },
  { to: "#locations", vi: "Địa điểm kho", en: "Locations" },
  { to: "#faq", vi: "FAQ", en: "FAQ" },
];

const ACTIVE_CLASS = {
  soft: "bg-zinc-100 dark:bg-zinc-800 text-zinc-900 dark:text-zinc-100 font-semibold",
  hard: "bg-zinc-900 dark:bg-zinc-100 text-white dark:text-zinc-900 font-semibold",
};

// Shared top navigation bar used by customer and staff portals.
function Header({ active, showUserBadge = true, hideCustomerNav = false }) {
  const { user, logout, refreshUser } = useAuth();
  const { t, lang } = useLanguage();
  const { subscribe } = useSignalR();
  const navigate = useNavigate();
  const isMarketing = useLocation().pathname === "/home";
  const [menuOpen, setMenuOpen] = useState(false);
  const [liveNotice, setLiveNotice] = useState(null);

  useEffect(() => {
    if (!user) return undefined;
    const unsub = subscribe("NotificationReceived", (payload) => {
      refreshUser?.();
      if (payload?.title || payload?.message) {
        setLiveNotice({
          title: payload.title || "Thông báo mới",
          message: payload.message || "",
        });
      }
    });
    return () => unsub();
  }, [user, subscribe, refreshUser]);

  const handleLogout = () => {
    logout();
    navigate("/login");
  };

  const isStaffRole = hasAnyRole(user?.roles || [], [...ADMIN_ROLES, ...MANAGER_ROLES, ...STAFF_ROLES]);
  const isCustomerOnly = Boolean(user) &&
    hasAnyRole(user?.roles || [], CUSTOMER_ROLES) &&
    !hasAnyRole(user?.roles || [], [...ADMIN_ROLES, ...MANAGER_ROLES, ...STAFF_ROLES]);
  const shouldHideCustomerNav = isMarketing || hideCustomerNav || (isStaffRole && (active === "ops" || active === "staff"));

  return (
    <header className="g5-header relative z-50 border-b border-zinc-200/80 dark:border-zinc-800 bg-white/85 dark:bg-zinc-900/85 backdrop-blur-md">
      <div className="mx-auto flex h-16 max-w-[1280px] items-center justify-between px-4 lg:px-6">
        <div className="flex items-center gap-6">
          <Link to={siteUrl()} className="flex items-center gap-2.5 transition hover:opacity-90">
            <BrandLogo />
          </Link>

        </div>

        {isMarketing && (
          <nav aria-label="GoBox" className="hidden items-center gap-1 xl:flex">
            {MARKETING_NAV.map((item) => <a key={item.to} href={item.to} className="px-2 py-2">{lang === "vi" ? item.vi : item.en}</a>)}
          </nav>
        )}

        {!shouldHideCustomerNav && (
          <nav className="hidden items-center gap-1 lg:flex">
            {NAV_DEFINITIONS.map((item) => {
              const isProtected = item.key !== "rent";
              const label = t(item.labelKey, item.fallback);
              const handleItemClick = (e) => {
                if (isProtected && !user) {
                  e.preventDefault();
                  navigate("/login", { state: { from: { pathname: item.to } } });
                }
              };

              return item.key === active ? (
                <button
                  key={item.key}
                  className={`rounded-md px-3 py-2 text-[13px] font-bold ${ACTIVE_CLASS[item.style]}`}
                >
                  {label}
                </button>
              ) : (
                <Link
                  key={item.key}
                  to={item.to}
                  onClick={handleItemClick}
                  className="rounded-md px-3 py-2 text-[13px] font-semibold text-[#58657a] hover:text-[#0b1c30] transition"
                >
                  {label}
                </Link>
              );
            })}
          </nav>
        )}

        <div className="flex shrink-0 items-center gap-2 sm:gap-3 text-[12px] font-semibold text-[#3a475a]">
          {!shouldHideCustomerNav && (
            <Link to="/support" aria-current={active === "support" ? "page" : undefined} className="hidden items-center gap-1 text-[#58657a] hover:text-[#0b1c30] lg:flex">
              <span className="material-symbols-outlined text-[16px]">support_agent</span>
              {t("nav.support", "Support")}
            </Link>
          )}

          {/* Central Language Switcher [ VIE | ENG ] */}
          <ThemeSwitcher />
          <LanguageSwitcher className="mx-1" />

          {isMarketing ? <PublicAccount /> : user ? (
            <div className="relative">
              <button
                type="button"
                onClick={() => setMenuOpen((prev) => !prev)}
                className="flex items-center gap-2 rounded-full border border-[#dfe7f5] bg-white py-1 pl-1 pr-2.5 transition hover:bg-[#f8faff] cursor-pointer"
              >
                <div className="flex h-7 w-7 items-center justify-center rounded-full bg-[#0b1c30] text-[12px] font-bold text-white overflow-hidden shadow-2xs">
                  {user.avatarUrl ? (
                    <img src={user.avatarUrl} alt="Avatar" className="h-full w-full object-cover" />
                  ) : (
                    (user.fullName || user.email || "U").charAt(0).toUpperCase()
                  )}
                </div>
                {showUserBadge && (
                  <div className="hidden text-left leading-tight lg:block">
                    <div className="max-w-[130px] truncate text-[12px] font-bold text-[#0b1c30]">
                      {user.fullName || user.email?.split("@")[0]}
                    </div>
                  </div>
                )}
                <span className="material-symbols-outlined text-[15px] text-[#8996a9]">expand_more</span>
              </button>

              {menuOpen && (
                <div className="absolute right-0 top-full mt-2 w-52 rounded-[12px] border border-[#dfe7f5] bg-white p-1.5 shadow-[0_12px_28px_rgba(15,23,42,0.1)] z-50">
                  <div className="border-b border-[#f0f3f8] px-3 py-2">
                    <div className="truncate text-[12px] font-bold text-[#0b1c30]">{user.fullName || "Account"}</div>
                    <div className="truncate text-[11px] text-[#8996a9]">{user.email}</div>
                  </div>

                  <div className="py-1 border-b border-[#f0f3f8]">
                    <Link
                      to="/profile"
                      onClick={() => setMenuOpen(false)}
                      className="flex w-full items-center gap-2 rounded-[8px] px-3 py-1.5 text-left text-[11px] font-semibold text-[#3a475a] hover:bg-[#f5f7fd] hover:text-zinc-900 dark:text-zinc-100"
                    >
                      <span className="material-symbols-outlined text-[15px] text-zinc-900 dark:text-zinc-100">badge</span>
                      {t("nav.profile", "Hồ sơ cá nhân")}
                    </Link>
                    {isCustomerOnly && (
                      <>
                        <Link
                          to="/my-units"
                          onClick={() => setMenuOpen(false)}
                          className="flex w-full items-center gap-2 rounded-[8px] px-3 py-1.5 text-left text-[11px] font-semibold text-[#3a475a] hover:bg-[#f5f7fd] hover:text-zinc-900 dark:text-zinc-100"
                        >
                          <span className="material-symbols-outlined text-[15px] text-zinc-900 dark:text-zinc-100">warehouse</span>
                          {t("nav.my_units", "My Units")}
                        </Link>
                        <Link
                          to="/billing"
                          onClick={() => setMenuOpen(false)}
                          className="flex w-full items-center gap-2 rounded-[8px] px-3 py-1.5 text-left text-[11px] font-semibold text-[#3a475a] hover:bg-[#f5f7fd] hover:text-zinc-900 dark:text-zinc-100"
                        >
                          <span className="material-symbols-outlined text-[15px] text-zinc-900 dark:text-zinc-100">receipt_long</span>
                          {t("nav.billing", "Invoices & Payments")}
                        </Link>
                      </>
                    )}
                    {hasAnyRole(user?.roles || [], ADMIN_ROLES) && (
                      <Link
                        to="/admin-overview"
                        onClick={() => setMenuOpen(false)}
                        className="flex w-full items-center gap-2 rounded-[8px] px-3 py-1.5 text-left text-[11px] font-semibold text-[#3a475a] hover:bg-[#f5f7fd] hover:text-zinc-900 dark:text-zinc-100"
                      >
                        <span className="material-symbols-outlined text-[15px] text-zinc-900 dark:text-zinc-100">dashboard</span>
                        {t("nav.admin_dashboard", "Admin Dashboard")}
                      </Link>
                    )}
                    {!hasAnyRole(user?.roles || [], ADMIN_ROLES) && hasAnyRole(user?.roles || [], MANAGER_ROLES) && (
                      <Link
                        to="/manager-units"
                        onClick={() => setMenuOpen(false)}
                        className="flex w-full items-center gap-2 rounded-[8px] px-3 py-1.5 text-left text-[11px] font-semibold text-[#3a475a] hover:bg-[#f5f7fd] hover:text-zinc-900 dark:text-zinc-100"
                      >
                        <span className="material-symbols-outlined text-[15px] text-zinc-900 dark:text-zinc-100">space_dashboard</span>
                        {t("nav.manager_ops", "Facility Operations")}
                      </Link>
                    )}
                  </div>

                  <button
                    type="button"
                    onClick={handleLogout}
                    className="flex w-full items-center gap-2 rounded-[8px] px-3 py-2 text-left text-[12px] font-semibold text-red-600 hover:bg-red-50 cursor-pointer"
                  >
                    <span className="material-symbols-outlined text-[16px]">logout</span>
                    {t("nav.sign_out", "Sign out")}
                  </button>
                </div>
              )}
            </div>
          ) : (
            <div className="flex shrink-0 items-center gap-1.5 sm:gap-2">
              <Link
                to={appUrl("/login")}
                className="whitespace-nowrap shrink-0 rounded-[8px] px-2.5 sm:px-3 py-1.5 text-[12px] font-bold text-[#0b1c30] hover:bg-[#f0f4fc] transition-colors"
              >
                {t("nav.sign_in", "Sign in")}
              </Link>
              <Link
                to={appUrl("/register")}
                className="whitespace-nowrap shrink-0 rounded-[8px] bg-zinc-900 text-white px-2.5 sm:px-3 py-1.5 text-[12px] font-bold text-white shadow-sm hover:bg-zinc-800 transition-colors"
              >
                {t("nav.register", "Register")}
              </Link>
            </div>
          )}
        </div>
      </div>

      {isMarketing && (
        <nav aria-label="GoBox mobile" className="flex gap-1 overflow-x-auto border-t border-zinc-200 px-2 py-2 xl:hidden">
          {MARKETING_NAV.map((item) => <a key={item.to} href={item.to} className="shrink-0 whitespace-nowrap px-3 py-2 text-sm">{lang === "vi" ? item.vi : item.en}</a>)}
        </nav>
      )}

      {!shouldHideCustomerNav && (
        <nav aria-label={t("nav.customer_portal", "Ứng dụng kho")} className="flex justify-center gap-1 overflow-x-auto border-t border-zinc-200 px-2 py-2 lg:hidden">
          {NAV_DEFINITIONS.map((item) => (
            <Link key={item.key} to={item.to} aria-current={item.key === active ? "page" : undefined}
              className={`whitespace-nowrap px-3 py-2 text-sm ${item.key === active ? "font-bold underline" : "font-medium"}`}>
              {t(item.labelKey, item.fallback)}
            </Link>
          ))}
        </nav>
      )}

      {isCustomerOnly && !isMarketing && (!user?.phoneNumber || !user?.identityNumber) && (
        <div
          role="alert"
          className="border-t border-amber-300 bg-amber-50 px-4 py-2 text-amber-950"
        >
          <div className="mx-auto flex max-w-[1280px] flex-wrap items-center justify-between gap-2 text-xs font-semibold">
            <div className="flex items-center gap-2">
              <span className="material-symbols-outlined text-[18px] text-amber-600">badge</span>
              <span>
                Tài khoản Google của bạn chưa có đầy đủ <strong>Số điện thoại</strong> và <strong>Số CCCD</strong>. Vui lòng cập nhật để đặt kho và check-in.
              </span>
            </div>
            <Link
              to="/profile"
              className="rounded-md bg-amber-600 px-3 py-1 text-[11px] font-bold text-white transition hover:bg-amber-700"
            >
              Cập nhật ngay
            </Link>
          </div>
        </div>
      )}

      {isCustomerOnly && user?.hasOverdueRentDebt && (
        <div
          role="alert"
          className="border-t border-rose-700 bg-rose-600 px-4 py-2 text-white shadow-sm"
        >
          <div className="mx-auto flex max-w-[1280px] flex-wrap items-center justify-between gap-2 text-xs font-semibold">
            <div className="flex items-center gap-2">
              <span className="material-symbols-outlined text-[18px]">lock_clock</span>
              <span>
                CẢNH BÁO QUÁ HẠN: Bạn có {user.overdueAgreementCount || 1} hợp đồng đang quá hạn thanh toán (
                <strong>
                  {new Intl.NumberFormat("vi-VN", { style: "currency", currency: "VND" }).format(
                    user.totalOverdueRentAmount || 0
                  )}
                </strong>
                ). Mã PIN mở kho đang bị tạm khóa — vui lòng thanh toán hoặc gia hạn ngay để mở lại kho.
              </span>
            </div>
            <div className="flex items-center gap-2">
              <Link
                to="/my-units"
                className="rounded-md bg-white px-3 py-1 text-[11px] font-bold text-rose-700 transition hover:bg-rose-50"
              >
                Gia hạn / Thanh toán ngay
              </Link>
              <Link
                to="/billing"
                className="rounded-md border border-white/40 px-2.5 py-1 text-[11px] font-bold text-white transition hover:bg-rose-700"
              >
                Xem hóa đơn
              </Link>
            </div>
          </div>
        </div>
      )}

      {isCustomerOnly && user?.hasNegativeDepositDebt && (
        <div
          role="alert"
          className="border-t border-red-700 bg-red-600 px-4 py-2 text-white shadow-sm"
        >
          <div className="mx-auto flex max-w-[1280px] flex-wrap items-center justify-between gap-2 text-xs font-semibold">
            <div className="flex items-center gap-2">
              <span className="material-symbols-outlined text-[18px]">warning</span>
              <span>
                CẢNH BÁO CÔNG NỢ: Tiền cọc sau nghiệm thu trả kho đang bị âm{" "}
                <strong>
                  {new Intl.NumberFormat("vi-VN", { style: "currency", currency: "VND" }).format(
                    user.totalNegativeDebtAmount || 0
                  )}
                </strong>
                . Vui lòng thanh toán ngay để tất toán hợp đồng.
              </span>
            </div>
            <Link
              to="/billing"
              className="rounded-md bg-white px-3 py-1 text-[11px] font-bold text-red-700 transition hover:bg-red-50"
            >
              Thanh toán VietQR ngay
            </Link>
          </div>
        </div>
      )}

      {liveNotice && (
        <div
          role="status"
          className="border-t border-amber-300 bg-amber-50 px-4 py-2 text-amber-950 shadow-sm"
        >
          <div className="mx-auto flex max-w-[1280px] flex-wrap items-center justify-between gap-2 text-xs font-medium">
            <div className="flex items-center gap-2">
              <span className="material-symbols-outlined text-[18px] text-amber-600">notifications_active</span>
              <span>
                <strong className="font-bold">{liveNotice.title}</strong>
                {liveNotice.message ? ` — ${liveNotice.message}` : ""}
              </span>
            </div>
            <div className="flex items-center gap-2">
              <Link
                to="/billing"
                onClick={() => setLiveNotice(null)}
                className="rounded-md bg-amber-600 px-3 py-1 text-[11px] font-bold text-white transition hover:bg-amber-700"
              >
                Xem hóa đơn
              </Link>
              <button
                type="button"
                onClick={() => setLiveNotice(null)}
                className="rounded-md px-2 py-1 text-[11px] font-bold text-amber-800 hover:bg-amber-200/60"
              >
                Đóng
              </button>
            </div>
          </div>
        </div>
      )}
    </header>
  );
}

export default Header;
