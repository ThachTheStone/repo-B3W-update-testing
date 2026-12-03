# Báo cáo cho team Backend

> **Tài liệu snapshot** — chỉ đúng tại 03/12/2026, nhánh `dev` / `feat/postgres`, commit `cec1c70`.
> Không phản ánh trạng thái hiện tại. Trạng thái lỗi mới nhất: [docs/ERROR_STATUS.md](../ERROR_STATUS.md).

Cập nhật: 03/12/2026. Áp dụng cho nhánh `dev` (commit `cec1c70` trở đi) và nhánh `feat/postgres` (PR #1).

Đọc trước khi làm việc tiếp: [WORKFLOW.md](../../WORKFLOW.md) mục "Nhớ nhanh" và mục 4. Lỗi mở của backend nằm trong [ERROR_STATUS.md](../ERROR_STATUS.md), lọc theo cột **Phần** = `BE`.

## 1. Điều cần biết ngay

1. **Không còn push thẳng lên `dev` hay `main`.** Mỗi việc: pull `dev` → tạo nhánh `feature/…` hoặc `fix/…` → push → mở PR vào `dev` → chờ check `build-test` xanh → 1 người duyệt → Squash and merge.
2. **CI backend (`build-test`)** chạy `dotnet build` và `dotnet test` khi PR có sửa `backend/`. Test có `[Trait("Category", "Quarantine")]` (đang fail, đã biết) hoặc `[Trait("Category", "LiveSql")]` (cần SQL Server thật) bị bỏ qua. Chạy ở máy trước khi push:
   ```powershell
   cd backend
   dotnet build SelfStorageSystem.sln
   dotnet test SelfStorageSystem.sln --filter "Category!=Quarantine&Category!=LiveSql"
   ```
   Thiếu `backend/SelfStorageSystem/appsettings.json` thì một số test HTTP fail ở máy (`FileNotFoundException`). Chạy `scripts/setup-local.ps1` để tạo file này từ `appsettings.example.json`.
3. **Database sắp đổi sang PostgreSQL.** `dev` vẫn dùng SQL Server. Nhánh `feat/postgres` (PR #1) đã chuyển xong sang Npgsql, đưa 35 trigger thành PL/pgSQL, và CI chạy test trên PostgreSQL thật bằng Testcontainers (cần Docker khi chạy ở máy). Khi PR #1 được merge, mọi người phải cài Docker hoặc dùng PostgreSQL local, và tạo lại `appsettings.json` từ file example mới.
4. **Đang có việc lớn trên `feat/postgres`.** Tránh sửa migration, `SelfStorageDbContext` hay các file trong `Persistence/` trên `dev` cho tới khi PR #1 merge, nếu không sẽ conflict nặng. Cần sửa thì báo Tester trước.
5. **Gặp lỗi thì ghi vào [ERROR_STATUS.md](../ERROR_STATUS.md).** Sửa xong lỗi nào thì ghi số PR vào dòng đó.

## 2. Những gì đã thay đổi

### 2.1. Đã vào `dev`

| PR | Thay đổi |
|---|---|
| #2 | Flow nhánh `dev`; CI dùng làm check bắt buộc; workflow `branch-policy` kiểm tra nhánh nguồn của PR vào `main` |
| #4 | CI không còn "pass giả" khi bước lọc thay đổi bị lỗi; kiểm tra nhánh nguồn phải cùng repo; `DEPLOY_PLAN.md` khớp với code; test `DemoUatReservationFlowTests` dùng ngày theo giờ của cơ sở (trước đây fail khi CI chạy từ 00:00 đến 07:00 giờ Việt Nam) |

### 2.2. Trên `feat/postgres` (chưa vào `dev`)

| Commit | Thay đổi |
|---|---|
| `3282028` | `appsettings.json` thành tuỳ chọn trong `Program.cs`. Image Docker không có file này; trên Render mọi cấu hình lấy từ biến môi trường. Trước đó backend crash ngay khi khởi động trên Render |
| `bf46ed6` | Endpoint `GET /health` (cho health check của Render); mốc thời gian dashboard của Manager đổi sang UTC trước khi so với cột `timestamptz`; mã khuyến mãi và voucher không phân biệt hoa thường (`Trim().ToUpperInvariant()`); `SmtpClient` có timeout 15 giây |
| `09be76c` | Sửa test chuyển ô đồng thời lúc pass lúc fail |
| `f546e8f` | `appsettings.example.json`: khoá SePay mẫu là `CHANGE_ME`, được webhook coi là chưa cấu hình (trả 503) |
| `962b353` | Đã gộp `dev` vào. 1040/1040 test pass, CI xanh |

## 3. Cấu hình khi deploy (Render)

Chi tiết ở [DEPLOY_PLAN.md](../DEPLOY_PLAN.md). Những điểm hay bị sai:

- Tên biến môi trường dùng `__` thay cho `:` trong `appsettings`, ví dụ `JwtSettings__Secret`, `CorsSettings__AllowedOrigins__0`.
- **`PIN_PROTECTION_KEY` bắt buộc trên Production.** Thiếu thì check-in, đổi PIN và đổi ô kho trả 500. Đã đặt thì giữ cố định: đổi khoá thì PIN đã mã hoá trước đó không giải mã được.
- Connection string Supabase: Session pooler cổng 5432, thêm `;SSL Mode=Require;Maximum Pool Size=10;Timeout=15;Keepalive=30`.
- Backend **không** tự chạy migration khi khởi động. Chạy `dotnet ef database update` lên database trước khi deploy bản có migration mới.
- Không chạy `--seed` lên production: mật khẩu demo nằm công khai trong `DbSeeder.cs`.

## 4. Lỗi mở của backend

Chi tiết và trạng thái mới nhất ở [ERROR_STATUS.md](../ERROR_STATUS.md). Tóm tắt lúc viết báo cáo, xếp theo mức độ:

| Mã | Mức | Vấn đề | Vị trí |
|---|---|---|---|
| E-01 | Trung bình | Worker hết hạn chuyển ô ghi đè trạng thái không kiểm tra lại, và một xung đột làm hỏng cả lượt quét. Cho thuê trùng ô đã được concurrency token trên `StorageUnit.PhysicalStatus` chặn (mô tả cũ là sai). Chi tiết trong ERROR_STATUS | `BackgroundJobs/TransferExpiryWorker.cs:84-157` |
| E-15 | **Cao** | Đối chiếu giao dịch SePay với hoá đơn có bước dự phòng so khớp chuỗi con theo cả hai chiều, nên có thể gắn tiền vào nhầm hoá đơn. Khoá chống xử lý trùng có lúc dựa vào `string.GetHashCode()`, giá trị này đổi sau mỗi lần khởi động lại app, nên webhook gửi lại sau khi restart có thể bị xử lý hai lần. Đã có test tái hiện: `SePayMatchingRegressionTests` (3 test Quarantine, sửa xong thì bỏ trait) | `Services/CustomerPaymentService.cs:674`, `:686`, `:1658` |
| E-07 | **Cao** | `PinProtectionHelper` có hai khoá viết cứng trong code public. Ngoài Production, thiếu `PIN_PROTECTION_KEY` thì PIN được mã hoá bằng khoá cứng (dòng 66). Khi giải mã, code thử cả hai khoá cứng **ở mọi môi trường, kể cả Production** (dòng 135), nên dữ liệu mã hoá bằng khoá công khai vẫn được chấp nhận | `Services/PinProtectionHelper.cs:20`, `:24`, `:66`, `:135` |
| E-04 | **Cao** | Không giới hạn số lần đăng nhập sai | `Program.cs` (chưa có `AddRateLimiter`) |
| E-02 | Cao | Khách đã trả một phần cho đơn đặt chỗ, đơn hết hạn thì không được hoàn tiền | Luồng hết hạn giữ chỗ |
| E-03 | Trung bình | Chuyển ô có trả phí: ô cũ được giải phóng ngay; trạng thái `Paid`/`MovedOutInTransit` không bao giờ được dùng (liên quan BR-07) | Luồng chuyển ô |
| E-06 | Trung bình | CORS chấp nhận mọi origin `*.vercel.app` và mọi cổng `localhost` kèm credentials | `Program.cs:160-185` |
| E-08 | Trung bình | `GET api/v1/pricing-config` không cần đăng nhập nhưng có thể ghi dữ liệu vào database | `Controllers/PricingConfigController.cs:17-27` |
| E-10 | Trung bình | Nhiều service lấy "hôm nay" theo ngày UTC thay vì giờ của cơ sở, nên từ 00:00 đến 07:00 giờ Việt Nam sai một ngày | `AuthService.cs:747`, `FacilityManagerService.Agreements.cs:474`, `:702`, `:1024`, `FacilityManagerService.Financials.cs:215`, `FacilityManagerService.UnitsAndMap.cs:1046`, `FacilityStaffService.ShiftsAndLegacy.cs:854`, `FacilityStaffService.TicketsAndInspections.cs:380`, `:1187` |
| E-11 | Trung bình | `POST api/v1/pricing/quote` tính giảm giá khác `PricingEngine`, nên giá báo và giá thật có thể lệch | `Controllers/FacilitiesV1Controller.cs:68` |
| E-05 | Trung bình | Google Client ID viết cứng trong danh sách audience được chấp nhận | `Services/GoogleAuthService.cs:50` |
| E-20 | Trung bình | Trên `feat/postgres`, `scripts/setup-local.ps1` vẫn dựng SQL Server và ghi chuỗi kết nối SQL Server vào `appsettings.json`. **Đã sửa** trên `feat/postgres`: `.\scripts\setup-local.ps1 -StartDocker -InitializeDatabase`. Ai đang có `appsettings.json` SQL Server từ `dev` phải đổi tên file đó trước | `scripts/setup-local.ps1:9-41` (nhánh pg) |
| E-19 | Cao | Render staging cần `PIN_PROTECTION_KEY` và tham số pool trong connection string | Biến môi trường Render |
| E-21 | Trung bình | Phần SQL Server còn sót trên `feat/postgres`: script trong `database/`, package `Microsoft.EntityFrameworkCore.SqlServer` trong project test, 3 test `LiveSql` | `database/`, `SelfStorageSystem.Tests.csproj:16` |
| E-22 | Trung bình | CI không kiểm tra model EF và migration có lệch nhau không (`has-pending-model-changes`). Trên `dev` hiện đang lệch (mục 4.9) | `.github/workflows/backend-ci.yml` |
| E-16 | Thấp | Gói free Render có thể chặn SMTP; ảnh upload lưu trên ổ đĩa server nên mất sau mỗi lần deploy (chờ GĐ8: Supabase Storage) | Hạ tầng |

Các lỗi có từ đợt rà soát đầu (BR-01…BR-07, mục 1.x và 4.x) vẫn nằm trong ERROR_STATUS kèm trạng thái đã kiểm tra lại.

**Đề xuất thứ tự:** E-15 trước, vì có thể ghi nhận sai tiền; sau đó E-07, E-04, E-01; rồi E-10 (nên sửa một lần bằng một helper "hôm nay theo cơ sở" dùng chung). Mỗi lỗi một PR riêng, kèm test tái hiện lỗi trước khi sửa.
