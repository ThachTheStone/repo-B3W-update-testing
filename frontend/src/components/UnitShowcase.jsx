import { useState } from "react";
import { isStockPhoto } from "../constants/assets";

// One large featured unit with a strip of selectable thumbnails.
export default function UnitShowcase({ slides, bookNowText, label, onSelectSlide }) {
  const [selectedId, setSelectedId] = useState(null);
  // Falls back to the first unit when filters remove the selected one.
  const active = slides.find((s) => s.unitData.id === selectedId) || slides[0];
  if (!active) return null;

  return (
    <div className="g5-showcase">
      <div className="g5-feature">
        <div className="g5-feature-photo">
          <img key={active.src} src={active.src} alt={active.alt} />
          {isStockPhoto(active.src) && <span>{label("Ảnh minh họa", "Illustrative photo")}</span>}
        </div>
        <div className="g5-feature-info" aria-live="polite">
          {active.badge}
          <h3>{active.title}</h3>
          <p className="g5-feature-place">{active.subtitle}</p>
          <dl>
            {active.meta.slice(1).map((row) => (
              <div key={row.label}><dt>{row.label}</dt><dd>{row.value}</dd></div>
            ))}
          </dl>
          <p className="g5-feature-price">
            <span>{active.meta[0].label}</span>
            <strong>{active.meta[0].value}</strong>
          </p>
          <button type="button" className="g5-cta" onClick={() => onSelectSlide(active)}>{bookNowText}</button>
        </div>
      </div>

      <div className="g5-thumbs" role="group" aria-label={label("Chọn ô kho", "Choose a unit")} data-lenis-prevent-horizontal>
        {slides.map((slide) => (
          <button
            key={slide.unitData.id}
            type="button"
            aria-pressed={slide === active}
            onClick={() => setSelectedId(slide.unitData.id)}
          >
            <img src={slide.src} alt="" loading="lazy" />
            <strong>{slide.title}</strong>
            <span>{slide.meta[0].value}</span>
          </button>
        ))}
      </div>
    </div>
  );
}
