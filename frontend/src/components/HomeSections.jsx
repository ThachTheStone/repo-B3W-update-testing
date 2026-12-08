import { appUrl } from "../config/portals";
import aboutWarehouse from "../assets/gobox-about-warehouse.png";
import { useCallback, useEffect, useRef, useState } from "react";
import { Link } from "react-router-dom";
import { useAuth } from "../hooks/useAuth";
import { useLanguage } from "../context/LanguageContext";
import AuthModal from "./auth/AuthModal";
import { getStorageUnitPhoto } from "../constants/assets";

// Presentational sections of the home page. `label(vi, en)` picks the language.

function SectionHeading({ eyebrow, title, text }) {
  return (
    <div className="g5-section-heading">
      {eyebrow && <p className="g5-eyebrow">{eyebrow}</p>}
      <h2 className="g5-section-title">{title}</h2>
      {text && <p>{text}</p>}
    </div>
  );
}

// In-page jump to the services table, through Lenis when it runs (see components/SmoothScroll.jsx).
function scrollToSizes(e) {
  const el = document.getElementById("sizes");
  if (!el) return;
  e.preventDefault();
  window.history.replaceState(null, "", "#sizes");
  const lenis = window.__goboxLenis;
  if (lenis) lenis.scrollTo(el, { offset: -16 });
  else el.scrollIntoView({ behavior: "smooth" });
}

