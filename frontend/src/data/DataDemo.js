/**
 * DataDemo — DỮ LIỆU MẪU cho trang Tổng quan Manager và ô tìm kiếm trên header.
 * Chỉ dùng để xem trước giao diện khi backend chưa có dữ liệu.
 * Bật/tắt bằng nút "Dữ liệu mẫu" trên thanh cơ sở, hoặc thêm ?demo=1 vào URL.
 * Không ảnh hưởng dữ liệu thật: khi tắt, trang gọi API như bình thường.
 */

const STORAGE_KEY = "gobox_manager_dashboard_demo";

export function isManagerDemoOn() {
  try {
    const q = new URLSearchParams(window.location.search).get("demo");
    if (q === "1") localStorage.setItem(STORAGE_KEY, "1");
    if (q === "0") localStorage.removeItem(STORAGE_KEY);
    return localStorage.getItem(STORAGE_KEY) === "1";
  } catch {
    return false;
  }
}

export function setManagerDemo(on) {
  try {
    if (on) localStorage.setItem(STORAGE_KEY, "1");
    else localStorage.removeItem(STORAGE_KEY);
  } catch {
    /* trình duyệt chặn localStorage: bỏ qua */
  }
  window.dispatchEvent(new Event("gobox-manager-demo"));
}

const DAY = 24 * 60 * 60 * 1000;
const dayFromNow = (n) => {
  const d = new Date();
  d.setHours(12, 0, 0, 0);
  return new Date(d.getTime() + n * DAY).toISOString();
};

/* ---------- Ô kho: 5 loại, tổng 240 ô ---------- */
const UNIT_GROUPS = [
  // [tên loại, nhóm, diện tích m², tổng, đang thuê, giữ chỗ, bảo trì, giá/tháng]
  ["Kho thường", "standard", 2, 60, 57, 1, 0, 490000],
  ["Kho thường", "standard", 4, 88, 80, 3, 1, 890000],
  ["Kho thường", "standard", 8, 54, 47, 2, 1, 1550000],
  ["Kho thường", "standard", 12, 36, 27, 2, 1, 2200000],
  ["Kho thường", "standard", 20, 81, 60, 4, 2, 3200000],
  ["Kho thường", "standard", 40, 24, 22, 1, 0, 6100000],
  ["Kho thường", "standard", 60, 14, 9, 1, 1, 8800000],
  ["Kho thường", "standard", 120, 10, 6, 1, 1, 14500000],
  ["Kho lạnh", "cold", 4, 40, 38, 1, 0, 1650000],
  ["Kho lạnh", "cold", 8, 24, 21, 1, 1, 3100000],
  ["Kho lạnh", "cold", 12, 16, 15, 0, 0, 4300000],
  ["Kho lạnh", "cold", 20, 21, 4, 3, 1, 5900000],
];
const ZONES = ["A", "B", "C", "L"];

function buildUnits() {
  const units = [];
  let id = 1;
  UNIT_GROUPS.forEach(([name, cat, area, total, occ, res, mnt, price], gi) => {
    for (let i = 0; i < total; i += 1) {
      const status = i < occ ? "occupied" : i < occ + res ? "reserved" : i < occ + res + mnt ? "maintenance" : "available";
      const zone = cat === "cold" ? "L" : ZONES[gi % 3];
      units.push({
        id: id,
        unitCode: `${zone}-${String(100 + id).padStart(3, "0")}`,
        unitTypeName: name,
        categoryName: name,
        storageCategory: cat,
        areaM: area,
        monthlyPrice: price,
        zoneLabel: `Khu ${zone}`,
        floorLabel: "Tầng 1",
        physicalStatus: status,
      });
      id += 1;
    }
  });
  return units;
}

/* ---------- Thống kê theo năm: năm nay + 3 năm trước ---------- */
const THIS_YEAR = new Date().getFullYear();

// Doanh thu từng tháng (đồng). Năm nay: các tháng chưa tới để null.
function revenueYear(base, growth, seasonal) {
  return seasonal.map((k, m) => Math.round((base * (1 + growth * m) * k) / 100000) * 100000);
}
const SEASON = [0.92, 0.8, 0.95, 0.98, 1.0, 1.04, 1.06, 1.08, 1.03, 1.05, 1.1, 1.18];
const thisYearRevenue = revenueYear(330000000, 0.018, SEASON).map((v, m) => (m === 11 ? 412600000 : v));
const currentMonth = new Date().getMonth(); // 0..11
export const DEMO_REVENUE_BY_YEAR = {
  [THIS_YEAR]: thisYearRevenue.map((v, m) => (m <= currentMonth ? v : null)),
  [THIS_YEAR - 1]: revenueYear(286000000, 0.017, SEASON),
  [THIS_YEAR - 2]: revenueYear(241000000, 0.016, SEASON),
  [THIS_YEAR - 3]: revenueYear(198000000, 0.015, SEASON),
};

