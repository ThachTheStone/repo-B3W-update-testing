import { useCallback, useId, useMemo, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { Link, useNavigate, useSearchParams } from "react-router-dom";
import { ArrowRight, ArrowUpRight, Funnel, Package, Snowflake, X } from "lucide-react";
import { useCustomerText } from "../hooks/useCustomerText";
import { useAuth } from "../hooks/useAuth";
import { useModalDialog } from "../hooks/useModalDialog";
import { groupCatalogOffers } from "../domain/usecases/catalogBooking";
import {
  DEFAULT_PRICING_FILTERS,
  PRICING_DURATION_OPTIONS,
  buildBookingSelectionPath,
  countActivePricingFilters,
  addressSearchKey,
  cityTag,
  facilityAddressLabel,
  formatIsoDateDisplay,
  getAppliedFilterTags,
  hasCompleteRentalPeriod,
  isValidIsoDateString,
  parsePricingFiltersFromParams,
  writePricingFiltersToParams,
} from "../domain/usecases/pricingBookingFlow";
import { CUSTOMER_ROLES, hasAnyRole } from "../constants/roles";
import { appUrl, portals } from "../config/portals";
import { toLocalIsoDate, todayInTimeZone } from "../constants/sepayConfig";
import Header from "../components/Header";
import Footer from "../components/Footer";
import { TYPE_INFO, isFrozen, num, useStorageCatalog } from "../data/storageCatalog";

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
  return src ? (
    <img
      className="pricing-photo"
      src={src}
      width="1448"
      height="1086"
      loading="lazy"
      alt={
        lang === "vi"
          ? `Minh họa ${isFrozen(type) ? "kho đông lạnh" : "kho thường"} ${num(type.areaM2)} m²`
          : `${num(type.areaM2)} m² ${isFrozen(type) ? "frozen" : "standard"} storage illustration`
      }
    />
  ) : (
    <UnitTypeVisual area={type.areaM2} />
  );
}

export function UnitTypeVisual({ area, className = "h-[150px]" }) {
  return (
    <div className={`relative flex items-center justify-center rounded-[6px] bg-ds-list dark:bg-zinc-800 ${className}`}>
      <svg width="120" height="100" viewBox="0 0 120 100" fill="none" aria-hidden="true">
        <path d="M60 8l46 22v42L60 94 14 72V30z" fill="#DEEBFF" stroke="#0065FF" strokeWidth="2" />
        <path d="M60 52l46-22M60 52v42M60 52L14 30" stroke="#0065FF" strokeWidth="2" />
        <path d="M34 40v34l20 10V50z" fill="#FFFFFF" stroke="#0065FF" strokeWidth="1.5" />
      </svg>
      {area != null && (
        <span className="absolute left-2.5 top-2.5 rounded-[4px] bg-ds-navy px-2 py-1 text-[12px] font-semibold text-white">
          {num(area)} m²
        </span>
      )}
    </div>
  );
}

function sizeHeadingName(type, lang) {
  const info = TYPE_INFO[type?.code];
  if (lang === "en") return info?.shortEn || type?.name || "Storage";
  return info?.shortVi || info?.vi || type?.name || "Ô kho";
}

function availabilityBadgeText(count, fromRate, completePeriod, lang) {
  const isVi = lang === "vi";
  if (fromRate == null) return isVi ? "Chưa có giá" : "Pricing unavailable";
  if (count <= 0) {
    return completePeriod
      ? (isVi ? "Hết chỗ cho lịch đã chọn" : "Full for selected dates")
      : (isVi ? "Tạm hết chỗ" : "Currently full");
  }
  return completePeriod
    ? (isVi ? `Còn ${count} ô cho lịch đã chọn` : `${count} available for selected dates`)
    : (isVi ? `Hiện còn ${count} ô` : `${count} currently available`);
}

