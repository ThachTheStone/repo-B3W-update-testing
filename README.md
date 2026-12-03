# SWP391 — Self Storage

**Hệ thống quản lý và cho thuê kho lưu trữ tự phục vụ** (Self-Storage Facility Rental and Management System), đồ án môn SWP391.

Hệ thống phục vụ một công ty có nhiều cơ sở kho: khách xem kho trống và đặt thuê online, thanh toán qua VietQR, nhận kho tại quầy, mở cửa bằng PIN/QR. Nhân viên và quản lý vận hành cơ sở, còn quản trị viên quản lý tài khoản và phân quyền.

> **Trước khi commit hoặc push**, đọc [WORKFLOW.md](WORKFLOW.md): quy trình làm việc giữa repo này (toàn bộ code) và repo nộp theo ngày `SWP_BL3W_FULL`.

---

## Mục lục

1. [Tính năng](#tính-năng)
2. [Vai trò người dùng](#vai-trò-người-dùng)
3. [Kiến trúc và công nghệ](#kiến-trúc-và-công-nghệ)
4. [Cấu trúc thư mục](#cấu-trúc-thư-mục)
5. [Chạy dự án ở máy local](#chạy-dự-án-ở-máy-local)
6. [Kiểm thử](#kiểm-thử)
7. [Triển khai (deploy)](#triển-khai-deploy)
8. [Cấu hình và bảo mật](#cấu-hình-và-bảo-mật)
9. [Tài liệu](#tài-liệu)

---

## Tính năng

Hệ thống được tổ chức theo 7 luồng nghiệp vụ (chi tiết trong [docs/SRS.md](docs/SRS.md#4-functional-requirements-by-flow)):

| # | Luồng | Mức ưu tiên | Nội dung chính |
|---|---|---|---|
| 1 | Đặt thuê kho | Bắt buộc | Xem cơ sở, loại kho, giá và tình trạng trống; giữ chỗ có thời hạn; áp mã khuyến mãi; thanh toán cọc và tiền thuê qua SePay/VietQR |
| 2 | Nhận kho và bàn giao | Bắt buộc | Đối chiếu khách và CCCD, check-in, cấp quyền truy cập (PIN 6 số, QR có hạn, thẻ, chìa khóa), biên bản bàn giao có ảnh |
| 3 | Quản lý kho đang thuê | Bắt buộc | Khai báo hàng gửi, lịch sử ra/vào, yêu cầu đổi kho, trả kho (move-out), hoàn cọc |
| 4 | Chính sách, phí và doanh thu | Bắt buộc | Bảng giá theo cơ sở, quy tắc phí, khuyến mãi, theo dõi doanh thu và tỷ lệ lấp đầy |
| 5 | Quản lý cơ sở và nhân sự | Bắt buộc | Quản lý kho/khu vực/sơ đồ, phân công nhân viên, ca trực, kiểm tra kho, bảo trì |
| 6 | Gia hạn và quá hạn | Nên có | Tự sinh hóa đơn gia hạn, nhắc thanh toán, xử lý nợ quá hạn và thanh lý |
| 7 | Hỗ trợ và sự cố | Nên có | Ticket hỗ trợ, đề xuất phí phát sinh (hư hỏng, vệ sinh, mất chìa) có quản lý duyệt, hoàn tiền |

Ngoài ra còn có đăng ký bằng OTP email, đăng nhập Google, thông báo thời gian thực qua SignalR, nhật ký audit và tác vụ nền tự chạy (hết hạn giữ chỗ, hết hạn yêu cầu đổi kho, gia hạn và quá hạn).

**Ngoài phạm vi:** tích hợp khóa thông minh thật (phần mở cửa được mô phỏng), chi trả hoàn tiền tự động qua ngân hàng, dịch vụ vận chuyển và bảo hiểm.

## Vai trò người dùng

| Vai trò | Phạm vi dữ liệu | Việc chính |
|---|---|---|
| Storage Customer | Dữ liệu của chính mình | Thuê, thanh toán và sử dụng kho |
| Facility Staff | Cơ sở được phân công | Check-in, bàn giao, kiểm tra kho, xử lý ticket tại quầy |
| Facility Manager | Cơ sở được giao | Quản lý kho, hợp đồng, nhân viên, duyệt phí phát sinh và hoàn tiền |
| Business Operations Manager (**chưa triển khai**) | Toàn bộ cơ sở | Chính sách, bảng phí, báo cáo doanh thu |
| System Administrator | Toàn hệ thống | Tài khoản, vai trò, phân quyền, audit log |

Bảng trên là **yêu cầu của giảng viên (5 vai trò)**. Code hiện chỉ có **4 vai trò**: Business Operations Manager đã bị gộp vào Facility Manager (`RoleConstants.BusinessOperationsManager` là `[Obsolete]`). Đây là lỗi mở, xem [ERROR_STATUS.md mục 1.1](docs/ERROR_STATUS.md#1-thiếu-sót-so-với-yêu-cầu-của-giảng-viên); tài liệu trong `docs/upstream/` mô tả code hiện tại, không phải yêu cầu đã duyệt.

Ma trận quyền chi tiết: [docs/SRS.md §10](docs/SRS.md#10-permission-matrix) và [docs/upstream/ROLES_AND_PERMISSIONS.md](docs/upstream/ROLES_AND_PERMISSIONS.md).

## Kiến trúc và công nghệ

```mermaid
flowchart LR
    U[Trình duyệt] --> FE[Frontend SPA<br/>React 19 + Vite]
    FE -->|REST + JWT| API[Backend API<br/>ASP.NET Core 8]
    FE <-->|SignalR| API
    API --> DB[(PostgreSQL<br/>Supabase)]
    API --> BG[Tác vụ nền]
    API <-->|webhook| PAY[SePay / VietQR]
    API --> MAIL[SMTP email]
    API <--> GG[Google Sign-In]
```

| Phần | Công nghệ |
|---|---|
| Backend | .NET 8, ASP.NET Core Web API, Clean Architecture (Domain / Application / Contracts / Infrastructure / API), EF Core 8, FluentValidation, JWT, BCrypt, MailKit, SignalR, Swagger |
| Database | PostgreSQL (Npgsql) trên nhánh `feat/postgres`, schema quản lý bằng EF Core migrations, 35 trigger nghiệp vụ (37 trigger PL/pgSQL). Nhánh `main` và `dev` vẫn dùng SQL Server cho tới khi PR #1 được merge |
| Frontend | React 19, Vite, Tailwind CSS 4, React Router 7, Axios, `@microsoft/signalr`, Framer Motion/GSAP, `html5-qrcode` (quét QR cho staff) |
| Kiểm thử | xUnit, Moq, EF InMemory, `WebApplicationFactory` (HTTP integration), Testcontainers PostgreSQL. Chưa có test E2E giao diện (Playwright), xem E-17 trong [ERROR_STATUS](docs/ERROR_STATUS.md) |
| CI | GitHub Actions: [backend-ci.yml](.github/workflows/backend-ci.yml), [frontend-ci.yml](.github/workflows/frontend-ci.yml) |
| Hạ tầng | Render (backend, Docker), Vercel (frontend), Supabase (PostgreSQL + Storage) |

## Cấu trúc thư mục

```
├── .github/          Issue/PR templates, CI workflows
├── backend/          .NET solution: SelfStorageSystem.sln, Dockerfile
│   ├── SelfStorageSystem/                 Web API host (Controllers, Hubs, Middlewares, Program.cs)
│   ├── SelfStorageSystem.Application/     Interface service, Settings, Validators, DTO
│   ├── SelfStorageSystem.Contracts/       DTO request/response của API
│   ├── SelfStorageSystem.Domain/          Entity (~60 bảng), Enum, lỗi nghiệp vụ
│   ├── SelfStorageSystem.Infrastructure/  EF Core (Persistence, Migrations), Services, BackgroundJobs
│   └── SelfStorageSystem.Tests/           Unit, HTTP integration, Postgres integration, E2E
├── frontend/         React 19 + Vite ("vaultspace-fe"), có vercel.json
├── database/         Script SQL Server cũ (chỉ dùng cho nhánh main/dev)
├── docs/             SRS, ROADMAP, TESTING, ERROR_STATUS, DEPLOY_PLAN, SUPABASE_MIGRATION_PLAN, reports/…
│   └── upstream/     API_CONTRACT, DB_SCHEMA, ROLES_AND_PERMISSIONS
├── scripts/          setup-local.ps1
├── WORKFLOW.md       Quy trình làm việc: nhánh, PR vào dev, CI, 2 repository
├── SOUL.md           Ràng buộc cho AI agent
└── CLAUDE.md, AGENTS.md  Trỏ AI agent tới SOUL.md và WORKFLOW.md
```

## Chạy dự án ở máy local

### Yêu cầu

- Git, .NET SDK 8, Node.js 22.12+ cùng `npm`.
- PostgreSQL 16 (cài trực tiếp hoặc chạy bằng Docker).
- Công cụ EF Core: `dotnet tool install --global dotnet-ef --version 8.*`.

Các lệnh dưới đây chạy từ thư mục gốc repo, bằng PowerShell.

### 1. Database và backend

Một lệnh: chạy PostgreSQL 16 bằng Docker (container `selfstorage-pg`, cổng 5432), tạo `appsettings.json` với JWT secret và SePay ApiKey ngẫu nhiên, áp migration (schema + trigger), rồi nạp dữ liệu demo:

```powershell
dotnet restore .\backend\SelfStorageSystem.sln
.\scripts\setup-local.ps1 -StartDocker -InitializeDatabase
```

Script từ chối chạy `-InitializeDatabase` nếu database trong container đã được migrate. Nếu `appsettings.json` đã tồn tại, script giữ nguyên file đó (connection string trong file là cái được dùng); riêng file có connection string SQL Server (tạo từ script cũ trên `main`/`dev`) thì script dừng và yêu cầu đổi tên hoặc xoá file đó trước. Khởi chạy API:

```powershell
dotnet run --project .\backend\SelfStorageSystem --launch-profile http
```

**Không dùng Docker:** trỏ tới một PostgreSQL 16 có sẵn (tạo trước database và user) rồi chạy:

```powershell
.\scripts\setup-local.ps1 -DbHost localhost -Port 5432 -Database self_storage -Username app_user -Password <mật khẩu> -InitializeDatabase
```

Trường hợp này script không kiểm tra database đã có dữ liệu hay chưa; `ef database update` và `--seed` đều chạy lại được an toàn.

- API: `http://localhost:51283`
- Swagger: `http://localhost:51283/swagger`
- SignalR hub: `/hubs/notifications`
- Mật khẩu chung của tài khoản demo do seeder tạo: hằng `DefaultDemoPasswordPlain` trong [DbSeeder.cs](backend/SelfStorageSystem.Infrastructure/Persistence/DbSeeder.cs) (cùng file có email các tài khoản). Chỉ seed trên máy local và staging; không seed lên production.

### 2. Frontend

```powershell
cd frontend
Copy-Item .env.example .env.local   # kiểm tra VITE_API_URL (mặc định http://localhost:51283/api)
npm ci
npm run dev -- --host localhost --port 5173 --strictPort
```

Mở `http://localhost:5173`. Giữ cổng `5173` (mặc định trong `vite.config.js` là 5174) để khớp origin đã khai báo cho Google Sign-In.

| Lệnh | Tác dụng |
|---|---|
| `npm run lint` | Kiểm tra code bằng oxlint |
| `npm run build` | Build production |
| `npm run preview` | Chạy thử bản build |

## Kiểm thử

```powershell
# Toàn bộ test như CI (bỏ test quarantine và test cần SQL Server thật)
dotnet test .\backend\SelfStorageSystem.sln --filter "Category!=Quarantine&Category!=LiveSql"

# Chỉ chạy test trên PostgreSQL thật: trigger + service (cần Docker đang chạy, Testcontainers tự tạo container)
dotnet test .\backend\SelfStorageSystem.sln --filter "Category=PostgresIntegration"
```

| Nhóm test (`Trait Category`) | Ý nghĩa |
|---|---|
| (không gắn) | Unit test và HTTP integration test, chạy trên EF InMemory |
| `PostgresIntegration` | Chạy migration và trigger trên PostgreSQL thật qua Testcontainers |
| `Quarantine` | Đang lỗi, chờ tìm nguyên nhân. CI bỏ qua |
| `LiveSql` | Cần SQL Server thật. CI bỏ qua |

CI chạy khi push lên `main`/`dev` và trên mọi PR; job backend/frontend chỉ build khi PR có thay đổi trong thư mục tương ứng. Nhánh `feature/*` có CI qua PR (Draft PR cũng chạy). Kịch bản smoke test thủ công và mẫu báo lỗi nằm ở [docs/TESTING.md](docs/TESTING.md).

## Triển khai (deploy)

| Thành phần | Nơi host | Ghi chú |
|---|---|---|
| Backend | Render (Docker, gói trả phí, 1 instance) | Root Directory = `backend`, dùng [backend/Dockerfile](backend/Dockerfile). Chỉ chạy 1 bản vì tác vụ nền không có khóa phân tán |
| Frontend | Vercel | Root Directory = `frontend`, đặt biến `VITE_API_URL` trỏ về URL backend |
| Database | Supabase PostgreSQL, region Singapore | Dùng Session pooler (cổng 5432) với `SSL Mode=Require` |
| Ảnh upload | Supabase Storage | Chưa chuyển (GĐ8), hiện vẫn lưu ở ổ đĩa server nên ảnh mất sau mỗi lần Render deploy |

Lý do chọn, các phương án đã loại, biến môi trường và tiến độ từng phase: [docs/DEPLOY_PLAN.md](docs/DEPLOY_PLAN.md).

## Cấu hình và bảo mật

- `backend/SelfStorageSystem/appsettings.json` và các file `.env*` bị `.gitignore` bỏ qua vì chứa connection string, JWT secret và khóa webhook. **Không commit secret thật.**
- CORS: backend chấp nhận các origin trong `CorsSettings.AllowedOrigins` **và** mọi `*.vercel.app`, mọi cổng `localhost`/`127.0.0.1` (xem `Program.cs`). Ngoài môi trường Development mà để trống `AllowedOrigins` thì app báo lỗi. Muốn giới hạn chặt hơn thì phải sửa code.
- Không đăng mật khẩu, JWT, API key, CCCD hoặc ảnh giấy tờ thật lên Issues/PR.
- Múi giờ nghiệp vụ: `Asia/Ho_Chi_Minh` (UTC+7). Tiền tệ: VND.

## Tài liệu

Bắt đầu từ [docs/README.md](docs/README.md): thứ tự đọc, nguồn đúng cho từng loại thông tin, và file nào là snapshot.

| Tài liệu | Nội dung |
|---|---|
| [docs/SRS.md](docs/SRS.md) | Đặc tả yêu cầu: actor, use case, 7 luồng, business rule, state model, ma trận quyền |
| [docs/ROADMAP.md](docs/ROADMAP.md) | Lộ trình sửa nghiệp vụ BR-01 → BR-07 |
| [docs/TESTING.md](docs/TESTING.md) | Hướng dẫn smoke test và mẫu báo lỗi |
| [docs/DEPLOY_PLAN.md](docs/DEPLOY_PLAN.md) | Kế hoạch deploy Render + Vercel + Supabase |
| [docs/SUPABASE_MIGRATION_PLAN.md](docs/SUPABASE_MIGRATION_PLAN.md) | Kế hoạch chuyển SQL Server sang PostgreSQL |
| [docs/TECH_STACK_ASSESSMENT.md](docs/TECH_STACK_ASSESSMENT.md) | Đánh giá công nghệ đang dùng |
| [docs/ERROR_STATUS.md](docs/ERROR_STATUS.md), [docs/BASELINE_VERIFICATION.md](docs/BASELINE_VERIFICATION.md) | Danh sách lỗi và trạng thái (cập nhật liên tục), kết quả kiểm tra baseline |
| [docs/upstream/](docs/upstream/) | Thiết kế gốc: API contract, DB schema, phân quyền |
| [docs/reports/](docs/reports/) | Báo cáo cho team BE, team FE và báo cáo rà soát theo ngày. Là ảnh chụp tại thời điểm viết; trạng thái lỗi xem ERROR_STATUS |
| [WORKFLOW.md](WORKFLOW.md) | Quy trình làm việc với 2 repository |
| [SOUL.md](SOUL.md) | Ràng buộc cho AI agent |
