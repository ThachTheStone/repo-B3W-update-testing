export function summarizeRentals(rentals, now = Date.now()) {
  const current = rentals.filter(r => !["ended", "terminated", "completed", "cancelled", "pending", "pending_payment"].includes((r.status || "").toLowerCase()));
  const expiring = current.filter(r => {
    const remaining = new Date(r.endDate).getTime() - now;
    return remaining >= 0 && remaining <= 7 * 86400000;
  });
  return { current, expiring };
}
