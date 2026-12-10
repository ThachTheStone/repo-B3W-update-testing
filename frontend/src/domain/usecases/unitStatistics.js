import { STORAGE_UNIT_STATUS } from "../../constants/rentalConstants.js";

export function getUnitStatistics(units) {
  // physicalStatus is the Staff API contract; status supports older responses.
  const count = (status, legacy) => units.filter(unit => {
    const value = String(unit.physicalStatus ?? unit.status ?? "").trim().toLowerCase();
    return value === status || value === legacy;
  }).length;
  const totalUnits = units.length;
  const occupiedUnits = count(STORAGE_UNIT_STATUS.OCCUPIED, "rented");
  return {
    totalUnits,
    vacantUnits: count(STORAGE_UNIT_STATUS.AVAILABLE, "vacant"),
    occupiedUnits,
    pendingUnits: count(STORAGE_UNIT_STATUS.RESERVED, "pending"),
    cleaningUnits: count(STORAGE_UNIT_STATUS.CLEANING, "cleaning"),
    maintenanceUnits: count(STORAGE_UNIT_STATUS.MAINTENANCE, "under_maintenance"),
    occupancyRate: totalUnits ? Math.round(occupiedUnits / totalUnits * 100) : 0,
  };
}
