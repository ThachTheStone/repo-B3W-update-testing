import { useCustomerText } from "../hooks/useCustomerText";
import { groupCatalogOffers } from "../domain/usecases/catalogBooking";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { Link, useNavigate, useSearchParams } from "react-router-dom";
import { Search, X } from "lucide-react";
import Header from "../components/Header";
import Footer from "../components/Footer";
import { SIZE_GROUPS, TYPE_INFO, isFrozen, num, typeDims, useStorageCatalog } from "../data/storageCatalog";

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

function Chip({ on, onClick, children }) {
  return (
    <button type="button" aria-pressed={on} onClick={onClick}
      className={`h-11 rounded-[6px] px-4 text-[15px] transition ${focusRing} ${on ? "border border-ds-primary bg-ds-primary-soft font-bold text-ds-primary-active dark:bg-[#1C2B41] dark:text-[#85B8FF]" : "border border-ds-line hover:border-ds-primary dark:border-zinc-700"}`}>
      {children}
    </button>
  );
}

const lower = (s) => String(s).normalize("NFC").replace(/²/g, "2").toLowerCase();
const fold = (s) => lower(s).normalize("NFD").replace(/[̀-ͯ]/g, "").replace(/đ/g, "d");

const detailCard = "rounded-[6px] border border-ds-hairline bg-white p-6 dark:border-zinc-800 dark:bg-zinc-900";

