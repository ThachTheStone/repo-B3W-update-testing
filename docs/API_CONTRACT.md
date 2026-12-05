# API CONTRACT — thỏa thuận giữa Backend và Frontend

| | |
|---|---|
| Phạm vi hiện tại | Luồng **đặt kho 5 bước (GoBox)**: `frontend/src/pages/CustomerStorageBooking.jsx` (PR #9) |
| Trạng thái | **Nháp, chờ BE và FE duyệt** |
| Base route | `/api/v1` (FE gọi qua `apiClient` với tiền tố `/v1/...`) |
| Ngày lập | 05/12/2026 |

## 0. Cách dùng file này

- File này là **nơi BE và FE chốt API trước khi code**. Endpoint mới hoặc endpoint cần sửa phải được ghi ở đây và được duyệt qua PR trước khi một bên bắt đầu làm.
- Endpoint **không đổi** thì không chép lại ở đây; xem [upstream/API_CONTRACT.md](upstream/API_CONTRACT.md) (mô tả API hiện có). Mỗi endpoint chỉ có một nguồn: nếu đã ghi ở file này thì file này đúng.
- Mỗi mục có một **trạng thái**:

  | Trạng thái | Nghĩa |
  |---|---|
  | **Có sẵn** | BE đã có trên `dev`, FE dùng được ngay |
  | **Cần đổi** | BE có endpoint nhưng thiếu trường hoặc khác quy tắc |
  | **Đề xuất** | Chưa có; dạng request/response dưới đây là đề xuất, chờ nhóm chốt nghiệp vụ |
  | **Đã chốt** | BE và FE đã duyệt, được phép code |

- Sửa file này qua PR vào `dev`. PR cần **một người BE và một người FE** duyệt. Ghi thay đổi vào [Nhật ký thay đổi](#8-nhật-ký-thay-đổi).
- Quyết định nghiệp vụ còn mở nằm ở [mục 7](#7-quyết-định-cần-chốt). Không tự đặt quy tắc nghiệp vụ trong code khi mục tương ứng chưa chốt.

## 1. Quy ước chung

- Envelope, mã lỗi, phân quyền: theo [upstream/API_CONTRACT.md §1](upstream/API_CONTRACT.md#1-quy-ước-chung--phân-quyền).
- Tiền: số nguyên VND (`decimal` phía BE, không có phần lẻ).
- Ngày: `YYYY-MM-DD` (`DateOnly`). Thời điểm: ISO 8601 có múi giờ.
- Chỉ dùng route `/api/v1/...`. Không dùng route cũ `/api/customer/...` cho tính năng mới (xem lỗi "hai phiên bản API song song" trong ERROR_STATUS).
- Giá, thuế, khuyến mãi **chỉ do BE tính**. FE không giữ công thức giá (hiện tại `frontend/src/data/bookingQuotePreview.js` là dữ liệu giả, phải thay bằng response của BE).

## 2. Ánh xạ dữ liệu của luồng đặt kho với API

Các trường lấy từ `draft` trong `CustomerStorageBooking.jsx`.

| Bước | Trường FE | Giá trị FE hiện có | Trường API | Trạng thái |
|---|---|---|---|---|
| 1 Dịch vụ | `service` | `dropoff` \| `pickup` | `serviceType` | `dropoff`: **Có sẵn** (luồng hiện tại). `pickup`: **Đề xuất** (§5.1) |
| 1 Địa điểm | `facility` | id cơ sở | `facilityId` | **Có sẵn** |
| 2 Kích thước | `size` | `mini` \| `s` \| `m` \| `l` \| `xl` → `code` `MINI-DRY`, `S-DRY`, `M-DRY`, `L-WARM`, `XL-CLIMATE` | `unitTypeId` (tra từ `code` qua `GET /unit-types`) | **Có sẵn**: các mã này có trong dữ liệu seed |
| 2 Thể tích | `volume` | số người dùng nhập | — | **Chờ chốt** (Q4): BE chưa có trường |
| 2 Máy lạnh | `ac` | `true`/`false` | — | **Chờ chốt** (Q4): hiện đã nằm trong loại kho (`XL-CLIMATE`) |
| 3 Liên hệ | `name`, `email`, `phone` | lấy từ hồ sơ, sửa được | — | **Chờ chốt** (Q5): BE dùng hồ sơ của tài khoản đăng nhập |
| 3 Thời hạn | `duration` | `Dưới 1 tháng`, `1 tháng`, `2 tháng`, `3 tháng`, `6 tháng`, `1+ năm` | `durationMonths` (BE nhận 1..12) | **Cần đổi** (Q2): `Dưới 1 tháng` và `1+ năm` chưa ánh xạ được |
| 3 Ngày gửi | `date` | ngày | `startDate` | **Có sẵn** |
| 3 Giờ gửi | `time` | 4 khung giờ cố định | `timeSlotId` | **Đề xuất** (§5.2, Q3) |
| 4 Địa chỉ lấy hàng | `pickupAddress` | chuỗi | `pickupAddress` | **Đề xuất** (§5.1) |
| 4 Mã khuyến mãi | `promoCode` | chuỗi | `promotionCode` | **Có sẵn** (trong quote) |
| 4 Thời điểm trả | `paymentTiming` | `now` \| `cod` | — | `now`: **Có sẵn**. `cod`: **Chờ chốt** (Q6) |
| 4 Phương thức | `paymentMethod` | `card` \| `qr` | `paymentMethod` | `qr` = `bank_transfer` (VietQR/SePay): **Có sẵn**. `card`: **Chờ chốt** (Q6) |
| 4 Liên hệ sales | `salesContact` | `true`/`false` | — | **Chờ chốt** (Q7) |

## 3. Giai đoạn 1 — nối luồng đặt kho với API có sẵn (không cần BE sửa)

FE làm được ngay, với giới hạn: chỉ `dropoff`, thời hạn 1..12 tháng, chỉ thanh toán `qr` ngay.

| Bước | Gọi | Trạng thái | Ghi chú |
|---|---|---|---|
| Tải dữ liệu | `GET /api/v1/facilities`, `GET /api/v1/unit-types` | **Có sẵn** | FE đang gọi qua `facilityService` |
| Báo giá (bước 4) | `POST /api/v1/pricing/quote` | **Có sẵn** | Gọi lại mỗi khi đổi cơ sở, kích thước, thời hạn, ngày, mã khuyến mãi |
| Xác nhận | `POST /api/v1/reservations` | **Có sẵn** | Tạo đơn giữ chỗ 15 phút |
| Thanh toán | `POST /api/v1/payments/checkout` với `paymentMethod: "bank_transfer"` | **Có sẵn** | Trả mã VietQR |
| Chờ kết quả | `GET /api/v1/payments/{paymentId}/status` (hoặc SignalR `ReservationConfirmed`) | **Có sẵn** | Chỉ hiện "Hoàn tất" khi BE xác nhận đã thanh toán |

Chi tiết request/response: [upstream/API_CONTRACT.md §3](upstream/API_CONTRACT.md#3-flow-1-storage-unit-reservation-flow-đặt-thuê-kho).

### 3.1. Ánh xạ báo giá BE sang ô hiển thị của FE

| Ô trên màn hình (`BookingQuote`) | Trường `PricingQuoteDto` |
|---|---|
| Tiền thuê kho | `rentSubtotal` |
| Phí đặt chỗ | `bookingFee` |
| Giảm giá | `discountAmount` (mã áp dụng: `appliedPromotionCode`) |
| Thuế | `taxAmount` (thuế suất: `vatRatePercent`) |
| Tiền cọc | `depositAmount` |
| **Phải trả bây giờ** | `firstPaymentAmount` |
| Tổng giá trị hợp đồng | `totalContractAmount` |
| Phí vận chuyển | Chưa có. Ẩn khi `serviceType = dropoff`; xem §5.1 |

Mã khuyến mãi sai, hết hạn hoặc hết lượt: quote trả **`422 Catalog.InvalidVoucher`** (`PricingEngine.cs`, nhánh quote dùng `CatalogErrors.InvalidVoucher` cho cả trường hợp vượt giới hạn). FE hiện lỗi tại ô mã khuyến mãi và gọi lại quote **không kèm mã** để vẫn hiện giá.

### 3.2. Quy tắc hiển thị

- Màn hình cuối chỉ ghi "Đặt chỗ thành công" khi đã có `reservationId` **và** thanh toán đã được xác nhận. Trước đó ghi "Đang chờ thanh toán" kèm thời gian giữ chỗ còn lại (`holdUntil`).
- Khi `409 Reservation.NoAvailableUnits`: quay lại bước 2, báo hết kho loại đã chọn.
- Khi quote lỗi: không hiện số tiền, không cho bấm xác nhận.

## 4. Mã lỗi dùng trong luồng

| HTTP | Mã | Khi nào | FE xử lý |
|---|---|---|---|
| 401 | — | Chưa đăng nhập ở bước xác nhận | Chuyển sang đăng nhập, giữ `draft` |
| 404 | — | Cơ sở hoặc loại kho không tồn tại | Quay lại bước 1–2 |
| 409 | `Reservation.UnitNotAvailable`, `Reservation.NoAvailableUnits` | Hết ô trống | Quay lại bước 2 |
| 422 | `Catalog.InvalidVoucher` | Quote với mã khuyến mãi sai, hết hạn, hết lượt | Báo lỗi ở ô mã, quote lại không kèm mã |
| 422 | `Reservation.PromotionInvalidOrExpired` | Đặt chỗ với mã sai hoặc hết hạn | Như trên, rồi cho xác nhận lại |
| 409 | `Reservation.PromotionUsageLimitReached`, `Reservation.PromotionPerCustomerLimitReached` | Mã hết lượt (toàn hệ thống hoặc theo khách) lúc đặt chỗ | Như trên |
| 422 | lỗi validation (ví dụ `durationMonths` ngoài 1..12) | Dữ liệu sai | Hiện lỗi tại trường |

## 5. Giai đoạn 2 — đề xuất cho phần FE đã làm nhưng BE chưa có

Mọi mục ở đây là **Đề xuất**. Chỉ code sau khi câu hỏi tương ứng ở mục 7 đã chốt và mục được đổi sang **Đã chốt**.

### 5.1. Lấy hàng tận nhà (`serviceType = pickup`) — chờ Q1

`POST /api/v1/pickups/estimate` — `[AllowAnonymous]`

```json
// Request
{ "facilityId": 1, "pickupAddress": "12 Nguyễn Huệ, Quận 1, TP.HCM", "unitTypeId": 3 }
// Response 200
{ "pickupAddress": "12 Nguyễn Huệ, Quận 1, TP.HCM", "serviceable": true, "shippingFee": 250000, "reason": null }
```

Mở rộng `POST /api/v1/pricing/quote` và `POST /api/v1/reservations`: thêm `serviceType` (`dropoff` mặc định) và `pickupAddress` (bắt buộc khi `pickup`). Quote trả thêm `shippingFee`; `firstPaymentAmount` đã gồm phí này.

### 5.2. Khung giờ gửi hàng — chờ Q3 (liên quan BR-05)

`GET /api/v1/facilities/{facilityId}/time-slots?date=YYYY-MM-DD` — `[AllowAnonymous]`

```json
[ { "timeSlotId": "2026-12-10T09:00", "start": "09:00", "end": "10:30", "available": true, "remaining": 3 } ]
```

`POST /api/v1/reservations` thêm `timeSlotId`. BE kiểm tra còn chỗ trong khung giờ khi tạo đơn (trả `409 Reservation.TimeSlotFull`).

### 5.3. Thời hạn ngoài 1..12 tháng — chờ Q2

Nếu chốt hỗ trợ "Dưới 1 tháng": thêm `durationDays` (1..29) vào quote và reservation, loại trừ với `durationMonths`. Nếu không hỗ trợ: FE bỏ lựa chọn này. "1+ năm" đề xuất ánh xạ thành `durationMonths = 12`.

### 5.4. Thanh toán thẻ và trả khi nhận hàng — chờ Q6

Chưa có đề xuất API cho đến khi chốt có làm hay không. Hiện BE chỉ hỗ trợ `bank_transfer`.

## 6. Việc của mỗi bên

| Việc | Bên | Phụ thuộc |
|---|---|---|
| Thay `getBookingQuotePreview` bằng `POST /pricing/quote`; nối bước xác nhận với `POST /reservations` và `POST /payments/checkout`; sửa màn hình cuối theo §3.2 | FE | Không (giai đoạn 1) |
| Ánh xạ `size` → `unitTypeId` qua `code`; tạm ẩn `pickup`, `card`, `cod`, "Dưới 1 tháng" cho tới khi chốt | FE | Không |
| Làm §5.1–5.4 theo kết quả chốt | BE, rồi FE | Mục 7 |

## 7. Quyết định cần chốt

| # | Câu hỏi | Ảnh hưởng | Người chốt | Kết quả |
|---|---|---|---|---|
| Q1 | Có làm dịch vụ **lấy hàng tận nhà** không? Nếu có: phạm vi phục vụ, cách tính phí ship | §5.1, SRS | Cả nhóm (sau góp ý của giảng viên) | |
| Q2 | Có cho thuê **dưới 1 tháng** không? "1+ năm" tính thế nào? | §5.3 | Cả nhóm | |
| Q3 | Khung giờ gửi hàng có gắn với lịch nhân sự (BR-05) không? Sức chứa mỗi khung? | §5.2, ROADMAP BR-05 | Cả nhóm | |
| Q4 | `volume` và `ac` dùng để làm gì khi loại kho đã quyết định kích thước và máy lạnh? Bỏ, hay dùng để gợi ý loại kho? | §2 | FE + BE | |
| Q5 | Cho khách sửa tên/email/SĐT khi đặt (khác hồ sơ) không? Nếu có thì lưu vào đâu? | §2 | FE + BE | |
| Q6 | Có làm thanh toán **thẻ** và **trả khi nhận hàng** không? | §5.4 | Cả nhóm | |
| Q7 | `salesContact` (nhờ tư vấn) tạo ra gì phía BE: ticket, thông báo cho staff, hay chỉ lưu cờ? | §2 | FE + BE | |

## 8. Nhật ký thay đổi

| Ngày | Người | Thay đổi |
|---|---|---|
| 05/12/2026 | Thạch (Tester) | Tạo file: ánh xạ luồng đặt kho 5 bước (PR #9) với API có sẵn trên `dev`, đề xuất giai đoạn 2, 7 câu hỏi cần chốt |
