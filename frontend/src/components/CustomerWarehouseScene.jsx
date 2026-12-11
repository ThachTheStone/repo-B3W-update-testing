import { useEffect, useId, useRef, useState } from "react";
import { useNavigate } from "react-router-dom";
import { useCustomerText } from "../hooks/useCustomerText";

// An illustrative entrance, not the physical layout of the customer's assigned units.
export default function CustomerWarehouseScene({ occupied, compact = false }) {
  const id = useId().replaceAll(":", "");
  const { tx } = useCustomerText();
  const navigate = useNavigate();
  const [opening, setOpening] = useState(false);
  const timer = useRef(null);
  useEffect(() => () => clearTimeout(timer.current), []);
  const rollerDoor = occupied && !compact;
  const label = tx(occupied ? "Mở kho của tôi ngay" : "Nhấn để bắt đầu thuê kho !");
  function openWarehouse() {
    if (timer.current !== null) return;
    setOpening(true);
    const reduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    timer.current = setTimeout(() => navigate(occupied ? "/customer/my-units" : "/storage"), reduced ? 100 : 2200);
  }
  return <div className={`warehouse-stage${compact ? " warehouse-compact" : ""}${opening ? " is-opening" : ""}`}>
    <button type="button" className="warehouse-model-button" onClick={openWarehouse} aria-label={label} aria-disabled={opening} aria-busy={opening}>
      <span className="warehouse-bubble">{opening ? tx("Đang mở cửa kho…") : compact ? tx("Xem kho ngay!") : label}</span>
      <svg className="warehouse-scene" viewBox="0 0 900 590" aria-hidden="true">
        <defs>
          <linearGradient id={`${id}-side`}><stop stopColor="#9c8871"/><stop offset="1" stopColor="#c2b19a"/></linearGradient>
          <linearGradient id={`${id}-door`} x2="0" y2="1"><stop stopColor={rollerDoor ? "#af9a7b" : "#758079"}/><stop offset="1" stopColor={rollerDoor ? "#8d775b" : "#4d5d56"}/></linearGradient>
          <linearGradient id={`${id}-inside`} x2="0" y2="1"><stop stopColor="#302f2a"/><stop offset="1" stopColor="#9d8868"/></linearGradient>
          <clipPath id={`${id}-entry`}><rect x="34" y="59" width="265" height="196"/></clipPath>
        </defs>
        <ellipse cx="456" cy="526" rx="310" ry="26" fill="#67533e" opacity=".12"/>
        <g className="warehouse-arrival"><g className="warehouse-body">
          <path d="M158 188 385 91 718 147 491 244Z" fill="#e9e0d0" stroke="#95836b" strokeWidth="3"/>
          {Array.from({length:11},(_,n)=><path key={n} d={`M${174+n*29} ${191+n*4.9}l227 -97`} stroke="#c1af93" strokeWidth="4"/>)}
          <path d="M491 244 718 147V430L491 527Z" fill={`url(#${id}-side)`} stroke="#95836b" strokeWidth="3"/>
          {Array.from({length:12},(_,n)=><path key={n} d={`M${506+n*18} ${239-n*7.8}v278`} stroke="#8e795c" opacity=".33" strokeWidth="5"/>)}
          <path d="M158 188 491 244V527L158 471Z" fill="#d8c8ad" stroke="#95836b" strokeWidth="3"/>
          {/* Draw every facade detail in the same 333 × 283 plane: equal 24px jambs. */}
          <g className="warehouse-front" transform="matrix(1 0.168168168 0 1 158 188)">
            <rect x="24" y="49" width="285" height="216" rx="2" fill="#6c6251"/>
            <rect x="30" y="55" width="273" height="204" fill="#423f35"/>
            <rect x="34" y="59" width="265" height="196" fill={`url(#${id}-inside)`}/>
            <g clipPath={`url(#${id}-entry)`}>
              <path d="M34 230 160 158 299 221V255H34Z" fill="#b8a17d"/>
              <path d="M64 174 108 156 152 171 108 191Z" fill="#e3c291"/>
              <path d="M64 174v51l44 13v-47Z" fill="#b38953"/><path d="M108 191 152 171v49l-44 18Z" fill="#cda46a"/>
              <path d="M197 210 227 197 261 208 228 223Z" fill="#e3c291"/><path d="M197 210v32l31 11v-30Z" fill="#b38953"/><path d="M228 223 261 208v32l-33 13Z" fill="#cda46a"/>
              {rollerDoor ? <g className="warehouse-roller">
                <rect x="34" y="59" width="265" height="196" fill={`url(#${id}-door)`}/>
                {Array.from({length:16},(_,n)=><g key={n}><path d={`M34 ${64+n*12}H299`} stroke="#7e6d56" strokeWidth="2"/><path d={`M34 ${66+n*12}H299`} stroke="#d8c9ae" opacity=".6"/></g>)}
                <path d="M34 248H299" stroke="#665d4d" strokeWidth="6"/>
                <rect x="145" y="233" width="43" height="9" rx="3" fill="#555247"/>
                <path d="M150 237h33" stroke="#d0c4ad" strokeWidth="2"/>
                <g className="warehouse-latch warehouse-roller-lock"><rect x="263" y="236" width="27" height="9" rx="2" fill="#cec7b5" stroke="#665f50"/><path d="M279 234v13" stroke="#665f50" strokeWidth="3"/></g>
              </g> : <>
                <g className="warehouse-leaf warehouse-leaf-left">
                  <rect x="34" y="59" width="132.5" height="196" fill={`url(#${id}-door)`}/>
                  {[49,72,95,118,141].map(x=><g key={x}><path d={`M${x} 68V246`} stroke="#a5afa5" opacity=".4" strokeWidth="5"/><path d={`M${x+3} 68V246`} stroke="#354d40" opacity=".4" strokeWidth="2"/></g>)}
                  <path d="M151 72V242" stroke="#d0cec0" strokeWidth="4"/>
                  {[88,220].map(y=><rect key={y} x="146" y={y} width="10" height="6" rx="1" fill="#8f9487"/>)}
                  <path d="M164.5 59V255" stroke="#35483c" strokeWidth="3"/>
                </g>
                <g className="warehouse-leaf warehouse-leaf-right">
                  <rect x="166.5" y="59" width="132.5" height="196" fill={`url(#${id}-door)`}/>
                  {[189,212,235,258,281].map(x=><g key={x}><path d={`M${x} 68V246`} stroke="#a5afa5" opacity=".4" strokeWidth="5"/><path d={`M${x+3} 68V246`} stroke="#354d40" opacity=".4" strokeWidth="2"/></g>)}
                  <path d="M182 72V242" stroke="#d0cec0" strokeWidth="4"/>
                  {[88,220].map(y=><rect key={y} x="177" y={y} width="10" height="6" rx="1" fill="#8f9487"/>)}
                  <path d="M168 59V255" stroke="#aab4a5" strokeWidth="2"/>
                </g>
              </>}
            </g>
            {!rollerDoor && <g className="warehouse-latch warehouse-double-latch">
              <rect x="120" y="151" width="93" height="13" rx="3" fill="#c3b69e" stroke="#5b594d" strokeWidth="2"/>
              <rect x="155.5" y="148" width="22" height="20" rx="2" fill="#e2d6bb" stroke="#5b594d" strokeWidth="2"/>
              <path d="M161 168v7h11v-7" stroke="#665f50" strokeWidth="3" fill="none"/>
            </g>}
            {/* Tracks and hinges remain on the jambs when either door opens. */}
            <path d="M30 55V259M303 55V259" stroke="#d7cfbe" strokeWidth="3"/>
            {!rollerDoor && [83,151,223].map(y=><g key={y}><rect x="28" y={y} width="11" height="13" rx="2" fill="#9ca18e" stroke="#5f6b5c"/><rect x="294" y={y} width="11" height="13" rx="2" fill="#9ca18e" stroke="#5f6b5c"/></g>)}
            <path d="M24 265H309" stroke="#766650" strokeWidth="5"/>
            <path d="M24 49H309" stroke="#ede5d5" strokeWidth="3"/>
            <rect x="110.5" y="13" width="112" height="23" rx="3" fill="#f8f4e9" stroke="#b8a98d"/>
            <text x="166.5" y="30" textAnchor="middle" fontFamily="inherit" fontSize="17" fontWeight="700" fill="#655744">GoBox</text>
          </g>
          <path d="M158 188 491 244 718 147" fill="none" stroke="#f4eee2" strokeWidth="5"/>
        </g></g>
      </svg>
      {compact && <span className="warehouse-caption">{tx("Kho của tôi")} →</span>}
    </button>
    <span className="sr-only" role="status">{opening ? tx("Đang mở cửa kho…") : ""}</span>
  </div>;
}
