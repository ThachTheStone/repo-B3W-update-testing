# Kế hoạch deploy: Render + Vercel + Supabase

Ngày lập: 02/12/2026 · Hạn hoàn thành: khoảng 23/12/2026 (3 tuần)

## Quyết định đã chốt

| Thành phần | Nơi host | Ghi chú |
|---|---|---|
| Backend .NET 8 | **Render** (Docker, gói trả phí) | Dùng [`backend/Dockerfile`](../backend/Dockerfile). Root Directory = `backend`, chỉ 1 instance, không bật autoscale |
| Frontend React/Vite | **Vercel** | `frontend/vercel.json` đã có sẵn |
| Database | **Supabase (PostgreSQL)**, region Singapore | Phải chuyển từ SQL Server trước, theo [SUPABASE_MIGRATION_PLAN.md](SUPABASE_MIGRATION_PLAN.md) |
| Ảnh upload | **Supabase Storage** | Giai đoạn 8 của kế hoạch chuyển đổi |

Trong tài liệu này, "GĐ" là các giai đoạn trong [SUPABASE_MIGRATION_PLAN.md](SUPABASE_MIGRATION_PLAN.md#4-các-giai-đoạn).

Phân công giả định có 3 người phụ trách hạ tầng (A, B, C). Các thành viên còn lại tiếp tục code tính năng.

---

## Phase 0: Chuẩn bị (02–03/12)

- [ ] **Hỏi giảng viên** có cho đổi SQL Server sang PostgreSQL không (SRS §2.4 đang ghi SQL Server). Nếu không được: dừng kế hoạch này, chuyển sang Azure App Service + Azure SQL.
- [ ] Gắn tag `last-sqlserver` trên `main`, tạo nhánh `feat/postgres`.
- [ ] Tạo project Supabase ở Singapore: tắt Data API (hoặc không expose schema `core`/`api`/`auth_private`), tạo role riêng cho app, không dùng `anon`/`service_role` key trong backend.
- [ ] Tạo tài khoản Render (gói trả phí) và Vercel.
- [ ] **Đóng băng schema**: không thêm bảng, cột hay trigger mới cho đến hết Phase 3.
- [ ] Build thử Docker: `docker build -t selfstorage-api ./backend`.

**Xong khi:** giảng viên đồng ý, có đủ 3 tài khoản, Docker build thành công.

## Phase 1: Dựng khung deploy (03–04/12), người A + C

- [ ] GĐ1: đổi provider EF Core sang Npgsql. Connection string dùng **Session pooler cổng 5432**, thêm `SSL Mode=Require`.
- [ ] Deploy backend lên Render, trỏ tới database Supabase (còn trống).
- [ ] Deploy frontend lên Vercel, trỏ API tới URL Render.
- [ ] Đặt các biến môi trường bắt buộc trên Render (xem [mục Biến môi trường](#biến-môi-trường-trên-render)).

**Xong khi:** frontend trên Vercel gọi được API trên Render không lỗi CORS, SignalR kết nối được. Mục tiêu là phát hiện lỗi hạ tầng sớm, chưa cần nghiệp vụ chạy đúng.

## Phase 2: Chuyển database và ảnh (04–09/12), 3 người song song

| Người | Việc |
|---|---|
| A | GĐ2 (cấu hình schema EF) → GĐ4 (SQL thô, khóa dòng, sequence) → GĐ5 (múi giờ, hoa/thường). Phần lớn là việc cơ học, giao Claude làm nhiều |
| B | **Viết 5 test bắt buộc trên Postgres thật trước** (GĐ6, [danh sách](SUPABASE_MIGRATION_PLAN.md#giai-đoạn-6--kiểm-thử-23-ngày)), rồi chuyển 35 trigger (GĐ3) theo từng nhóm. Mỗi nhóm trigger phải có người review |
| C | GĐ8: chuyển ảnh sang Supabase Storage, database lưu khóa file thay vì URL |

**Mốc kiểm tra thứ Tư 09/12:** nếu trigger chưa xong hoặc 5 test chưa pass thì **quay về SQL Server** (tag `last-sqlserver`) và thuê Azure SQL. Không kéo dài thêm.

## Phase 3: Kiểm thử và chuyển hẳn (10–12/12)

- [ ] GĐ6: thêm service `postgres:16` vào `.github/workflows/backend-ci.yml`, chạy toàn bộ test.
- [ ] Test tay Flow 1–7 theo [TESTING.md](TESTING.md) với các tài khoản test.
- [ ] GĐ7: chạy migration và seed lên Supabase, merge `feat/postgres` vào `main`.
- [ ] Cấu hình dịch vụ bên ngoài:
  - Webhook SePay trỏ về `https://<service>.onrender.com/api/v1/webhooks/...`
  - Google Cloud Console: thêm origin của Render và Vercel
  - Biến Mail (OTP, email) và VietQR
- [ ] **Mở lại schema**: từ đây mọi thay đổi database làm bằng EF migration trên Postgres.

**Xong khi:** 7 luồng chạy được trên URL thật, kể cả thanh toán SePay và đăng nhập Google.

## Phase 4: Làm tính năng (13–19/12), cả nhóm

- [ ] Code các tính năng còn lại trên `main`. Mỗi lần merge, Render và Vercel tự deploy.
- [ ] Kiểm tra trên môi trường thật mỗi ngày, không chỉ trên máy local.

## Phase 5: Ổn định và chuẩn bị demo (20–23/12)

- [ ] **Không thêm tính năng mới**, chỉ sửa bug.
- [ ] Chuẩn bị dữ liệu demo, diễn tập luồng demo trên URL thật ít nhất 2 lần.
- [ ] Kiểm tra Supabase không bị tạm dừng (gói free tự dừng sau khoảng 1 tuần không hoạt động) và gói Render còn hạn.
- [ ] Sao lưu database trước ngày demo.
- [ ] Cập nhật `README.md`, [DEPLOYMENT.md](DEPLOYMENT.md) và [SRS.md](SRS.md) (mục database).

---

## Biến môi trường trên Render

**Bắt buộc** (thiếu thì app không khởi động hoặc không đăng nhập được):

| Biến | Giá trị |
|---|---|
| `ConnectionStrings__DefaultConnection` | Connection string Supabase (Session pooler) |
| `JwtSettings__Secret` | Chuỗi ngẫu nhiên ≥ 32 ký tự, tạo mới, không dùng lại secret local |
| `JwtSettings__Issuer`, `JwtSettings__Audience` | Ví dụ `SelfStorage` |
| `CorsSettings__AllowedOrigins__0` | URL Vercel, không có `/` ở cuối |

**Nên đặt** (thiếu thì một số tính năng hỏng):

- `PaymentSettings__SePay__ApiKey`: xác thực webhook SePay
- `PaymentSettings__VietQr__BankCode`, `__AccountNo`, `__AccountName`: tạo mã QR
- `MailSettings__SenderEmail`, `__SenderName`, `__Username`, `__Password`: gửi OTP và email
- `GoogleAuthSettings__ClientId`, `GoogleAuthSettings__ClientSecret`: đăng nhập Google
- `MediaSettings__PublicBaseUrl` = `https://<service>.onrender.com`

**Không đặt:** `PORT` (Render tự cấp). Không đổi `ASPNETCORE_ENVIRONMENT` thành `Development`, vì khi đó CORS cho phép mọi tên miền.

---

## Rủi ro

| Rủi ro | Cách xử lý |
|---|---|
| Trigger trên Postgres chạy được nhưng sai nghiệp vụ (unit test InMemory không bắt được) | Viết test trên Postgres thật trước, review từng nhóm trigger, mốc kiểm tra 09/12 |
| Schema bị sửa trong lúc chuyển đổi | Đóng băng schema từ Phase 0 đến hết Phase 3 |
| Lỗi hạ tầng (CORS, HTTPS, webhook) lộ ra muộn | Phase 1 deploy khung ngay trong tuần đầu |
| Worker nền chạy trùng lúc Render deploy (2 bản chạy cùng lúc vài giây) | Chỉ 1 instance, không deploy trong lúc demo |
| Link ảnh hỏng khi đổi tên miền | Chốt URL Render từ Phase 1; GĐ8 chuyển sang lưu khóa file |
| Supabase gói free tự tạm dừng | Kiểm tra trước demo hoặc nâng gói Pro |