// Lấp đầy (%) từng tháng theo loại kho
const TYPE_DEFS = [
  { key: "std-2", name: "Kho thường", area: 2, cold: false, base: [74, 82, 89, 95] },
  { key: "std-4", name: "Kho thường", area: 4, cold: false, base: [70, 78, 84, 92] },
  { key: "std-8", name: "Kho thường", area: 8, cold: false, base: [66, 74, 81, 88] },
  { key: "std-12", name: "Kho thường", area: 12, cold: false, base: [58, 64, 70, 76] },
  { key: "std-20", name: "Kho thường", area: 20, cold: false, base: [55, 63, 70, 76] },
  { key: "std-40", name: "Kho thường", area: 40, cold: false, base: [60, 72, 83, 91] },
  { key: "std-60", name: "Kho thường", area: 60, cold: false, base: [38, 46, 55, 63] },
  { key: "std-120", name: "Kho thường", area: 120, cold: false, base: [40, 50, 58, 66] },
  { key: "cold-4", name: "Kho lạnh", area: 4, cold: true, base: [62, 74, 86, 95] },
  { key: "cold-8", name: "Kho lạnh", area: 8, cold: true, base: [50, 66, 79, 88] },
  { key: "cold-12", name: "Kho lạnh", area: 12, cold: true, base: [55, 70, 84, 94] },
  { key: "cold-20", name: "Kho lạnh", area: 20, cold: true, base: [18, 22, 27, 30] },
];
const WAVE = [-4, -6, -2, 0, 1, 2, 3, 3, 1, 2, 4, 5];
export const DEMO_OCCUPANCY_BY_TYPE_BY_YEAR = Object.fromEntries(
  [3, 2, 1, 0].map((ago, yi) => {
    const year = THIS_YEAR - ago;
    return [
      year,
      TYPE_DEFS.map((t) => ({
        key: t.key,
        name: t.name,
        area: t.area,
        cold: t.cold,
        months: WAVE.map((w, m) => {
          if (ago === 0 && m > currentMonth) return null;
          return Math.max(5, Math.min(100, t.base[yi] + w + Math.round(m / 4)));
        }),
      })),
    ];
  })
);

