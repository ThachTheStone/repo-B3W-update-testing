import { useAuth } from "../context/AuthContext";
import { useEffect, useState } from "react";
import { useHome } from "../hooks/useHome";
import { useLanguage } from "../context/LanguageContext";
import Header from "../components/Header";
import Footer from "../components/Footer";
import PageBackground from "../components/PageBackground";
import { HomeHero, HomeAbout, HomeSizes, HomeFacilities } from "../components/HomeSections";
import HomeStorageIdeas from "../components/HomeStorageIdeas";

export default function CustomerHome() {
  const { user, token, loading: authLoading, logout } = useAuth();
  useEffect(() => {
    // Home is the signed-out entry point for every role. Wait for session hydration
    // so an in-flight /me response cannot restore the session after logout.
    if (!authLoading && (user || token)) logout();
  }, [authLoading, user, token, logout]);
  const { lang, formatCurrency } = useLanguage();
  const [facilitySelection, setFacilitySelection] = useState({ city: "", selectedId: null });
  const label = (vi, en) => (lang === "vi" ? vi : en);
  const { allUnits, allFacilities, locations, storageTypes, loading, error, retry } = useHome();

  return (
    <div className="g5-home relative flex min-h-screen flex-col text-[#0b1c30]">
      <PageBackground />
      <Header subtitle="Smart Self Storage" />
      <HomeHero label={label} units={allUnits} facilityCount={locations.length - 1} typeCount={storageTypes.length - 1} formatCurrency={formatCurrency} />
      <main className="mx-auto w-full max-w-6xl flex-1 px-4 py-6 sm:px-6 space-y-6">
        <HomeSizes label={label} />
        <HomeAbout label={label} />
        <HomeStorageIdeas label={label} />
        {loading || error ? (
          <section id="locations" className="g5-network" aria-busy={loading}>
            <h2 className="g5-section-title">{label("Hệ thống kho GoBox", "GoBox facilities")}</h2>
            {loading ? (
              <p role="status" className="mt-4 flex items-center gap-2 text-[#58657a]">
                <span aria-hidden="true" className="material-symbols-outlined animate-spin">progress_activity</span>
                {label("Đang tải thông tin kho…", "Loading storage information…")}
              </p>
            ) : (
              <div role="alert" className="mt-4 rounded-xl border border-red-200 bg-red-50 p-4 text-[#b42318]">
                <p>{label("Không thể tải thông tin kho. Vui lòng thử lại.", "Unable to load storage information. Please try again.")}</p>
                <button type="button" onClick={retry} className="mt-3 rounded-lg bg-[#0065ff] px-4 py-2 font-semibold text-white hover:bg-[#0052cc] focus-visible:outline-2 focus-visible:outline-offset-2">
                  {label("Thử lại", "Try again")}
                </button>
              </div>
            )}
          </section>
        ) : (
          <HomeFacilities label={label} facilities={allFacilities} formatCurrency={formatCurrency} selection={facilitySelection} onSelect={setFacilitySelection} />
        )}
      </main>
      <Footer expanded />
    </div>
  );
}
