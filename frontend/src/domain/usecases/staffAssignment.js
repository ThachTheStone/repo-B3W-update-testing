// Flow 2: map the facility staff list to the id the assign-staff API expects.
// GET /api/manager/facilities/{id}/staff returns each staff member with `employeeId`
// (that is the user id), not `userId` or `id`, so read `employeeId` first.
export function getStaffOptionId(staff) {
  const id = staff?.employeeId ?? staff?.userId ?? staff?.id;
  return id === undefined || id === null || id === "" ? "" : String(id);
}

// Turn the selected <option> value into the `staffUserId` sent to the API.
// "" means the FM chose "-- Chưa giao nhân viên --" (unassign on purpose) -> null.
// Anything else must be a positive integer; otherwise it is invalid and must NOT be sent,
// because the API treats null as "remove the assignment".
export function toStaffUserId(selected) {
  if (selected === undefined || selected === null || selected === "") return { ok: true, value: null };
  const value = Number(selected);
  return Number.isInteger(value) && value > 0 ? { ok: true, value } : { ok: false, value: null };
}
