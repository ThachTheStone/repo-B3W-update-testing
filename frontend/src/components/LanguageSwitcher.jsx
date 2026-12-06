import React from "react";
import { useLanguage } from "../context/LanguageContext";
import { Globe } from "lucide-react";

export default function LanguageSwitcher({ className = "", compact = false }) {
  const { lang, setLang } = useLanguage();

  return (
    <div
      className={`g5-language-switcher inline-flex items-center gap-1 rounded-full border p-0.5 text-xs font-semibold shadow-xs transition ${className}`}
      role="group"
      aria-label="Language selector"
    >
      <div className="flex items-center pl-1.5">
        <Globe size={13} aria-hidden="true" />
      </div>

      <button
        type="button"
        onClick={() => setLang("vi")}
        aria-pressed={lang === "vi"}
        className="rounded-full px-2 py-0.5 text-[11px] font-bold transition-all cursor-pointer"
        title="Tiếng Việt"
      >
        VIE
      </button>

      <button
        type="button"
        onClick={() => setLang("en")}
        aria-pressed={lang === "en"}
        className="rounded-full px-2 py-0.5 text-[11px] font-bold transition-all cursor-pointer"
        title="English"
      >
        ENG
      </button>
    </div>
  );
}