// Hero: navy diagonal panel over the warehouse photo, then a price line and three facts.
// Same copy, links and live numbers as before; only the layout and look changed
// (design canvas artboard "06 · Trang chủ GoBox", styles in styles/trello-ui.css).
export function HomeHero({ label, units, facilityCount, typeCount, formatCurrency }) {
  const areas = units.map((u) => Number(u.areaM2)).filter((n) => n > 0);
  const min = Math.min(...areas);
  const max = Math.max(...areas);
  const prices = units.map((u) => Number(u.rentPrice)).filter((n) => n > 0);
  const minPrice = prices.length ? Math.min(...prices) : null;
  const money = (v) => (formatCurrency ? formatCurrency(v) : new Intl.NumberFormat("vi-VN", { style: "currency", currency: "VND" }).format(v));
  const { user } = useAuth();
  const { lang } = useLanguage();
  const [authModal, setAuthModal] = useState(null); // null | "login" | "register" | "otp"
  const [authNext, setAuthNext] = useState("");
  const closeAuthModal = useCallback(() => setAuthModal(null), []);
  const requireLogin = (e, path) => {
    if (user) return;
    e.preventDefault();
    setAuthNext(path);
    setAuthModal("login");
  };
  const facts = [
    areas.length > 0 && [`${min === max ? min : `${min}–${max}`} m²`, label("Diện tích ô kho sẵn sàng cho thuê", "Unit sizes ready to rent")],
    facilityCount > 0 && [facilityCount, label("Cơ sở còn chỗ trống", "Facilities with space")],
    typeCount > 0 && [typeCount, label("Loại kho đang mở đặt chỗ", "Unit types open for booking")],
  ].filter(Boolean);

  return (
    <>
      <section className="ds-hero" aria-label="GoBox">
        <img
          className="ds-hero-photo"
          src={aboutWarehouse}
          alt={label("Kho GoBox Self Storage với cửa cuốn mở và xe tải đang nhận hàng", "GoBox Self Storage warehouse with an open shutter and a delivery truck")}
        />
        <div className="ds-hero-panel" aria-hidden="true" />
        <div className="ds-hero-stripe" aria-hidden="true" />
        <div className="ds-hero-inner">
          <div className="flex max-w-[560px] flex-col gap-6 text-white">
            <p className="flex items-center gap-2.5 text-[12px] font-medium uppercase text-[#B3D4FF]">
              <span className="h-0.5 w-6 bg-ds-primary" aria-hidden="true" />
              {label("Dịch vụ kho tự quản", "Self storage service")}
            </p>
            <h1 className="font-display text-[34px] font-medium leading-[1.12] text-white sm:text-[42px] lg:text-[46px]">
              {label("Không gian lưu trữ riêng,", "Your own storage space,")} <span className="block text-[#85B8FF]">{label("quản lý trọn vẹn trực tuyến", "managed entirely online")}</span>
            </h1>
            <p className="text-[18px] leading-relaxed text-[#DFE1E6] sm:text-[20px]">
              {label(
                "Chọn ô kho phù hợp, đặt chỗ và thanh toán trong vài phút. Theo dõi hợp đồng, hóa đơn và mã PIN ra vào trên cùng một tài khoản.",
                "Choose the right unit, book and pay in minutes. Track contracts, invoices and your entry PIN from one account."
              )}
            </p>
            <div className="flex flex-wrap gap-3">
              {/* Both need an account: guests get the sign-in popup here, then land on the page they chose. */}
              <Link
                to={appUrl("/customer/booking")}
                onClick={(e) => requireLogin(e, "/customer/booking")}
                className="inline-flex h-[52px] items-center rounded-[6px] border border-ds-primary bg-ds-primary px-6 text-[16px] font-medium text-white transition hover:border-ds-primary-hover hover:bg-ds-primary-hover"
              >
                {label("Đặt kho ngay", "Book now")}
              </Link>
              <a
                href={appUrl("/storage")}
                onClick={(e) => requireLogin(e, "/storage")}
                className="inline-flex h-[52px] items-center rounded-[6px] border-[1.5px] border-white px-6 text-[16px] font-medium text-white transition hover:bg-white hover:text-ds-navy"
              >
                {label("Xem kho", "View units")}
              </a>
            </div>
          </div>
        </div>
      </section>
      {authModal && <AuthModal mode={authModal} onModeChange={setAuthModal} onClose={closeAuthModal} lang={lang} next={authNext} />}

      <div className="border-b border-ds-hairline dark:border-zinc-800">
        <div className="mx-auto flex max-w-[1280px] flex-wrap items-center gap-4 px-6 py-5">
          <p className="text-[18px] leading-relaxed text-ds-ink dark:text-zinc-100">
            {minPrice != null && (
              <>
                {label("Giá thuê từ ", "Rent from ")}
                <strong>{money(minPrice)}/{label("tháng", "month")}</strong>{label(", niêm yết rõ theo từng ô kho. ", ", priced per unit. ")}
              </>
            )}
            {label("Tham khảo ", "See our ")}
            <a href="#sizes" onClick={scrollToSizes} className="font-bold text-ds-primary-active hover:underline dark:text-[#85B8FF]">
              {label("bảng dịch vụ", "services")}
            </a>
            .
          </p>
        </div>
      </div>

      {facts.length > 0 && (
        <section aria-label={label("Điểm chính", "Key facts")} className="mx-auto grid w-full max-w-[1280px] grid-cols-[repeat(auto-fit,minmax(240px,1fr))] gap-5 px-6 pb-4 pt-10">
          {facts.map(([big, small]) => (
            <div key={small} className="flex flex-col gap-1.5 rounded-[6px] bg-ds-list p-6 dark:bg-zinc-900">
              <span className="font-display text-[32px] font-bold text-ds-primary dark:text-[#579DFF]">{big}</span>
              <span className="text-[15px] text-ds-muted dark:text-zinc-400">{small}</span>
            </div>
          ))}
        </section>
      )}
    </>
  );
}

export function HomeAbout({ label }) {
  return (
    <section id="about" className="g5-about" aria-labelledby="g5-about-title">
      <figure className="g5-about-visual">
        <img src={aboutWarehouse} alt={label("Minh họa kho GoBox - Self Storage và xe vận chuyển", "Illustration of the GoBox - Self Storage warehouse and delivery truck")} loading="lazy" width="1448" height="1086" />
      </figure>
      <div className="g5-about-copy">
        <h2 id="g5-about-title" className="g5-section-title">{label("Về GoBox", "About GoBox")}</h2>
        <p>{label(
          "GoBox Self Storage cung cấp dịch vụ kho tự quản cho cá nhân, gia đình và doanh nghiệp. Mỗi khách hàng sở hữu một không gian riêng, ra vào bằng mã PIN cá nhân và quản lý toàn bộ hợp đồng trên nền tảng trực tuyến.",
          "GoBox Self Storage provides self storage for individuals, families and businesses. Every customer gets a private space, enters with a personal PIN and manages their whole contract online."
        )}</p>
        <p>{label(
          "Được phát triển bởi một đội ngũ trẻ, GoBox số hóa toàn bộ quy trình thuê kho: tìm ô trống, đặt chỗ, thanh toán, gia hạn và trả kho đều thực hiện trực tuyến, không cần thủ tục giấy tờ tại quầy.",
          "Built by a young team, GoBox puts the whole rental process online: finding a free unit, booking, paying, renewing and moving out, with no paperwork at the counter."
        )}</p>
        <p>{label(
          "Chúng tôi đặt minh bạch và an toàn lên hàng đầu: giá niêm yết theo từng ô kho, hạ tầng và quy trình vận hành được chuẩn hóa đồng bộ giữa các cơ sở, cùng đội ngũ hỗ trợ khách hàng trong suốt thời gian thuê.",
          "We put transparency and safety first: prices listed per unit, infrastructure and operations standardised across facilities, and a support team throughout your rental."
        )}</p>
      </div>
    </section>
  );
}