export function buildManagerDashboardDemo() {
  const units = buildUnits();
  const count = (s) => units.filter((u) => u.physicalStatus === s).length;
  const occupied = count("occupied");

  const data = {
    totalUnits: units.length,
    occupiedUnits: occupied,
    availableUnits: count("available"),
    reservedUnits: count("reserved"),
    maintenanceUnits: count("maintenance"),
    occupancyRate: Math.round((occupied / units.length) * 1000) / 10,
    lastMonthOccupancyRate: 76.2,
    thisMonthRevenue: 412600000,
    lastMonthRevenue: 387800000,
    monthlyRevenueTarget: 450000000,
    totalOutstandingDebt: 109700000,
    // Cảnh báo bổ sung (backend có thể trả mảng alerts tương tự)
    alerts: [
      { tone: "bad", icon: "thermometer", title: "Cảm biến nhiệt khu L báo 9°C (ngưỡng 5°C)", detail: "Ô L-007 · cập nhật 10 phút trước", action: "Xem sự cố", to: "/manager/tickets" },
      { tone: "bad", icon: "lock", title: "Ô C-012 đang thanh lý hợp đồng", detail: "AGR-0877 · La Gia Khánh · cần xác nhận thu hồi ô", action: "Xử lý", to: "/manager/delinquent-cases" },
      { tone: "warn", icon: "wrench", title: "3 ô bảo trì quá 5 ngày", detail: "C-009 · B-118 · L-020", action: "Xem ô kho", to: "/manager/units" },
      { tone: "warn", icon: "clock", title: "2 khách giữ chỗ quá hạn nhận kho", detail: "A-133 · Lâm Thu Hà · B-095 · Shop Gạch Men Á", action: "Liên hệ", to: "/manager/units" },
      { tone: "warn", icon: "file", title: "4 biên bản bàn giao chưa ký", detail: "AGR-1044 · AGR-1047 · AGR-1051 · AGR-1052", action: "Xem hợp đồng", to: "/manager/agreements" },
      { tone: "warn", icon: "camera", title: "Camera khu B mất kết nối", detail: "Từ 14:20 hôm nay", action: "Báo kỹ thuật", to: "/manager/tickets" },
    ],
    openTicketsCount: 5,
    urgentTicketsCount: 2,
    dailySchedule: { todayCheckInsCount: 6, todayCheckOutsCount: 3, todayInspectionsCount: 4 },
    // Doanh thu đủ 12 tháng của năm nay + 3 năm trước (cho "Xem chi tiết")
    revenueByMonth: DEMO_REVENUE_BY_YEAR[THIS_YEAR].map((v, m) => ({ label: `T${m + 1}`, revenue: v })),
    revenueByYear: DEMO_REVENUE_BY_YEAR,
    occupancyByTypeByYear: DEMO_OCCUPANCY_BY_TYPE_BY_YEAR,
  };

  const expiring = [
    { id: 1042, agreementId: 1042, agreementNo: "AGR-1042", customerName: "Bùi Thanh Tâm", customerPhone: "0905 112 334", unitCode: "A-031", endDate: dayFromNow(3) },
    { id: 987, agreementId: 987, agreementNo: "AGR-0987", customerName: "Hồ Gia Bảo", customerPhone: "0912 445 210", unitCode: "B-118", endDate: dayFromNow(4), assignedStaffId: 3 },
    { id: 1011, agreementId: 1011, agreementNo: "AGR-1011", customerName: "Shop Mẹ & Bé Kim", customerPhone: "0938 778 901", unitCode: "C-004", endDate: dayFromNow(6), isMoveOutRequested: true, requestedMoveOutDate: dayFromNow(6), assignedStaffId: 2 },
    { id: 954, agreementId: 954, agreementNo: "AGR-0954", customerName: "Ngô Đức Thịnh", customerPhone: "0977 300 512", unitCode: "L-012", endDate: dayFromNow(7) },
    { id: 921, agreementId: 921, agreementNo: "AGR-0921", customerName: "Công ty TNHH Sao Mai", customerPhone: "028 3899 1020", unitCode: "C-018", endDate: dayFromNow(15), assignedStaffId: 1 },
    { id: 902, agreementId: 902, agreementNo: "AGR-0902", customerName: "Lê Hoàng Phúc", customerPhone: "0903 111 218", unitCode: "B-204", endDate: dayFromNow(22) },
    { id: 1050, agreementId: 1050, agreementNo: "AGR-1050", customerName: "Trần Gia Hân", customerPhone: "0934 556 710", unitCode: "A-045", endDate: dayFromNow(1), assignedStaffId: 2 },
    { id: 1033, agreementId: 1033, agreementNo: "AGR-1033", customerName: "Phạm Quang Vinh", customerPhone: "0906 221 905", unitCode: "A-141", endDate: dayFromNow(2) },
    { id: 998, agreementId: 998, agreementNo: "AGR-0998", customerName: "Công ty CP Gốm Việt", customerPhone: "028 3822 4410", unitCode: "C-022", endDate: dayFromNow(5), assignedStaffId: 5 },
    { id: 976, agreementId: 976, agreementNo: "AGR-0976", customerName: "Mai Anh Thư", customerPhone: "0918 337 642", unitCode: "L-015", endDate: dayFromNow(9), isMoveOutRequested: true, requestedMoveOutDate: dayFromNow(9) },
    { id: 963, agreementId: 963, agreementNo: "AGR-0963", customerName: "Đinh Thu Hà", customerPhone: "0937 112 088", unitCode: "B-077", endDate: dayFromNow(11) },
    { id: 948, agreementId: 948, agreementNo: "AGR-0948", customerName: "Vương Kim Ngân", customerPhone: "0989 440 215", unitCode: "B-099", endDate: dayFromNow(13), assignedStaffId: 8 },
    { id: 940, agreementId: 940, agreementNo: "AGR-0940", customerName: "Shop Hoa Mộc", customerPhone: "0902 765 331", unitCode: "B-090", endDate: dayFromNow(17) },
    { id: 933, agreementId: 933, agreementNo: "AGR-0933", customerName: "Ngô Thanh Tùng", customerPhone: "0976 203 118", unitCode: "A-150", endDate: dayFromNow(19), isMoveOutRequested: true, requestedMoveOutDate: dayFromNow(19) },
    { id: 915, agreementId: 915, agreementNo: "AGR-0915", customerName: "Lý Bảo Ngọc", customerPhone: "0915 880 427", unitCode: "A-130", endDate: dayFromNow(24), assignedStaffId: 9 },
    { id: 908, agreementId: 908, agreementNo: "AGR-0908", customerName: "Công ty TNHH Phát Đạt", customerPhone: "028 3911 5566", unitCode: "C-030", endDate: dayFromNow(26) },
    { id: 895, agreementId: 895, agreementNo: "AGR-0895", customerName: "Hoàng Minh Quân", customerPhone: "0961 774 302", unitCode: "L-021", endDate: dayFromNow(28), assignedStaffId: 3 },
  ];

  const debts = [
    { id: 1, customerName: "Trịnh Quốc Việt", agreementNo: "AGR-0871", unitCode: "C-021", overdueDays: 45, currentDebt: 14500000, status: "delinquent", actions: [{ actionType: "credential_suspended", createdAt: dayFromNow(-2) }] },
    { id: 2, customerName: "Mai Phương Thảo", agreementNo: "AGR-0932", unitCode: "L-003", overdueDays: 21, currentDebt: 5900000, status: "grace", actions: [{ actionType: "reminder_sent", createdAt: dayFromNow(-1) }] },
    { id: 3, customerName: "Lý Thành Đạt", agreementNo: "AGR-0905", unitCode: "B-077", overdueDays: 18, currentDebt: 3200000, status: "grace", actions: [{ actionType: "payment_plan", createdAt: dayFromNow(-3) }] },
    { id: 4, customerName: "Đặng Hữu Nghĩa", agreementNo: "AGR-0950", unitCode: "A-140", overdueDays: 9, currentDebt: 890000, status: "grace", actions: [] },
    { id: 5, customerName: "Phan Minh Châu", agreementNo: "AGR-0866", unitCode: "C-009", overdueDays: 33, currentDebt: 8700000, status: "delinquent", actions: [{ actionType: "customer_contacted", createdAt: dayFromNow(-4) }] },
    { id: 6, customerName: "Tạ Quốc Huy", agreementNo: "AGR-0855", unitCode: "B-061", overdueDays: 52, currentDebt: 12800000, status: "delinquent", actions: [{ actionType: "credential_suspended", createdAt: dayFromNow(-6) }] },
    { id: 7, customerName: "Công ty TNHH Bình Minh", agreementNo: "AGR-0840", unitCode: "C-027", overdueDays: 27, currentDebt: 29000000, status: "delinquent", actions: [{ actionType: "late_fee_added", createdAt: dayFromNow(-2) }] },
    { id: 8, customerName: "Nguyễn Thị Yến", agreementNo: "AGR-0918", unitCode: "A-097", overdueDays: 14, currentDebt: 1780000, status: "grace", actions: [{ actionType: "reminder_sent", createdAt: dayFromNow(-1) }] },
    { id: 9, customerName: "Đoàn Văn Lực", agreementNo: "AGR-0927", unitCode: "L-030", overdueDays: 12, currentDebt: 3300000, status: "grace", actions: [] },
    { id: 10, customerName: "Shop Thời Trang Mây", agreementNo: "AGR-0889", unitCode: "B-140", overdueDays: 39, currentDebt: 6400000, status: "delinquent", actions: [{ actionType: "payment_plan", createdAt: dayFromNow(-5) }] },
    { id: 11, customerName: "Kiều Thanh Bình", agreementNo: "AGR-0941", unitCode: "A-066", overdueDays: 7, currentDebt: 890000, status: "grace", actions: [{ actionType: "reminder_sent", createdAt: dayFromNow(0) }] },
    { id: 12, customerName: "La Gia Khánh", agreementNo: "AGR-0877", unitCode: "C-012", overdueDays: 61, currentDebt: 21500000, status: "termination_started", actions: [{ actionType: "termination_started", createdAt: dayFromNow(-3) }] },
  ];

  const charges = [
    { id: 1, status: "pending" },
    { id: 2, status: "pending" },
  ];
  const refunds = [{ id: 1, status: "pending_manager_payout" }];

  return { data, units, expiring, debts, charges, refunds, staff: DEMO_STAFF, tasks: buildDemoTasks(), pendingTransferCount: 2 };
}

