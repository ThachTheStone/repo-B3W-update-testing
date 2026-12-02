# Đánh giá công nghệ — Self-Storage Facility Rental and Management System

Ngày đánh giá: 01/12/2026 · Bản code: nhánh `main`, commit `c3bab26`.
Mọi nhận định trong file này đều kèm **bằng chứng**: đường dẫn file, lệnh đã chạy hoặc số liệu đo được. Danh sách lỗi cụ thể và mức ưu tiên nằm ở [INITIAL_ISSUES.md](INITIAL_ISSUES.md); file này giải thích **vì sao** các lỗi đó xuất hiện từ góc độ công nghệ. Mã `#x.y` trỏ tới mục tương ứng trong INITIAL_ISSUES.

**Kết luận ngắn:** stack đã chọn **phù hợp** với bài toán, không cần đổi công nghệ. Rủi ro nằm ở **cách dùng**: schema database có hai nguồn, logic nghiệp vụ nằm rải rác ở cả trigger lẫn C#, test chạy trên DB giả, và API bị trùng hai phiên bản.

---

## 1. Tổng quan stack

| Tầng | Công nghệ | Phiên bản | Bằng chứng |
|---|---|---|---|
| Backend | ASP.NET Core Web API | .NET 8 (LTS, **đã hết hỗ trợ từ 10/11/2026**) | `<TargetFramework>net8.0</TargetFramework>` trong các `backend/*/*.csproj` |
| Kiến trúc BE | Clean Architecture, 6 project | Domain / Application / Infrastructure / Contracts / API / Tests | [backend/SelfStorageSystem.sln](../backend/SelfStorageSystem.sln) |
| ORM | Entity Framework Core | 8.0.11 | `Microsoft.EntityFrameworkCore.SqlServer` 8.0.11 |
| Xác thực | JWT Bearer, Google Sign-In, BCrypt | JwtBearer 8.0.11, Google.Apis.Auth 1.68, BCrypt.Net-Next 4.0.3 | `Program.cs` dòng 209–240 |
| Realtime | SignalR | 8.0 | [Hubs/NotificationHub.cs](../backend/SelfStorageSystem/Hubs/NotificationHub.cs) |
| Tác vụ nền | `BackgroundService` chạy trong process API | 3 worker | `Infrastructure/BackgroundJobs/ReservationHoldExpiryWorker.cs`, `TransferExpiryWorker.cs`, `StorageLifecycleBackgroundService.cs` |
| Validation / Mail | FluentValidation 12, MailKit 4.18 | | csproj |
| Test BE | xUnit 2.9, Moq 4.20, EF InMemory, WebApplicationFactory | 28 file test, 338 test case | `backend/SelfStorageSystem.Tests` |
| Database | SQL Server 2019+ | 58 bảng, 35 trigger, ~180 ràng buộc CHECK | [database/SelfStoragePRN222_SQLServer_CleanInstall.sql](../database/SelfStoragePRN222_SQLServer_CleanInstall.sql) |
| Frontend | React + Vite | React 19.2, Vite 8.3, React Router 7 | [frontend/package.json](../frontend/package.json) |
| UI | Tailwind CSS 4, Ark UI, lucide | | package.json |
| Hiệu ứng | framer-motion, motion, GSAP, lenis, three.js | | package.json |
| Lint FE | oxlint | 1.81 | script `"lint": "oxlint"` |
| Thanh toán | SePay webhook + ảnh VietQR | | `Domain/Constants/PaymentConstants.cs` |
| Hosting FE | Vercel | | [frontend/vercel.json](../frontend/vercel.json) |
| CI | GitHub Actions, tách BE/FE theo đường dẫn | | `.github/workflows/backend-ci.yml`, `frontend-ci.yml` |

Quy mô code: backend khoảng **63.000 dòng C#** (không tính migration), frontend **175 file JS/JSX** và **11 file TS/TSX**.

---

## 2. Backend — ASP.NET Core 8 + Clean Architecture