export function HomeSizes({ label }) {
  const [selectedCode, setSelectedCode] = useState(null);
  const dialogRef = useRef(null);
  useEffect(() => {
    if (!selectedCode) return;
    const dialog = dialogRef.current;
    const previousOverflow = document.body.style.overflow;
    dialog.showModal();
    document.body.style.overflow = "hidden";
    return () => {
      dialog.close();
      document.body.style.overflow = previousOverflow;
    };
  }, [selectedCode]);
  // [key, photo code, area, volume, title, description] - kept in line with the unit types the catalog API serves
  // (STD-/FRZ- S, M, L; see SIZE_GROUPS in data/storageCatalog.js).
  const sizes = [
    ["small", "S-DRY", "4 m²", "10 m³", label("Kho Nhỏ", "Small unit"), label("Phù hợp cho thùng đồ cá nhân, tài liệu và nội thất nhỏ. Có cả kho thường và kho đông lạnh.", "Fits personal boxes, documents and small furniture. Available as standard or frozen storage.")],
    ["medium", "M-DRY", "20 m²", "60 m³", label("Kho Vừa", "Medium unit"), label("Phù hợp cho đồ gia đình, thiết bị và hàng kinh doanh. Có cả kho thường và kho đông lạnh.", "Fits household goods, equipment and business stock. Available as standard or frozen storage.")],
    ["large", "XL-CLIMATE", "120 m²", "480 m³", label("Kho Lớn", "Large unit"), label("Dành cho lô hàng thương mại và hàng xếp pallet. Có cả kho thường và kho đông lạnh.", "For commercial shipments and palletised goods. Available as standard or frozen storage.")],
  ];
  const selected = sizes.find((item) => item[0] === selectedCode);
  return (
    <section id="sizes">
      <SectionHeading
        title={label("Dịch vụ lưu trữ", "Storage services")}
        text={label(
          "Ba quy mô ô kho: Nhỏ 4 m², Vừa 20 m² và Lớn 120 m², mỗi quy mô có kho thường và kho đông lạnh, đáp ứng nhu cầu lưu trữ ngắn hạn lẫn dài hạn.",
          "Three unit sizes: Small 4 m², Medium 20 m² and Large 120 m², each available as standard or frozen storage, for short and long-term needs."
        )}
      />
      <div className="g5-sizes">
        {sizes.map(([key, photo, area, , title]) => (
          <button
            key={key}
            type="button"
            className="g5-service-card"
            aria-label={`${title} · ${area} · ${label("Xem chi tiết", "View details")}`}
            aria-haspopup="dialog"
            onClick={() => setSelectedCode(key)}
          >
            <img src={getStorageUnitPhoto(photo)} alt="" loading="lazy" />
            <span className="g5-service-caption" aria-hidden="true">
              <span className="g5-service-card-title">{title}</span>
              <span className="g5-service-card-link">{label("Xem chi tiết", "View details")} <span>→</span></span>
            </span>
          </button>
        ))}
      </div>
      <dialog
        ref={dialogRef}
        className="g5-service-dialog"
        aria-labelledby="service-dialog-title"
        aria-describedby="service-dialog-description"
        onCancel={() => setSelectedCode(null)}
        onClick={(event) => {
          if (event.target === event.currentTarget) setSelectedCode(null);
        }}
      >
        {selected && (
          <div className="g5-service-detail">
            <div className="g5-service-photo">
              <img src={getStorageUnitPhoto(selected[1])} alt={selected[4]} />
              <span aria-hidden="true">GOBOX / STORAGE</span>
            </div>
            <div className="g5-service-copy">
              <button type="button" className="g5-service-close" onClick={() => setSelectedCode(null)} aria-label={label("Đóng", "Close")} autoFocus>×</button>
              <p className="g5-service-kicker">{label("Dịch vụ lưu trữ", "Storage services")}</p>
              <h2 id="service-dialog-title">{selected[4]}</h2>
              <dl className="g5-service-spec">
                <dt>{label("Diện tích", "Floor area")}</dt>
                <dd>{selected[2]}</dd>
                <dt>{label("Thể tích", "Volume")}</dt>
                <dd>{selected[3]}</dd>
              </dl>
              <div className="g5-service-description">
                <h3>{label("Không gian dành cho bạn", "Space for your needs")}</h3>
                <p id="service-dialog-description">{selected[5]}</p>
              </div>
              <span className="g5-service-number" aria-hidden="true">0{sizes.indexOf(selected) + 1} / 0{sizes.length}</span>
            </div>
          </div>
        )}
      </dialog>
    </section>
  );
}

