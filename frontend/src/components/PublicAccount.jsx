import { Link } from "react-router-dom";
import { appUrl } from "../config/portals";
import { useLanguage } from "../context/LanguageContext";

export default function PublicAccount() {
  const { lang } = useLanguage();

  return (
    <Link to={appUrl("/login")} className="flex shrink-0 items-center gap-2 whitespace-nowrap booking-cta rounded-[6px] bg-ds-primary text-white transition hover:bg-ds-primary-hover px-3 py-2">
      {lang === "vi" ? "Đặt kho ngay" : "Book now"}
      <span aria-hidden="true">→</span>
    </Link>
  );
}
