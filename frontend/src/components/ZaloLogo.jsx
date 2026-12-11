import zaloIconUrl from "../assets/brand/zalo-icon.svg";

// Official Zalo icon asset sourced from Wikimedia Commons (File:Icon_of_Zalo.svg, pure vector paths).
// See frontend/src/assets/brand/ZALO-PROVENANCE.txt for source details.
export default function ZaloLogo({ size = 26, className = "" }) {
  return (
    <img
      src={zaloIconUrl}
      alt=""
      width={size}
      height={size}
      aria-hidden="true"
      draggable={false}
      className={className}
      style={{ display: "block", width: `${size}px`, height: `${size}px`, objectFit: "contain" }}
    />
  );
}
