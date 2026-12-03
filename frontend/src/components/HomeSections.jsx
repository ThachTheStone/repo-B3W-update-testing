import aboutWarehouse from "../assets/gobox-about-warehouse.png";
import { useEffect, useRef, useState } from "react";
import { Link } from "react-router-dom";
import ShelfIllustration from "./ShelfIllustration";
import HeroDelivery from "./HeroDelivery";
import heroDay from "../assets/hero-scene-day.svg";
import heroNight from "../assets/hero-scene.svg";
import { getStorageUnitPhoto } from "../constants/assets";

// Presentational sections of the home page. `label(vi, en)` picks the language.

function SectionHeading({ eyebrow, title, text }) {
  return (
    <div className="g5-section-heading">
      {eyebrow && <p className="g5-eyebrow">{eyebrow}</p>}
      <h2>{title}</h2>
      {text && <p>{text}</p>}
    </div>
  );
}

export function HomeHero({ label, units, facilityCount, typeCount }) {
  const areas = units.map((u) => Number(u.areaM2)).filter((n) => n > 0);
  const min = Math.min(...areas);
  const max = Math.max(...areas);
  return (
    <section className="g5-hero">
      <div className="g5-scene">
        <span className="g5-wordmark" aria-hidden="true">GOBOX</span>
        <img className="g5-scene-art g5-day" src={heroDay} alt="" />
        <img className="g5-scene-art g5-night" src={heroNight} alt="" />
        <HeroDelivery />
        <div className="g5-hero-links">
          <Link to="/unknown-storage" className="g5-cta">{label("Xem kho còn trống", "See available units")}</Link>
          <a href="#sizes" className="g5-cta g5-cta-light">{label("Dịch vụ lưu kho", "Storage services")}</a>
        </div>
      </div>
      <div className="g5-intro">
        <div className="g5-intro-inner">
          <div>
            <p className="g5-eyebrow">{label("Đặt kho trực tuyến", "Book storage online")}</p>
            <h1>
              {label("Thuê kho dễ dàng,", "Easy to rent,")} <span>{label("quản lý chủ động", "simple to manage")}</span>
            </h1>
            <p className="g5-intro-text">
              {label(
                "Xem kho trống, đặt chỗ, thanh toán và quản lý hợp đồng trên một trang.",
                "See available units, book, pay and manage your contracts in one place."
              )}
            </p>
            <ul className="g5-chips">
              {areas.length > 0 && (
                <li><strong>{min === max ? min : `${min}–${max}`} m²</strong> {label("đang còn trống", "available now")}</li>
              )}
              {facilityCount > 0 && <li><strong>{facilityCount}</strong> {label("cơ sở còn chỗ", "facilities with space")}</li>}
              {typeCount > 0 && <li><strong>{typeCount}</strong> {label("loại kho còn trống", "unit types available")}</li>}
            </ul>
            <Link to="/unknown-storage" className="g5-cta">
              {label("Đặt kho ngay", "Book now")} <span aria-hidden="true">→</span>
            </Link>
          </div>
          <ShelfIllustration
            title={label("Kệ thùng hàng với hai nhân viên kiểm và chuyển hàng", "Storage rack with two workers checking and moving boxes")}
          />
        </div>
      </div>
    </section>
  );
}

export function HomeReasons({ label }) {
  const items = [
    ["lock", label("Mở khóa bằng mã PIN riêng", "Your own PIN access"), label("Không cần chìa khóa, truy cập 24/7.", "No keys needed, access 24/7.")],
    ["device_thermostat", label("Nhiều chế độ bảo quản", "Specialised preservation"), label("Kho khô, kho lạnh, kho ấm và kho điều hòa.", "Dry, cold, warm and climate-controlled.")],
    ["event_available", label("Thuê linh hoạt theo tháng", "Flexible monthly rental"), label("Chọn số tháng và ngày bắt đầu phù hợp.", "Choose your months and start date.")],
    ["support_agent", label("Hỗ trợ trực tuyến", "Online support"), label("Gửi yêu cầu và theo dõi xử lý ngay trên web.", "Send and track requests on the site.")],
  ];
  return (
    <section>
      <SectionHeading
        eyebrow={label("Vì sao chọn GoBox", "Why GoBox")}
        title={label("Gửi đồ an tâm, lấy đồ dễ dàng", "Store with confidence, retrieve with ease")}
      />
      <div className="g5-reasons">
        {items.map(([icon, title, text]) => (
          <div key={icon}>
            <span className="material-symbols-outlined" aria-hidden="true">{icon}</span>
            <div><h3>{title}</h3><p>{text}</p></div>
          </div>
        ))}
      </div>
    </section>
  );
}