/* ---------- 12 nhân viên làm việc hôm nay (không chia ca) ----------
   workStart/workEnd: giờ làm việc trong ngày. Online = đang trong giờ làm (backend thật có thể trả isOnline). */
export const DEMO_STAFF = [
  { id: 1, name: "Trần Văn Hùng", code: "NV001", phone: "0901 234 001", workStart: "08:00", workEnd: "19:00" },
  { id: 2, name: "Phạm Thu Trang", code: "NV002", phone: "0901 234 002", workStart: "08:00", workEnd: "12:00" },
  { id: 3, name: "Đỗ Minh Khoa", code: "NV003", phone: "0901 234 003", workStart: "07:00", workEnd: "16:00" },
  { id: 4, name: "Vũ Ngọc Lan", code: "NV004", phone: "0901 234 004", workStart: "11:00", workEnd: "16:00" },
  { id: 5, name: "Nguyễn Quốc Bảo", code: "NV005", phone: "0901 234 005", workStart: "07:00", workEnd: "18:00" },
  { id: 6, name: "Lê Thị Hồng", code: "NV006", phone: "0901 234 006", workStart: "08:00", workEnd: "17:00" },
  { id: 7, name: "Hoàng Anh Tuấn", code: "NV007", phone: "0901 234 007", workStart: "08:00", workEnd: "15:00" },
  { id: 8, name: "Bùi Minh Châu", code: "NV008", phone: "0901 234 008", workStart: "09:00", workEnd: "18:00" },
  { id: 9, name: "Phan Đức Long", code: "NV009", phone: "0901 234 009", workStart: "09:00", workEnd: "17:00" },
  { id: 10, name: "Võ Thị Mai", code: "NV010", phone: "0901 234 010", workStart: "09:00", workEnd: "17:00" },
  { id: 11, name: "Đặng Gia Huy", code: "NV011", phone: "0901 234 011", workStart: "10:00", workEnd: "19:00" },
  { id: 12, name: "Trương Ngọc Ánh", code: "NV012", phone: "0901 234 012", workStart: "13:00", workEnd: "21:00" },
];

