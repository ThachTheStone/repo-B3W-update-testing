import { useCustomerText } from "../hooks/useCustomerText";
import { groupCatalogOffers } from "../domain/usecases/catalogBooking";
import { useMemo, useRef, useState } from "react";
import { SlidersHorizontal, X } from "lucide-react";
import { Link } from "react-router-dom";
import Header from "../components/Header";
import Footer from "../components/Footer";
import { SIZE_GROUPS, TYPE_INFO, num, typeDims, useStorageCatalog } from "../data/storageCatalog";

// tx("Xem kho"): compare every unit type at every facility, filter, then book or open the detail page.

const focusRing = "focus-visible:outline-none focus-visible:shadow-[0_0_0_0.2rem_rgba(122,134,154,0.5)]";

export function UnitTypeVisual({ area, className = "h-[150px]" }) {
  return (
    <div className={`relative flex items-center justify-center rounded-[6px] bg-ds-list dark:bg-zinc-800 ${className}`}>
      <svg width="120" height="100" viewBox="0 0 120 100" fill="none" aria-hidden="true">
        <path d="M60 8l46 22v42L60 94 14 72V30z" fill="#DEEBFF" stroke="#0065FF" strokeWidth="2" />
        <path d="M60 52l46-22M60 52v42M60 52L14 30" stroke="#0065FF" strokeWidth="2" />
        <path d="M34 40v34l20 10V50z" fill="#FFFFFF" stroke="#0065FF" strokeWidth="1.5" />
      </svg>
      {area != null && <span className="absolute left-2.5 top-2.5 rounded-[4px] bg-ds-navy px-2 py-1 text-[12px] font-semibold text-white">{num(area)} m²</span>}
    </div>
  );
}

