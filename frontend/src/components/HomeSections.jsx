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

export function HomeSteps({ label }) {
  const steps = [
    [label("Chọn ô kho", "Choose a unit"), label("Lọc theo cơ sở, loại kho và giá.", "Filter by facility, type and price.")],
    [label("Đặt và thanh toán", "Book and pay"), label("Chọn ngày bắt đầu, thời gian thuê rồi thanh toán.", "Pick a start date and term, then pay.")],
    [label("Nhận kho và mã PIN", "Check in and get your PIN"), label("Check-in tại cơ sở và dùng mã PIN để mở kho.", "Check in at the facility and open with your PIN.")],
  ];
  return (
    <section>
      <SectionHeading
        eyebrow={label("Cách thuê kho", "How it works")}
        title={label("Ba bước để có kho riêng", "Three steps to your own unit")}
      />
      <ol className="g5-steps">
        {steps.map(([title, text], i) => (
          <li key={title}><span aria-hidden="true">0{i + 1}</span><h3>{title}</h3><p>{text}</p></li>
        ))}
      </ol>
    </section>
  );
}

export function HomeSizes({ label, units, ready }) {
  const sizes = [
    ["mini", "MINI-DRY", "1 m²", label("Tủ mini", "Mini locker"), label("Hành lý, giấy tờ, thiết bị cá nhân.", "Luggage, papers, personal devices.")],
    ["small", "S-DRY", "3 m²", label("Kho nhỏ", "Small"), label("Thùng hàng, đồ gia dụng nhỏ, thực phẩm khô.", "Boxes, small furniture, dry food.")],
    ["medium", "M-DRY", "6 m²", label("Kho vừa", "Medium"), label("Nội thất căn hộ, hàng tồn kho.", "Apartment furniture, inventory.")],
    ["large", "L-WARM", "10 m²", label("Kho lớn", "Large"), label("Nhạc cụ, đồ gỗ, thiết bị âm thanh.", "Instruments, wood, audio gear.")],
    ["xlarge", "XL-CLIMATE", "16 m²", label("Kho rất lớn", "Extra large"), label("Hàng hóa và kho vận doanh nghiệp.", "Commercial goods and logistics.")],
  ];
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
        {sizes.map(([size, code, area, title, text]) => {
          const count = units.filter((u) => u.sizeCategory === size).length;
          return (
          <article key={code}>
            <img src={getStorageUnitPhoto(code)} alt="" loading="lazy" />
            <div><h3>{title}</h3><strong>{area}</strong><p>{text}</p>
              {ready && (
                <p className={count > 0 ? "g5-stock" : "g5-stock g5-stock-none"}>
                  {count > 0 ? label(`Còn ${count} ô trống`, `${count} available`) : label("Hết chỗ", "Currently full")}
                </p>
              )}
            </div>
          </article>
          );
        })}
      </div>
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

export function HomeFacilities({ label, facilities, formatCurrency }) {
  if (!facilities.length) return null;
  return (
    <section>
      <SectionHeading
        eyebrow={label("Địa điểm kho", "Locations")}
        title={label("Cơ sở của chúng tôi", "Our facilities")}
      />
      <div className="g5-facilities">
        {facilities.map((f) => (
          <article key={f.id}>
            <span className="material-symbols-outlined" aria-hidden="true">location_on</span>
            <div>
              <h3>{f.name}</h3>
              <p>{[f.address, f.city].filter(Boolean).join(", ")}</p>
              <p>
                <strong>
                  {f.availableCount > 0
                    ? label(`Còn ${f.availableCount} ô trống`, `${f.availableCount} units available`)
                    : label("Hiện đã hết chỗ", "Currently full")}
                </strong>
                {f.fromValue != null && ` · ${label("từ", "from")} ${formatCurrency(f.fromValue)}/${label("tháng", "month")}`}
              </p>
            </div>
          </article>
        ))}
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
