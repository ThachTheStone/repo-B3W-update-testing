import { useLanguage } from "../../context/LanguageContext";
import { DayPicker } from "react-day-picker";
import { vi, enUS } from "react-day-picker/locale";
import "react-day-picker/style.css";

// Adapted from shadcn/ui Calendar (MIT): https://ui.shadcn.com/docs/components/base/calendar
// Keep DayPicker keyboard navigation and date semantics; use the GoBox theme.
export function Calendar(props) {
  const { lang } = useLanguage();
  return <DayPicker locale={lang === "en" ? enUS : vi} showOutsideDays captionLayout="label" formatters={lang === "en" ? undefined : { formatCaption: (date) => `Tháng ${date.getMonth() + 1} ${date.getFullYear()}` }} className="booking-calendar" {...props} />;
}
