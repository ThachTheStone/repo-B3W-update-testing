// Catalog codes bind each booking size to authoritative database dimensions.
export const bookingSizes = [
  { id: "s", code: "STD-S", frozenCode: "FRZ-S", area: 4, name: "Kho Nhỏ", description: "Thùng đồ cá nhân, tài liệu và nội thất nhỏ." },
  { id: "m", code: "STD-M", frozenCode: "FRZ-M", area: 20, name: "Kho Vừa", description: "Đồ gia đình, thiết bị hoặc hàng kinh doanh." },
  { id: "l", code: "STD-L", frozenCode: "FRZ-L", area: 120, name: "Kho Lớn", description: "Lô hàng thương mại và hàng xếp pallet; tải trọng cần được xác nhận." },
];
export const durations = ["Dưới 1 tháng", "1 tháng", "2 tháng", "3 tháng", "6 tháng", "1+ năm"];
export const timeSlots = ["09:00 – 10:30", "10:30 – 12:00", "14:00 – 15:30", "15:30 – 17:00"];
