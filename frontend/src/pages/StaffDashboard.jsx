import { getUnitStatistics } from "../domain/usecases/unitStatistics";
import { useEffect, useMemo, useRef, useState } from "react";

import { useNavigate, useSearchParams } from "react-router-dom";

import AdminSidebar from "../components/AdminSidebar";

import AdminTopbar from "../components/AdminTopbar";

import "../styles/admin.css";

import "../styles/admin-reference.css";

import "../styles/admin-tasks.css";

import StaffWeeklyTimetable from "../components/StaffWeeklyTimetable";

import staffShiftService from "../api/staffShiftService";

import { SHIFT_KIND_INFO, classifyShift, dayKey, formatShiftTime, shiftStatus, utcDayKey } from "../domain/usecases/staffWeekTimetable";

import StaffReservationLookup from "../components/StaffReservationLookup";

import StaffMoveOutTab from "../components/StaffMoveOutTab";
import StaffAccessEventsPanel from "../components/StaffAccessEventsPanel";

import StaffFacilityUnits from "../components/StaffFacilityUnits";

import StaffTaskStatus from "../components/StaffTaskStatus";

import StaffAssignedTicketModal from "../components/StaffAssignedTicketModal";



import { hasCapability, CAPABILITIES } from "../constants/roles";

import { useAuth } from "../hooks/useAuth";

import staffFacilityService from "../api/staffFacilityService";

import staffReservationService from "../api/staffReservationService";

import staffSupportService from "../api/staffSupportService";

import staffTaskService from "../api/staffTaskService";
import staffMoveOutService from "../api/staffMoveOutService";

import facilityService from "../api/facilityService";

import { RESERVATION_STATUS } from "../constants/rentalConstants";

import { TICKET_STATUS } from "../constants/ticketConstants";

import { useSignalR } from "../context/SignalRContext";

import { useLanguage } from "../context/LanguageContext";



function getTaskTypeLabel(type, isVi) {

  switch (type?.toLowerCase()) {

    case "support":

      return isVi ? "Hỗ trợ" : "Support";

    case "inspection":

      return isVi ? "Kiểm tra" : "Inspection";

    case "maintenance":

      return isVi ? "Bảo trì" : "Maintenance";

    case "check_in":

      return isVi ? "Nhận kho" : "Check-in";

    case "check_out":

      return isVi ? "Trả kho" : "Check-out";

    case "other":

      return isVi ? "Khác" : "Other";

    default:

      return type ? type.replaceAll("_", " ") : "";

  }

}



