import { useCustomerText } from "../hooks/useCustomerText";
import { groupCatalogOffers } from "../domain/usecases/catalogBooking";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { Link, useSearchParams } from "react-router-dom";
import { ArrowUpRight, Package, Snowflake, X } from "lucide-react";
import Header from "../components/Header";
import Footer from "../components/Footer";
import { SIZE_GROUPS, TYPE_INFO, isFrozen, num, useStorageCatalog } from "../data/storageCatalog";

import "../styles/public-pricing.css";
import standardSmall from "../assets/pricing/standard-small.webp";
import standardMedium from "../assets/pricing/standard-medium.webp";
import standardLarge from "../assets/pricing/standard-large.webp";
import frozenSmall from "../assets/pricing/frozen-small.webp";
import frozenMedium from "../assets/pricing/frozen-medium.webp";
import frozenLarge from "../assets/pricing/frozen-large.webp";

const pricingPhotos = {
  "STD-S": standardSmall, "STD-M": standardMedium, "STD-L": standardLarge,
  "FRZ-S": frozenSmall, "FRZ-M": frozenMedium, "FRZ-L": frozenLarge,
};
function PricingPhoto({ type }) {
  const { lang } = useCustomerText();
  const src = pricingPhotos[type.code];
  return src ? <img className="pricing-photo" src={src} width="1448" height="1086" loading="lazy"
    alt={lang === "vi" ? `Minh hoạ ${isFrozen(type) ? "kho đông lạnh" : "kho thường"} ${num(type.areaM2)} m²` : `${num(type.areaM2)} m² ${isFrozen(type) ? "frozen" : "standard"} storage illustration`} />
    : <UnitTypeVisual area={type.areaM2} />;
}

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

const lower = (s) => String(s).normalize("NFC").replace(/²/g, "2").toLowerCase();
const fold = (s) => lower(s).normalize("NFD").replace(/[̀-ͯ]/g, "").replace(/đ/g, "d");

const detailCard = "rounded-[6px] border border-ds-hairline bg-white p-6 dark:border-zinc-800 dark:bg-zinc-900";