### Ưu điểm
| Ưu điểm | Bằng chứng |
|---|---|
| Phù hợp bài toán có tiền, trạng thái và phân quyền: kiểu dữ liệu chặt, `decimal` cho tiền, transaction qua EF | Các máy trạng thái trong `Domain/Enums/DomainStateMachine.cs`; tiền dùng `decimal` trong `Domain/Entities/Invoice.cs` |
| Tách lớp rõ ràng, Domain không phụ thuộc hạ tầng | Domain chỉ chứa `Entities`, `Enums`, `Constants`, `Errors`, không tham chiếu EF |
| Có sẵn đủ thứ hệ thống cần: realtime (SignalR), job nền, DI, cấu hình | `Program.cs`, `Infrastructure/Extensions/DependencyInjection.cs` |
| Bộ test khá lớn: 338 test | `dotnet test` chạy được trong khoảng 12 giây |
| Mẫu `Result`/`Error` thay cho exception khi xử lý lỗi nghiệp vụ | `Domain/Common/Result.cs`, `Domain/Errors/*.cs` |

### Nhược điểm
| Nhược điểm | Bằng chứng | Hậu quả | Liên quan |
|---|---|---|---|
| **.NET 8 đã hết hỗ trợ** | Microsoft ngừng hỗ trợ .NET 8 ngày 10/11/2026; bản LTS hiện tại là .NET 10. Máy dev đã có sẵn SDK 10 (`dotnet --list-sdks` → 10.0.400) | Không còn bản vá bảo mật. Với đồ án thì chưa gấp, nhưng nếu deploy công khai thì nên nâng cấp | #4.11 (mới) |
| **Service quá lớn ("god service")** | `CustomerRentalService.cs` 2.609 dòng; `FacilityManagerService.Tickets.cs` 2.008 dòng; `CustomerPaymentService.cs` 1.678 dòng | Khó review, khó test, dễ xung đột khi nhiều người cùng sửa | — |
| **API trùng hai phiên bản** | Có cả `[Route("api/manager")]` và `[Route("api/v1/manager")]`, cũng như `api/staff` và `api/v1/staff` (18 controller: 13 controller khai báo route ở cấp class, 5 controller khai báo route ở từng action). Chỉ trùng một phần: `ManagerController` 57 endpoint so với `ManagerV1Controller` 7; `StaffController` 36 so với `StaffV1Controller` 19 | Sửa lỗi phải sửa hai nơi; hai nơi dễ lệch nhau | #4.3 |
| **Tên vai trò bị trùng** | `RoleConstants.cs`: `Staff = "facility_staff"` và `StaffDisplay = "Staff"`; `StaffOrManager = "Staff,Manager,facility_staff,facility_manager"` | Kiểm tra quyền dựa trên chuỗi, dễ sai khi thêm vai trò BOM | #4.4, #1.1 |
| **Job nền chạy trong process API** | 3 `BackgroundService` đăng ký bằng `AddHostedService` trong `Infrastructure/Extensions/DependencyInjection.cs` (dòng 72–74); không có khóa phân tán nào giữa các instance | Không chạy được 2 instance: job sẽ chạy trùng (hủy giữ chỗ hai lần, cộng phí trễ hai lần) | — |
| **Chính sách nằm trong hằng số/config, không có trong DB** | `RentalPolicyConstants` (giới hạn chuyển kho 2, phí vệ sinh 50.000, voucher 10%...), `OperationsConstants.DefaultLateFeeRatePercent = 150m` | BOM không chỉnh được chính sách khi hệ thống đang chạy | #1.2, #1.3 |
| **Clean Architecture 6 project nặng so với quy mô** | 18 controller nhưng phải qua Contracts → Application → Infrastructure | Nhiều code trung gian; người mới khó tìm logic. Không cần đổi, chỉ cần biết đây là chi phí | — |
| **Cảnh báo `decimal` chưa có precision** | EF cảnh báo khi chạy `dotnet ef`: `No store type was specified for the decimal property 'CustomHeightM'...` | Giá trị bị làm tròn âm thầm | #4.1 |

---

## 3. Database — SQL Server

