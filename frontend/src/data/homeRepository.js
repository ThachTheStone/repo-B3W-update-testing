import { storageSizeCode, storageSizeLabel } from "../domain/usecases/storageSize.js";
// Data layer: content & listing source for the Home (storage search & reservation) page.

export function getStorageTypeFilters() {
  return [
    { id: "all", label: "All Types", icon: "warehouse", desc: "Tất cả các loại bảo quản" },
    { id: "dry", label: "Dry Goods Storage", icon: "inventory_2", desc: "Kho khô tiêu chuẩn" },
    { id: "cold", label: "Cold / Seafood Freeze", icon: "ac_unit", desc: "Kho lạnh / Đông sâu" },
    { id: "warm", label: "Heated Warm Storage", icon: "device_thermostat", desc: "Kho sưởi ấm (22°C–26°C)" },
    { id: "climate", label: "Climate-Controlled", icon: "hvac", desc: "Kho kiểm soát nhiệt độ & độ ẩm" },
    { id: "locker", label: "Smart Locker", icon: "lock", desc: "Tủ khóa mini tự động" },
  ];
}

export function getSizeFilters(unitTypes = []) {
  const codes = new Set(unitTypes.map(storageSizeCode));
  return [{ id: "all", label: "All Sizes" }, ...["small", "medium", "large"]
    .filter(code => codes.has(code)).map(code => ({ id: code, label: storageSizeLabel(code) }))];
}

export function getRentalTerms() {
  return [
    { id: "month", label: "Month-to-Month", discount: "0%" },
    { id: "quarter", label: "3 Months (5% OFF)", discount: "5%" },
    { id: "half-year", label: "6 Months (10% OFF)", discount: "10%" },
    { id: "year", label: "12 Months (15% OFF)", discount: "15%" },
  ];
}

export function getSizeGuideTabs(unitTypes = []) {
  return ["small", "medium", "large"].flatMap(code => {
    const unit = unitTypes.find(type => storageSizeCode(type) === code);
    return unit ? [{ id: code, label: `${unit.widthM}m × ${unit.lengthM}m (${unit.areaM2} m²)`,
      title: storageSizeLabel(code), desc: unit.description || "" }] : [];
  });
}

export function getHomeHighlights() {
  return [
    {
      icon: "event_available",
      title: "Flexible Leases",
      text: "Rent month-to-month, cancel anytime online without cancellation penalties.",
    },
    {
      icon: "toll",
      title: "100% Transparent",
      text: "No hidden fees, security deposits refunded promptly upon move-out.",
    },
    {
      icon: "ac_unit",
      title: "Specialized Climate & Cold",
      text: "Dedicated sub-zero seafood freezer, 22°C–26°C heated rooms, and dual climate control.",
    },
    {
      icon: "lock",
      title: "Digital Keypad PIN",
      text: "Keyless 24/7 access to facility gate and unit via personal numeric PIN.",
    },
  ];
}
