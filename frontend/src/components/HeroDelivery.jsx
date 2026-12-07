// Decorative delivery loop drawn over the hero scene (same 1600x500 viewBox):
// a truck arrives, a worker carries boxes into a unit, then the truck leaves.
// Timing and day/night colours live in genesis-ui.css under "Delivery truck".
function Wheel({ cx }) {
  return (
    <g className="g5-wheel">
      <circle cx={cx} cy="470" r="14" className="t-tyre" />
      <circle cx={cx} cy="470" r="6.5" className="t-hub" />
      <path d={`M${cx - 6} 470h12M${cx} 464v12`} className="t-spoke" />
    </g>
  );
}

export default function HeroDelivery() {
  return (
    <svg className="g5-scene-art g5-delivery" viewBox="0 0 1600 500" aria-hidden="true" focusable="false">
      {/* Open unit: grows upward like a door rolling up */}
      <g className="g5-unit-open">
        <rect x="933" y="382" width="58" height="76" className="t-room" />
        <path d="M940 458v-18h18v18zM960 458v-24h22v24zM945 440v-14h14v14z" className="t-stock" />
      </g>

      <g className="g5-worker">
        <g className="g5-worker-bob">
          <circle cx="918" cy="430" r="7.5" className="t-skin" />
          <path d="M909 440h18l3 20h-4v18h-6v-16h-4v16h-6v-18h-4z" className="t-person" />
          <g className="g5-carry">
            <rect x="922" y="441" width="20" height="17" className="t-box" />
            <path d="M932 441v17" className="t-tape" />
          </g>
        </g>
      </g>

      <g className="g5-truck">
        <ellipse cx="818" cy="484" rx="108" ry="5" className="t-shadow" />
        <path d="M730 452L520 438V494L730 462z" className="t-beam" />
        <rect x="785" y="376" width="128" height="84" rx="4" className="t-cargo" />
        <rect x="785" y="440" width="128" height="10" className="t-stripe" />
        <text x="849" y="424" textAnchor="middle" className="t-name">GOBOX</text>
        <path d="M782 460V398h-28q-8 0-12 8l-12 26q-4 3-4 10v18z" className="t-cab" />
        <path d="M774 406h-18q-4 0-6 5l-8 19h32z" className="t-window" />
        <rect x="725" y="446" width="7" height="9" rx="2" className="t-lamp" />
        <rect x="908" y="446" width="5" height="10" className="t-tail" />
        <rect x="726" y="458" width="188" height="8" className="t-frame" />
        <Wheel cx={762} />
        <Wheel cx={878} />
      </g>
    </svg>
  );
}
