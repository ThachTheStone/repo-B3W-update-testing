import { useState } from "react";
import { useSearchParams } from "react-router-dom";
import { useHome } from "../hooks/useHome";
import { useLanguage } from "../context/LanguageContext";
import Header from "../components/Header";
import Footer from "../components/Footer";
import "../styles/public-locations.css";
import { HomeFacilities } from "../components/HomeSections";

export default function Locations() {
  const { lang, formatCurrency } = useLanguage();
  const label = (vi, en) => lang === "vi" ? vi : en;
  const { allFacilities, loading, error, retry } = useHome();
  const [searchParams] = useSearchParams();
  const [selection, setSelection] = useState(() => ({ city: "", selectedId: Number(searchParams.get("facilityId")) || null }));
  return <div className="public-font-trial g5-home gobox-locations-page flex min-h-screen flex-col text-ds-ink dark:text-zinc-100">
    <Header />
    <main className="mx-auto w-full max-w-[1280px] flex-1 px-4 py-8 sm:px-6">
      <h1 className="sr-only">{label("Địa điểm kho GoBox", "GoBox locations")}</h1>
      {loading ? <p role="status">{label("Đang tải thông tin kho…", "Loading locations…")}</p> : error ?
        <div role="alert"><p>{label("Không thể tải thông tin kho.", "Unable to load locations.")}</p><button type="button" onClick={retry} className="mt-3 underline">{label("Thử lại", "Retry")}</button></div> :
        <HomeFacilities locationPage label={label} facilities={allFacilities} formatCurrency={formatCurrency} selection={selection} onSelect={setSelection} />}
    </main>
    <Footer />
  </div>;
}
