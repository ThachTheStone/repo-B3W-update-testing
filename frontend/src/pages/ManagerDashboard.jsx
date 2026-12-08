import { useLanguage } from "../context/LanguageContext";
import { useCallback, useEffect, useState } from "react";
import { Link } from "react-router-dom";
import managerService from "../api/managerCoreService";
import { useManagerFacility } from "../context/ManagerFacilityContext";
import { FacilityBarActions } from "../components/FacilitySwitcher";
import { GoodsSummary } from "../components/BookingGoods";
import { formatVnd } from "../lib/utils";
import { getStaffOptionId, toStaffUserId } from "../domain/usecases/staffAssignment";

export default function ManagerDashboard() {
  const { t, lang } = useLanguage();
  // #74: inline labels that had only English text.
  const L = (vi, en) => (lang === "en" ? en : vi);
  const { facilityId, loading: facilityLoading } = useManagerFacility();
  const [data, setData] = useState(null);
  const [checkIns, setCheckIns] = useState([]);
  const [staffList, setStaffList] = useState([]);
  const [staffDrafts, setStaffDrafts] = useState({});
  const [unitDrafts, setUnitDrafts] = useState({});
  const [swapOpenId, setSwapOpenId] = useState(null);
  const [busyReservationId, setBusyReservationId] = useState(null);
  const [checkInNotice, setCheckInNotice] = useState("");
  const [checkInError, setCheckInError] = useState("");
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  const loadDashboard = useCallback(async () => {
    if (!facilityId) {
      if (!facilityLoading) setLoading(false);
      return;
    }
    setLoading(true);
    setError("");
    try {
      const [dashRes, checkInsRes, staffRes] = await Promise.all([
        managerService.getDashboard(facilityId),
        managerService.getFacilityCheckIns(facilityId, { status: "confirmed" }).catch(() => []),
        managerService.getFacilityStaff(facilityId, { pageSize: 100 }).catch(() => ({ items: [] })),
      ]);
      setData(dashRes);
      const list = Array.isArray(checkInsRes) ? checkInsRes : [];
      setCheckIns(list);
      const staffItems = Array.isArray(staffRes?.items)
        ? staffRes.items
        : Array.isArray(staffRes)
        ? staffRes
        : [];
      setStaffList(staffItems.filter((s) => String(s.status || "active").toLowerCase() === "active"));
      setStaffDrafts((prev) => {
        const next = { ...prev };
        list.forEach((item) => {
          if (next[item.reservationId] === undefined) {
            next[item.reservationId] = item.assignedStaffId ? String(item.assignedStaffId) : "";
          }
        });
        return next;
      });
    } catch (err) {
      setError(err?.message || "Unable to load facility dashboard.");
    } finally {
      setLoading(false);
    }
  }, [facilityId, facilityLoading]);

  async function handleAssignStaff(reservationId) {
    const selectedStaffId = staffDrafts[reservationId];
    const staffUserId = toStaffUserId(selectedStaffId);
    setCheckInError("");
    setCheckInNotice("");
    if (!staffUserId.ok) {
      // Never send null for an invalid selection: the API would treat it as "remove the assignment".
      setCheckInError("Không xác định được nhân viên đã chọn. Vui lòng tải lại trang rồi chọn lại nhân viên.");
      return;
    }
    setBusyReservationId(reservationId);
    try {
      const res = await managerService.assignCheckInStaff(reservationId, {
        staffUserId: staffUserId.value,
      });
      setCheckInNotice(
        res?.assignedStaffName
          ? `Đã giao đơn ${res.reservationCode} cho nhân viên ${res.assignedStaffName}.`
          : `Đã gỡ phân công nhân viên cho đơn ${res?.reservationCode || reservationId}.`
      );
      await loadDashboard();
    } catch (err) {
      setCheckInError(err?.message || "Không thể giao việc nhận kho cho nhân viên.");
    } finally {
      setBusyReservationId(null);
    }
  }

  async function handleSwapUnit(item) {
    const draft = unitDrafts[item.reservationId] || {};
    const targetUnitId = draft.storageUnitId || item.availableBackupUnits?.[0]?.unitId;
    if (!targetUnitId) return;

    setBusyReservationId(item.reservationId);
    setCheckInError("");
    setCheckInNotice("");
    try {
      const res = await managerService.assignReservationUnit(item.reservationId, {
        storageUnitId: Number(targetUnitId),
        reason: draft.reason?.trim() || "Quản lý cơ sở điều phối đổi ô kho trước khi bàn giao",
      });
      setSwapOpenId(null);
      setCheckInNotice(
        `Đã đổi ô kho đơn ${res.reservationCode}: ${res.oldUnitCode || "—"} → ${res.newUnitCode}${
          res.customerNotifiedByEmail ? " (đã gửi email cho khách)." : "."
        }`
      );
      await loadDashboard();
    } catch (err) {
      setCheckInError(err?.message || "Không thể đổi ô kho cho đơn đặt chỗ.");
    } finally {
      setBusyReservationId(null);
    }
  }

  useEffect(() => {
    if (!facilityLoading && !facilityId) {
      setLoading(false);
    } else if (facilityId) {
      loadDashboard();
    }
  }, [facilityId, facilityLoading, loadDashboard]);

  const stats = {
    totalUnits: data?.totalUnits ?? 0,
    occupiedUnits: data?.occupiedUnits ?? 0,
    availableUnits: data?.availableUnits ?? 0,
    reservedUnits: data?.reservedUnits ?? 0,
    maintenanceUnits: data?.maintenanceUnits ?? 0,
    occupancyRate: data?.occupancyRate ?? (
      data?.totalUnits ? Math.round(((data?.occupiedUnits || 0) / data.totalUnits) * 100) : 0
    ),
    thisMonthRevenue: data?.thisMonthRevenue ?? 0,
    totalOutstandingDebt: data?.totalOutstandingDebt ?? 0,
    openTicketsCount: data?.openTicketsCount ?? 0,
    urgentTicketsCount: data?.urgentTicketsCount ?? 0,
    dailySchedule: {
      todayCheckInsCount: data?.dailySchedule?.todayCheckInsCount ?? 0,
      todayCheckOutsCount: data?.dailySchedule?.todayCheckOutsCount ?? 0,
      todayInspectionsCount: data?.dailySchedule?.todayInspectionsCount ?? 0,
    },
  };

  return (
    <div className="space-y-4">
      {/* Top Facility Bar Action: Refresh button placed in FacilitySwitcher */}
      <FacilityBarActions>
        <button
          type="button"
          onClick={loadDashboard}
          disabled={loading || facilityLoading || !facilityId}
          className="rounded-md border border-slate-200 bg-white px-3 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50 transition disabled:opacity-50"
        >
          {loading ? t("common.loading", "Đang tải...") : t("common.refresh", "Làm mới")}
        </button>
      </FacilityBarActions>

      {/* Error Banner */}
      {error && (
        <div role="alert" className="rounded-lg border border-red-200 bg-red-50 p-3 text-xs text-red-800">
          <p className="font-semibold">{error}</p>
          <button type="button" onClick={loadDashboard} className="mt-1 font-bold underline hover:no-underline">
            {t("common.refresh", "Thử lại")}
          </button>
        </div>
      )}

      {/* Loading state */}
      {loading && !data && (
        <div className="rounded-lg border border-slate-200 bg-white py-12 text-center text-xs text-slate-400">
          {t("common.loading", "Đang tải dữ liệu...")}
        </div>
      )}

      {/* Main Content */}
      {(!loading || data) && (
        <>
          {/* Top 4 Key KPI Cards */}
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
            {/* {t("manager.occupancy_rate", "Tỷ lệ lấp đầy")} */}
            <div className="rounded-lg border border-slate-200 bg-white p-4">
              <div className="text-xs font-semibold uppercase tracking-wider text-slate-500">
                {t("manager.occupancy_rate", "Tỷ lệ lấp đầy")}
              </div>
              <div className="mt-2 text-2xl font-bold text-slate-900">
                {Number(stats.occupancyRate || 0).toFixed(1)}%
              </div>
              <div className="mt-2 flex items-center justify-between text-xs text-slate-500">
                <span>{t("status.occupied", "Đang thuê")}: {stats.occupiedUnits} / {stats.totalUnits}</span>
                <span className="font-medium text-emerald-600">{t("status.available", "Trống")}: {stats.availableUnits}</span>
              </div>
              <div className="mt-2.5 h-1.5 w-full overflow-hidden rounded-full bg-slate-100">
                <div
                  className="h-full rounded-full bg-blue-600"
                  style={{ width: `${Math.min(100, Math.max(0, stats.occupancyRate))}%` }}
                />
              </div>
            </div>

            {/* This {t("manager.month_revenue", "Doanh thu kỳ này")} */}
            <div className="rounded-lg border border-slate-200 bg-white p-4">
              <div className="text-xs font-semibold uppercase tracking-wider text-slate-500">
                {t("manager.month_revenue", "Doanh thu kỳ này")}
              </div>
              <div className="mt-2 text-2xl font-bold text-slate-900">
                {formatVnd(stats.thisMonthRevenue)}
              </div>

            </div>

            {/* Outstanding Debt */}
            <div className="rounded-lg border border-slate-200 bg-white p-4">
              <div className="text-xs font-semibold uppercase tracking-wider text-slate-500">
                {t("manager.overdue_debt", "Nợ cước quá hạn")}
              </div>
              <div className="mt-2 text-2xl font-bold text-rose-600">
                {formatVnd(stats.totalOutstandingDebt)}
              </div>
              <div className="mt-2 flex items-center justify-between text-xs text-slate-500">
                <span>{t("manager.action_required", "Cần xử lý")}</span>
                <Link to="/manager/delinquent-cases" className="font-semibold text-rose-600 hover:underline">
                  {t("common.view", "Xem lại")} &rarr;
                </Link>
              </div>
            </div>

            {/* Open / Urgent Tickets */}
            <div className="rounded-lg border border-slate-200 bg-white p-4">
              <div className="text-xs font-semibold uppercase tracking-wider text-slate-500">
                {t("manager.open_tickets", "Sự cố đang mở")}
              </div>
              <div className="mt-2 flex items-baseline gap-2">
                <span className="text-2xl font-bold text-slate-900">{stats.openTicketsCount}</span>
                {stats.urgentTicketsCount > 0 && (
                  <span className="rounded bg-rose-50 px-1.5 py-0.5 text-xs font-semibold text-rose-600 border border-rose-200">
                    {stats.urgentTicketsCount} {t("tickets.urgent", "Khẩn cấp")}
                  </span>
                )}
              </div>
              <div className="mt-2 flex items-center justify-between text-xs text-slate-500">
                <span>{t("staff.tasks", "Nhiệm vụ")}</span>
                <Link to="/manager/tickets" className="font-semibold text-blue-600 hover:underline">
                  {t("common.view", "Xem")} &rarr;
                </Link>
              </div>
            </div>
          </div>

          {/* Row 2: Today's Daily Schedule & Inventory Overview */}
          <div className="grid grid-cols-1 gap-4 lg:grid-cols-3">
            {/* Today's Operational Schedule */}
            <div className="rounded-lg border border-slate-200 bg-white p-4">
              <div className="flex items-center justify-between border-b border-slate-100 pb-3">
                <h2 className="text-sm font-bold text-slate-900">{t("manager.today_schedule", "Lịch trình hôm nay")}</h2>
                <span className="rounded bg-slate-100 px-2 py-0.5 text-xs font-medium text-slate-600">
                  {t("common.realtime", "Trực tiếp")}
                </span>
              </div>

              <div className="mt-4 space-y-2">
                <div className="flex items-center justify-between rounded-md border border-slate-100 bg-slate-50/70 p-3">
                  <div>
                    <div className="text-xs font-bold text-slate-800">{t("manager.expected_checkin", "Khách nhận kho")}</div>

                  </div>
                  <div className="text-xl font-bold text-slate-900">
                    {stats.dailySchedule.todayCheckInsCount}
                  </div>
                </div>

                <div className="flex items-center justify-between rounded-md border border-slate-100 bg-slate-50/70 p-3">
                  <div>
                    <div className="text-xs font-bold text-slate-800">{L("Khách trả kho", "Move-outs")}</div>

                  </div>
                  <div className="text-xl font-bold text-slate-900">
                    {stats.dailySchedule.todayCheckOutsCount}
                  </div>
                </div>

                <div className="flex items-center justify-between rounded-md border border-slate-100 bg-slate-50/70 p-3">
                  <div>
                    <div className="text-xs font-bold text-slate-800">{t("manager.unit_inspections", "Kiểm tra ô kho")}</div>
                    <div className="text-xs text-slate-500">{L("Bảo trì và kiểm tra tình trạng", "Maintenance & condition review")}</div>
                  </div>
                  <div className="text-xl font-bold text-slate-900">
                    {stats.dailySchedule.todayInspectionsCount}
                  </div>
                </div>
              </div>

              <div className="mt-4 border-t border-slate-100 pt-3">
                <Link
                  to="/manager/tickets"
                  className="block text-center text-xs font-semibold text-blue-600 hover:underline"
                >
                  {L("Xem sự cố và nhiệm vụ của cơ sở →", "View Facility Tickets & Tasks →")}
                </Link>
              </div>
            </div>

            {/* Inventory Distribution */}
            <div className="rounded-lg border border-slate-200 bg-white p-4 lg:col-span-2">
              <div className="flex items-center justify-between border-b border-slate-100 pb-3">
                <h2 className="text-sm font-bold text-slate-900">{L("Phân bố trạng thái ô kho", "Unit Status Distribution")}</h2>
                <Link to="/manager/units" className="text-xs font-semibold text-blue-600 hover:underline">
                  {L("Ô kho và mặt bằng →", "Units & Layout →")}
                </Link>
              </div>

              <div className="mt-4 grid grid-cols-2 gap-2 sm:grid-cols-5">
                <div className="rounded-md border border-slate-200 bg-slate-50 p-3 text-center">
                  <div className="text-xs font-medium text-slate-500">{L("Tổng", "Total")}</div>
                  <div className="mt-1 text-xl font-bold text-slate-900">{stats.totalUnits}</div>
                  <div className="mt-0.5 text-xs text-slate-400">{L("Tất cả ô kho", "All Units")}</div>
                </div>
                <div className="rounded-md border border-blue-200 bg-blue-50/70 p-3 text-center">
                  <div className="text-xs font-medium text-blue-700">{L("Đang thuê", "Occupied")}</div>
                  <div className="mt-1 text-xl font-bold text-blue-900">{stats.occupiedUnits}</div>
                  <div className="mt-0.5 text-xs text-blue-600">{L("Đang hoạt động", "Active")}</div>
                </div>
                <div className="rounded-md border border-emerald-200 bg-emerald-50/70 p-3 text-center">
                  <div className="text-xs font-medium text-emerald-700">{L("Trống", "Available")}</div>
                  <div className="mt-1 text-xl font-bold text-emerald-900">{stats.availableUnits}</div>
                  <div className="mt-0.5 text-xs text-emerald-600">{L("Sẵn sàng", "Ready")}</div>
                </div>
                <div className="rounded-md border border-amber-200 bg-amber-50/70 p-3 text-center">
                  <div className="text-xs font-medium text-amber-700">{L("Đã giữ chỗ", "Reserved")}</div>
                  <div className="mt-1 text-xl font-bold text-amber-900">{stats.reservedUnits}</div>
                  <div className="mt-0.5 text-xs text-amber-600">{L("Chờ nhận kho", "Pending")}</div>
                </div>
                <div className="rounded-md border border-rose-200 bg-rose-50/70 p-3 text-center">
                  <div className="text-xs font-medium text-rose-700">{L("Bảo trì", "Maintenance")}</div>
                  <div className="mt-1 text-xl font-bold text-rose-900">{stats.maintenanceUnits}</div>
                  <div className="mt-0.5 text-xs text-rose-600">{L("Đang sửa", "Repair")}</div>
                </div>
              </div>
            </div>
          </div>
          {/* Row 3: Pending Check-ins — FM assigns Staff & swaps Units (Flow 2, D7/D13) */}
          <div className="rounded-lg border border-slate-200 bg-white p-4">
            <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-100 pb-3">
              <div>
                <h2 className="text-sm font-bold text-slate-900">
                  Việc nhận kho chờ bàn giao ({checkIns.length})
                </h2>
                <p className="text-xs text-slate-500">
                  Giao nhân viên phụ trách nhận kho và đổi ô kho (nếu cần) trước khi khách đến.
                </p>
              </div>
            </div>

            {checkInNotice && (
              <div className="mt-3 rounded-md border border-emerald-200 bg-emerald-50 px-3 py-2 text-xs font-medium text-emerald-800">
                {checkInNotice}
              </div>
            )}
            {checkInError && (
              <div role="alert" className="mt-3 rounded-md border border-rose-200 bg-rose-50 px-3 py-2 text-xs font-medium text-rose-800">
                {checkInError}
              </div>
            )}

            {checkIns.length === 0 ? (
              <div className="py-6 text-center text-xs text-slate-400">
                Hiện không có đơn đặt chỗ nào ở trạng thái chờ nhận kho (confirmed).
              </div>
            ) : (
              <div className="mt-3 space-y-3">
                {checkIns.map((item) => {
                  const isBusy = busyReservationId === item.reservationId;
                  const isSwapOpen = swapOpenId === item.reservationId;
                  const backupUnits = item.availableBackupUnits || [];
                  const draftUnit = unitDrafts[item.reservationId] || {};
                  return (
                    <div key={item.reservationId} className="rounded-lg border border-slate-200 bg-slate-50/60 p-3 text-xs">
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <div className="flex flex-wrap items-center gap-2">
                          <span className="font-bold text-slate-900">{item.reservationCode}</span>
                          <span className="rounded bg-blue-50 px-2 py-0.5 text-[11px] font-semibold text-blue-700 border border-blue-200">
                            Ô {item.assignedUnitCode || "Chưa gán"} · {item.unitTypeName}
                          </span>
                          <span
                            className={`rounded px-2 py-0.5 text-[11px] font-semibold border ${
                              item.assignedStaffName
                                ? "bg-emerald-50 text-emerald-700 border-emerald-200"
                                : "bg-amber-50 text-amber-700 border-amber-200"
                            }`}
                          >
                            {item.assignedStaffName ? `Staff: ${item.assignedStaffName}` : "Chưa giao Staff"}
                          </span>
                        </div>
                        <span className="text-slate-500">
                          Nhận kho: <strong className="text-slate-800">{item.startDate}</strong> → {item.endDate}
                        </span>
                      </div>

                      <div className="mt-1.5 flex flex-wrap items-center justify-between gap-2 text-slate-600">
                        <span>
                          Khách: <strong className="text-slate-800">{item.customerName}</strong> ({item.customerPhone || "—"})
                        </span>
                        <span className="font-semibold text-slate-800">{formatVnd(item.quotedTotal)}</span>
                      </div>

                      <GoodsSummary categories={item.goodsCategories} description={item.goodsDescription} />

                      <div className="mt-3 flex flex-wrap items-center justify-between gap-2 border-t border-slate-200 pt-2.5">
                        <div className="flex flex-wrap items-center gap-2">
                          <select
                            aria-label={`Chọn nhân viên cho đơn ${item.reservationCode}`}
                            value={staffDrafts[item.reservationId] ?? ""}
                            onChange={(e) =>
                              setStaffDrafts((prev) => ({ ...prev, [item.reservationId]: e.target.value }))
                            }
                            className="h-8 rounded-md border border-slate-300 bg-white px-2 text-xs text-slate-800"
                          >
                            <option value="">-- Chưa giao nhân viên --</option>
                            {staffList.map((st) => (
                              <option key={getStaffOptionId(st)} value={getStaffOptionId(st)}>
                                {st.fullName || st.name} ({st.email})
                              </option>
                            ))}
                          </select>
                          <button
                            type="button"
                            disabled={isBusy}
                            onClick={() => handleAssignStaff(item.reservationId)}
                            className="h-8 rounded-md bg-slate-900 px-3 text-xs font-semibold text-white hover:bg-slate-800 disabled:opacity-50"
                          >
                            {isBusy ? "Đang lưu..." : "Giao việc"}
                          </button>
                        </div>

                        {backupUnits.length > 0 && (
                          <button
                            type="button"
                            onClick={() => setSwapOpenId(isSwapOpen ? null : item.reservationId)}
                            className="h-8 rounded-md border border-amber-300 bg-amber-50 px-3 text-xs font-semibold text-amber-800 hover:bg-amber-100"
                          >
                            {isSwapOpen ? "Đóng đổi ô" : `Đổi ô kho (${backupUnits.length} ô trống)`}
                          </button>
                        )}
                      </div>

                      {isSwapOpen && backupUnits.length > 0 && (
                        <div className="mt-2.5 flex flex-wrap items-center gap-2 rounded-md border border-amber-200 bg-amber-50/70 p-2.5">
                          <select
                            value={draftUnit.storageUnitId || String(backupUnits[0].unitId)}
                            onChange={(e) =>
                              setUnitDrafts((prev) => ({
                                ...prev,
                                [item.reservationId]: { ...prev[item.reservationId], storageUnitId: e.target.value },
                              }))
                            }
                            className="h-8 rounded-md border border-amber-300 bg-white px-2 text-xs text-slate-800"
                          >
                            {backupUnits.map((bu) => (
                              <option key={bu.unitId} value={String(bu.unitId)}>
                                {bu.unitCode} ({bu.unitTypeName})
                              </option>
                            ))}
                          </select>
                          <input
                            type="text"
                            value={draftUnit.reason || ""}
                            onChange={(e) =>
                              setUnitDrafts((prev) => ({
                                ...prev,
                                [item.reservationId]: { ...prev[item.reservationId], reason: e.target.value },
                              }))
                            }
                            placeholder="Lý do đổi ô (tùy chọn)"
                            className="h-8 flex-1 min-w-[180px] rounded-md border border-amber-300 bg-white px-2.5 text-xs"
                          />
                          <button
                            type="button"
                            disabled={isBusy}
                            onClick={() => handleSwapUnit(item)}
                            className="h-8 rounded-md bg-amber-600 px-3 text-xs font-semibold text-white hover:bg-amber-700 disabled:opacity-50"
                          >
                            Xác nhận đổi ô
                          </button>
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        </>
      )}
    </div>
  );
}