export function UnitsHeading({ label }) {
  return (
    <div id="units">
      <SectionHeading
        eyebrow={label("Đặt kho", "Book")}
        title={label("Kho còn trống", "Available units")}
      />
    </div>
  );
}

// Demo amenity copy; replace with facility amenities from the API when available.
const facilityAmenities = {
  "Cau Giay Self Storage": [
    ["Thuận tiện gửi nhận đồ tại khu vực Cầu Giấy", "Convenient storage access in Cau Giay"],
    ["Không gian linh hoạt cho đồ cá nhân và hồ sơ", "Flexible space for personal items and documents"],
    ["Truy cập ô kho bằng mã PIN cá nhân", "Access your unit with a personal PIN"],
    ["Quản lý thời hạn thuê và hỗ trợ trực tuyến", "Manage rentals and request support online"],
  ],
  "Thu Duc Self Storage": [
    ["Dễ dàng kết nối từ trục đường Võ Văn Ngân", "Convenient access from Vo Van Ngan Street"],
    ["Đa dạng ô kho cho đồ gia dụng và hàng kinh doanh", "Storage options for household and business goods"],
    ["Mã PIN riêng giúp chủ động ra vào kho", "Personal PIN access for independent visits"],
    ["Theo dõi kho và hợp đồng ngay trên hệ thống", "Track your units and contracts online"],
  ],
};

