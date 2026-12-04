import { useState } from "react";
import { useHome } from "../hooks/useHome";
import { useLanguage } from "../context/LanguageContext";
import Header from "../components/Header";
import Footer from "../components/Footer";
import PageBackground from "../components/PageBackground";
import { HomeHero, HomeAbout, HomeSizes, HomeFacilities, HomeFaq } from "../components/HomeSections";
import HomeStorageIdeas from "../components/HomeStorageIdeas";

export default function CustomerHome() {
  const { lang, formatCurrency } = useLanguage();
  const [facilitySelection, setFacilitySelection] = useState({ city: "", selectedId: null });
  const label = (vi, en) => (lang === "vi" ? vi : en);
  const { allUnits, allFacilities, locations, storageTypes } = useHome();

  return (
    <div className="g5-home relative flex min-h-screen flex-col text-[#0b1c30]">
      <PageBackground />
      <Header subtitle="Smart Self Storage" />
      <HomeHero label={label} units={allUnits} facilityCount={locations.length - 1} typeCount={storageTypes.length - 1} formatCurrency={formatCurrency} />
      <main className="mx-auto w-full max-w-6xl flex-1 px-4 py-6 sm:px-6 space-y-6">
        <HomeSizes label={label} />
        <HomeAbout label={label} />
        <HomeStorageIdeas label={label} />
        <HomeFacilities label={label} facilities={allFacilities} formatCurrency={formatCurrency} selection={facilitySelection} onSelect={setFacilitySelection} />
        <HomeFaq label={label} facilities={allFacilities} onSelectFacility={(id) => setFacilitySelection({ city: "", selectedId: id })} />
      </main>
      <Footer expanded />
    </div>
  );
}
