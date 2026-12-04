// Front view of a storage rack with two workers. Colours and motion: genesis-ui.css, "Shelf illustration".
// Each row: shelf height, then boxes as [x, width, height].
const ROWS = [
  [96, [[30, 54, 44], [90, 66, 56], [162, 46, 34], [230, 60, 50], [296, 50, 60], [360, 64, 40], [440, 52, 52]]],
  [204, [[28, 64, 58], [98, 50, 38], [154, 58, 62], [236, 48, 46], [290, 70, 56], [368, 48, 64], [432, 60, 42]]],
  [312, [[34, 70, 62], [110, 58, 46], [240, 66, 60], [312, 52, 40], [372, 62, 58], [442, 50, 50]]],
];

function Person({ x, children }) {
  return (
    <g transform={`translate(${x} 380) scale(1.45)`}>
      <ellipse cy="1" rx="16" ry="2.5" className="s-shadow" />
      <path d="M-9-38H9l3 20H8V0H2v-16h-4V0h-6v-18h-4z" className="s-person" />
      <circle cy="-48" r="8" className="s-person" />
      <path d="M-9-49q0-10 9-10t9 10h5v2.5H-9z" className="s-cap" />
      {children}
    </g>
  );
}

export default function ShelfIllustration({ title }) {
  return (
    <svg className="g5-shelf" viewBox="0 0 530 392" role="img" aria-label={title}>
      {ROWS.map(([y, boxes], row) => (
        <g key={y}>
          {boxes.map(([x, w, h], i) => (
            <g key={x}>
              <rect x={x} y={y - h} width={w} height={h} rx="2" className={`s-box s-box-${(i * 3 + row) % 4}`} />
              <rect x={x + w / 2 - 4} y={y - h} width="8" height={h * 0.36} className="s-tape" />
              <path d={`M${x + 7} ${y - 9}h${w * 0.26}`} className="s-label" />
            </g>
          ))}
          <rect x="10" y={y} width="500" height="11" className="s-beam" />
        </g>
      ))}
      {[10, 216, 504].map((x) => (
        <rect key={x} x={x} y="14" width="10" height="366" className="s-post" />
      ))}
      <rect y="380" width="530" height="4" className="s-floor" />

      <Person x={120}>
        <g className="s-clipboard">
          <rect x="8" y="-38" width="15" height="19" rx="1.5" className="s-cap" />
          <path d="M11-33h9M11-29h9M11-25h6" className="s-ink" />
        </g>
      </Person>
      <g className="s-trolley">
        <Person x={440}>
          <path d="M-11-30L-17-3h-30" className="s-cart" />
          <circle cx="-22" r="3" className="s-post" />
          <circle cx="-42" r="3" className="s-post" />
          <rect x="-45" y="-21" width="24" height="17" className="s-box s-box-1" />
          <rect x="-41" y="-36" width="16" height="15" className="s-box s-box-0" />
        </Person>
      </g>
    </svg>
  );
}
