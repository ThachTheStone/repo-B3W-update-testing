const labels = { small: "Small", medium: "Medium", large: "Large" };
export function storageSizeCode(unitType) {
  return Object.hasOwn(labels, unitType?.sizeCode) ? unitType.sizeCode : null;
}
export function storageSizeLabel(code) {
  return labels[code] || "Unclassified";
}
export function compactStorageType(unit) {
  const code = storageSizeCode(unit);
  if (!code) return unit.unitTypeName || "—";
  const mode = { standard: "Standard", frozen: "Frozen" }[unit.storageMode];
  return [storageSizeLabel(code), mode, unit.areaM2 != null ? `${unit.areaM2} m²` : null].filter(Boolean).join(" · ");
}