function StorageDetailDialog({
  typeOffers,
  appliedFilters,
  focusLocations = false,
  roleNotice,
  onBookFacility,
  onClose,
}) {
  const { tx, lang, money: localizedMoney } = useCustomerText();
  const isVi = lang === "vi";
  const dialogRef = useRef(null);
  const titleId = useId();
  const locationsHeadingId = useId();
  useModalDialog(dialogRef);

  const type = typeOffers[0]?.type;
  if (!type) return null;

  const info = TYPE_INFO[type.code];
  const title = `${sizeHeadingName(type, lang)} · ${num(type.areaM2)} m²`;
  const completePeriod = hasCompleteRentalPeriod(appliedFilters);
  const totalAvailable = typeOffers.reduce((sum, offer) => sum + offer.count, 0);
  const anyBookable = totalAvailable > 0;

  const periodSummary = completePeriod
    ? (isVi
      ? `Kiểm tra chỗ trống từ ${formatIsoDateDisplay(appliedFilters.startDate, lang)} trong ${appliedFilters.durationMonths} tháng.`
      : `Availability checked from ${formatIsoDateDisplay(appliedFilters.startDate, lang)} for ${appliedFilters.durationMonths} month(s).`)
    : (isVi
      ? "Số ô còn trống phản ánh tình trạng hiện tại. Khả dụng chính xác sẽ được kiểm tra theo ngày và thời hạn thuê của bạn."
      : "Counts reflect current availability. Exact availability is verified for your rental dates and term.");

  const handleBackdropClick = (event) => {
    if (event.target !== dialogRef.current || event.detail === 0) return;
    const rect = dialogRef.current.getBoundingClientRect();
    const outside =
      event.clientX < rect.left ||
      event.clientX > rect.right ||
      event.clientY < rect.top ||
      event.clientY > rect.bottom;
    if (outside) onClose();
  };

  return createPortal(
    <dialog
      ref={dialogRef}
      className="public-font-trial gobox-pricing-dialog"
      data-lenis-prevent
      aria-labelledby={titleId}
      onClick={handleBackdropClick}
      onCancel={(event) => {
        event.preventDefault();
        onClose();
      }}
    >
      <div className="pricing-dialog-top">
        <span className={`pricing-type-badge ${isFrozen(type) ? "pricing-type-badge-frozen" : "pricing-type-badge-standard"}`}>
          {isFrozen(type) ? <Snowflake size={15} aria-hidden="true" /> : <Package size={15} aria-hidden="true" />}
          {isFrozen(type) ? tx("Kho đông lạnh") : tx("Kho thường")}
        </span>
        <button
          type="button"
          autoFocus={!focusLocations}
          onClick={onClose}
          aria-label={isVi ? "Đóng" : "Close"}
          className="pricing-close-icon"
        >
          <X size={20} aria-hidden="true" />
        </button>
      </div>

      <section className="pricing-dialog-section">
        <div className="pricing-detail-summary">
          <div className="pricing-detail-photo">
            <PricingPhoto type={type} />
          </div>
          <div className="pricing-detail-info">
            <h2 id={titleId}>{title}</h2>
            <p className="pricing-detail-fit">{tx(info?.fits || type.description)}</p>
            <dl className="pricing-specs">
              <div>
                <dt>{tx("Dài × Rộng")}</dt>
                <dd>{num(type.lengthM)} × {num(type.widthM)} m</dd>
              </div>
              <div>
                <dt>{tx("Chiều cao")}</dt>
                <dd>{num(type.heightM)} m</dd>
              </div>
              <div>
                <dt>{tx("Thể tích")}</dt>
                <dd>{num(type.volumeM3)} m³</dd>
              </div>
              <div>
                <dt>{completePeriod ? (isVi ? "Còn trống theo lịch" : "Available for dates") : (isVi ? "Hiện còn trống" : "Currently available")}</dt>
                <dd>{totalAvailable}</dd>
              </div>
            </dl>
            {type.maxWeightKg > 0 && (
              <p className="pricing-detail-weight">
                {tx("Tải trọng tối đa:")} {num(type.maxWeightKg)} kg
              </p>
            )}
          </div>
        </div>
      </section>

      <section aria-labelledby={locationsHeadingId} className="pricing-dialog-section">
        <div className="pricing-locations-head">
          <h3 id={locationsHeadingId}>
            {focusLocations
              ? (isVi ? "Chọn cơ sở để đặt kho" : "Choose a facility to book")
              : (isVi ? "Cơ sở có lựa chọn này" : "Available facilities")}
          </h3>
          <p className="pricing-period-note">{periodSummary}</p>
        </div>

        {roleNotice && (
          <div role="alert" className="pricing-inline-alert">
            {roleNotice}
          </div>
        )}

        {!anyBookable && (
          <div role="status" className="pricing-inline-notice">
            {completePeriod
              ? (isVi
                ? "Loại kho này hiện hết chỗ cho khoảng thời gian bạn chọn. Hãy đóng popup để đổi ngày thuê, thời hạn hoặc chọn kích thước khác."
                : "This unit type is full for your selected dates. Close this dialog to adjust dates, term, or choose another size.")
              : (isVi
                ? "Loại kho này tạm hết chỗ tại các cơ sở đang xem. Vui lòng chọn cơ sở hoặc kích thước khác."
                : "This unit type is currently full at the displayed facilities. Please choose another location or size.")}
          </div>
        )}

        <ul className="pricing-location-list">
          {typeOffers.map((offer, index) => {
            const bookable = offer.count > 0 && offer.fromRate != null;
            return (
              <li key={offer.facility.id} className="pricing-location-row">
                <div className="pricing-location-meta">
                  <strong className="pricing-location-name">{offer.facility.name} {offer.facility.city && <small className="pricing-city-tag">{cityTag(offer.facility.city)}</small>}</strong>
                  <span className="pricing-location-address">
                    {[offer.facility.address, offer.facility.city].filter(Boolean).join(", ")}
                    {offer.facility.openingTime
                      ? ` · ${offer.facility.openingTime.slice(0, 5)} - ${(offer.facility.closingTime || "").slice(0, 5)}`
                      : ""}
                  </span>
                  <div className="pricing-location-pricing">
                    <span className="pricing-location-rate">
                      {offer.fromRate != null ? (
                        <>
                          <strong>{localizedMoney(offer.fromRate)}</strong>
                          <span>{tx("/tháng")}</span>
                        </>
                      ) : (
                        tx("Chưa có giá")
                      )}
                    </span>
                    <span className={`pricing-location-stock ${bookable ? "is-free" : "is-full"}`}>
                      {availabilityBadgeText(offer.count, offer.fromRate, completePeriod, lang)}
                    </span>
                  </div>
                </div>

                <div className="pricing-location-actions">
                  <button
                    type="button"
                    autoFocus={focusLocations && index === 0 && bookable}
                    disabled={!bookable}
                    onClick={() => onBookFacility(offer.facility.id, type.id)}
                    className="pricing-primary pricing-rent-here"
                  >
                    {bookable ? (isVi ? "Thuê tại đây" : "Rent here") : (isVi ? "Hết chỗ" : "Full")}
                    {bookable && <ArrowRight size={16} aria-hidden="true" />}
                  </button>
                  <Link
                    className="pricing-secondary-link"
                    to={`/locations?facilityId=${offer.facility.id}`}
                    onClick={onClose}
                  >
                    {isVi ? "Xem cơ sở" : "View location"}
                    <ArrowUpRight size={15} aria-hidden="true" />
                  </Link>
                </div>
              </li>
            );
          })}
        </ul>
      </section>

      <div className="pricing-dialog-footer">
        <button type="button" onClick={onClose} className="pricing-close-button">
          {isVi ? "Đóng" : "Close"}
        </button>
      </div>
    </dialog>,
    document.body
  );
}

