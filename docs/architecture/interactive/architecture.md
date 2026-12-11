# Self Storage System: kiến trúc và luồng chính

Sơ đồ tương tác: mở [architecture.html](architecture.html) trong trình duyệt (bấm đúp file, hoặc kéo vào Chrome/Edge). File này là bản chữ của cùng nội dung.

- **Nguồn:** code repo A tại commit `5a5feab` (nhánh `docs/github-issues-tracking`, code giống `dev` `cefb043`). Mỗi ô và mỗi bước trong sơ đồ có link tới file và dòng tương ứng.
- **Người đọc:** thành viên nhóm, dùng trong buổi họp 05/12/2026 để hiểu request đi qua đâu và lỗi đang mở nằm ở bước nào.
- **Không thay thế:** sơ đồ C4 chính thức sẽ nằm ở `docs/architecture/` (kế hoạch demo, mục 5).

## Thành phần

| Thành phần | Công nghệ | Local (dev) | Cloud (kế hoạch) |
|---|---|---|---|
| Web app | React + Vite, một app cho 4 vai trò (Customer, Staff, Manager, Admin) | `http://localhost:5174` | Vercel |
| Web API | ASP.NET Core 8, JWT Bearer, CORS, FluentValidation | `http://localhost:51283` | Render, Docker, cổng `8080` |
| SignalR hub | `/hubs/notifications`, cùng tiến trình với API | qua API | qua API (Render hỗ trợ WebSocket) |
| Tác vụ nền | 3 `HostedService`: `ReservationHoldExpiryWorker`, `TransferExpiryWorker`, `StorageLifecycleBackgroundService` | cùng tiến trình API | cùng tiến trình API, chỉ chạy 1 bản |
| Database | EF Core | SQL Server (35 trigger chỉ có trong script SQL) | PostgreSQL trên Supabase, Session pooler `:5432` (nhánh `feat/postgres`, PR #1 chưa merge) |
| Google Identity | Google Sign-In, kiểm tra ID token | — | — |
| SMTP | MailKit, gửi OTP và email xác nhận | — | Gói free Render có thể chặn SMTP (E-16) |
| SePay | VietQR (ảnh từ `vietqr.app`) + webhook báo có tiền | — | Cần URL HTTPS công khai cho webhook |

Ảnh upload (`MediaService`, `wwwroot/uploads/media`) không vẽ trong sơ đồ vì không thuộc 5 luồng dưới đây. Trên Render ổ đĩa bị xoá mỗi lần deploy (E-16, kế hoạch chuyển sang Supabase Storage).

## Hai chế độ

- **Local (dev):** cách cả nhóm đang chạy hằng ngày, từ nhánh `dev`.
- **Cloud (kế hoạch):** theo [DEPLOY_PLAN.md](../../DEPLOY_PLAN.md). **Chưa chạy thật:** staging đang tạm dừng và database PostgreSQL chỉ có trên `feat/postgres`. Chế độ này chỉ đổi nhãn host, cổng và database; các bước trong luồng giống nhau.

## Các luồng

### 1. Đăng nhập (`POST /api/v1/auth/login`)

1. Web app gửi email và mật khẩu. Chưa giới hạn số lần đăng nhập sai (E-04, #23).
2. API (`AuthService.LoginAsync`) đọc user và vai trò, kiểm tra mật khẩu, ghi lịch sử đăng nhập.
3. Database trả user và vai trò.
4. API trả JWT. Frontend gắn `Authorization: Bearer` vào mọi request sau đó.

### 2. Đăng ký + OTP email

1. Web app gửi form đăng ký (`POST /api/v1/auth/register`).
2. API lưu user ở trạng thái chờ và mã OTP có hạn.
3. API gửi email OTP qua SMTP.
4. Khách nhập OTP (`POST /api/v1/auth/verify-otp`); có thể gửi lại bằng `resend-otp`.
5. API kích hoạt tài khoản và trả JWT.

### 3. Đăng nhập Google

1. Web app mở Google Sign-In. Client ID có giá trị dự phòng viết cứng (E-05).
2. Google trả ID token cho trình duyệt.
3. Web app gửi ID token cho API (`POST /api/v1/auth/google-login`).
4. API kiểm tra chữ ký token bằng `GoogleJsonWebSignature.ValidateAsync`.
5. API tìm hoặc tạo user theo email Google.
6. API trả JWT của hệ thống.

### 4. Đặt kho + thanh toán VietQR

1. Web app mở kết nối SignalR. Kết nối không tự nối lại sau khi `withAutomaticReconnect` bỏ cuộc (E-12).
2. Web app xin báo giá (`POST /api/v1/pricing/quote`). Cách tính giảm giá khác `PricingEngine` (E-11); cặp chưa có giá trả 404 (E-69).
3. API trả báo giá.
4. Web app tạo đơn đặt chỗ (`POST /api/v1/reservations`). Không gửi `storageUnitId` thì trả **500** (E-68, #16).
5. API giữ ô trong transaction `Serializable` với `UPDLOCK`; hint `READPAST` gây lỗi E-68.
6. Web app lấy thông tin thanh toán (`POST /api/v1/payments/checkout`).
7. API trả link ảnh VietQR và nội dung chuyển khoản.
8. Khách quét QR và chuyển khoản bằng app ngân hàng (ngoài hệ thống; chưa có sandbox, mục 2.1, #32).
9. SePay gọi webhook `POST /api/v1/webhooks/sepay`, có kiểm tra API key.
10. API đối chiếu tiền và ghi nhận thanh toán. So khớp chuỗi con và chống trùng bằng `GetHashCode()` (E-15, #21, đang sửa ở PR #10).
11. API phát sự kiện qua SignalR vào group `user_{id}` và `facility_{id}`, kèm email xác nhận.
12. Màn hình của khách tự cập nhật trạng thái đã thanh toán.

### 5. Tác vụ nền

1. Mỗi worker chạy theo chu kỳ riêng (`Task.Delay`).
2. `ReservationHoldExpiryWorker` giải phóng đơn giữ chỗ hết hạn. Khách đã trả một phần thì không được hoàn tiền (E-02, #24).
3. `TransferExpiryWorker` huỷ yêu cầu chuyển ô quá hạn mà không kiểm tra lại trạng thái lúc ghi, có thể huỷ lần chuyển đã trả tiền (E-01, #20).

Các worker không có khoá phân tán, nên chỉ được chạy **một** bản backend.

## Gợi ý dùng trong buổi họp

- Mở luồng 4 và bấm Play để cả nhóm thấy toàn bộ đường đi của một đơn đặt kho, rồi dừng ở bước 4–5 (E-68) và bước 10 (E-15).
- Bấm vào một ô (ví dụ SePay) để nhảy tới bước đầu tiên dùng ô đó.
- Nhấn `O` để đổi giữa Local và Cloud, `F` để toàn màn hình khi chia sẻ.
- URL có ghi lại luồng và bước đang xem (`#flow=book_pay&step=5`), copy để gửi đúng bước cho người khác.

## Bằng chứng (commit `5a5feab`)

| Thành phần | File:dòng |
|---|---|
| Web app | `frontend/src/config/appConfig.js:7-9`, `frontend/src/api/apiClient.js:6-24`, `frontend/vite.config.js:43`, `frontend/vercel.json:1-8` |
| Web API | `backend/SelfStorageSystem/Program.cs:152-212`, `:317-334`, `Properties/launchSettings.json:9`, `backend/Dockerfile:37-40` |
| SignalR hub | `backend/SelfStorageSystem/Program.cs:109`, `:322`, `Services/RealtimeNotifier.cs:9-82` |
| Tác vụ nền | `backend/SelfStorageSystem.Infrastructure/Extensions/DependencyInjection.cs:72-74` |
| Database | `backend/SelfStorageSystem.Infrastructure/Extensions/DependencyInjection.cs:24` |
| Google Identity | `frontend/src/pages/AuthScene.jsx:86-99`, `Infrastructure/Services/GoogleAuthService.cs:97-104` |
| SMTP | `Infrastructure/Services/EmailService.cs:85-99` |
| SePay | `Controllers/WebhooksV1Controller.cs:14-46`, `Infrastructure/Common/VietQrUrlBuilder.cs:7-14` |

Link tới từng bước nằm trong panel bên phải của sơ đồ (mục "Evidence").

## Giả định

- **Bước 8 của luồng 4 (khách chuyển khoản):** do khách và ngân hàng thực hiện, không có code trong repo. Suy ra từ `VietQrUrlBuilder` và webhook SePay. Trong sơ đồ, bước này vẽ nét đứt và có dấu `?`.
- **Chế độ Cloud:** lấy theo `docs/DEPLOY_PLAN.md` và `backend/Dockerfile`, chưa kiểm tra trên môi trường chạy thật.
- Payload trong sơ đồ là ví dụ rút gọn để thấy hình dạng dữ liệu, không phải dữ liệu thật. Tài khoản dùng `@example.test`.

## Kiểm tra đã chạy

- `node .claude/skills/architecture-diagram/references/spec.js lint architecture.html`: **lint OK** (exit 0).
- `references/screenshot.js` (Chrome headless): chụp 6 ảnh (local/cloud, desktop/mobile), exit 0. Đã xem ảnh luồng 1 và luồng 5: không có ô chồng nhau. Vòng lặp của "Tác vụ nền" chạm nhẹ vào dòng cổng của ô Web API.

## Luồng dạng tĩnh (Mermaid)

### Đăng nhập (POST /api/v1/auth/login) (Local (dev))

Mọi vai trò dùng chung một form; vai trò nằm trong JWT trả về.

```mermaid
sequenceDiagram
  participant n_web as Web app (4 vai trò)
  participant n_api as Web API
  participant n_db as SQL Server
  autonumber 1
  n_web->>n_api: Gửi email và mật khẩu — POST /api/v1/auth/login
  n_api->>n_db: Tìm user, kiểm tra mật khẩu, ghi lịch sử đăng nhập — EF Core
  n_db->>n_api: Trả về user và vai trò — rows
  n_api->>n_web: Trả JWT — 200 OK
```

### Đăng ký + OTP email (Local (dev))

OTP gửi qua SMTP. Trên Render gói free SMTP có thể bị chặn (E-16).

```mermaid
sequenceDiagram
  participant n_web as Web app (4 vai trò)
  participant n_api as Web API
  participant n_db as SQL Server
  participant n_smtp as SMTP mail
  autonumber 1
  n_web->>n_api: Gửi form đăng ký — POST /api/v1/auth/register
  n_api->>n_db: Tạo tài khoản chờ xác thực và mã OTP — EF Core
  n_api->>n_smtp: Gửi email OTP — SMTP
  n_web->>n_api: Nhập mã OTP — POST /api/v1/auth/verify-otp
  n_api->>n_web: Kích hoạt tài khoản, trả JWT — 200 OK
```

### Đăng nhập Google (Local (dev))

Chỉ chạy trên origin đã khai báo với Google (local: http://localhost:5173).

```mermaid
sequenceDiagram
  participant n_web as Web app (4 vai trò)
  participant n_google as Google Identity
  participant n_api as Web API
  participant n_db as SQL Server
  autonumber 1
  n_web->>n_google: Mở Google Sign-In — google.accounts.id
  n_google->>n_web: Google trả ID token — credential
  n_web->>n_api: Gửi ID token cho backend — POST /api/v1/auth/google-login
  n_api->>n_google: Kiểm tra chữ ký token — GoogleJsonWebSignature.ValidateAsync
  n_api->>n_db: Tìm hoặc tạo user theo email Google — EF Core
  n_api->>n_web: Trả JWT của hệ thống — 200 OK
```

### Đặt kho + thanh toán VietQR (Local (dev))

Luồng chính khi demo. Bước 4 trả 500 nếu không gửi storageUnitId (E-68, issue #16).

```mermaid
sequenceDiagram
  participant n_web as Web app (4 vai trò)
  participant n_hub as SignalR hub
  participant n_api as Web API
  participant n_db as SQL Server
  participant n_sepay as SePay + ngân hàng
  autonumber 1
  n_web->>n_hub: Mở kết nối realtime — WS /hubs/notifications
  n_web->>n_api: Xin báo giá — POST /api/v1/pricing/quote
  n_api->>n_web: Trả báo giá — 200 OK
  n_web->>n_api: Tạo đơn đặt chỗ — POST /api/v1/reservations
  n_api->>n_db: Giữ ô trong transaction — Serializable + UPDLOCK
  n_web->>n_api: Lấy thông tin thanh toán — POST /api/v1/payments/checkout
  n_api->>n_web: Trả link ảnh VietQR — 200 OK
  n_web-->>n_sepay: Khách quét QR và chuyển khoản — app ngân hàng (assumed)
  n_sepay->>n_api: SePay gọi webhook — POST /api/v1/webhooks/sepay
  n_api->>n_db: Đối chiếu và ghi nhận tiền — ProcessSePayWebhook
  n_api->>n_hub: Phát sự kiện realtime — IHubContext
  n_hub->>n_web: Màn hình khách tự cập nhật — PaymentSucceeded
```

### Tác vụ nền (hết hạn giữ chỗ, chuyển ô) (Local (dev))

Chạy chung tiến trình với API, không có khoá phân tán: chỉ được chạy 1 bản backend.

```mermaid
sequenceDiagram
  participant n_jobs as Tác vụ nền
  participant n_db as SQL Server
  autonumber 1
  n_jobs->>n_jobs: Đến chu kỳ chạy — Task.Delay(interval)
  n_jobs->>n_db: Giải phóng đơn giữ chỗ hết hạn — ReleaseExpiredHoldsAsync
  n_jobs->>n_db: Huỷ yêu cầu chuyển ô quá hạn — TransferExpiryWorker
```
