import test from "node:test";
import assert from "node:assert/strict";
import { getUnitStatistics } from "./unitStatistics.js";

test("Staff API physicalStatus counts all five dashboard states and occupancy", () => {
  const units = ["available", "available", "occupied", "reserved", "cleaning", "maintenance"]
    .map(physicalStatus => ({ physicalStatus }));
  assert.deepEqual(getUnitStatistics(units), {
    totalUnits: 6, vacantUnits: 2, occupiedUnits: 1, pendingUnits: 1,
    cleaningUnits: 1, maintenanceUnits: 1, occupancyRate: 17,
  });
});

test("physicalStatus takes precedence; legacy status is only a fallback", () => {
  const result = getUnitStatistics([
    { physicalStatus: "occupied", status: "available" },
    { physicalStatus: null, status: "vacant" },
    { status: "rented" }, { status: "pending" }, { status: "under_maintenance" },
    { physicalStatus: "out_of_service", status: "available" },
    { physicalStatus: "pending_inspection" }, {},
  ]);
  assert.deepEqual(result, {
    totalUnits: 8, vacantUnits: 1, occupiedUnits: 2, pendingUnits: 1,
    cleaningUnits: 0, maintenanceUnits: 1, occupancyRate: 25,
  });
});

test("empty facility has zero occupancy", () => {
  assert.deepEqual(getUnitStatistics([]), {
    totalUnits: 0, vacantUnits: 0, occupiedUnits: 0, pendingUnits: 0,
    cleaningUnits: 0, maintenanceUnits: 0, occupancyRate: 0,
  });
});