export function HomeFacilities({ label, facilities, formatCurrency, selection, onSelect }) {
  const { city, selectedId } = selection;
  const [satellite, setSatellite] = useState(true);
  const [zoom, setZoom] = useState(15);
  const cities = [...new Set(facilities.map((f) => f.city).filter(Boolean))];
  const visible = facilities.filter((f) => !city || f.city === city);
  const selected = visible.find((f) => f.id === selectedId) || visible[0];
  const amenities = facilityAmenities[selected?.name] || [];
  const address = selected ? [selected.address, selected.city, "Vietnam"].filter(Boolean).join(", ") : "";
  const mapsKey = import.meta.env.VITE_GOOGLE_MAPS_EMBED_API_KEY?.trim();
  const directions = `https://www.google.com/maps/dir/?${new URLSearchParams({ api: "1", destination: address })}`;
  // Keep the public map embed available for local demos without an API key.
  const mapParams = { q: address, language: label("vi", "en") };
  const mapSrc = !address ? null : mapsKey
    ? `https://www.google.com/maps/embed/v1/place?${new URLSearchParams({ ...mapParams, key: mapsKey, maptype: satellite ? "satellite" : "roadmap", zoom: String(zoom) })}`
    : `https://maps.google.com/maps?${new URLSearchParams({ q: address, hl: label("vi", "en"), t: satellite ? "k" : "m", z: String(zoom), output: "embed" })}`;
  // Keep the #locations anchor alive even when the facility list is empty or the API fails,
  // otherwise the "Hệ thống kho" menu item points at nothing.
  if (!facilities.length) {
    return (
      <section id="locations" className="g5-network">
        <SectionHeading
          title={label("Hệ thống kho GoBox", "GoBox facilities")}
          text={label(
            "Danh sách cơ sở đang được cập nhật. Vui lòng quay lại sau hoặc liên hệ GoBox để được tư vấn.",
            "Our facility list is being updated. Please check back later or contact GoBox for help."
          )}
        />
      </section>
    );
  }
  return (
    <section id="locations" className="g5-network">
      <SectionHeading title={label("Hệ thống kho GoBox", "GoBox facilities")} />
      <div className="g5-network-layout">
        <div>
          <div className="g5-network-tabs" role="group" aria-label={label("Lọc theo thành phố", "Filter by city")}>
            {["", ...cities].map((item) => (
              <button key={item} type="button" aria-pressed={city === item} onClick={() => onSelect({ city: item, selectedId: null })}>
                {item || label("Tất cả", "All locations")}
              </button>
            ))}
          </div>
          <div className="g5-network-list">
            {visible.map((f) => (
              <button type="button" key={f.id} className="g5-network-location" aria-pressed={selected?.id === f.id} onClick={() => onSelect({ city, selectedId: f.id })}>
                <span className="material-symbols-outlined" aria-hidden="true">location_on</span>
                <span>
                  <span className="g5-network-name">{f.name}</span>
                  <span className="g5-network-address">{[f.address, f.city].filter(Boolean).join(", ")}</span>
                  <span className="g5-network-meta">
                    <span>{f.availableCount > 0 ? label(`Còn ${f.availableCount} ô trống`, `${f.availableCount} units available`) : label("Hiện đã hết chỗ", "Currently full")}</span>
                    {f.fromValue != null && <span>{label("Từ", "From")} {formatCurrency(f.fromValue)}/{label("tháng", "month")}</span>}
                  </span>
                </span>
              </button>
            ))}
          </div>
          {amenities.length > 0 && <div className="g5-network-amenities" aria-live="polite">
            <h3>{label("Tiện ích tại cơ sở", "On-site amenities")}</h3>
            <p>{selected.name}</p>
            <ul>
              {amenities.map(([vi, en]) => <li key={vi}>
                <span className="g5-network-check" aria-hidden="true">✓</span>
                <span>{label(vi, en)}</span>
              </li>)}
            </ul>
          </div>}
        </div>
        {selected && <div className="g5-network-map">
          <div className="g5-network-toolbar">
            <h3>{selected.name}</h3>
            {mapSrc && <div className="g5-network-controls">
              <button type="button" aria-pressed={satellite} onClick={() => setSatellite(!satellite)}>{label("Vệ tinh", "Satellite")}</button>
              <button type="button" aria-label={label("Thu nhỏ", "Zoom out")} disabled={zoom <= 1} onClick={() => setZoom(zoom - 1)}>−</button>
              <span>{zoom}</span>
              <button type="button" aria-label={label("Phóng to", "Zoom in")} disabled={zoom >= 20} onClick={() => setZoom(zoom + 1)}>+</button>
            </div>}
          </div>
          {mapSrc ? <iframe title={`${label("Bản đồ", "Map")}: ${selected.name}`} src={mapSrc} loading="lazy" allowFullScreen referrerPolicy="strict-origin-when-cross-origin" /> :
            <div className="g5-network-map-empty">
              <span className="material-symbols-outlined" aria-hidden="true">travel_explore</span>
              <h4>{selected.name}</h4>
              <p>{[selected.address, selected.city].filter(Boolean).join(", ")}</p>
              <p>{label("Xem vị trí và đường đi trên Google Maps.", "View this location and get directions on Google Maps.")}</p>
            </div>}
          <a className="g5-network-directions" href={directions} target="_blank" rel="noopener noreferrer">
            <span className="material-symbols-outlined" aria-hidden="true">directions</span>
            {label("Chỉ đường trên Google Maps", "Directions on Google Maps")} ↗
          </a>
        </div>}
      </div>
    </section>
  );
}