// "Xem chi tiết" popup: same overlay behaviour as the sign-in popup (backdrop, Esc, focus trap,
// page scroll locked) showing the unit type's facts and where it is free right now.
function StorageDetailModal({ typeOffers, onClose }) {
  const { tx, lang, money: localizedMoney } = useCustomerText();
  const dialogRef = useRef(null);
  const [closing, setClosing] = useState(false);
  const requestClose = useCallback(() => setClosing(true), []);
  useEffect(() => {
    if (!closing) return;
    const timer = setTimeout(onClose, window.matchMedia("(prefers-reduced-motion: reduce)").matches ? 0 : 180);
    return () => clearTimeout(timer);
  }, [closing, onClose]);
  const type = typeOffers[0]?.type;
  const info = TYPE_INFO[type?.code];
  const title = type ? `${tx(info?.vi || type.name)} · ${num(type.areaM2)} m²` : tx("Chi tiết kho");

  useEffect(() => {
    const overflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    const opener = document.activeElement;
    const onKey = (e) => {
      if (e.key === "Escape") { e.preventDefault(); requestClose(); return; }
      if (e.key !== "Tab" || !dialogRef.current) return;
      const items = dialogRef.current.querySelectorAll("button:not([disabled]), a[href]");
      if (!items.length) return;
      const first = items[0], last = items[items.length - 1];
      if (e.shiftKey && document.activeElement === first) { e.preventDefault(); last.focus(); }
      else if (!e.shiftKey && document.activeElement === last) { e.preventDefault(); first.focus(); }
    };
    document.addEventListener("keydown", onKey);
    dialogRef.current?.querySelector("button")?.focus();
    return () => {
      document.removeEventListener("keydown", onKey);
      document.body.style.overflow = overflow;
      opener?.focus?.();
    };
  }, [requestClose]);

  if (!type) return null;

  return createPortal(
    <div className={`pricing-detail-overlay${closing ? " is-closing" : ""}`}
      onMouseDown={(e) => { if (e.target === e.currentTarget) requestClose(); }} data-lenis-prevent>
      <div ref={dialogRef} role="dialog" aria-modal="true" aria-labelledby="storage-detail-title"
        className="public-font-trial gobox-pricing-dialog">
        <button type="button" onClick={requestClose} aria-label={tx("Đóng")}
          className={`pricing-close-icon absolute right-3 top-3 z-10 flex h-10 w-10 items-center justify-center rounded-[6px] text-ds-muted ${focusRing}`}>
          <X size={22} />
        </button>

        <section className={detailCard}>
          <div className="pricing-detail-summary">
            <div className="pricing-detail-photo"><PricingPhoto type={type} /></div>
            <div className="min-w-0 basis-[260px] flex-1">
              <span className={`pricing-type-badge ${isFrozen(type) ? "pricing-type-badge-frozen" : "pricing-type-badge-standard"}`}>
                {isFrozen(type) ? <Snowflake size={17} aria-hidden="true" /> : <Package size={17} aria-hidden="true" />}
                {isFrozen(type) ? tx("Kho đông lạnh") : tx("Kho thường")}
                {isFrozen(type) && <Snowflake className="pricing-badge-snow" size={11} aria-hidden="true" />}
              </span>
              <h2 id="storage-detail-title" className="mb-3 mt-2 font-display text-[34px] font-medium leading-[1.12] lg:text-[40px]">{title}</h2>
              <p className="mb-5 mt-0 text-[18px] leading-[1.6] text-[#44546F] dark:text-zinc-300">{tx(info?.fits || type.description)}</p>
              <dl className="pricing-specs m-0 grid grid-cols-2 gap-2.5">
                {[[tx("Dài × Rộng"), `${num(type.lengthM)} × ${num(type.widthM)} m`], [tx("Chiều cao"), `${num(type.heightM)} m`], [tx("Thể tích"), `${num(type.volumeM3)} m³`], [lang === "vi" ? "Số lượng còn trống" : "Available units", typeOffers.reduce((sum, offer) => sum + offer.availableCount, 0)]].map(([k, v]) => (
                  <div key={k} className="rounded-[6px] bg-ds-sunken p-2.5 dark:bg-zinc-800">
                    <dt className="text-[12px] text-ds-muted dark:text-zinc-400">{k}</dt>
                    <dd className="m-0 mt-0.5 font-bold">{v}</dd>
                  </div>
                ))}
              </dl>
              {type.maxWeightKg > 0 && <p className="mb-0 mt-3 text-[13px] text-ds-muted dark:text-zinc-400">{tx("Tải trọng tối đa:")} {num(type.maxWeightKg)} kg</p>}
            </div>
          </div>
        </section>

        <section aria-labelledby="storage-detail-where" className={detailCard}>
          <h3 id="storage-detail-where" className="m-0 mb-4 text-[21px] font-medium">{tx("Còn trống ở đâu?")}</h3>
          <ul className="m-0 list-none space-y-2.5 p-0">
            {typeOffers.map((o) => (
              <li key={o.facility.id} className="pricing-location-row">
                <span>
                  <span className="block font-semibold">{o.facility.name}</span>
                  <span className="text-[13px] text-ds-muted dark:text-zinc-400">{[o.facility.address, o.facility.city].filter(Boolean).join(", ")}{o.facility.openingTime ? ` · ${o.facility.openingTime.slice(0, 5)} – ${(o.facility.closingTime || "").slice(0, 5)}` : ""}</span>
                  <span className="pricing-location-rate">{o.fromRate != null ? <><strong>{localizedMoney(o.fromRate)}</strong> {tx("/tháng")}</> : tx("Chưa có giá")}</span>
                </span>
                <dl className="pricing-quantity"><div><dt>{lang === "vi" ? "Số lượng còn trống" : "Available units"}</dt><dd>{o.availableCount}</dd></div></dl>
                <Link className="pricing-primary pricing-location-cta"
                  to={`/locations?facilityId=${o.facility.id}`}>
                  {lang === "vi" ? "Xem cơ sở" : "View location"}<ArrowUpRight size={18} aria-hidden="true" />
                </Link>
              </li>
            ))}
          </ul>
        </section>

        <div className="flex flex-wrap justify-end gap-2.5">
          <button type="button" onClick={requestClose}
            className={`pricing-motion-button pricing-close-button ${focusRing}`}>
            {tx("Đóng")}
          </button>

        </div>
      </div>
    </div>,
    document.body
  );
}