export default function StorageCatalog() {
  const { tx, lang, money: localizedMoney } = useCustomerText();
  const isVi = lang === "vi";
  const { user } = useAuth();
  const navigate = useNavigate();
  const [searchParams, setSearchParams] = useSearchParams();

  const { filters: appliedFilters, mode: storageMode } = useMemo(
    () => parsePricingFiltersFromParams(searchParams),
    [searchParams]
  );

  const [filterOpen, setFilterOpen] = useState(false);
  const [addressQuery, setAddressQuery] = useState("");
  const [draftFilters, setDraftFilters] = useState(appliedFilters);
  const [filterValidationError, setFilterValidationError] = useState("");
  const [detailState, setDetailState] = useState(null); // { typeId, focusLocations }
  const [roleNotice, setRoleNotice] = useState("");
  const filterPanelId = useId();
  const fieldPrefix = useId();

  const {
    loading,
    availabilityLoading,
    error,
    availabilityError,
    facilities,
    offers,
    retry,
    retryAvailability,
  } = useStorageCatalog({
    facilityId: appliedFilters.facilityId,
    startDate: appliedFilters.startDate,
    durationMonths: appliedFilters.durationMonths,
  });

  const matchingFacilities = facilities.filter(f =>
    addressSearchKey([facilityAddressLabel(f), f.city].join(" ")).includes(addressSearchKey(addressQuery))
  );

  const minDateIso = useMemo(() => {
    const selectedFacility = facilities.find((f) => String(f.id) === String(draftFilters.facilityId));
    return toLocalIsoDate(todayInTimeZone(selectedFacility?.timezone || selectedFacility?.timeZone));
  }, [facilities, draftFilters.facilityId]);

  const commitFilters = useCallback(
    (nextFilters, nextMode = storageMode) => {
      setSearchParams(
        (prev) => writePricingFiltersToParams(prev, nextFilters, nextMode),
        { replace: true }
      );
    },
    [setSearchParams, storageMode]
  );

  const toggleFilterPanel = () => {
    setAddressQuery("");
    setFilterValidationError("");
    if (!filterOpen) {
      setDraftFilters(appliedFilters);
      setFilterOpen(true);
    } else {
      // Closing without clicking Apply keeps appliedFilters untouched
      setDraftFilters(appliedFilters);
      setFilterOpen(false);
    }
  };

  const handleApplyFilters = (event) => {
    event.preventDefault();
    setFilterValidationError("");
    if (draftFilters.startDate) {
      if (!isValidIsoDateString(draftFilters.startDate) || draftFilters.startDate < minDateIso) {
        setFilterValidationError(
          isVi
            ? "Ngày bắt đầu thuê phải từ hôm nay trở đi."
            : "Start date must be today or later."
        );
        return;
      }
    }
    if (addressQuery.trim() && draftFilters.facilityId === "all" && matchingFacilities.length !== 1) {
      setFilterValidationError(isVi ? "Chọn một địa chỉ kho hoặc xóa từ khóa để xem tất cả." : "Select an address or clear the search to see all locations.");
      return;
    }
    const facilityId = addressQuery.trim() && draftFilters.facilityId === "all" ? String(matchingFacilities[0].id) : draftFilters.facilityId;
    commitFilters({ ...draftFilters, facilityId }, storageMode);
    setFilterOpen(false);
  };

  const handleResetDraftFilters = () => {
    commitFilters(appliedFilters, "all");
    setAddressQuery("");
    setFilterValidationError("");
    setDraftFilters({ ...DEFAULT_PRICING_FILTERS });
  };

  const handleRemoveAppliedTag = (removePatch) => {
    const next = { ...appliedFilters, ...removePatch };
    setDraftFilters(next);
    setFilterValidationError("");
    commitFilters(next, storageMode);
  };

  const handleClearAllAppliedFilters = () => {
    setDraftFilters({ ...DEFAULT_PRICING_FILTERS });
    setFilterValidationError("");
    commitFilters({ ...DEFAULT_PRICING_FILTERS }, "all");
    setFilterOpen(false);
  };



  const closeDetail = useCallback(() => {
    setDetailState(null);
    setRoleNotice("");
  }, []);

  // Unified booking start handler shared by card "Đặt kho ngay" and popup "Thuê tại đây".
  const startBookingSelection = useCallback(
    (facilityId, unitTypeId) => {
      setRoleNotice("");
      const target = buildBookingSelectionPath({
        facilityId,
        unitTypeId,
        startDate: appliedFilters.startDate,
        durationMonths: appliedFilters.durationMonths,
        step: "details",
      });
      if (!target) return;

      const isCustomer = Boolean(user) && hasAnyRole(user.roles || [], CUSTOMER_ROLES);
      if (user && !isCustomer) {
        setRoleNotice(
          isVi
            ? "Tài khoản nhân viên hoặc quản trị không thể đặt kho trực tiếp. Vui lòng đăng nhập bằng tài khoản Khách hàng."
            : "Staff or management accounts cannot create customer bookings. Please sign in with a Customer account."
        );
        return;
      }

      if (isCustomer) {
        setDetailState(null);
        navigate(target);
        return;
      }

      // Unified app-host entry: if already signed in on app origin, lands directly on the booking form;
      // otherwise RequireAuth routes to the single /login page with `?next=...` preserved.
      setDetailState(null);
      if (window.location.origin === portals.app) {
        navigate(target);
      } else {
        window.location.assign(appUrl(target));
      }
    },
    [appliedFilters.startDate, appliedFilters.durationMonths, isVi, navigate, user]
  );

  const selectedSingleFacility = useMemo(() => {
    if (appliedFilters.facilityId === "all") return null;
    return facilities.find((f) => String(f.id) === String(appliedFilters.facilityId)) || null;
  }, [appliedFilters.facilityId, facilities]);

  const modeOffers = useMemo(
    () => storageMode === "all" ? offers : offers.filter((o) => isFrozen(o.type) === (storageMode === "frozen")),
    [offers, storageMode]
  );

  const cards = useMemo(() => {
    const filtered = appliedFilters.onlyAvailable ? modeOffers.filter((o) => o.count > 0) : modeOffers;
    return groupCatalogOffers(filtered).sort((a, b) => a.type.areaM2 - b.type.areaM2);
  }, [modeOffers, appliedFilters.onlyAvailable]);

  const activeFilterCount = countActivePricingFilters(appliedFilters) + Number(storageMode !== "all");
  const appliedTags = useMemo(
    () => [
      ...(storageMode === "all" ? [] : [{ key: "mode", label: storageMode === "frozen" ? (isVi ? "Kho đông lạnh" : "Frozen storage") : (isVi ? "Kho thường" : "Standard storage") }]),
      ...getAppliedFilterTags(appliedFilters, facilities, lang),
    ],
    [appliedFilters, facilities, lang, storageMode, isVi]
  );
  const completePeriod = hasCompleteRentalPeriod(appliedFilters);
  const hasPartialPeriod =
    !completePeriod && Boolean(appliedFilters.startDate || appliedFilters.durationMonths);

  const detailOffers = useMemo(() => {
    if (!detailState) return [];
    return offers.filter((o) => String(o.type.id) === String(detailState.typeId));
  }, [detailState, offers]);

  const handleCardBookClick = (card) => {
    if (card.count <= 0 || card.fromRate == null) return;
    if (selectedSingleFacility) {
      const exactOffer = modeOffers.find(
        (o) => String(o.facility.id) === String(selectedSingleFacility.id) && String(o.type.id) === String(card.type.id)
      );
      if (exactOffer && exactOffer.count > 0 && exactOffer.fromRate != null) {
        startBookingSelection(exactOffer.facility.id, exactOffer.type.id);
        return;
      }
    }
    // Viewing "Tất cả cơ sở": open popup so the customer explicitly selects a facility.
    setRoleNotice("");
    setDetailState({ typeId: card.type.id, focusLocations: true });
  };

  return (
    <div className="public-font-trial gobox-pricing-page flex min-h-screen flex-col">
      <Header />
      <main className="pricing-main" aria-label={isVi ? "Bảng giá và chọn kho" : "Storage pricing"}>
        <h1 className="sr-only">{isVi ? "Bảng giá và chọn kho GoBox" : "GoBox storage pricing"}</h1>

        <div className="pricing-toolbar">
          <button
            type="button"
            className={`pricing-filter-toggle${filterOpen ? " is-open" : ""}${activeFilterCount > 0 ? " has-active" : ""}`}
            aria-expanded={filterOpen}
            aria-controls={filterPanelId}
            onClick={toggleFilterPanel}
          >
            <Funnel size={17} aria-hidden="true" />
            <span>{isVi ? "Bộ lọc" : "Filters"}</span>
            {activeFilterCount > 0 && (
              <span className="pricing-filter-badge" aria-label={isVi ? `${activeFilterCount} điều kiện đang áp dụng` : `${activeFilterCount} active filters`}>
                {activeFilterCount}
              </span>
            )}
          </button>
        </div>

        {filterOpen && (
          <section
            id={filterPanelId}
            aria-label={isVi ? "Bảng bộ lọc kho" : "Storage filter panel"}
            className="pricing-filter-drawer"
            onKeyDown={(e) => {
              if (e.key === "Escape") {
                e.preventDefault();
                setDraftFilters(appliedFilters);
                setFilterValidationError("");
                setFilterOpen(false);
              }
            }}
          >
            <form onSubmit={handleApplyFilters} className="pricing-filter-form" noValidate>
              <div className="pricing-modes" role="group" aria-label={tx("Loại bảo quản")}>
                {[
                  ["all", "Tất cả", "All"],
                  ["standard", "Kho thường", "Standard storage"],
                  ["frozen", "Kho đông lạnh", "Frozen storage"],
                ].map(([value, vi, en]) => (
                  <button
                    key={value}
                    type="button"
                    className={value === "frozen" ? "pricing-frozen-mode" : undefined}
                    aria-pressed={storageMode === value}
                    onClick={() => commitFilters(appliedFilters, value)}
                  >
                    <span>{isVi ? vi : en}</span>
                    {value === "frozen" && <Snowflake className="pricing-mode-icon" size={20} aria-hidden="true" />}
                    {value === "frozen" && storageMode === value && (
                      <span className="pricing-snow" aria-hidden="true">
                        {[0, 1, 2, 3].map((i) => (
                          <Snowflake key={i} className={`pricing-snowflake pricing-snowflake-${i}`} size={11} />
                        ))}
                      </span>
                    )}
                  </button>
                ))}
              </div>
              <div className="pricing-filter-grid">
                <div className="pricing-filter-field">
                  <label htmlFor={`${fieldPrefix}-address`}>{isVi ? "Địa chỉ kho" : "Storage address"}</label>
                  <input id={`${fieldPrefix}-address`} type="search" value={addressQuery}
                    placeholder={isVi ? "Tìm theo thành phố, tên đường…" : "Search by city or street…"}
                    onChange={e => {
                      setAddressQuery(e.target.value);
                      setDraftFilters(prev => ({ ...prev, facilityId: "all" }));
                      setFilterValidationError("");
                    }} />
                  <select
                    id={`${fieldPrefix}-facility`} aria-label={isVi ? "Chọn địa chỉ kho" : "Select storage address"}
                    value={draftFilters.facilityId}
                    onChange={(e) => setDraftFilters((prev) => ({ ...prev, facilityId: e.target.value }))}
                  >
                    <option value="all">{addressQuery.trim() ? (isVi ? "Chọn địa chỉ phù hợp" : "Select matching address") : (isVi ? "Tất cả địa chỉ" : "All addresses")}</option>
                    {matchingFacilities.map((f) => (
                      <option key={f.id} value={String(f.id)}>
                        {facilityAddressLabel(f)}
                      </option>
                    ))}
                  </select>
                </div>

                <div className="pricing-filter-field">
                  <label htmlFor={`${fieldPrefix}-start-date`}>
                    {isVi ? "Ngày bắt đầu thuê" : "Rental start date"}
                  </label>
                  <input
                    id={`${fieldPrefix}-start-date`}
                    type="date"
                    min={minDateIso}
                    value={draftFilters.startDate}
                    onChange={(e) => {
                      setFilterValidationError("");
                      setDraftFilters((prev) => ({ ...prev, startDate: e.target.value }));
                    }}
                  />
                </div>

                <div className="pricing-filter-field">
                  <label htmlFor={`${fieldPrefix}-duration`}>
                    {isVi ? "Thời hạn thuê" : "Rental term"}
                  </label>
                  <select
                    id={`${fieldPrefix}-duration`}
                    value={draftFilters.durationMonths}
                    onChange={(e) => setDraftFilters((prev) => ({ ...prev, durationMonths: e.target.value }))}
                  >
                    <option value="">{isVi ? "Chưa chọn thời hạn" : "Any term"}</option>
                    {PRICING_DURATION_OPTIONS.map((opt) => (
                      <option key={opt.months} value={String(opt.months)}>
                        {isVi ? opt.vi : opt.en}
                      </option>
                    ))}
                  </select>
                </div>

                <div className="pricing-filter-check-wrap">
                  <label htmlFor={`${fieldPrefix}-only-free`} className="pricing-available-filter">
                    <input
                      id={`${fieldPrefix}-only-free`}
                      type="checkbox"
                      checked={draftFilters.onlyAvailable}
                      onChange={(e) => setDraftFilters((prev) => ({ ...prev, onlyAvailable: e.target.checked }))}
                    />
                    <span>{tx("Chỉ hiện kho còn trống")}</span>
                  </label>
                </div>
              </div>

              {filterValidationError && (
                <p role="alert" className="pricing-filter-error">
                  {filterValidationError}
                </p>
              )}

              <div className="pricing-filter-actions">
                <button type="button" className="pricing-btn-secondary" onClick={handleResetDraftFilters}>
                  {isVi ? "Đặt lại" : "Reset"}
                </button>
                <button type="submit" className="pricing-primary pricing-btn-apply">
                  {isVi ? "Áp dụng" : "Apply"}
                </button>
              </div>
            </form>
          </section>
        )}

        {appliedTags.length > 0 && (
          <div className="pricing-active-tags" aria-label={isVi ? "Điều kiện đang áp dụng" : "Active filters"}>
            {appliedTags.map((tag) => (
              <span key={tag.key} className="pricing-filter-tag">
                <span>{tag.label}</span>
                <button
                  type="button"
                  onClick={() => tag.key === "mode" ? commitFilters(appliedFilters, "all") : handleRemoveAppliedTag(tag.removePatch)}
                  aria-label={isVi ? `Xóa bộ lọc ${tag.label}` : `Remove filter ${tag.label}`}
                >
                  <X size={14} aria-hidden="true" />
                </button>
              </span>
            ))}
          </div>
        )}

        {hasPartialPeriod && !loading && !error && !availabilityError && (
          <p className="pricing-period-hint" role="note">
            {isVi
              ? "Chọn đủ cả ngày bắt đầu và thời hạn thuê trong Bộ lọc để kiểm tra chỗ trống chính xác cho toàn bộ khoảng thuê."
              : "Select both start date and rental term in Filters to verify availability across your full rental period."}
          </p>
        )}

        {roleNotice && !detailState && (
          <div role="alert" className="pricing-inline-alert">
            {roleNotice}
          </div>
        )}

        {loading && (
          <p role="status" className="pricing-status-line">
            {tx("Đang tải danh sách kho…")}
          </p>
        )}

        {!loading && error && (
          <div role="alert" className="pricing-error-box">
            <p>{tx(error)}</p>
            <button type="button" onClick={retry} className="pricing-btn-secondary">
              {tx("Thử lại")}
            </button>
          </div>
        )}

        {!loading && !error && availabilityError && (
          <div role="alert" className="pricing-error-box">
            <p>{tx(availabilityError)}</p>
            <button type="button" onClick={retryAvailability} className="pricing-btn-secondary">
              {tx("Thử lại")}
            </button>
          </div>
        )}

        {!loading && !error && !availabilityError && (
          <>
            {availabilityLoading && (
              <p role="status" className="pricing-status-line">
                {isVi ? "Đang kiểm tra tình trạng kho theo bộ lọc…" : "Checking availability for selected filters…"}
              </p>
            )}

            {cards.length > 0 ? (
              <ul className={`pricing-grid${availabilityLoading ? " is-refreshing" : ""}`}>
                {cards.map((offer) => {
                  const bookable = offer.count > 0 && offer.fromRate != null;
                  const showFromPrefix = appliedFilters.facilityId === "all";
                  return (
                    <li key={offer.key} className="pricing-card">
                      <div className="pricing-card-image">
                        {isFrozen(offer.type) && <span className="pricing-cold-label"><Snowflake size={15} aria-hidden="true" />{isVi ? "Kho đông lạnh" : "Frozen storage"}</span>}
                        <PricingPhoto type={offer.type} />
                      </div>
                      <div className="pricing-card-copy">
                        <div className="pricing-card-head">
                          <h2>
                            {sizeHeadingName(offer.type, lang)} <span>· {num(offer.type.areaM2)} m²</span>
                          </h2>
                          <span className={`pricing-stock-pill ${bookable ? "is-free" : "is-full"}`}>
                            {availabilityBadgeText(offer.count, offer.fromRate, completePeriod, lang)}
                          </span>
                        </div>

                        <p className="pricing-fit">{tx(TYPE_INFO[offer.type.code]?.fits || offer.type.description)}</p>

                        <p className="pricing-rate">
                          {offer.fromRate != null ? (
                            <>
                              {showFromPrefix && <span>{tx("Từ")}</span>}
                              <strong>{localizedMoney(offer.fromRate)}</strong>
                              <span>{tx("/tháng")}</span>
                            </>
                          ) : (
                            <span>{tx("Chưa có giá")}</span>
                          )}
                        </p>

                        <div className="pricing-card-footer">
                          <button
                            type="button"
                            disabled={!bookable || availabilityLoading}
                            onClick={() => handleCardBookClick(offer)}
                            className="pricing-primary pricing-book-btn"
                          >
                            {bookable ? (isVi ? "Đặt kho ngay" : "Book now") : (isVi ? "Tạm hết chỗ" : "Unavailable")}
                            {bookable && <ArrowRight size={17} aria-hidden="true" />}
                          </button>

                          <button
                            type="button"
                            className="pricing-detail-link"
                            onClick={() => {
                              setRoleNotice("");
                              setDetailState({ typeId: offer.type.id, focusLocations: false });
                            }}
                          >
                            {isVi ? "Xem chi tiết" : "More details"}
                            <ArrowUpRight size={16} aria-hidden="true" />
                          </button>
                        </div>
                      </div>
                    </li>
                  );
                })}
              </ul>
            ) : (
              <div className="pricing-empty" role="status">
                <p>
                  {appliedFilters.facilityId !== "all" && !selectedSingleFacility
                    ? (isVi
                      ? "Cơ sở bạn chọn không tồn tại hoặc không còn hoạt động."
                      : "The selected facility does not exist or is no longer active.")
                    : (isVi
                      ? "Không tìm thấy ô kho phù hợp với bộ lọc hiện tại."
                      : "No storage units match your current filters.")}
                </p>
                {activeFilterCount > 0 && (
                  <button type="button" onClick={handleClearAllAppliedFilters} className="pricing-btn-secondary">
                    {isVi ? "Xóa bộ lọc" : "Clear filters"}
                  </button>
                )}
              </div>
            )}

            {cards.length > 0 && (
              <p className="pricing-cost-note">
                {isVi
                  ? "Giá hiển thị là giá thuê theo tháng (chưa phải tổng thanh toán). Tiền cọc, phí và tổng cần thanh toán được tính chính xác ở bước Kiểm tra & thanh toán."
                  : "Displayed rates are monthly rent only, not the total due. Deposit, fees and payment total are calculated at Review & payment."}
              </p>
            )}
          </>
        )}
      </main>

      {detailState != null && detailOffers.length > 0 && (
        <StorageDetailDialog
          typeOffers={detailOffers}
          appliedFilters={appliedFilters}
          focusLocations={detailState.focusLocations}
          roleNotice={roleNotice}
          onBookFacility={startBookingSelection}
          onClose={closeDetail}
        />
      )}

      <Footer />
    </div>
  );
}
