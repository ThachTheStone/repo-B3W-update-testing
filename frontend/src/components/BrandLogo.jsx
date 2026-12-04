// Flat geometric mark: a "G" whose crossbar is a storage box.
export function BrandMark({ className = "" }) {
  return (
    <svg viewBox="0 0 64 64" className={`g5-mark ${className}`} fill="currentColor" aria-hidden="true">
      <path d="M64 0H32a32 32 0 0 0 0 64h3V45h-3a13 13 0 0 1 0-26h32z" />
      <path className="g5-mark-box" d="M40 30h24v34H40z" />
    </svg>
  );
}

export default function BrandLogo() {
  return (
    <span className="g5-logo" role="img" aria-label="GoBox">
      <BrandMark />
      <span className="g5-logo-text" aria-hidden="true">
        <span>GoBox</span>
        <small>Self Storage</small>
      </span>
    </span>
  );
}