### Ưu điểm
| Ưu điểm | Bằng chứng |
|---|---|
| Dữ liệu quan hệ, cần giao dịch: dùng CSDL quan hệ là đúng | 58 bảng, khóa ngoại giữa hợp đồng, hóa đơn, thanh toán, phân bổ ô kho |
| Ràng buộc toàn vẹn rất kỹ ở tầng DB | ~180 ràng buộc `CHECK`; trigger chống trùng lịch như `trg_unit_allocation_no_overlap`, chặn chuyển trạng thái sai như `trg_agreement_status_transition` |
| Đi cùng .NET tự nhiên (EF provider, công cụ SSMS) | `Microsoft.EntityFrameworkCore.SqlServer` |

### Nhược điểm
| Nhược điểm | Bằng chứng | Hậu quả | Liên quan |
|---|---|---|---|
| **Schema có hai nguồn: EF migrations và script SQL viết tay** | Thư mục `Persistence/Migrations/` (1 migration) **và** `database/*.sql` (3 script). `dotnet ef migrations has-pending-model-changes` báo: *"Changes have been made to the model since the last migration"* | Hai nguồn đã lệch nhau. Mỗi máy dựng DB theo cách khác thì có schema khác | #4.9 (mới) |
| **35 trigger chỉ có trong script SQL, không có trong migration** | `grep -ci trigger` trên file migration `20261117111419_InitialCleanBaseline.cs` trả về **0**; script cài đặt có 35 lệnh `CREATE OR ALTER TRIGGER`. EF chỉ biết tên trigger qua `HasTrigger(...)` (ví dụ `InvoiceConfiguration.cs`) | DB tạo bằng `dotnet ef database update` **không có trigger nào**: không chặn đặt trùng ô kho, không chặn chuyển trạng thái sai, và **tổng tiền hóa đơn không được tính lại** (`trg_invoice_lines_refresh_totals`, `trg_payments_refresh_invoices`) | #4.10 (mới) |
| **Logic nghiệp vụ nằm ở cả trigger lẫn C#** | Trigger kiểm tra chuyển trạng thái, trong khi C# cũng có `DomainStateMachine.cs` | Không rõ nơi nào thật sự quyết định. Sửa một nơi, quên nơi kia | — |
| **Chi phí hosting** | SQL Server trên cloud (Azure SQL) đắt hơn PostgreSQL | Chỉ là vấn đề tiền khi deploy demo | — |

---

## 4. Kiểm thử

| Vấn đề | Bằng chứng | Hậu quả | Liên quan |
|---|---|---|---|
| **Test chạy trên EF InMemory, không phải SQL Server** | 22/28 file test dùng `UseInMemoryDatabase` | InMemory không chạy trigger, không kiểm tra ràng buộc, không có transaction thật. Test xanh nhưng trên SQL Server thật vẫn có thể sai | #4.8 |
| **10 test đang fail** | `dotnet test` (01/12/2026): *Failed 13, Passed 325, Total 338*; 3 trong số đó cần SQL Server thật (`LiveSqlServer_*`), **10 là lỗi thật**, ví dụ `ChangePinAsync_...` (mong đợi `pending`, nhận `synced`), `EnumDbMapper_RoleCode_...`, `SelfStorageDbContext_ModelMatchesClean58TableSchemaAndConstraints` | CI backend sẽ đỏ ngay lần push đầu tiên | #4.8 |
| **Frontend không có test** | `package.json` không có script `test`; `playwright` được cài nhưng không dùng | Lỗi giao diện chỉ phát hiện bằng test tay | — |

---

## 5. Frontend — React 19 + Vite

### Ưu điểm
| Ưu điểm | Bằng chứng |
|---|---|
| React + Vite là lựa chọn chuẩn cho SPA quản trị; không cần SSR/SEO | `vite build` chạy xong trong khoảng 0,4 giây |
| Tailwind 4 + Ark UI giúp làm giao diện nhanh và đồng nhất | package.json |
| Biến môi trường tách đúng cách | [src/config/appConfig.js](../frontend/src/config/appConfig.js) đọc `VITE_API_URL`; có `.env.example`; `.env*` nằm trong `.gitignore` |
| Không còn lỗ hổng bảo mật trong dependency | `npm audit` (01/12/2026): **found 0 vulnerabilities** |