/* ---------- Việc hôm nay theo khung giờ ----------
   Nhóm không chia ca: nhân viên chỉ được giao việc khi khung giờ đó có việc.
   Một khung giờ có thể có nhiều khách nhận/trả kho cùng lúc và việc dọn dẹp ô khác.
   type: checkin (nhận kho) | checkout (trả kho) | cleaning (dọn dẹp) | inspection (kiểm tra) | maintenance (bảo trì)
   staffIds: [] nghĩa là chưa phân công. status "late" = quá giờ mà chưa xong. */
const TASKS = [
  // [bắt đầu, kết thúc, loại, tên khách / nội dung việc, mã ô, nhân viên được giao, trạng thái]
  // 07:00
  ["07:00", "07:45", "cleaning", "Dọn ô vừa trả", "A-118", [5]],
  ["07:00", "08:00", "inspection", "Kiểm tra nhiệt độ kho lạnh", "Khu L", [3]],
  // 08:00
  ["08:00", "08:30", "checkin", "Nguyễn Minh Anh", "A-112", [1]],
  ["08:00", "09:00", "cleaning", "Dọn ô chuẩn bị giao khách", "B-077, B-078", [6, 7]],
  ["08:15", "08:45", "checkout", "Trần Gia Hân", "A-045", [2], "late"],
  // 09:00 — 3 khách đến nhận kho cùng khung giờ + dọn dẹp
  ["09:00", "09:30", "checkin", "Công ty TNHH Sao Mai", "C-018", [1, 8]],
  ["09:00", "09:30", "checkin", "Lý Bảo Ngọc", "A-130", [9]],
  ["09:15", "09:45", "checkin", "Shop Hoa Mộc", "B-090", []],
  ["09:00", "10:00", "cleaning", "Dọn hành lang", "Khu C", [10]],
  // 10:00
  ["10:00", "10:30", "checkout", "Lê Hoàng Phúc", "B-204", [2]],
  ["10:00", "10:30", "checkin", "Đinh Thu Hà", "B-077", [6]],
  ["10:00", "11:00", "maintenance", "Thay khoá cửa ô", "C-009", [11]],
  // 11:00
  ["11:00", "11:45", "inspection", "Nghiệm thu ô sau khi trả", "B-204", [2, 4]],
  ["11:00", "11:30", "cleaning", "Dọn ô vừa trả", "A-045", []],
  // 13:00
  ["13:00", "13:30", "checkin", "Phạm Quang Vinh", "A-141", [12]],
  ["13:30", "14:00", "checkin", "Công ty CP Gốm Việt", "C-022", []],
  ["13:30", "14:30", "maintenance", "Bảo trì máy nén kho lạnh", "Khu L", [3, 11]],
  // 14:00
  ["14:00", "14:30", "checkout", "Hồ Gia Bảo", "B-118", [7]],
  ["14:00", "15:00", "cleaning", "Dọn ô vừa trả", "B-118", [7]],
  // 15:00
  ["15:00", "15:30", "inspection", "Kiểm tra nhiệt độ bất thường", "L-007", [3]],
  ["15:00", "15:30", "checkin", "Mai Anh Thư", "L-015", [4]],
  // 16:00
  ["16:00", "16:30", "checkout", "Shop Mẹ & Bé Kim", "C-004", [5, 9]],
  ["16:00", "17:00", "cleaning", "Tổng vệ sinh", "Khu A", [6, 10, 12]],
  ["16:30", "17:00", "checkin", "Ngô Thanh Tùng", "A-150", []],
  // 17:00
  ["17:00", "17:30", "inspection", "Nghiệm thu ô sau khi trả", "C-004", [5]],
  ["17:30", "18:00", "checkin", "Vương Kim Ngân", "B-099", [8]],
  // 18:00
  ["18:00", "18:45", "inspection", "Kiểm tra khoá cửa cuối ngày", "Khu A, B, C, L", [1, 11]],
];