// "Xem chi tiết" popup: same overlay behaviour as the sign-in popup (backdrop, Esc, focus trap,
// page scroll locked) showing the unit type's facts and where it is free right now.
function StorageDetailModal({ typeOffers, onClose }) {
  const { tx, lang, money: localizedMoney } = useCustomerText();
  const navigate = useNavigate();
  const dialogRef = useRef(null);
  const type = typeOffers[0]?.type;
  const info = TYPE_INFO[type?.code];
  const title = type ? `${tx(info?.vi || type.name)} · ${num(type.areaM2)} m²` : tx("Chi tiết kho");
  const best = typeOffers.filter((o) => o.count > 0).sort((a, b) => (a.fromRate ?? Infinity) - (b.fromRate ?? Infinity))[0];

  useEffect(() => {
    const overflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    const opener = document.activeElement;
    const onKey = (e) => {
      if (e.key === "Escape") { e.preventDefault(); onClose(); return; }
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
  }, [onClose]);

  if (!type) return null;

  return createPortal(
    <div className="fixed inset-0 z-[80] flex items-start justify-center overflow-y-auto bg-[rgba(9,30,66,0.54)] px-4 py-6 sm:items-center sm:py-10"
      onMouseDown={(e) => { if (e.target === e.currentTarget) onClose(); }} data-lenis-prevent>
      <div ref={dialogRef} role="dialog" aria-modal="true" aria-labelledby="storage-detail-title"
        className="relative w-full max-w-[1120px] space-y-5 rounded-[8px] bg-ds-sunken p-4 text-ds-ink shadow-[0_8px_24px_rgba(9,30,66,0.3)] dark:bg-zinc-950 dark:text-zinc-100 sm:p-6">
        <button type="button" onClick={onClose} aria-label={tx("Đóng")}
          className={`absolute right-3 top-3 z-10 flex h-10 w-10 items-center justify-center rounded-[6px] text-ds-muted hover:bg-white hover:text-ds-ink dark:hover:bg-zinc-800 ${focusRing}`}>
          <X size={22} />
        </button>

        <section className={detailCard}>
          <div className="flex flex-wrap items-center gap-6">
            <UnitTypeVisual area={type.areaM2} className="h-[240px] min-w-[240px] flex-1" />
            <div className="min-w-[260px] flex-1">
              <p className="m-0 text-[12px] font-medium uppercase text-ds-primary-active dark:text-[#85B8FF]">{isFrozen(type) ? tx("Kho đông lạnh") : tx("Kho thường")}</p>
              <h2 id="storage-detail-title" className="mb-3 mt-2 font-display text-[34px] font-medium leading-[1.12] lg:text-[40px]">{title}</h2>
              <p className="mb-5 mt-0 text-[18px] leading-[1.6] text-[#44546F] dark:text-zinc-300">{tx(info?.fits || type.description)}{tx(". Ra vào bằng mã PIN cá nhân.")}</p>
              <dl className="m-0 grid grid-cols-3 gap-2.5">
                {[[tx("Dài × Rộng"), `${num(type.lengthM)} × ${num(type.widthM)} m`], [tx("Chiều cao"), `${num(type.heightM)} m`], [tx("Thể tích"), `${num(type.volumeM3)} m³`]].map(([k, v]) => (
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
              <li key={o.facility.id} className="flex flex-wrap items-center justify-between gap-3 rounded-[6px] border border-ds-hairline px-4 py-3 dark:border-zinc-800">
                <span>
                  <span className="block font-semibold">{o.facility.name}</span>
                  <span className="text-[13px] text-ds-muted dark:text-zinc-400">{[o.facility.address, o.facility.city].filter(Boolean).join(", ")}{o.facility.openingTime ? ` · ${o.facility.openingTime.slice(0, 5)} – ${(o.facility.closingTime || "").slice(0, 5)}` : ""}</span>
                </span>
                <span className={`text-[14px] font-semibold ${o.count ? "text-ds-primary-active dark:text-[#85B8FF]" : "text-[#626F86]"}`}>
                  {o.count ? (lang === "en" ? `${o.count} available · from ${localizedMoney(o.fromRate)}/month` : `Còn ${o.count} ô · từ ${localizedMoney(o.fromRate)}/tháng`) : tx(o.fromRate == null ? "Chưa có giá" : "Hết chỗ")}
                </span>
              </li>
            ))}
          </ul>
        </section>

        <div className="flex flex-wrap justify-end gap-2.5">
          <button type="button" onClick={onClose}
            className={`flex h-12 items-center justify-center rounded-[6px] border border-ds-line bg-white px-6 text-[16px] font-medium dark:border-zinc-700 dark:bg-zinc-900 ${focusRing}`}>
            {tx("Đóng")}
          </button>
          <button type="button" disabled={!best}
            onClick={() => navigate(`/customer/booking?step=details&facilityId=${best.facility.id}&unitTypeId=${type.id}`)}
            className={`flex h-12 items-center justify-center rounded-[6px] bg-ds-primary px-6 text-[16px] font-medium text-white hover:bg-ds-primary-hover disabled:cursor-not-allowed disabled:opacity-50 ${focusRing}`}>
            {best ? tx("Đặt kho này") : tx("Chưa thể đặt kho")}
          </button>
        </div>
      </div>
    </div>,
    document.body
  );
}

const legendClass ="mb-2 text-[13px] font-semibold text-ds-muted dark:text-zinc-400";

export default function StorageCatalog() {
  const { tx, lang, money: localizedMoney } = useCustomerText();
  const { loading, error, facilities, offers, retry } = useStorageCatalog();
  const [fac, setFac] = useState("all");
  const [size, setSize] = useState("all");
  const [ac, setAc] = useState("all");
  const [searchParams, setSearchParams] = useSearchParams();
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
          className="flex flex-wrap items-end gap-x-7 gap-y-4 rounded-[6px] border border-ds-hairline bg-white px-5 py-4 shadow-[0_8px_16px_rgba(9,30,66,0.15)] dark:border-zinc-800 dark:bg-zinc-900">
          <label className="flex flex-col text-[13px] font-semibold text-ds-muted dark:text-zinc-400">
            <span className="mb-2">{tx("Cơ sở")}</span>
            <select value={fac} onChange={(e) => setFac(e.target.value)} className={`h-11 w-[240px] max-w-full rounded-[6px] border border-ds-line bg-white px-3 text-[15px] font-normal text-ds-ink dark:border-zinc-700 dark:bg-zinc-900 dark:text-zinc-100 ${focusRing}`}>
              <option value="all">{tx("Tất cả cơ sở")}</option>
              {facilities.map((f) => <option key={f.id} value={String(f.id)}>{f.name}</option>)}
            </select>
          </label>
          <label className="flex flex-col text-[13px] font-semibold text-ds-muted dark:text-zinc-400">
            <span className="mb-2">{tx("Kích thước")}</span>
            <select value={size} onChange={(e) => setSize(e.target.value)} className={`h-11 w-[240px] max-w-full rounded-[6px] border border-ds-line bg-white px-3 text-[15px] font-normal text-ds-ink dark:border-zinc-700 dark:bg-zinc-900 dark:text-zinc-100 ${focusRing}`}>
              <option value="all">{tx("Tất cả kích thước")}</option>
              {SIZE_GROUPS.map(([g, label]) => <option key={g} value={g}>{tx(label)}</option>)}
            </select>
          </label>
          <fieldset className="m-0 border-0 p-0">
            <legend className={legendClass}>{tx("Loại bảo quản")}</legend>
            <div className="flex flex-wrap gap-2">
              <Chip on={ac === "all"} onClick={() => setAc("all")}>{tx("Tất cả")}</Chip>
              <Chip on={ac === "yes"} onClick={() => setAc("yes")}>{tx("Kho đông lạnh")}</Chip>
              <Chip on={ac === "no"} onClick={() => setAc("no")}>{tx("Kho thường")}</Chip>
            </div>
          </fieldset>
          <label className="flex h-11 cursor-pointer items-center gap-2.5 text-[14px] font-semibold">
            <input type="checkbox" checked={onlyFree} onChange={(e) => setOnlyFree(e.target.checked)} className="h-[18px] w-[18px] accent-ds-primary" />
            {tx("Chỉ hiện kho còn trống")}
          </label>
          <label className="flex min-w-[220px] flex-1 flex-col text-[13px] font-semibold text-ds-muted dark:text-zinc-400">
            <span className="mb-2">{tx("Tìm kiếm")}</span>
            <span className="relative">
              <Search size={18} aria-hidden="true" className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-ds-muted" />
              <input type="search" value={query} onChange={(e) => setQuery(e.target.value)} placeholder={tx("Tên kho, cơ sở, đồ cần gửi…")}
                className={`h-11 w-full rounded-[6px] border border-ds-line bg-white pl-10 pr-3 text-[15px] font-normal text-ds-ink placeholder:text-ds-muted dark:border-zinc-700 dark:bg-zinc-900 dark:text-zinc-100 ${focusRing}`} />
            </span>
          </label>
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
                        {free ? (lang === "en" ? `${o.count} available` : `Còn ${o.count} ô`) : tx(o.fromRate == null ? "Chưa có giá" : "Hết chỗ")}
                      </span>
                    </div>
                    <h2 className="mb-1 mt-4 text-[21px] font-medium leading-snug">{tx(TYPE_INFO[o.type.code]?.vi || o.type.name)} · {num(o.type.areaM2)} m²</h2>
                    <p className="m-0 text-[14px] text-ds-muted dark:text-zinc-400">{o.facilities.length === 1 ? o.facility.name : `${o.facilities.length} ${lang === "en" ? "locations" : "cơ sở"}`} · {typeDims(o.type)}</p>
                    <p className="mb-0 mt-2.5 flex-1 text-[16px] leading-relaxed text-[#44546F] dark:text-zinc-300">{tx(TYPE_INFO[o.type.code]?.fits || o.type.description)}</p>
                    <p className="mb-0 mt-3 text-[14px]">
                      {free ? <>{tx("Từ")} <strong className="font-display text-[20px] text-ds-primary-active dark:text-[#85B8FF]">{localizedMoney(o.fromRate)}</strong>{tx("/tháng")}</> : <span className="text-ds-muted">{tx(o.fromRate == null ? "Chưa có giá" : "Tạm hết chỗ")}</span>}
                    </p>
                    <div className="mt-3.5 flex gap-2">
                      <button type="button" onClick={() => setDetailTypeId(o.type.id)}
                        className={`flex h-12 flex-1 items-center justify-center rounded-[6px] border border-ds-primary text-[16px] font-medium text-ds-primary-active hover:bg-ds-primary-soft dark:text-[#85B8FF] ${focusRing}`}>
                        {tx("Xem chi tiết")}
                      </button>
                      {free ? (
                        <Link to={`/customer/booking?step=details&facilityId=${o.facility.id}&unitTypeId=${o.type.id}`}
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
      {detailTypeId != null && (
        <StorageDetailModal typeOffers={offers.filter((o) => String(o.type.id) === String(detailTypeId))} onClose={closeDetail} />
      )}
      <Footer />
    </div>
  );
}
