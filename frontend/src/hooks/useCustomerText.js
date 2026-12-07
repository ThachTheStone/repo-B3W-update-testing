import { useCallback } from "react";
import { useLanguage } from "../context/LanguageContext";
import { customerEnglish } from "../locales/customerEnglish";

export function useCustomerText() {
  const { lang, formatCurrency } = useLanguage();
  const tx = useCallback((text) => lang === "en" ? (customerEnglish[text] ?? text) : text, [lang]);
  return { tx, lang, money: (value) => value == null ? (lang === "en" ? "Awaiting estimate" : "Chờ ước tính") : formatCurrency(value) };
}
