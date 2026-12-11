export const ILLUSTRATIVE_ROWS = 3;
export const ILLUSTRATIVE_COLS = 4;
export const ILLUSTRATIVE_UNIT_COUNT = ILLUSTRATIVE_ROWS * ILLUSTRATIVE_COLS;

// 2.5D Isometric architectural projection configuration (2:1 dimetric slope)
// +u: down-right along a row of 4 units
// +v: down-left across the 3 rows from back to front
// +z: straight up (cutaway wall height)
export const ISO_CONFIG = {
  viewWidth: 980,
  viewHeight: 576,
  originX: 520,
  originY: 108,
  scaleX: 0.85,
  scaleY: 0.425,
  bayWidthU: 96,
  bayDepthV: 66,
  bayHeightZ: 28,
  colGapU: 16,
  aisleDepthV: 94,
};

export function projectIso(u, v, z = 0) {
  const x = ISO_CONFIG.originX + (u - v) * ISO_CONFIG.scaleX;
  const y = ISO_CONFIG.originY + (u + v) * ISO_CONFIG.scaleY - z;
  return { x: Number(x.toFixed(2)), y: Number(y.toFixed(2)) };
}

export function isColdUnitCode(unitCode) {
  const code = String(unitCode || "").toUpperCase();
  return code.includes("-COLD-") || code.includes("-FRZ-") || code.startsWith("FRZ-");
}

export function classifyUnitLocationState(data) {
  if (!data) return "count_mismatch";
  if (!data.hasAssignedUnit) return "unassigned";

  const expected = Number(data.expectedUnitCount) || ILLUSTRATIVE_UNIT_COUNT;
  const units = Array.isArray(data.units) ? data.units : [];
  const actual = Number.isFinite(Number(data.actualUnitCount)) ? Number(data.actualUnitCount) : units.length;

  if (data.layoutIssueCode === "unit_count_mismatch" || actual !== expected) {
    return "count_mismatch";
  }

  if (units.length !== expected) {
    return "count_mismatch";
  }

  // Ensure every slot has a unique real unitId (never duplicate or fabricate cells)
  const uniqueIds = new Set(units.map((u) => Number(u?.unitId)).filter((id) => Number.isInteger(id) && id > 0));
  if (uniqueIds.size !== expected) {
    return "count_mismatch";
  }

  const customerMatches = units.filter((u) => Boolean(u?.isCustomerUnit));
  if (!data.hasMapLayout || customerMatches.length !== 1) {
    return "not_in_map";
  }

  return "ready";
}

export function buildIllustrativeSlots(units = []) {
  if (!Array.isArray(units) || units.length !== ILLUSTRATIVE_UNIT_COUNT) {
    return [];
  }

  const colPitch = ISO_CONFIG.bayWidthU + ISO_CONFIG.colGapU;
  const rowPitch = ISO_CONFIG.bayDepthV + ISO_CONFIG.aisleDepthV;

  return units.map((unit, idx) => {
    const rowIndex =
      Number.isInteger(unit.rowIndex) && unit.rowIndex >= 0 && unit.rowIndex < ILLUSTRATIVE_ROWS
        ? unit.rowIndex
        : Math.floor(idx / ILLUSTRATIVE_COLS);
    const colIndex =
      Number.isInteger(unit.colIndex) && unit.colIndex >= 0 && unit.colIndex < ILLUSTRATIVE_COLS
        ? unit.colIndex
        : idx % ILLUSTRATIVE_COLS;

    const u = colIndex * colPitch;
    const v = rowIndex * rowPitch;
    const du = ISO_CONFIG.bayWidthU;
    const dv = ISO_CONFIG.bayDepthV;
    const dz = ISO_CONFIG.bayHeightZ;
    const center = projectIso(u + du / 2, v + dv / 2, dz / 2);

    return {
      unitId: Number(unit.unitId),
      unitCode: String(unit.unitCode || "").trim(),
      isCold: isColdUnitCode(unit.unitCode),
      rowIndex,
      colIndex,
      isCustomerUnit: Boolean(unit.isCustomerUnit),
      u,
      v,
      du,
      dv,
      dz,
      centerX: center.x,
      centerY: center.y,
    };
  });
}

export function formatCustomerUnitTooltip(unitCode, lang = "vi") {
  const code = String(unitCode || "").trim();
  if (lang === "en") {
    return code ? `Your unit · ${code}` : "Your unit";
  }
  return code ? `Kho của bạn · ${code}` : "Kho của bạn";
}
