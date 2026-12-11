import test from "node:test";
import assert from "node:assert/strict";
import { startOfWeek, weekDays, dayKey, isoWeekNumber, classifyShift, shiftStatus, buildWeekGrid, formatShiftTime } from "./staffWeekTimetable.js";

test("week starts on Monday and has 7 days", () => {
  const start = startOfWeek(new Date(2026, 11, 8)); // Tue 08/12/2026
  assert.equal(dayKey(start), "2026-12-07");
  const days = weekDays(start).map(dayKey);
  assert.equal(days.length, 7);
  assert.equal(days[6], "2026-12-13");
  assert.equal(dayKey(startOfWeek(new Date(2026, 11, 13))), "2026-12-07"); // Sunday stays in same week
  assert.equal(isoWeekNumber(new Date(2026, 11, 8)), 50);
});

test("shift kind comes from the template name, then from the start hour", () => {
  assert.equal(classifyShift({ shiftName: "Morning Shift" }), "morning");
  assert.equal(classifyShift({ shiftName: "Afternoon Shift" }), "afternoon");
  assert.equal(classifyShift({ shiftName: "Night Shift" }), "night");
  assert.equal(classifyShift({ shiftName: "24h Shift" }), "full");
  assert.equal(classifyShift({ shiftName: "Ca chiều" }), "afternoon");
  assert.equal(classifyShift({ shiftName: "Custom", startsAt: "2026-12-07T14:00:00Z", endsAt: "2026-12-07T22:00:00Z" }), "afternoon");
  assert.equal(classifyShift({ shiftName: "Custom", startsAt: "2026-12-07T08:00:00Z", endsAt: "2026-12-08T08:00:00Z" }), "full");
});

test("week grid places shifts by kind and day and sums hours", () => {
  const shifts = [
    { shiftId: 1, shiftName: "Afternoon Shift", startsAt: "2026-12-07T14:00:00Z", endsAt: "2026-12-07T22:00:00Z" },
    { shiftId: 2, shiftName: "Morning Shift", startsAt: "2026-12-01T06:00:00Z", endsAt: "2026-12-01T14:00:00Z" }, // previous week
  ];
  const { grid, count, hours } = buildWeekGrid(shifts, startOfWeek(new Date(2026, 11, 8)));
  assert.equal(count, 1);
  assert.equal(hours, 8);
  assert.equal(grid.afternoon["2026-12-07"].length, 1);
  assert.equal(grid.morning["2026-12-01"], undefined);
  assert.equal(formatShiftTime(shifts[0].startsAt), "14:00");
});

test("shift status compares wall-clock now with the shift window", () => {
  const s = { startsAt: "2026-12-07T14:00:00Z", endsAt: "2026-12-07T22:00:00Z" };
  assert.equal(shiftStatus(s, new Date(2026, 11, 8, 12, 0)), "past");
  assert.equal(shiftStatus(s, new Date(2026, 11, 7, 15, 0)), "current");
  assert.equal(shiftStatus(s, new Date(2026, 11, 7, 9, 0)), "upcoming");
});
