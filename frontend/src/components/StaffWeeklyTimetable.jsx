import { useMemo, useState } from "react";
import { useLanguage } from "../context/LanguageContext";
import {
  SHIFT_KINDS,
  SHIFT_KIND_INFO,
  addDays,
  buildWeekGrid,
  dayKey,
  formatShiftTime,
  isoWeekNumber,
  shiftStatus,
  startOfWeek,
  weekDays,
} from "../domain/usecases/staffWeekTimetable";

// Màu theo loại ca, khớp với bảng phân ca của Quản lý cơ sở (Sáng xanh lá, Chiều cam, Đêm xanh dương, 24h tím).
const KIND_STYLE = {
  morning: "bg-[#dcfff1] text-[#216e4e] border-l-[#4bce97]",
  afternoon: "bg-[#fff4e5] text-[#8a4b00] border-l-[#f5a623]",
  night: "bg-[#e9f2ff] text-[#0055cc] border-l-[#579dff]",
  full: "bg-[#f3f0ff] text-[#5e4db2] border-l-[#9f8fef]",
};

const fmtDM = (d) => `${String(d.getDate()).padStart(2, "0")}/${String(d.getMonth() + 1).padStart(2, "0")}`;

export default function StaffWeeklyTimetable({ shifts = [], loading = false, error = "", onReload }) {
  const { lang } = useLanguage();
  const L = (vi, en) => (lang === "en" ? en : vi);
  const thisWeek = useMemo(() => startOfWeek(new Date()), []);
  const [weekStart, setWeekStart] = useState(thisWeek);

  const weekOptions = useMemo(
    () =>
      Array.from({ length: 17 }, (_, i) => {
        const start = addDays(thisWeek, (i - 8) * 7);
        const end = addDays(start, 6);
        return {
          value: dayKey(start),
          start,
          label: `${L("Tuần", "Week")} ${isoWeekNumber(start)} · ${fmtDM(start)} – ${fmtDM(end)}/${end.getFullYear()}`,
        };
      }),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [thisWeek, lang]
  );

  const days = weekDays(weekStart);
  const todayKey = dayKey(new Date());
  const { grid } = buildWeekGrid(shifts, weekStart);
  const dayNames = lang === "en"
    ? ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"]
    : ["Thứ 2", "Thứ 3", "Thứ 4", "Thứ 5", "Thứ 6", "Thứ 7", "Chủ nhật"];
  const statusLabel = {
    past: { text: L("Đã kết thúc", "Finished"), cls: "text-[#216e4e]" },
    current: { text: L("Đang diễn ra", "In progress"), cls: "text-[#0055cc]" },
    upcoming: { text: L("Sắp tới", "Upcoming"), cls: "text-slate-600" },
  };
  const weekEnd = days[6];
  const btn = "h-10 rounded-lg border border-slate-300 bg-white px-4 text-sm font-semibold text-slate-800 hover:bg-slate-50";

  return (
    <div className="space-y-5">
      <section className="rounded-xl border border-[#dce4ee] bg-white p-5 space-y-3">
        <label className="flex flex-col gap-1.5 text-[13px] font-semibold text-slate-600">
          {L("Tuần", "Week")}
          <select
            value={dayKey(weekStart)}
            onChange={(e) => {
              const opt = weekOptions.find((o) => o.value === e.target.value);
              if (opt) setWeekStart(opt.start);
            }}
            className="h-11 rounded-lg border border-slate-300 bg-white px-3 text-sm font-normal text-slate-900"
          >
            {weekOptions.map((o) => (
              <option key={o.value} value={o.value}>{o.label}</option>
            ))}
          </select>
        </label>
        <div className="flex flex-wrap gap-2.5">
          <button type="button" className={btn} onClick={() => setWeekStart(addDays(weekStart, -7))}>
            ← {L("Tuần trước", "Previous week")}
          </button>
          <button
            type="button"
            className="h-10 rounded-lg bg-[#0065ff] px-4 text-sm font-semibold text-white hover:bg-[#0052cc]"
            onClick={() => setWeekStart(thisWeek)}
          >
            {L("Tuần hiện tại", "This week")}
          </button>
          <button type="button" className={btn} onClick={() => setWeekStart(addDays(weekStart, 7))}>
            {L("Tuần sau", "Next week")} →
          </button>
          {onReload && (
            <button type="button" className={`${btn} ml-auto`} onClick={onReload} disabled={loading}>
              {loading ? L("Đang tải...", "Loading...") : L("Làm mới", "Refresh")}
            </button>
          )}
        </div>
      </section>

      <section className="rounded-xl border border-[#dce4ee] bg-white p-5 space-y-3">
        <h2 className="m-0 text-lg font-semibold text-[#0b1c30]">
          {L("Lịch làm việc tuần", "Weekly work schedule")} ({fmtDM(days[0])} – {fmtDM(weekEnd)})
        </h2>
        {error && <p role="alert" className="rounded-lg bg-red-50 p-3 text-sm text-red-700">{error}</p>}
        <div className="overflow-x-auto">
          <table className="w-full min-w-[900px] table-fixed border-collapse">
            <thead>
              <tr>
                <th scope="col" className="w-[120px] border border-[#dce4ee] bg-[#f7f8f9] p-3 text-left text-[13px] font-semibold">
                  {L("Ca", "Shift")}
                </th>
                {days.map((d, i) => {
                  const isToday = dayKey(d) === todayKey;
                  return (
                    <th
                      key={dayKey(d)}
                      scope="col"
                      className={`border border-[#dce4ee] p-3 text-sm font-semibold ${isToday ? "bg-[#e9f2ff] text-[#0055cc]" : "bg-[#f7f8f9] text-slate-900"}`}
                    >
                      {dayNames[i]} ({fmtDM(d)})
                      {isToday && <span className="block text-[11px] font-semibold">{L("HÔM NAY", "TODAY")}</span>}
                    </th>
                  );
                })}
              </tr>
            </thead>
            <tbody>
              {SHIFT_KINDS.map((kind) => (
                <tr key={kind}>
                  <th scope="row" className="border border-[#dce4ee] bg-white p-3 text-left align-top">
                    <span className="block text-sm font-semibold">{L(SHIFT_KIND_INFO[kind].vi, SHIFT_KIND_INFO[kind].en)}</span>
                    <span className="block text-xs font-normal text-slate-500">{SHIFT_KIND_INFO[kind].hours}</span>
                  </th>
                  {days.map((d) => {
                    const k = dayKey(d);
                    const cellShifts = grid[kind][k] || [];
                    return (
                      <td
                        key={k}
                        className={`h-24 border border-[#dce4ee] p-2 text-center align-middle ${k === todayKey ? "bg-[#f5f9ff]" : "bg-white"}`}
                      >
                        {loading ? (
                          <span className="text-slate-300">…</span>
                        ) : cellShifts.length === 0 ? (
                          <span className="text-slate-400">–</span>
                        ) : (
                          <div className="flex flex-col gap-1.5">
                            {cellShifts.map((s) => {
                              const st = statusLabel[shiftStatus(s)];
                              return (
                                <div
                                  key={`${s.shiftId}-${s.startsAt}`}
                                  className={`flex flex-col gap-0.5 rounded-md border-l-4 px-2.5 py-2 text-left ${KIND_STYLE[kind]}`}
                                >
                                  <strong className="text-[13px]">{L(SHIFT_KIND_INFO[kind].vi, SHIFT_KIND_INFO[kind].en)}</strong>
                                  <span className="text-xs">{formatShiftTime(s.startsAt)} – {formatShiftTime(s.endsAt)}</span>
                                  {s.facilityName && <span className="text-xs text-slate-600">{s.facilityName}</span>}
                                  <span className={`text-xs font-semibold ${st.cls}`}>{st.text}</span>
                                </div>
                              );
                            })}
                          </div>
                        )}
                      </td>
                    );
                  })}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        <p className="m-0 text-[13px] text-slate-500">
          {L("Lịch do Quản lý cơ sở xếp. Cần đổi ca, liên hệ Quản lý cơ sở.", "Shifts are scheduled by your facility manager. To swap a shift, contact your facility manager.")}
        </p>
      </section>
    </div>
  );
}
