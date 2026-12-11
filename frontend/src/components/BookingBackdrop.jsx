// Subtle GoBox architectural line-art flanking the outer cream edges of the booking pages.
// Keeps the central form & QR area completely clean, ignores pointer events, and hides on narrow screens.
export default function BookingBackdrop({ variant = "booking" }) {
  const isQr = variant === "qr";

  return (
    <div
      className={`booking-backdrop${isQr ? " is-qr" : ""}`}
      aria-hidden="true"
    >
      {/* Left flank: subtle storage roller-door bay & stacked cartons */}
      <svg
        className="booking-backdrop-art booking-backdrop-left"
        viewBox="0 0 260 540"
        fill="none"
        xmlns="http://www.w3.org/2000/svg"
      >
        <g stroke="currentColor" strokeWidth="1.35" strokeLinecap="round" strokeLinejoin="round">
          {/* Storage bay frame */}
          <rect x="22" y="42" width="166" height="208" rx="4" opacity="0.6" />
          <rect x="34" y="54" width="142" height="196" rx="2" opacity="0.45" />
          {/* Roller shutter slats */}
          <line x1="34" y1="74" x2="176" y2="74" opacity="0.4" />
          <line x1="34" y1="92" x2="176" y2="92" opacity="0.4" />
          <line x1="34" y1="110" x2="176" y2="110" opacity="0.4" />
          <line x1="34" y1="128" x2="176" y2="128" opacity="0.4" />
          <line x1="34" y1="146" x2="176" y2="146" opacity="0.4" />
          <line x1="34" y1="164" x2="176" y2="164" opacity="0.4" />
          <line x1="34" y1="182" x2="176" y2="182" opacity="0.4" />
          <line x1="34" y1="200" x2="176" y2="200" opacity="0.4" />
          <line x1="34" y1="218" x2="176" y2="218" opacity="0.4" />
          <rect x="88" y="232" width="34" height="6" rx="2" opacity="0.55" />

          {/* Stacked storage boxes below */}
          <g transform="translate(26, 294)" opacity="0.65">
            <rect x="0" y="76" width="94" height="72" rx="3" />
            <line x1="0" y1="96" x2="94" y2="96" opacity="0.5" />
            <rect x="36" y="76" width="22" height="20" opacity="0.5" />
            <rect x="94" y="94" width="66" height="54" rx="3" />
            <line x1="94" y1="110" x2="160" y2="110" opacity="0.5" />
            <rect x="24" y="14" width="76" height="62" rx="3" />
            <line x1="24" y1="32" x2="100" y2="32" opacity="0.5" />
            <rect x="52" y="14" width="18" height="18" opacity="0.5" />
            <line x1="-10" y1="148" x2="176" y2="148" opacity="0.4" />
          </g>
        </g>
      </svg>

      {/* Right flank: isometric storage unit silhouette & shelving */}
      <svg
        className="booking-backdrop-art booking-backdrop-right"
        viewBox="0 0 260 540"
        fill="none"
        xmlns="http://www.w3.org/2000/svg"
      >
        <g stroke="currentColor" strokeWidth="1.35" strokeLinecap="round" strokeLinejoin="round">
          {/* Isometric GoBox unit outline */}
          <g transform="translate(52, 54)" opacity="0.62">
            <polygon points="94,10 182,42 94,74 6,42" />
            <polygon points="6,42 94,74 94,186 6,154" />
            <polygon points="94,74 182,42 182,154 94,186" />
            {/* Door frame on front face */}
            <polygon points="22,68 78,88 78,176 22,156" opacity="0.6" />
            <line x1="22" y1="88" x2="78" y2="108" opacity="0.45" />
            <line x1="22" y1="108" x2="78" y2="128" opacity="0.45" />
            <line x1="22" y1="128" x2="78" y2="148" opacity="0.45" />
            {/* Side ribs */}
            <line x1="124" y1="63" x2="124" y2="175" opacity="0.35" />
            <line x1="154" y1="52" x2="154" y2="164" opacity="0.35" />
          </g>

          {/* Shelving rack & cartons below */}
          <g transform="translate(68, 290)" opacity="0.58">
            <line x1="10" y1="14" x2="10" y2="162" />
            <line x1="158" y1="14" x2="158" y2="162" />
            <line x1="10" y1="54" x2="158" y2="54" />
            <line x1="10" y1="106" x2="158" y2="106" />
            <line x1="10" y1="156" x2="158" y2="156" />
            <rect x="22" y="20" width="44" height="34" rx="2" />
            <rect x="74" y="28" width="68" height="26" rx="2" />
            <rect x="24" y="66" width="58" height="40" rx="2" />
            <rect x="92" y="72" width="52" height="34" rx="2" />
            <rect x="30" y="118" width="96" height="38" rx="2" />
          </g>
        </g>
      </svg>
    </div>
  );
}
