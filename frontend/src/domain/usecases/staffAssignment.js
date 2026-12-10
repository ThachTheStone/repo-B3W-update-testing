// #70: GET /api/manager/facilities/{id}/staff returns each staff member with `employeeId`
// (= the staff user id), not `userId` or `id`. Reading the wrong field gave "undefined",
// which was sent as null and un-assigned the staff instead of assigning them.
export function staffOptionId(staff) {
  const id = staff?.employeeId ?? staff?.userId ?? staff?.id ?? staff?.employeeUserId;
  return id === undefined || id === null ? "" : String(id);
}

// "" means the FM chose "not assigned" on purpose. Anything else must be a positive id.
export function parseStaffSelection(value) {
  if (value === "" || value === undefined || value === null) return { ok: true, staffUserId: null };
  const id = Number(value);
  if (!Number.isInteger(id) || id <= 0) return { ok: false, staffUserId: null };
  return { ok: true, staffUserId: id };
}