export function HomeAbout({ label }) {
  return (
    <section id="about" className="g5-about" aria-labelledby="g5-about-title">
      <figure className="g5-about-visual">
        <img src={aboutWarehouse} alt={label("Minh họa kho GoBox - Self Storage và xe vận chuyển", "Illustration of the GoBox - Self Storage warehouse and delivery truck")} loading="lazy" width="1448" height="1086" />
      </figure>
      <div className="g5-about-copy">
        <h2 id="g5-about-title">{label("Về GoBox - Self Storage", "About GoBox - Self Storage")}</h2>
        <p>{label(
          "GoBox - Self Storage được khởi nguồn từ một nhóm sinh viên trẻ có chung niềm đam mê học hỏi và khám phá lĩnh vực lưu trữ. Với tinh thần dám nghĩ, dám làm, chúng tôi dành trọn tâm huyết để phát triển một giải pháp lưu kho linh hoạt, gần gũi và thuận tiện hơn cho mọi người.",
          "GoBox - Self Storage began with a group of young students who share a passion for learning and exploring the storage industry. With curiosity and a hands-on spirit, we are dedicated to developing a flexible, approachable and convenient storage solution."
        )}</p>
        <p>{label(
          "Từ những ý tưởng đầu tiên đến từng tính năng của hệ thống, cả nhóm cùng nghiên cứu, thử nghiệm và lắng nghe phản hồi để từng bước hoàn thiện GoBox. Chúng tôi mong muốn kết nối kiến thức công nghệ với nhu cầu thực tế, giúp cá nhân, gia đình và doanh nghiệp tìm được không gian lưu trữ phù hợp, dễ dàng theo dõi và chủ động quản lý đồ dùng của mình.",
          "From our first ideas to each feature of the platform, we research, experiment and listen to feedback to improve GoBox step by step. We aim to connect technology with practical needs, helping individuals, families and businesses find suitable storage and manage their belongings with greater ease and control."
        )}</p>
        <p>{label(
          "Thấu hiểu xu hướng thị trường và nhu cầu khách hàng, GoBox lấy chữ tín làm nền tảng, chuẩn hóa đồng bộ từ hạ tầng, quy trình đến đội ngũ vận hành. Đồng thời đẩy mạnh ứng dụng công nghệ và AI nhằm nâng cao hiệu quả quản lý và tối ưu vận hành.",
          "Understanding market trends and customer needs, GoBox places trust at its foundation, standardizing infrastructure, processes and operations teams. At the same time, we advance the use of technology and AI to improve management efficiency and optimize operations."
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
  const sizes = [
    ["mini", "MINI-DRY", "1 m²", label("Tủ mini", "Mini locker"), label("Lựa chọn lý tưởng cho cá nhân, linh hoạt trong việc lưu trữ đồ dùng cá nhân.", "An ideal choice for individuals, with flexible storage for personal belongings.")],
    ["small", "S-DRY", "3 m²", label("Kho nhỏ", "Small"), label("Chuyên dụng cho bảo quản thực phẩm, đồ gia dụng.", "Designed for storing food and household items.")],
    ["medium", "M-DRY", "6 m²", label("Kho vừa", "Medium"), label("Lý tưởng và tiện lợi cho việc để hàng tồn kho, các thiết bị, nội thất căn hộ...", "Ideal and convenient for inventory, equipment and apartment furniture.")],
    ["large", "L-WARM", "10 m²", label("Kho lớn", "Large"), label("Tiện lợi cho các loại đồ gỗ, thiết bị dân dụng cỡ lớn.", "Convenient for wooden furniture and large household equipment.")],
    ["xlarge", "XL-CLIMATE", "16 m²", label("Kho cỡ đại", "Extra large"), label("Chuyên dụng cho hàng hóa kinh doanh của doanh nghiệp.", "Designed for business goods and commercial inventory.")],
  ];
  const selected = sizes.find((item) => item[1] === selectedCode);
  return (
    <section id="sizes">
      <SectionHeading
        title={label("Dịch vụ lưu kho chuyên nghiệp", "Professional storage services")}
        text={label(
          "Chúng tôi sở hữu mô hình lưu trữ đa dạng, bảo đảm đáp ứng mọi trải nghiệm của quý khách",
          "Our diverse storage options are designed to meet all your storage needs."
        )}
      />
      <div className="g5-sizes">
        {sizes.map(([, code, area, title]) => (
          <button
            key={code}
            type="button"
            className="g5-service-card"
            aria-label={`${title} · ${area} · ${label("Xem chi tiết", "View details")}`}
            aria-haspopup="dialog"
            onClick={() => setSelectedCode(code)}
          >
            <img src={getStorageUnitPhoto(code)} alt="" loading="lazy" />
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
              <img src={getStorageUnitPhoto(selected[1])} alt={selected[3]} />
              <span aria-hidden="true">GOBOX / STORAGE</span>
            </div>
            <div className="g5-service-copy">
              <button type="button" className="g5-service-close" onClick={() => setSelectedCode(null)} aria-label={label("Đóng", "Close")} autoFocus>×</button>
              <p className="g5-service-kicker">{label("Dịch vụ lưu kho", "Storage services")}</p>
              <h2 id="service-dialog-title">{selected[3]}</h2>
              <dl className="g5-service-spec">
                <dt>{label("Diện tích", "Floor area")}</dt>
                <dd>{selected[2]}</dd>
              </dl>
              <div className="g5-service-description">
                <h3>{label("Không gian dành cho bạn", "Space for your needs")}</h3>
                <p id="service-dialog-description">{selected[4]}</p>
              </div>
              <span className="g5-service-number" aria-hidden="true">0{sizes.indexOf(selected) + 1} / 05</span>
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

export function HomeFacilities({ label, facilities, formatCurrency }) {
  const [city, setCity] = useState("");
  const [selectedId, setSelectedId] = useState(null);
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
  if (!facilities.length) return null;
  return (
    <section id="locations" className="g5-network">
      <SectionHeading title={label("Hệ thống kho toàn quốc", "Our nationwide storage network")} />
      <div className="g5-network-layout">
        <div>
          <div className="g5-network-tabs" role="group" aria-label={label("Lọc theo thành phố", "Filter by city")}>
            {["", ...cities].map((item) => (
              <button key={item} type="button" aria-pressed={city === item} onClick={() => { setCity(item); setSelectedId(null); }}>
                {item || label("Tất cả", "All locations")}
              </button>
            ))}
          </div>
          <div className="g5-network-list">
            {visible.map((f) => (
              <button type="button" key={f.id} className="g5-network-location" aria-pressed={selected?.id === f.id} onClick={() => setSelectedId(f.id)}>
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
            <h3>{label("Hạ tầng đồng bộ đi kèm:", "Included facilities & services:")}</h3>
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

export function HomeFaq({ label }) {
  const items = [
    [label("Tôi mở kho bằng cách nào?", "How do I open my unit?"), label("Sau khi nhận kho, bạn dùng mã PIN cá nhân trong mục Mã PIN mở kho.", "After check-in, use your personal PIN from the PIN Code page.")],
    [label("Tôi cần chuẩn bị gì trước khi đặt?", "What do I need before booking?"), label("Tài khoản có đầy đủ số điện thoại và số CCCD.", "An account with your phone number and ID number.")],
    [label("Tiền cọc được xử lý thế nào khi trả kho?", "What happens to my deposit at move-out?"), label("Kho được kiểm tra khi trả. Tiền cọc hoàn lại sau khi trừ chi phí phát sinh, nếu có.", "The unit is inspected and the deposit is refunded less any charges.")],
    [label("Gặp sự cố thì liên hệ ở đâu?", "Where do I report a problem?"), label("Gửi yêu cầu trong trang Hỗ trợ.", "Send a request on the Support page.")],
  ];
  return (
    <section>
      <SectionHeading
        eyebrow={label("Hỏi đáp", "FAQ")}
        title={label("Câu hỏi thường gặp", "Frequently asked questions")}
      />
      <div className="g5-faq">
        {items.map(([q, a]) => (
          <details key={q}><summary>{q}</summary><p>{a}</p></details>
        ))}
      </div>
    </section>
  );
}