export default function StaffDashboard({ initialTab = "overview" }) {

  const { user, logout } = useAuth();

  const { t, translateStatus, lang } = useLanguage();

  const { subscribe, joinFacility, recentEvent } = useSignalR();



  const storageKey = user?.id ? `staff_selected_facility_id_${user.id}` : "staff_selected_facility_id";



  // Cơ sở vận hành đang chọn — được xác định từ API /staff/my-facility (phân công thật của nhân viên),

  // chỉ dùng giá trị lưu ở localStorage nếu đã từng được xác định trước đó trong phiên này.

  const [selectedFacilityId, setSelectedFacilityId] = useState(

    () => localStorage.getItem(storageKey) || null

  );

  const [myFacilityInfo, setMyFacilityInfo] = useState(null);

  // Mục đang mở lấy từ URL (?tab=...) để menu trái dùng link như trang Quản lý.
  const [searchParams] = useSearchParams();
  const navigate = useNavigate();
  const STAFF_TABS = ["overview", "checkin", "moveout", "issues", "shifts", "units", "access"];
  const tabParam = searchParams.get("tab");
  const baseTab = initialTab === "overdue" ? "checkin" : initialTab;
  const activeTab = STAFF_TABS.includes(tabParam) ? tabParam : baseTab;
  const tabPath = (tab) => (tab === "overview" ? "/staff/dashboard" : tab === "shifts" ? "/staff/shifts" : `/staff/dashboard?tab=${tab}`);
  const setActiveTab = (tab) => navigate(tabPath(tab));
  const [mobileSidebarOpen, setMobileSidebarOpen] = useState(false);
  const [sidebarCollapsed, setSidebarCollapsed] = useState(() => {
    try {
      return localStorage.getItem("staff_sidebar_collapsed") === "1";
    } catch {
      return false;
    }
  });
  const toggleSidebarCollapsed = () =>
    setSidebarCollapsed((prev) => {
      try {
        localStorage.setItem("staff_sidebar_collapsed", prev ? "0" : "1");
      } catch {
        // Bỏ qua nếu trình duyệt chặn localStorage.
      }
      return !prev;
    }); // 'overview' | 'checkin' | 'moveout' | 'units' | 'shifts' | 'issues' | 'access'



  // Dynamic Metrics State

  const [facilities, setFacilities] = useState([]);

  const [units, setUnits] = useState([]);

  const [reservations, setReservations] = useState([]);

  const [tasks, setTasks] = useState([]);

  const [supportTickets, setSupportTickets] = useState([]);

  const [selectedTicket, setSelectedTicket] = useState(null);

  const [loadingMetrics, setLoadingMetrics] = useState(true);



  const [moveOuts, setMoveOuts] = useState([]);



  // Single unified filter for Tasks inside Issues tab: 'all' | 'active' | 'done' | 'support' | 'inspection'

  const [taskFilter, setTaskFilter] = useState("all");



  const requestId = useRef(0);

  // Lịch làm việc của nhân viên (dùng cho trang Lịch làm việc, lời chào và menu trái)
  const [myShifts, setMyShifts] = useState([]);
  const [shiftsLoading, setShiftsLoading] = useState(true);
  const [shiftsError, setShiftsError] = useState("");

  const loadMyShifts = async () => {
    setShiftsLoading(true);
    setShiftsError("");
    try {
      const data = await staffShiftService.getMyShifts(selectedFacilityId ? { facilityId: selectedFacilityId } : {});
      setMyShifts(Array.isArray(data) ? data : []);
    } catch (err) {
      setShiftsError(err?.message || (lang === "en" ? "Unable to load the work schedule." : "Không thể tải lịch làm việc."));
    } finally {
      setShiftsLoading(false);
    }
  };

  useEffect(() => {
    loadMyShifts();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [selectedFacilityId]);



  // Fetch all real-time operational data from backend

  const loadDashboardData = async (facilityId = selectedFacilityId) => {

    const currentRequest = ++requestId.current;

    setLoadingMetrics(true);



    try {

            const [unitsRes, rsvRes, tasksRes, ticketsRes, facilitiesRes, moveOutsRes] = await Promise.allSettled([
        staffFacilityService.getUnits(Number(facilityId)),
        staffReservationService.lookup("", facilityId),
        staffTaskService.getTasks(facilityId),
        staffSupportService.getTickets({ facilityId: Number(facilityId) }),
        facilityService.getFacilities(),
        staffMoveOutService.getMoveOuts({ facilityId: Number(facilityId) }),
      ]);



      if (currentRequest !== requestId.current) return;



      if (unitsRes.status === "fulfilled") setUnits(unitsRes.value || []);

      if (rsvRes.status === "fulfilled") setReservations(rsvRes.value || []);

      if (tasksRes.status === "fulfilled") setTasks(tasksRes.value || []);

      if (ticketsRes.status === "fulfilled") setSupportTickets(ticketsRes.value || []);

      if (facilitiesRes.status === "fulfilled") setFacilities(facilitiesRes.value || []);
      if (moveOutsRes?.status === "fulfilled") setMoveOuts(moveOutsRes.value || []);

    } catch (err) {

      console.error("Failed to load dashboard metrics:", err);

    } finally {

      if (currentRequest === requestId.current) {

        setLoadingMetrics(false);

      }

    }

  };



  // Xác định cơ sở nhân viên thực sự được phân công và đồng bộ cache theo user

  useEffect(() => {

    let cancelled = false;

    staffFacilityService

      .getMyFacility()

      .then((info) => {

        if (cancelled || !info?.facilityId) return;

        setMyFacilityInfo(info);

        const assignedId = String(info.facilityId);

        setSelectedFacilityId((current) => {

          if (current !== assignedId) {

            localStorage.setItem(storageKey, assignedId);

            return assignedId;

          }

          return current;

        });

      })

      .catch((err) => {

        console.error("Failed to resolve staff's assigned facility:", err);

      });

    return () => {

      cancelled = true;

    };

  }, [user?.id, storageKey]);



  useEffect(() => {
    if (!selectedFacilityId) return;
    const facId = Number(selectedFacilityId);
    if (Number.isFinite(facId) && facId > 0) {
      joinFacility(facId);
    }
    loadDashboardData(selectedFacilityId);

    return () => {
      requestId.current++;
    };
  }, [selectedFacilityId, joinFacility]);

  // Real-time synchronization via SignalR
  useEffect(() => {
    if (!recentEvent) return;
    const t = recentEvent.type;
    if (t === "ticket" || t === "task" || t === "notification" || t === "unit" || t === "reservation_confirmed") {
      loadDashboardData(selectedFacilityId);
    }
    // #100: FM assigning a shift sends TaskAssigned; refresh the work schedule as the old StaffShiftSchedule did.
    if (t === "task") loadMyShifts();
  }, [recentEvent, selectedFacilityId]);



  useEffect(() => {

    const unsubTicket = subscribe("TicketUpdated", () => {

      loadDashboardData(selectedFacilityId);

    });

    const unsubTask = subscribe("TaskAssigned", () => {

      loadDashboardData(selectedFacilityId);

    });

    return () => {

      unsubTicket();

      unsubTask();

    };

  }, [subscribe, selectedFacilityId]);



  // Derived real KPI statistics

  const { totalUnits, vacantUnits, occupiedUnits, pendingUnits, cleaningUnits, maintenanceUnits, occupancyRate } = getUnitStatistics(units);

  // Khử trùng lặp nhiệm vụ: Mỗi TicketId / TicketNo chỉ hiển thị DUY NHẤT 1 bản ghi nhiệm vụ

  const dedupedTasks = useMemo(() => {

    const map = new Map();

    for (const task of tasks) {
      // Phân loại: Nghiệm thu trả kho thuộc về quy trình Trả kho, KHÔNG đưa vào tab Sự cố
      if (
        task.taskType === "inspection" ||
        task.title?.includes("Nghiệm thu trả kho") ||
        task.title?.toLowerCase().includes("nghiệm thu")
      ) {
        continue;
      }

      let key = `task_${task.id}`;

      if (task.ticketId) {
        key = `ticket_${task.ticketId}`;
      } else if (task.title && task.title.startsWith("[Sự cố #")) {
        const match = task.title.match(/\[Sự cố #([^\]]+)\]/);
        if (match) key = `ticket_${match[1]}`;
      }



      if (!map.has(key)) {

        map.set(key, task);

      } else {

        const existing = map.get(key);

        const existingTime = new Date(existing.updatedAt || existing.createdAt || 0).getTime();

        const curTime = new Date(task.updatedAt || task.createdAt || 0).getTime();

        const existingDone = existing.status === "done" || existing.status === "completed";

        const curDone = task.status === "done" || task.status === "completed";

        if (curDone && !existingDone) {

          map.set(key, task);

        } else if (!existingDone && curTime > existingTime) {

          map.set(key, task);

        }

      }

    }

    return Array.from(map.values());

  }, [tasks]);



  const totalTasks = dedupedTasks.length;

  const completedTasks = dedupedTasks.filter(

    (t) => t.status === "completed" || t.status === "done"

  ).length;

  const pendingTasks = Math.max(0, totalTasks - completedTasks);



  const confirmedReservations = reservations.filter(
    (r) => r.status === RESERVATION_STATUS.CONFIRMED || r.status === RESERVATION_STATUS.PENDING
  ).length;

  const pendingMoveOutsCount = useMemo(() => {
    return moveOuts.filter(
      (m) => m.status !== "completed" && m.status !== "cancelled"
    ).length;
  }, [moveOuts]);



  // Bộ lọc: chỉ hiển thị Ticket do Manager phân công cho Staff đang đăng nhập (khử trùng lặp theo ticket.id)

  const myAssignedTickets = useMemo(() => {

    const uid = user?.id || user?.userId || user?.employeeId;

    const staffName = (user?.fullName || user?.name || "").trim().toLowerCase();

    const seen = new Set();

    const list = [];



    for (const t of supportTickets) {

      if (seen.has(t.id)) continue;

      let matched = false;

      if (t.isAssignedToMe) matched = true;

      else if (uid && (t.assignedEmployeeId === uid || t.assignedToId === uid || String(t.assignedEmployeeId) === String(uid))) matched = true;

      else if (user?.employeeId && (t.assignedEmployeeId === user.employeeId || String(t.assignedEmployeeId) === String(user.employeeId))) matched = true;

      else if (staffName && t.assignedEmployeeName && t.assignedEmployeeName.trim().toLowerCase() === staffName) matched = true;

      else if (!t.assignedEmployeeId) matched = true;



      if (matched) {

        seen.add(t.id);

        list.push(t);

      }

    }

    return list;

  }, [supportTickets, user]);



  const activeTickets = useMemo(() => {

    return myAssignedTickets.filter((t) =>

      t.status !== "resolved" && t.status !== "closed" && t.status !== "completed"

    );

  }, [myAssignedTickets]);



  const completedTickets = useMemo(() => {

    return myAssignedTickets.filter((t) =>

      t.status === "resolved" || t.status === "closed" || t.status === "completed"

    );

  }, [myAssignedTickets]);



  const openTickets = activeTickets;

  // Số đếm trên tab Sự cố hiển thị số lượng nhiệm vụ cần xử lý thực tế

  const openIssuesCount = pendingTasks;



  const staffFacility = useMemo(() => {

    if (myFacilityInfo?.facilityId) {

      return {

        id: myFacilityInfo.facilityId,

        facilityCode: myFacilityInfo.facilityCode,

        facilityName: myFacilityInfo.facilityName,

        address: myFacilityInfo.address || myFacilityInfo.city || "",

      };

    }

    const fId = dedupedTasks[0]?.facilityId || user?.facilityId || selectedFacilityId || 1;

    return (

      facilities.find((f) => String(f.id) === String(fId)) || {

        id: fId,

        facilityCode: `FAC-${fId}`,

        facilityName: `Facility #${fId}`,

        address: "Ho Chi Minh City",

      }

    );

  }, [myFacilityInfo, facilities, dedupedTasks, user, selectedFacilityId]);



  // Single unified task filters list (All, To Do, Done, Support, Inspection)

  const taskFilterItems = useMemo(() => {

    const isVi = lang === "vi";

    const items = [

      { id: "all", label: isVi ? "Tất cả" : "All Tasks", count: totalTasks },

      { id: "active", label: isVi ? "Cần làm" : "To Do", count: pendingTasks },

      { id: "done", label: isVi ? "Đã xong" : "Done", count: completedTasks },

    ];



    const distinctTypes = [...new Set(dedupedTasks.map((task) => task.taskType).filter(Boolean))];

    for (const type of distinctTypes) {

      items.push({

        id: type,

        label: getTaskTypeLabel(type, isVi),

        count: dedupedTasks.filter((task) => task.taskType === type).length,

      });

    }



    return items;

  }, [lang, totalTasks, pendingTasks, completedTasks, dedupedTasks]);



  const filteredTasks = useMemo(() => {

    if (taskFilter === "all") return dedupedTasks;

    if (taskFilter === "active") {

      return dedupedTasks.filter((task) => task.status !== "done" && task.status !== "completed");

    }

    if (taskFilter === "done") {

      return dedupedTasks.filter((task) => task.status === "done" || task.status === "completed");

    }

    return dedupedTasks.filter((task) => task.taskType === taskFilter);

  }, [dedupedTasks, taskFilter]);



  const handleUpdateTask = (updated) => {

    setTasks((current) =>

      current.map((task) => {

        if (task.id === updated.id) return updated;

        if (task.ticketId && updated.ticketId && task.ticketId === updated.ticketId) {

          return { ...task, status: updated.status, progressPercent: updated.progressPercent };
        }
        if (task.title && updated.title && task.title.includes("Nghiệm thu trả kho") && task.title === updated.title) {
          return { ...task, status: updated.status, progressPercent: updated.progressPercent };
        }

        return task;

      })

    );

    if (selectedFacilityId) {

      staffSupportService

        .getTickets({ facilityId: Number(selectedFacilityId) })

        .then((res) => {

          if (Array.isArray(res)) setSupportTickets(res);

        })

        .catch(() => {});

    }

  };



  // ---- Bố cục mới (menu trái kiểu FAP) ----
  const L = (vi, en) => (lang === "en" ? en : vi);

  const selectTab = (tab) => {
    setActiveTab(tab);
    window.scrollTo({ top: 0, behavior: "smooth" });
  };

  const staffFirstName = useMemo(() => {
    const full = (user?.fullName || user?.name || "").trim();
    if (!full) return "";
    const parts = full.split(/\s+/);
    // "Le Hoang Staff" -> "Le Hoang"; bỏ chữ "Staff" nếu là tài khoản demo.
    return parts.filter((p) => p.toLowerCase() !== "staff").join(" ") || full;
  }, [user]);

  const todayKeyStr = dayKey(new Date());

  const shiftSummaryText = useMemo(() => {
    if (shiftsLoading) return L("Đang tải lịch làm việc...", "Loading your schedule...");
    const sorted = [...myShifts].sort((a, b) => new Date(a.startsAt) - new Date(b.startsAt));
    const kindName = (s) => {
      const info = SHIFT_KIND_INFO[classifyShift(s)];
      return L(info.vi, info.en);
    };
    const range = (s) => `${formatShiftTime(s.startsAt)} – ${formatShiftTime(s.endsAt)}`;
    const dateLabel = (s) => {
      const d = new Date(s.startsAt);
      return `${String(d.getUTCDate()).padStart(2, "0")}/${String(d.getUTCMonth() + 1).padStart(2, "0")}`;
    };
    const today = sorted.filter((s) => utcDayKey(s.startsAt) === todayKeyStr);
    if (today.length > 0) {
      const s = today[0];
      const status = shiftStatus(s);
      if (status === "current") return L(`Bạn đang trong ${kindName(s).toLowerCase()} (${range(s)}).`, `You are on the ${kindName(s).toLowerCase()} (${range(s)}).`);
      return L(`Hôm nay bạn có ${kindName(s).toLowerCase()}, ${range(s)}.`, `Today you have the ${kindName(s).toLowerCase()}, ${range(s)}.`);
    }
    const next = sorted.find((s) => shiftStatus(s) === "upcoming");
    if (next) return L(`Hôm nay bạn không có ca trực. Ca tiếp theo: ${kindName(next)} ngày ${dateLabel(next)}, ${range(next)}.`, `No shift today. Next: ${kindName(next)} on ${dateLabel(next)}, ${range(next)}.`);
    const last = [...sorted].reverse().find((s) => shiftStatus(s) === "past");
    if (last) return L(`Hôm nay bạn không có ca trực. Ca gần nhất: ${kindName(last)} ngày ${dateLabel(last)}, ${range(last)}.`, `No shift today. Last: ${kindName(last)} on ${dateLabel(last)}, ${range(last)}.`);
    return L("Hôm nay bạn không có ca trực.", "You have no shift today.");
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [myShifts, shiftsLoading, lang, todayKeyStr]);


  const kpiCards = [
    { id: "checkin", tab: "checkin", label: L("Chờ bàn giao", "Awaiting handover"), value: confirmedReservations, color: "text-[#0065ff]", sub: L("đơn được Quản lý giao", "assigned by your manager") },
    { id: "moveout", tab: "moveout", label: L("Nghiệm thu trả kho", "Move-out inspections"), value: pendingMoveOutsCount, color: "text-[#b65c02]", sub: L("ô chờ kiểm tra", "units to inspect") },
    { id: "tasks", tab: "issues", label: L("Nhiệm vụ trong ca", "Shift tasks"), value: pendingTasks, color: "text-[#172b4d]", sub: L(`cần làm / ${totalTasks} nhiệm vụ`, `to do / ${totalTasks} tasks`) },
    { id: "units", tab: "units", label: L("Tỷ lệ lấp đầy", "Occupancy rate"), value: `${occupancyRate}%`, color: "text-[#172b4d]", sub: L(`${vacantUnits} / ${totalUnits} ô còn trống`, `${vacantUnits} / ${totalUnits} units available`) },
  ];

  const pageTitles = {
    checkin: L("Nhận kho & Bàn giao", "Check-in & Handover"),
    moveout: L("Trả kho & Nghiệm thu", "Move-out inspection"),
    issues: L("Nhiệm vụ & Sự cố", "Tasks & Issues"),
    units: L("Ô kho & Mặt bằng", "Units & Floorplan"),
    access: L("Nhật ký ra vào", "Access log"),
  };

  const staffNav = [
    {
      id: "work",
      label: L("Công việc", "Work"),
      items: [
        { id: "overview", label: L("Tổng quan", "Overview"), icon: "dashboard", to: tabPath("overview") },
        { id: "checkin", label: L("Nhận kho & Bàn giao", "Check-in & Handover"), icon: "how_to_reg", to: tabPath("checkin"), badge: confirmedReservations },
        { id: "moveout", label: L("Trả kho & Nghiệm thu", "Move-out inspection"), icon: "assignment_return", to: tabPath("moveout"), badge: pendingMoveOutsCount },
        { id: "issues", label: L("Nhiệm vụ & Sự cố", "Tasks & Issues"), icon: "task_alt", to: tabPath("issues"), badge: pendingTasks },
      ],
    },
    {
      id: "shifts",
      label: L("Ca làm việc", "Shifts"),
      items: [{ id: "shifts", label: L("Lịch làm việc", "Work schedule"), icon: "calendar_month", to: tabPath("shifts") }],
    },
    {
      id: "facility",
      label: L("Cơ sở", "Facility"),
      items: [
        { id: "units", label: L("Ô kho & Mặt bằng", "Units & Floorplan"), icon: "grid_view", to: tabPath("units") },
        { id: "access", label: L("Nhật ký ra vào", "Access log"), icon: "history", to: tabPath("access") },
      ],
    },
  ];

  const staffProfile = {
    name: user?.fullName || user?.name || "",
    email: user?.email || "",
    avatarUrl: user?.avatarUrl,
    role: L("Nhân viên vận hành", "Operations Staff"),
  };

  const topbarTitle = activeTab === "overview" ? L("Tổng quan", "Overview") : activeTab === "shifts" ? L("Lịch làm việc", "Work schedule") : pageTitles[activeTab];

  const checkInModule = (
    <StaffReservationLookup
      key={selectedFacilityId}
      reservations={reservations}
      facilityId={selectedFacilityId ? Number(selectedFacilityId) : null}
      onCheckInComplete={() => selectedFacilityId && loadDashboardData(selectedFacilityId)}
    />
  );

  return (
    <div className="admin-shell relative flex min-h-screen bg-white dark:bg-zinc-950 text-[#0b1c30] dark:text-zinc-100">
      {/* Cùng khung giao diện với trang Quản lý: menu tối bên trái + thanh trên cùng */}
      <AdminSidebar
        navGroups={staffNav}
        activeId={activeTab}
        isOpen={mobileSidebarOpen}
        onClose={() => setMobileSidebarOpen(false)}
        homePath="/staff/dashboard"
        collapsible
        collapsed={sidebarCollapsed}
        onToggleCollapse={toggleSidebarCollapsed}
      />

      <div className="flex min-w-0 flex-1 flex-col w-full">
        <AdminTopbar
          profile={staffProfile}
          pageTitle={topbarTitle}
          logout={logout}
          onToggleMobileSidebar={() => setMobileSidebarOpen((prev) => !prev)}
        />

        <div className="flex flex-wrap items-center gap-2 border-b border-slate-200 dark:border-zinc-800 bg-white dark:bg-zinc-900 px-4 py-2.5 lg:px-8">
          <span className="text-xs font-semibold text-slate-500 dark:text-zinc-400">{L("Cơ sở:", "Facility:")}</span>
          <div className="inline-flex items-center gap-2 rounded-md border border-slate-200 dark:border-zinc-700 bg-slate-50 dark:bg-zinc-800 px-2.5 py-1 text-xs font-semibold text-slate-800 dark:text-zinc-100">
            <span>
              {staffFacility?.facilityCode || "—"} — {staffFacility?.facilityName || L("Chưa xác định cơ sở", "Facility not set")}
            </span>
            <span className="rounded bg-slate-200/80 dark:bg-zinc-700 px-1.5 py-0.5 text-[10px] font-medium text-slate-600 dark:text-zinc-300">
              {L("Đã phân công", "Assigned")}
            </span>
          </div>
        </div>

        <main id="admin-content" className="admin-content min-w-0 flex-1 w-full space-y-6 px-4 py-6 lg:px-8 lg:py-8">
          {activeTab === "overview" && (
            <>
              <section className="flex flex-wrap items-center justify-between gap-4">
                <div>
                  <h1 className="m-0 text-[26px] font-semibold text-[#0b1c30] dark:text-zinc-100">
                    {L("Chào", "Hello")} {staffFirstName}
                  </h1>
                  <p className="mt-1.5 text-[15px] text-slate-500">{shiftSummaryText}</p>
                </div>
                <button
                  type="button"
                  onClick={() => selectTab("shifts")}
                  className="h-10 rounded-lg border border-slate-300 bg-white px-4 text-sm font-semibold text-slate-800 hover:bg-slate-50"
                >
                  {L("Xem lịch làm việc", "View work schedule")}
                </button>
              </section>

              <section aria-label={L("Số liệu hôm nay", "Today's numbers")} className="grid grid-cols-2 gap-4 lg:grid-cols-4">
                {kpiCards.map((card) => (
                  <button
                    key={card.id}
                    type="button"
                    onClick={() => selectTab(card.tab)}
                    className="flex flex-col gap-1.5 rounded-xl border border-[#dce4ee] bg-white px-5 py-4 text-left transition hover:border-[#0065ff]"
                  >
                    <span className="text-[13px] font-semibold text-slate-500">{card.label}</span>
                    <strong className={`text-3xl ${card.color}`}>{loadingMetrics ? "..." : card.value}</strong>
                    <span className="text-[13px] text-slate-500">{card.sub}</span>
                  </button>
                ))}
              </section>

              <section className="rounded-xl border border-[#dce4ee] bg-white p-5 space-y-4">
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <h2 className="m-0 text-[17px] font-semibold">{L("Nhận kho chờ bàn giao", "Check-ins awaiting handover")}</h2>
                  <span className="text-[13px] text-slate-500">
                    {confirmedReservations} {L("đơn được giao cho bạn", "assigned to you")}
                  </span>
                </div>
                {checkInModule}
              </section>
            </>
          )}

          {activeTab !== "overview" && (
            <section className="rounded-xl border border-[#dce4ee] bg-white p-5 space-y-4">
              {activeTab !== "shifts" && (
                <h1 className="m-0 text-lg font-semibold text-[#0b1c30] dark:text-zinc-100">{pageTitles[activeTab]}</h1>
              )}
              {activeTab === "checkin" && checkInModule}
              {activeTab === "moveout" && <StaffMoveOutTab facilityId={selectedFacilityId} />}
              {activeTab === "units" && <StaffFacilityUnits initialFacilityId={selectedFacilityId} />}
              {activeTab === "access" && <StaffAccessEventsPanel facilityId={selectedFacilityId} />}
              {activeTab === "shifts" && (
                <StaffWeeklyTimetable shifts={myShifts} loading={shiftsLoading} error={shiftsError} onReload={loadMyShifts} />
              )}
              {activeTab === "issues" && (

                  <div className="space-y-4">

                    <div className="flex flex-wrap items-center gap-3">

                      <h3 className="text-xs font-bold text-slate-700 uppercase tracking-wider">

                        {L("Nhiệm vụ", "Tasks")}

                      </h3>

                      <div className="flex flex-wrap items-center gap-1 bg-slate-100 p-0.5 rounded-lg text-[11px] font-bold">

                        {taskFilterItems.map((item) => (

                          <button

                            key={item.id}

                            type="button"

                            onClick={() => setTaskFilter(item.id)}

                            className={`px-2.5 py-1 rounded transition cursor-pointer ${

                              taskFilter === item.id

                                ? "bg-white text-slate-900 shadow-xs"

                                : "text-slate-500 hover:text-slate-900"

                            }`}

                          >

                            {item.label} ({item.count})

                          </button>

                        ))}

                      </div>

                    </div>



                    {filteredTasks.length === 0 ? (

                      <div className="p-4 text-center text-xs text-slate-400 border border-dashed border-slate-200 rounded-lg">

                        {t("common.no_data", "Không có dữ liệu")}

                      </div>

                    ) : (

                      filteredTasks.map((task) => {

                        const isDone = task.status === "done" || task.status === "completed";

                        const isSevere = task.status === "blocked";

                        const isInProgress = task.status === "in_progress";

                        const tckMatch = (task.title || "").match(/#(TCK-[A-Z0-9-]+)/i);
                        const linkedTicket = supportTickets.find(
                          (tk) =>
                            (task.ticketId && tk.id === task.ticketId) ||
                            (tckMatch &&
                              tk.ticketNo &&
                              tk.ticketNo.toUpperCase() === tckMatch[1].toUpperCase())
                        );

                        return (

                          <div

                            key={task.id}

                            className={`p-3.5 rounded-xl border transition-all space-y-2.5 ${

                              isDone

                                ? "border-emerald-200 bg-emerald-50/25"

                                : isSevere

                                ? "border-rose-200 bg-rose-50/25"

                                : "border-slate-200 bg-slate-50/60"

                            }`}

                          >

                            <div className="flex justify-between items-start gap-2">

                              <div>

                                <strong className="text-xs font-bold text-slate-900">

                                  {task.title || `Task #${task.id}`}

                                </strong>

                                <div className="flex items-center gap-1.5 text-[11px] text-slate-500 mt-0.5">

                                  <span>{task.facilityCode || "HCM-TD"}</span>

                                  <span>•</span>

                                  {isDone ? (

                                    <span className="font-semibold text-emerald-700">✓ {L("Đã khắc phục xong", "Resolved")}</span>

                                  ) : isSevere ? (

                                    <span className="font-semibold text-rose-600">⚠ {L("Hư hỏng nặng - Đổi kho", "Severe damage - unit swap")}</span>

                                  ) : isInProgress ? (

                                    <span className="font-semibold text-blue-700">{L("Đang kiểm tra / Xử lý", "Checking / In progress")}</span>

                                  ) : (

                                    <span className="font-semibold text-amber-700">{L("Chưa bắt đầu", "Not started")}</span>

                                  )}

                                </div>

                              </div>

                              <span

                                className={`text-xs font-bold ${

                                  isDone

                                    ? "text-emerald-700"

                                    : isSevere

                                    ? "text-rose-600"

                                    : "text-zinc-900 dark:text-zinc-100"

                                }`}

                              >

                                {task.progressPercent ?? 0}%

                              </span>

                            </div>

                            <div className="space-y-2">

                              <StaffTaskStatus task={task} onUpdated={handleUpdateTask} />

                              {linkedTicket && (
                                <div className="flex justify-end pt-1">
                                  <button
                                    type="button"
                                    onClick={() => setSelectedTicket(linkedTicket)}
                                    className="inline-flex items-center gap-1.5 rounded-lg bg-amber-50 border border-amber-300 px-3 py-1.5 text-xs font-bold text-amber-800 hover:bg-amber-100 transition cursor-pointer"
                                  >
                                    <span className="material-symbols-outlined text-[15px]">receipt_long</span>
                                    <span>{L("Xử lý Ticket & Đề xuất phụ phí", "Handle ticket & propose fee")}</span>
                                  </button>
                                </div>
                              )}

                            </div>

                          </div>

                        );

                      })

                    )}

                    {myAssignedTickets.length > 0 && (
                      <div className="pt-3 border-t border-slate-200 space-y-2.5">
                        <h4 className="text-xs font-bold text-slate-700 uppercase tracking-wider">
                          {L("Ticket hỗ trợ & sự cố", "Support & incident tickets")} ({myAssignedTickets.length})
                        </h4>
                        {myAssignedTickets.map((tk) => (
                          <div
                            key={tk.id}
                            className="p-3 rounded-xl border border-slate-200 bg-white flex flex-wrap items-center justify-between gap-2"
                          >
                            <div className="space-y-0.5">
                              <div className="text-xs font-bold text-slate-900">
                                #{tk.ticketNo} • {tk.subject}
                              </div>
                              <div className="text-[11px] text-slate-500">
                                {tk.unitCode ? `${L("Ô kho", "Unit")} ${tk.unitCode} • ` : ""}
                                {tk.customerName || L("Khách hàng", "Customer")} • {L("Trạng thái", "Status")}: {tk.status}
                              </div>
                            </div>
                            <button
                              type="button"
                              onClick={() => setSelectedTicket(tk)}
                              className="inline-flex items-center gap-1.5 rounded-lg bg-amber-50 border border-amber-300 px-3 py-1.5 text-xs font-bold text-amber-800 hover:bg-amber-100 transition cursor-pointer"
                            >
                              <span className="material-symbols-outlined text-[15px]">receipt_long</span>
                              <span>{L("Xử lý Ticket & Đề xuất phụ phí", "Handle ticket & propose fee")}</span>
                            </button>
                          </div>
                        ))}
                      </div>
                    )}

                  </div>

              )}
            </section>
          )}
        </main>
      </div>

      {/* Ticket Detail & Propose Charge Modal */}
      <StaffAssignedTicketModal
        ticket={selectedTicket}
        isOpen={Boolean(selectedTicket)}
        onClose={() => setSelectedTicket(null)}
        onSuccess={() => {
          setSelectedTicket(null);
          if (selectedFacilityId) loadDashboardData(selectedFacilityId);
        }}
      />

    </div>
  );
}
