// Catalog codes bind each booking size to authoritative database dimensions.
export const bookingSizes = [
  { id: "mini", code: "MINI-DRY", area: 1, name: "Tủ cá nhân", description: "Vali, tài liệu và vài thùng đồ cá nhân." },
  { id: "s", code: "S-DRY", area: 3, name: "Kho S", description: "Đồ cá nhân, quần áo và thiết bị gia dụng nhỏ." },
  { id: "m", code: "M-DRY", area: 6, name: "Kho M", description: "Nội thất nhỏ và đồ dùng của một căn phòng." },
  { id: "l", code: "L-WARM", area: 10, name: "Kho L", description: "Nội thất, đồ gia dụng lớn và nhiều thùng hàng." },
  { id: "xl", code: "XL-CLIMATE", area: 16, name: "Kho XL", description: "Hàng kinh doanh hoặc đồ dùng của cả căn hộ." },
];
export const durations = ["Dưới 1 tháng", "1 tháng", "2 tháng", "3 tháng", "6 tháng", "1+ năm"];
export const timeSlots = ["09:00 – 10:30", "10:30 – 12:00", "14:00 – 15:30", "15:30 – 17:00"];