export function buildDemoTasks() {
  const at = (hm) => {
    const [h, m] = hm.split(":").map(Number);
    const d = new Date();
    d.setHours(h, m, 0, 0);
    return d.toISOString();
  };
  const byId = new Map(DEMO_STAFF.map((s) => [s.id, s]));
  return TASKS.map(([start, end, type, title, unit, staffIds, status], i) => ({
    id: `demo-task-${i + 1}`,
    start: at(start),
    end: at(end),
    type,
    title,
    unit,
    staff: staffIds.map((id) => byId.get(id)).filter(Boolean),
    status: status || null,
  }));
}

/* ---------- Dữ liệu mẫu cho ô tìm kiếm trên header ---------- */
export function buildManagerSearchDemo() {
  const { units, expiring, debts } = buildManagerDashboardDemo();
  const customers = [
    { customerId: 1, fullName: "Lê Hoàng Phúc", phoneNumber: "0903 111 218", email: "phuc.le@example.com", customerCode: "KH-0112", unitCode: "B-204" },
    { customerId: 2, fullName: "Nguyễn Phúc An", phoneNumber: "0938 222 452", email: "an.nguyen@example.com", customerCode: "KH-0145" },
    { customerId: 3, fullName: "Bùi Thanh Tâm", phoneNumber: "0905 112 334", customerCode: "KH-0098", unitCode: "A-031" },
    { customerId: 4, fullName: "Công ty TNHH Sao Mai", phoneNumber: "028 3899 1020", email: "kho@saomai.vn", customerCode: "KH-0201", unitCode: "C-018" },
    { customerId: 5, fullName: "Trịnh Quốc Việt", phoneNumber: "0909 660 871", customerCode: "KH-0077", unitCode: "C-021" },
  ];
  const agreements = [
    ...expiring.map((e) => ({ id: e.id, agreementNo: e.agreementNo, customerName: e.customerName, unitCode: e.unitCode, status: "active", endDate: e.endDate })),
    ...debts.map((d) => ({ id: 800 + d.id, agreementNo: d.agreementNo, customerName: d.customerName, unitCode: d.unitCode, status: "overdue" })),
  ];
  const tickets = [
    { id: 458, ticketNo: "TK-0458", subject: "Cửa ô B-204 bị kẹt khoá", customerName: "Lê Hoàng Phúc", unitCode: "B-204", status: "in_progress", assignedEmployeeName: "Trần Văn Hùng" },
    { id: 461, ticketNo: "TK-0461", subject: "Kho lạnh L-012 báo nhiệt độ cao", customerName: "Ngô Đức Thịnh", unitCode: "L-012", status: "open", priority: "urgent" },
    { id: 463, ticketNo: "TK-0463", subject: "Xin đổi sang ô lớn hơn", customerName: "Công ty TNHH Sao Mai", unitCode: "C-018", status: "open" },
  ];
  return { customers, agreements, units, tickets };
}