export default function StorageCatalog() {
  const { tx, lang, money: localizedMoney } = useCustomerText();
  const { loading, error, facilities, offers, retry } = useStorageCatalog();
  const [fac, setFac] = useState("all");
  const [size, setSize] = useState("all");
  const [filtersOpen, setFiltersOpen] = useState(false);
  const filterButton = useRef(null);
  const closeFilters = () => { setFiltersOpen(false); filterButton.current?.focus(); };
  const [onlyFree, setOnlyFree] = useState(false);

  const list = useMemo(() => groupCatalogOffers(offers
    .filter((o) => (fac === "all" || String(o.facility.id) === fac) && (size === "all" || o.group === size) && (!onlyFree || o.count > 0)))
    .sort((a, b) => (b.count > 0) - (a.count > 0) || (a.fromRate ?? Infinity) - (b.fromRate ?? Infinity) || a.type.areaM2 - b.type.areaM2),
  [offers, fac, size, onlyFree]);

  return (
    <div className="flex min-h-screen flex-col bg-white text-ds-ink dark:bg-zinc-950 dark:text-zinc-100">
      <Header />
      <section className="bg-ds-navy text-white">
        <div className="mx-auto max-w-[1280px] px-6 pb-20 pt-10 lg:pt-12">
          <p className="m-0 flex items-center gap-3 text-[12px] font-medium uppercase text-[#85B8FF]"><span className="h-px w-8 bg-[#85B8FF]" aria-hidden="true" />{tx("Xem kho")}</p>
          <h1 className="mb-4 mt-4 font-display text-[34px] font-medium leading-[1.12] sm:text-[40px] lg:text-[46px]">{tx("Tìm kho phù hợp với bạn")}</h1>
          <p className="m-0 max-w-[640px] text-[18px] leading-[1.625] text-[#DFE1E6] sm:text-[20px]">{tx("So sánh kích thước, giá và số ô còn trống ở từng cơ sở. Chưa cần đăng nhập.")}</p>
        </div>
      </section>

      <main className="mx-auto -mt-9 w-full max-w-[1280px] flex-1 px-6 pb-14">
        <div role="search" aria-label={tx("Lọc kho")}
          className="relative inline-flex max-w-full flex-col items-start gap-3 rounded-xl border border-ds-hairline bg-white p-3 shadow-[0_4px_12px_rgba(9,30,66,0.10)] dark:border-zinc-800 dark:bg-zinc-900">
          <button ref={filterButton} type="button" title={tx("Bộ lọc")} aria-label={tx("Bộ lọc")} aria-expanded={filtersOpen} aria-controls="catalog-filters" onClick={() => setFiltersOpen(!filtersOpen)} className={`relative flex h-11 w-11 items-center justify-center rounded-[6px] border border-ds-line text-ds-primary-active hover:bg-ds-primary-soft dark:border-zinc-700 dark:text-[#85B8FF] dark:hover:bg-zinc-800 ${focusRing}`}>
            <SlidersHorizontal size={21} aria-hidden="true" />
            {(fac !== "all" || size !== "all" || onlyFree) && <span className="absolute -right-1 -top-1 h-2.5 w-2.5 rounded-full bg-ds-primary" />}
          </button>

          {filtersOpen && <section id="catalog-filters" aria-label={tx("Chọn bộ lọc")} onKeyDown={(e) => { if (e.key === "Escape") { e.stopPropagation(); closeFilters(); } }} className="w-[440px] max-w-full border-t border-ds-hairline px-1 pb-1 pt-3 dark:border-zinc-700">
            <div className="mb-3 flex items-center justify-between"><h2 className="m-0 text-[16px] font-semibold">{tx("Bộ lọc kho")}</h2><button type="button" aria-label={tx("Đóng bộ lọc")} onClick={closeFilters} className={`rounded p-1 ${focusRing}`}><X size={20} /></button></div>
            <div className="grid gap-3 sm:grid-cols-[1.4fr_1fr]">
          <label className="flex w-full flex-col gap-2 text-[13px] font-semibold text-ds-muted dark:text-zinc-400">
            {tx("Cơ sở")}
            <select value={fac} onChange={(e) => setFac(e.target.value)} className={`h-11 w-full rounded-[6px] border border-ds-line bg-white px-3 text-[15px] font-normal text-ds-ink dark:border-zinc-700 dark:bg-zinc-900 dark:text-zinc-100 ${focusRing}`}>
              <option value="all">{tx("Tất cả cơ sở")}</option>
              {facilities.map((f) => <option key={f.id} value={String(f.id)}>{f.name}</option>)}
            </select>
          </label>
          <label className="flex w-full flex-col gap-2 text-[13px] font-semibold text-ds-muted dark:text-zinc-400">
            {tx("Kích thước")}
            <select value={size} onChange={(e) => setSize(e.target.value)} className={`h-11 w-full rounded-[6px] border border-ds-line bg-white px-3 text-[15px] font-normal text-ds-ink dark:border-zinc-700 dark:bg-zinc-900 dark:text-zinc-100 ${focusRing}`}>
              <option value="all">{tx("Tất cả kích thước")}</option>
              {SIZE_GROUPS.map(([g, label]) => <option key={g} value={g}>{label}</option>)}
            </select>
          </label>
            </div>
          <label className="mt-3 flex min-h-9 cursor-pointer items-center gap-2 text-[13px] font-medium">
            <input type="checkbox" checked={onlyFree} onChange={(e) => setOnlyFree(e.target.checked)} className="h-[18px] w-[18px] accent-ds-primary" />
            {tx("Chỉ hiện kho còn trống")}
          </label>
          </section>}
        </div>

        {loading && <p className="mt-6" role="status">{tx("Đang tải danh sách kho…")}</p>}
        {error && (
          <div className="mt-6 rounded-[6px] border border-ds-hairline bg-white p-5 dark:border-zinc-800 dark:bg-zinc-900" role="alert">
            {tx(error)} <button type="button" onClick={retry} className={`ml-2 font-semibold text-ds-primary-active underline ${focusRing}`}>{tx("Thử lại")}</button>
          </div>
        )}

        {!loading && !error && (
          <>
            <p className="mb-4 mt-8 text-[16px] text-ds-muted dark:text-zinc-400" aria-live="polite">
              <strong className="text-ds-ink dark:text-zinc-100">{list.length} {tx("lựa chọn")}</strong> {tx("· còn trống trước, giá thấp đến cao")}
            </p>
            <ul className="m-0 grid list-none gap-4 p-0 sm:grid-cols-2 lg:grid-cols-3">
              {list.map((o) => {
                const free = o.count > 0;
                return (
                  <li key={o.key} className={`flex flex-col rounded-[6px] border border-ds-hairline bg-white p-3.5 transition hover:-translate-y-[5px] hover:border-ds-primary dark:border-zinc-800 dark:bg-zinc-900 ${free ? "" : "opacity-70"}`}>
                    <div className="relative">
                      <UnitTypeVisual area={o.type.areaM2} />
                      <span className={`absolute right-2.5 top-2.5 rounded-[4px] px-2 py-1 text-[12px] font-bold ${free ? "bg-ds-primary-soft text-ds-primary-active" : "border border-ds-line bg-white text-[#44546F]"}`}>
                        {free ? (lang === "en" ? `${o.count} available` : `Còn ${o.count} ô`) : tx("Hết chỗ")}
                      </span>
                    </div>
                    <h2 className="mb-1 mt-4 text-[21px] font-medium leading-snug">{tx(TYPE_INFO[o.type.code]?.vi || o.type.name)} · {num(o.type.areaM2)} m²</h2>
                    <p className="m-0 text-[14px] text-ds-muted dark:text-zinc-400">{o.facilities.length === 1 ? o.facility.name : `${o.facilities.length} ${lang === "en" ? "locations" : "cơ sở"}`} · {typeDims(o.type)}</p>
                    <p className="mb-0 mt-2.5 flex-1 text-[16px] leading-relaxed text-[#44546F] dark:text-zinc-300">{tx(TYPE_INFO[o.type.code]?.fits || o.type.description)}</p>
                    <p className="mb-0 mt-3 text-[14px]">
                      {free ? <>{tx("Từ")} <strong className="font-display text-[20px] text-ds-primary-active dark:text-[#85B8FF]">{localizedMoney(o.fromRate)}</strong>{tx("/tháng")}</> : <span className="text-ds-muted">{tx("Tạm hết chỗ")}</span>}
                    </p>
                    <div className="mt-3.5 flex gap-2">
                      <Link to={`/storage/${o.type.id}?facilityId=${o.facility.id}`}
                        className={`flex h-12 flex-1 items-center justify-center rounded-[6px] border border-ds-primary text-[16px] font-medium text-ds-primary-active hover:bg-ds-primary-soft dark:text-[#85B8FF] ${focusRing}`}>
                        {tx("Xem chi tiết")}
                      </Link>
                      {free ? (
                        <Link to={`/unknown-storage?step=details&facilityId=${o.facility.id}&unitTypeId=${o.type.id}`}
                          className={`flex h-12 flex-1 items-center justify-center rounded-[6px] bg-ds-primary text-[16px] font-medium text-white hover:bg-ds-primary-hover ${focusRing}`}>
                          {tx("Đặt kho này")}
                        </Link>
                      ) : (
                        <span className="flex h-12 flex-1 items-center justify-center rounded-[6px] bg-ds-list text-[16px] font-medium text-[#44546F] dark:bg-zinc-800 dark:text-zinc-400">{tx("Hết chỗ")}</span>
                      )}
                    </div>
                  </li>
                );
              })}
            </ul>
            {!list.length && <p className="mt-4 text-[15px]">{tx("Không có kho phù hợp bộ lọc. Hãy bỏ bớt điều kiện lọc.")}</p>}
          </>
        )}
      </main>
      <Footer />
    </div>
  );
}