### Nhược điểm
| Nhược điểm | Bằng chứng | Hậu quả | Liên quan |
|---|---|---|---|
| **Gần như không dùng TypeScript** | 175 file JS/JSX, 11 file TS/TSX, dù đã cài `typescript` 7 | DTO và trạng thái không có kiểu; đổi API ở BE thì FE vỡ mà không ai biết | — |
| **Thư viện hiệu ứng chồng chéo** | Cài cả `framer-motion` (3 file dùng) **và** `motion` (1 file); `motion` là tên mới của `framer-motion`. Thêm GSAP (2 file), lenis (2), three.js (1) | Bundle lớn, phong cách hiệu ứng không thống nhất | — |
| **Bundle lớn** | `vite build`: `index.js` 798 KB (gzip 246 KB), `StaffDashboard.js` 490 KB; tổng `dist/` 2,6 MB | Trang tải chậm trên điện thoại, đúng thiết bị staff dùng để quét QR | — |
| **File component quá lớn** | `ManagerShifts.jsx` 1.621 dòng, `ManagerUnits.jsx` 1.569, `StaffDashboard.jsx` 1.406, `AdminCrudPage.jsx` 1.305 | Khó review, dễ xung đột khi merge | — |
| **Cảnh báo lint về component tạo trong lúc render** | `npm run lint`: nhiều cảnh báo `react(static-components)` trong `ManagerShifts.jsx`, và `exhaustive-deps` | State bị reset mỗi lần render, dễ sinh lỗi giao diện khó tìm | — |

---

## 6. Tích hợp ngoài

| Thành phần | Đánh giá | Bằng chứng |
|---|---|---|
| SePay + VietQR | Phù hợp thị trường Việt Nam, chi phí thấp. Nhưng **chưa cấu hình**, nên không test được luồng sau bước thanh toán | `appsettings.example.json` chỉ có `PaymentSettings:SePay:ApiKey` giá trị giữ chỗ `GENERATED_BY_SETUP_SCRIPT`, chưa có tài khoản SePay thật; #2.1 |
| Email OTP / Google | Đã có code, chưa cấu hình | #2.2 |
| Khóa cửa thông minh | Chỉ mô phỏng (đồng bộ PIN giả lập) | `RentalPinMessages.PinSyncPending` |

---

## 7. Kết luận và khuyến nghị

**Không đổi công nghệ.** Đổi stack lúc này tốn nhiều công sức mà không giải quyết được các rủi ro thật. Thứ tự xử lý đề xuất:

1. **Chọn một nguồn schema duy nhất (EF migrations).** Đưa 35 trigger và các CHECK vào migration bằng `migrationBuilder.Sql(...)`, thêm `HasPrecision` cho các cột decimal, tạo migration bù phần lệch. Từ đó trở đi, script SQL chỉ được sinh ra từ migration (`dotnet ef migrations script`) — #4.9, #4.10, #4.1.
2. **Sửa 10 test đang fail** và chuyển các test liên quan tiền, trạng thái sang **SQL Server thật** (Testcontainers hoặc service container trong CI) — #4.8.
3. **Gộp API về một phiên bản** (`/api/v1`) và dùng một bộ hằng số vai trò; việc này cần làm trước khi thêm vai trò BOM — #4.3, #4.4, #1.1.
4. **Đưa chính sách vào DB** (`PolicyVersion`) thay cho hằng số — #1.2, #1.3.
5. **Frontend:** bỏ `framer-motion` (giữ `motion`), bỏ three.js/GSAP/lenis ở các trang nội bộ, tách các file trên 1.000 dòng, sinh kiểu TypeScript từ Swagger (`openapi-typescript`).
6. **Job nền:** giữ nguyên khi chạy 1 instance; nếu cần nhiều instance thì thêm khóa phân tán hoặc chuyển sang Hangfire/Quartz.
7. **Nâng .NET 8 → .NET 10 (LTS)** sau khi CI đã xanh, làm trong một PR riêng; đây là việc nâng phiên bản, ít thay đổi code — #4.11.