export function HomeFaq({ label, facilities, onSelectFacility }) {
  const items = [
    [label("GoBox cung cấp những dịch vụ lưu trữ nào?", "What storage services does GoBox offer?"),
      <p>{label("GoBox cung cấp dịch vụ thuê ô kho tự quản với nhiều diện tích và loại kho phù hợp cho đồ dùng cá nhân, nội thất, hồ sơ và hàng hóa kinh doanh. Bạn có thể xem kho còn trống, chọn cơ sở và thời gian thuê, đặt kho, thanh toán và theo dõi hợp đồng trực tuyến. Các lựa chọn bảo quản được hiển thị theo loại kho đang có tại từng cơ sở.", "GoBox offers self-storage units in different sizes and types for personal belongings, furniture, documents and business inventory. Browse availability, choose a location and rental period, book, pay and manage your contract online. Preservation options depend on the unit types available at each facility.")}</p>],
    [label("Cơ sở GoBox ở đâu và tôi ra vào kho như thế nào?", "Where are GoBox facilities and how do I access my unit?"),
      <>
        <p>{label("Bạn có thể xem địa chỉ và bản đồ của từng cơ sở bên dưới. Nhấn vào tên kho để chuyển đến vị trí tương ứng trong mục Hệ thống kho GoBox.", "Find each facility's address and map below. Select a location to view it in our storage network section.")}</p>
        <div className="g5-faq-locations">
          {facilities.map((facility) => <a key={facility.id} href="#locations" onClick={() => onSelectFacility(facility.id)}>
            <span className="material-symbols-outlined" aria-hidden="true">location_on</span>
            <span>{facility.name}<small>{[facility.address, facility.city].filter(Boolean).join(", ")}</small></span>
          </a>)}
        </div>
        <p>{label("Sau khi hoàn tất thanh toán và thủ tục nhận kho tại cơ sở, bạn sử dụng mã PIN cá nhân trong mục Mã PIN mở kho để truy cập ô kho theo quyền truy cập và thời hạn hợp đồng của mình.", "After payment and check-in at the facility, use your personal PIN from the PIN Code page to access your unit according to your access permissions and contract period.")}</p>
      </>],
    [label("Đồ đạc của tôi được bảo vệ ra sao?", "How are my belongings protected?"),
      <p>{label("Mỗi hợp đồng sử dụng mã PIN cá nhân để kiểm soát quyền truy cập ô kho. Bạn có thể quản lý và đổi mã PIN trên hệ thống; mã PIN được bảo vệ khi lưu trữ. Chức năng đổi PIN kiểm tra mã hiện tại, từ chối mã quá đơn giản và tạm khóa thao tác khi nhập sai quá nhiều lần. Hãy giữ kín mã PIN và liên hệ hỗ trợ ngay khi nghi ngờ mã bị lộ.", "Personal PINs control unit access for each contract. You can manage and change your PIN online, and PIN data is protected in storage. PIN changes verify your current code, reject overly simple codes and temporarily lock the operation after too many failed attempts. Keep your PIN private and contact support if you suspect it has been exposed.")}</p>],
    [label("GoBox hỗ trợ hình thức thanh toán nào? Có cần đặt cọc không?", "Which payment methods are accepted? Is a deposit required?"),
      <p>{label("Hiện tại, GoBox hỗ trợ chuyển khoản ngân hàng qua mã QR trên trang thanh toán, được đối soát qua SePay. Vui lòng chuyển đúng số tiền và nội dung hiển thị để hệ thống ghi nhận. Tiền cọc được tính theo bảng giá của cơ sở và loại kho bạn chọn, hiển thị trước khi xác nhận đặt kho. Khoản thanh toán đầu tiên gồm tiền thuê tháng đầu, tiền cọc, phí đặt kho và thuế áp dụng, sau khi trừ ưu đãi nếu có.", "GoBox currently supports bank transfers using the QR code on the payment page, reconciled through SePay. Use the exact amount and payment reference shown. The deposit is determined by the selected facility and unit type and is displayed before you confirm your booking. The initial payment includes the first month's rent, deposit, booking fee and applicable tax, less any eligible discount.")}</p>],
    [label("Tôi cần hỗ trợ thêm thì liên hệ ở đâu?", "Where can I get more help?"),
      <p>{label("Bạn có thể gửi yêu cầu tại mục Hỗ trợ trên website hoặc liên hệ đội ngũ GoBox qua email ", "Submit a request on the Support page or contact GoBox at ")}
        <a href="mailto:hotrogobox@gmail.com">hotrogobox@gmail.com</a>
        {label(" hoặc số điện thoại ", " or call ")}<a href="tel:0945419867">0945419867</a>.
      </p>],
  ];
  return (
    <section id="faq" className="g5-faq-section">
      <SectionHeading title={label("Hỏi đáp", "FAQ")} />
      <div className="g5-faq">
        {items.map(([q, a]) => (
          <details key={q}><summary><span>{q}</span><span className="g5-faq-toggle" aria-hidden="true" /></summary><div className="g5-faq-answer">{a}</div></details>
        ))}
      </div>
    </section>
  );
}