export default function StorageCatalog() {
  const { tx, lang, money: localizedMoney } = useCustomerText();
  const { loading, error, facilities, offers, retry } = useStorageCatalog();

  const [size, setSize] = useState("all");
  const [ac, setAc] = useState("no");
  const [searchParams, setSearchParams] = useSearchParams();
  const fac = searchParams.get("facilityId") || "all";
  const setFac = value => setSearchParams(previous => {
    const next = new URLSearchParams(previous);
    if (value === "all") next.delete("facilityId"); else next.set("facilityId", value);
    return next;
  }, { replace: true });
  const onlyFree = searchParams.get("available") === "true";
  const setOnlyFree = (value) => setSearchParams(previous => {
    const next = new URLSearchParams(previous);
    if (value) next.set("available", "true"); else next.delete("available");
    return next;
  }, { replace: true });
  const [query, setQuery] = useState("");
  const [detailTypeId, setDetailTypeId] = useState(null);
  const closeDetail = useCallback(() => setDetailTypeId(null), []);

  // Free-text match on the unit type (both languages), its code, usage hint, size and facility.
  // Every typed word must appear. A query typed with Vietnamese accents is matched exactly
  // ("kho khô" finds only dry units), one typed without accents matches either way ("dong lanh" finds "đông lạnh").
  const matches = (o) => {
    const q = lower(query).trim();
    if (!q) return true;
    const info = TYPE_INFO[o.type.code];
    const raw = lower([info?.vi, info?.vi && tx(info.vi), o.type.name, o.type.code, info?.fits, info?.fits && tx(info.fits), o.type.description, o.facility.name, `${num(o.type.areaM2)} m2`].filter(Boolean).join(" "));
    const accented = fold(q) !== q;
    const text = accented ? raw : fold(raw);
    return q.split(/\s+/).every((w) => text.includes(w));
  };

  const list = useMemo(() => groupCatalogOffers(offers
    .filter((o) => (fac === "all" || String(o.facility.id) === fac) && (size === "all" || o.group === size) && (ac === "all" || isFrozen(o.type) === (ac === "yes")) && (!onlyFree || o.count > 0) && matches(o)))
    .sort((a, b) => (b.count > 0) - (a.count > 0) || (a.fromRate ?? Infinity) - (b.fromRate ?? Infinity) || a.type.areaM2 - b.type.areaM2),
  // eslint-disable-next-line react-hooks/exhaustive-deps
  [offers, fac, size, ac, onlyFree, query, lang]);

  const label = (vi, en) => lang === "vi" ? vi : en;
  const visibleOffers = offers.filter(o => fac === "all" || String(o.facility.id) === fac);
  const clearFilters = () => { setFac("all"); setSize("all"); setQuery(""); setOnlyFree(false); };

  return (
    <div className="public-font-trial gobox-pricing-page flex min-h-screen flex-col">
      <Header />
      <section className="pricing-intro">
        <h1>{label("Chọn chỗ cho đồ của bạn.", "Room for what you keep.")}</h1>
      </section>
      <main className="pricing-main">
        <div className="pricing-toolbar">
          <div className="pricing-modes" role="group" aria-label={tx("Loại bảo quản")}>
            {[["no", "Kho thường", "Standard storage"], ["yes", "Kho đông lạnh", "Frozen storage"]].map(([value, vi, en]) => (
              <button key={value} type="button" className={value === "yes" ? "pricing-frozen-mode" : undefined} aria-pressed={ac === value} onClick={() => setAc(value)}>
                <span>{label(vi, en)}</span>
                {value === "yes" && <Snowflake className="pricing-mode-icon" size={22} aria-hidden="true" />}
                {value === "yes" && ac === value && <span className="pricing-snow" aria-hidden="true">
                  {[0, 1, 2, 3].map(i => <Snowflake key={i} className={`pricing-snowflake pricing-snowflake-${i}`} size={12} />)}
                </span>}
              </button>
            ))}
          </div>
          <label className="pricing-facility">
            <span>{tx("Cơ sở")}</span>
            <select value={fac} onChange={e => setFac(e.target.value)}>
              <option value="all">{tx("Tất cả cơ sở")}</option>
              {facilities.map(f => <option key={f.id} value={String(f.id)}>{f.name}</option>)}
            </select>
          </label>
        </div>
        <div className="pricing-utilities">
          <details className="pricing-size-help">
            <summary>{label("Chưa biết chọn kích thước?", "Not sure which size?")}</summary>
            <div className="pricing-help-grid">
              {groupCatalogOffers(visibleOffers.filter(o => isFrozen(o.type) === (ac === "yes")))
                .sort((a,b) => a.type.areaM2 - b.type.areaM2).map(o => <button type="button" key={o.key} onClick={() => setDetailTypeId(o.type.id)}>
                  <strong>{num(o.type.areaM2)} m²</strong><span>{tx(TYPE_INFO[o.type.code]?.fits || o.type.description)}</span>
                  <small>{num(o.type.lengthM)} × {num(o.type.widthM)} × {num(o.type.heightM)} m · {num(o.type.volumeM3)} m³</small>
                </button>)}
            </div>
          </details>
          <details className="pricing-filters">
            <summary>{label("Bộ lọc", "Filters")}{(size !== "all" || query || onlyFree) ? " •" : ""}</summary>
            <div role="search" aria-label={tx("Lọc kho")} className="pricing-filter-fields">
              <label>{tx("Kích thước")}<select value={size} onChange={e => setSize(e.target.value)}>
                <option value="all">{tx("Tất cả kích thước")}</option>
                {SIZE_GROUPS.map(([value, name]) => <option key={value} value={value}>{tx(name)}</option>)}
              </select></label>
              <label>{tx("Tìm kiếm")}<input type="search" value={query} onChange={e => setQuery(e.target.value)} placeholder={tx("Tên kho, cơ sở, đồ cần gửi…")} /></label>
              <label className="pricing-available-filter"><input type="checkbox" checked={onlyFree} onChange={e => setOnlyFree(e.target.checked)} />{tx("Chỉ hiện kho còn trống")}</label>
              <button type="button" className="pricing-text-link" onClick={clearFilters}>{label("Xoá bộ lọc", "Clear filters")}</button>
            </div>
          </details>
        </div>
        {loading && <p role="status">{tx("Đang tải danh sách kho…")}</p>}
        {error && <p role="alert">{tx(error)} <button type="button" onClick={retry} className="pricing-text-link">{tx("Thử lại")}</button></p>}
        {!loading && !error && <>
          <p className="pricing-result-count" aria-live="polite">{list.length} {tx("lựa chọn")}</p>
          <ul className="pricing-grid">
            {list.map(o => <li key={o.key} className="pricing-card">
              <div className="pricing-card-image">
                <PricingPhoto type={o.type} />
                <span className="pricing-availability">{o.count > 0 ? label(`Còn ${o.count} ô`, `${o.count} available`) : tx(o.fromRate == null ? "Chưa có giá" : "Hết chỗ")}</span>
              </div>
              <div className="pricing-card-copy">
                <h2>{num(o.type.areaM2)} <span>m²</span></h2>
                <p className="pricing-fit">{tx(TYPE_INFO[o.type.code]?.fits || o.type.description)}</p>
                <p className="pricing-rate">{o.count > 0 ? <>
                  {fac === "all" && <span>{tx("Từ")} </span>}<strong>{localizedMoney(o.fromRate)}</strong><span>{tx("/tháng")}</span>
                </> : tx(o.fromRate == null ? "Chưa có giá" : "Tạm hết chỗ")}</p>
                <button type="button" className="pricing-motion-button pricing-capacity-link" onClick={() => setDetailTypeId(o.type.id)}>{label("Xem chi tiết", "More details")}<ArrowUpRight size={18} aria-hidden="true" /></button>
              </div>
            </li>)}
          </ul>
          {!list.length && <div className="pricing-empty"><p>{tx("Không có kho phù hợp bộ lọc. Hãy bỏ bớt điều kiện lọc.")}</p><button type="button" onClick={clearFilters} className="pricing-text-link">{label("Xoá bộ lọc", "Clear filters")}</button></div>}
          {list.length > 0 && <p className="pricing-cost-note">{label("Giá thuê theo tháng. Tiền cọc, phí và tổng thanh toán được hiển thị ở bước xác nhận đặt kho.", "Monthly rental rates. Deposit, fees and payment total are shown at booking review.")}</p>}
        </>}
      </main>
      {detailTypeId != null && <StorageDetailModal typeOffers={visibleOffers.filter(o => String(o.type.id) === String(detailTypeId))} onClose={closeDetail} />}
      <Footer />
    </div>
  );
}
