// Pure helpers for the staff weekly timetable (FAP-style grid: rows = shift types, columns = Mon..Sun).
// Shift times from /staff/shifts are local wall-clock times stored as UTC (same as StaffShiftSchedule),
// so dates and hours are read with the UTC getters.

export const SHIFT_KINDS = ["morning", "afternoon", "night", "full"];

export const SHIFT_KIND_INFO = {
  morning: { vi: "Ca sáng", en: "Morning shift", hours: "06:00 – 14:00" },
  afternoon: { vi: "Ca chiều", en: "Afternoon shift", hours: "14:00 – 22:00" },
  night: { vi: "Ca đêm", en: "Night shift", hours: "22:00 – 06:00" },
  full: { vi: "Ca 24h", en: "24h shift", hours: "08:00 – 08:00" },
};

const pad = (n) => String(n).padStart(2, "0");

export function dayKey(date) {
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`;
}

export function utcDayKey(iso) {
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return "";
  return `${d.getUTCFullYear()}-${pad(d.getUTCMonth() + 1)}-${pad(d.getUTCDate())}`;
}

// Monday 00:00 (local calendar) of the week containing `date`.
export function startOfWeek(date) {
  const d = new Date(date.getFullYear(), date.getMonth(), date.getDate());
  const offset = (d.getDay() + 6) % 7; // Monday = 0
  d.setDate(d.getDate() - offset);
  return d;
}

export function addDays(date, days) {
  const d = new Date(date.getFullYear(), date.getMonth(), date.getDate());
  d.setDate(d.getDate() + days);
  return d;
}

export function weekDays(weekStart) {
  return Array.from({ length: 7 }, (_, i) => addDays(weekStart, i));
}

// ISO-8601 week number, shown as "Tuần 50" like the FAP timetable.
export function isoWeekNumber(date) {
  const d = new Date(Date.UTC(date.getFullYear(), date.getMonth(), date.getDate()));
  const day = d.getUTCDay() || 7;
  d.setUTCDate(d.getUTCDate() + 4 - day);
  const yearStart = new Date(Date.UTC(d.getUTCFullYear(), 0, 1));
  return Math.ceil(((d - yearStart) / 86400000 + 1) / 7);
}

export function classifyShift(shift) {
  const name = String(shift?.shiftName || "").toLowerCase();
  if (name.includes("24")) return "full";
  if (name.includes("morning") || name.includes("sáng")) return "morning";
  if (name.includes("afternoon") || name.includes("chiều")) return "afternoon";
  if (name.includes("night") || name.includes("đêm") || name.includes("tối")) return "night";
  const start = new Date(shift?.startsAt);
  const end = new Date(shift?.endsAt);
  if (!Number.isNaN(start.getTime()) && !Number.isNaN(end.getTime()) && end - start >= 20 * 3600000) return "full";
  const hour = Number.isNaN(start.getTime()) ? 8 : start.getUTCHours();
  if (hour >= 5 && hour < 12) return "morning";
  if (hour >= 12 && hour < 20) return "afternoon";
  return "night";
}

export function shiftStatus(shift, now = new Date()) {
  // Wall-clock "now" expressed in the same UTC-as-local convention as the shift times.
  const nowAsUtc = Date.UTC(now.getFullYear(), now.getMonth(), now.getDate(), now.getHours(), now.getMinutes());
  const start = new Date(shift?.startsAt).getTime();
  const end = new Date(shift?.endsAt).getTime();
  if (Number.isNaN(start) || Number.isNaN(end)) return "upcoming";
  if (nowAsUtc >= end) return "past";
  if (nowAsUtc >= start) return "current";
  return "upcoming";
}

// grid[kind][dayKey] = [shift, ...] for the 7 days of the week.
export function buildWeekGrid(shifts, weekStart) {
  const keys = new Set(weekDays(weekStart).map(dayKey));
  const grid = Object.fromEntries(SHIFT_KINDS.map((k) => [k, {}]));
  let count = 0;
  let minutes = 0;
  for (const s of shifts || []) {
    const k = utcDayKey(s?.startsAt);
    if (!keys.has(k)) continue;
    const kind = classifyShift(s);
    (grid[kind][k] ||= []).push(s);
    count += 1;
    const span = new Date(s.endsAt) - new Date(s.startsAt);
    if (Number.isFinite(span) && span > 0) minutes += Math.round(span / 60000);
  }
  return { grid, count, hours: Math.round(minutes / 60) };
}

export function formatShiftTime(iso) {
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return "";
  return `${pad(d.getUTCHours())}:${pad(d.getUTCMinutes())}`;
}
