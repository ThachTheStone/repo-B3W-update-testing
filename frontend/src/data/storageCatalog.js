import { useEffect, useMemo, useState } from "react";
import catalogApi from "../services/api/catalogApi";

// Shared data for the public "Xem kho" pages and the "Đặt kho ngay" flow:
// facilities, unit types and what is free right now, grouped as offers (facility × unit type).

// Vietnamese labels and usage hints per unit-type code (the API names are English).
export const TYPE_INFO = {
  "MINI-DRY": { vi: "Tủ khô mini", group: "MINI", fits: "Vali, hồ sơ, đồ theo mùa" },
  "S-DRY": { vi: "Kho khô S", group: "S", fits: "Đồ một phòng ngủ nhỏ, xe máy, thùng đồ" },
  "S-SEAFOOD": { vi: "Kho lạnh S", group: "S", fits: "Hàng thủy hải sản, thực phẩm cần giữ lạnh" },
  "M-DRY": { vi: "Kho khô M", group: "M", fits: "Đồ căn hộ 1–2 phòng ngủ, hàng khô" },
  "M-WARM": { vi: "Kho ấm M", group: "M", fits: "Đồ gỗ, nhạc cụ, đồ cần tránh ẩm lạnh" },
  "M-SEAFOOD": { vi: "Kho đông lạnh M", group: "M", fits: "Hải sản, thực phẩm đông lạnh" },
  "L-WARM": { vi: "Kho ấm L", group: "L", fits: "Đồ cả căn hộ, hàng kinh doanh" },
  "XL-CLIMATE": { vi: "Kho điều hòa XL", group: "XL", fits: "Kho doanh nghiệp, hàng cần ổn định nhiệt độ" },
};

export const SIZE_GROUPS = [
  ["MINI", "1 m²"], ["S", "3 m²"], ["M", "6 m²"], ["L", "10 m²"], ["XL", "16 m²"],
];

// Unit types with air conditioning ("máy lạnh"): the climate-controlled ones such as XL-CLIMATE.
export function hasAirCon(t) {
  return /climate|air.?con/i.test(`${t?.code || ""} ${t?.name || ""}`);
}

export const money = (v) => (v == null ? "—" : `${new Intl.NumberFormat("vi-VN").format(Math.round(v))} đ`);
export const num = (v) => new Intl.NumberFormat("vi-VN", { maximumFractionDigits: 1 }).format(v);

export function typeLabel(t) {
  const info = TYPE_INFO[t?.code];
  return info ? `${info.vi} · ${num(t.areaM2)} m²` : t?.name || "Kho";
}

export function typeDims(t) {
  return t ? `${num(t.lengthM)} × ${num(t.widthM)} × ${num(t.heightM)} m` : "";
}

export function useStorageCatalog() {
  const [state, setState] = useState({ loading: true, error: "", facilities: [], types: [], unitsByFacility: {} });
  const [reload, setReload] = useState(0);

  useEffect(() => {
    let active = true;
    setState((s) => ({ ...s, loading: true, error: "" }));
    (async () => {
      try {
        const [facilities, types] = await Promise.all([catalogApi.getFacilities(), catalogApi.getUnitTypes()]);
        const lists = await Promise.all(facilities.map((f) => catalogApi.getAvailableUnits(f.id).catch(() => [])));
        const unitsByFacility = Object.fromEntries(facilities.map((f, i) => [f.id, lists[i]]));
        if (active) setState({ loading: false, error: "", facilities, types, unitsByFacility });
      } catch (err) {
        if (active) setState((s) => ({ ...s, loading: false, error: err?.message || "Không tải được danh sách kho." }));
      }
    })();
    return () => { active = false; };
  }, [reload]);

  // One offer per facility × unit type, including types that are full right now (count 0).
  const offers = useMemo(() => {
    const out = [];
    for (const f of state.facilities) {
      const units = state.unitsByFacility[f.id] || [];
      for (const t of state.types) {
        const free = units.filter((u) => u.unitTypeId === t.id);
        const rates = free.map((u) => u.customMonthlyRate ?? u.monthlyRate).filter((r) => r > 0);
        out.push({
          key: `${f.id}-${t.id}`,
          facility: f,
          type: t,
          group: TYPE_INFO[t.code]?.group || "M",
          count: free.length,
          fromRate: rates.length ? Math.min(...rates) : null,
          units: free,
        });
      }
    }
    return out;
  }, [state.facilities, state.types, state.unitsByFacility]);

  return { ...state, offers, retry: () => setReload((n) => n + 1) };
}
