# ERROR_STATUS — Danh sách lỗi và trạng thái

File này là danh sách lỗi chung của cả nhóm, được **thành viên và AI agent cập nhật liên tục** (trước đây là `INITIAL_ISSUES.md`). Mọi lỗi phát hiện được (code, test, CI, deploy, tài liệu sai) đều phải có mặt ở đây, kể cả lỗi chưa ai nhận sửa. Quy định: [WORKFLOW.md](../WORKFLOW.md) mục 4.4 và [SOUL.md](../SOUL.md) mục 3.

Lần kiểm tra lại toàn bộ gần nhất: **03/12/2026**, trên `dev` (`cec1c70`) và `feat/postgres` (`962b353`, PR #1 chưa merge). Mỗi trạng thái đều có bằng chứng (file:dòng, lệnh đã chạy).

## Cách cập nhật

1. **Lỗi mới:** thêm một dòng vào bảng của mục phù hợp (mục 5 nếu không biết đặt đâu), lấy mã `E-xx` tiếp theo. Ghi: mức độ, phần (`BE`, `FE`, `CI`, `Deploy`, `Docs`, `QA`), mô tả ngắn, vị trí (`file:dòng`), hướng sửa, trạng thái **Mở**.
2. **Bắt đầu sửa:** đổi trạng thái thành **Đang sửa (tên, nhánh)** để người khác không làm trùng.
3. **Sửa xong:** đổi thành **Đã sửa** và ghi PR hoặc commit. Không xoá dòng.
4. **Mục không còn đúng:** đổi thành **Không còn đúng** và ghi lý do.
5. Thêm một dòng vào [Nhật ký cập nhật](#nhật-ký-cập-nhật) ở cuối file.
6. **Không** ghi secret, mật khẩu, connection string, token hay dữ liệu cá nhân thật. Repo đang public.

**Mức độ:** **Cao** = chặn chức năng bắt buộc hoặc buổi demo, mất tiền, sai dữ liệu, lỗ hổng bảo mật. **Trung bình** = chức năng chưa hoàn chỉnh hoặc sai quy tắc nghiệp vụ. **Thấp** = chất lượng code, bảo trì.

**Trạng thái:** **Mở** · **Đang sửa** · **Một phần** · **Đã sửa** · **Không còn đúng** · **Chưa xác minh** · **Chờ quyết định**. Nếu trạng thái khác nhau giữa hai nhánh thì ghi `dev: … / pg: …` (`pg` = `feat/postgres`).

## Tóm tắt các lỗi mở mức Cao

| Mã | Phần | Vấn đề |
|---|---|---|
| E-01 | BE | Worker hết hạn chuyển ô có thể huỷ lần chuyển ô đã trả tiền và mở ô cho người khác thuê |
| E-15 | BE | Đối chiếu tiền SePay so khớp chuỗi con; chống xử lý trùng dựa vào `GetHashCode()` |
| E-07 | BE | Khoá mã hoá PIN viết cứng trong code public, vẫn được thử khi giải mã ở Production |
| E-04 | BE | Không giới hạn số lần đăng nhập sai |
| E-02 | BE | Đơn đặt chỗ hết hạn sau khi khách đã trả một phần không được hoàn tiền |
| E-19 | Deploy | Render staging thiếu `PIN_PROTECTION_KEY` và tham số pool |
| E-20 | BE/Docs | `scripts/setup-local.ps1` trên `feat/postgres` vẫn dựng SQL Server |
| BR-07 | BE | Chuyển ô giải phóng ô cũ trước ngày dọn đi thực tế |
| 1.1, 1.2 | BE/FE | Thiếu vai trò Business Operations Manager và màn hình quản lý chính sách thuê |
| 2.1 | QA | Chưa có sandbox hoặc quy trình giả lập thanh toán, không test trọn được Flow 2, 3, 6, 7 |

## 1. Thiếu sót so với yêu cầu của giảng viên

| # | Vấn đề | Yêu cầu bị ảnh hưởng | Vị trí | Ưu tiên | Trạng thái (03/12) |
|---|---|---|---|---|---|
| 1.1 | **Không có vai trò Business Operations Manager (BOM).** Vai trò này đã bị gộp vào Facility Manager (hằng số bị đánh dấu `[Obsolete]`). Chức năng của BOM bị chia ra giữa Manager và Admin. | Vai trò 4, Flow 4 | `Domain/Constants/RoleConstants.cs:15-16` | Cao | **Mở** |
| 1.2 | **Không quản lý được chính sách thuê.** Quy tắc cọc, gia hạn, hủy, trả kho, quá hạn chỉ nằm trong cấu hình (`RentalSettings`, `ReservationSettings`), hằng số (`RentalPolicyConstants`) hoặc các dòng `PolicyVersion` seed sẵn. Không có API hay màn hình tạo/sửa. Ngoại lệ: danh mục phí sửa được qua `PUT pricing/fees` (`ManagerPricing.jsx`), nhưng phí trễ hạn bị khóa (1.3). | Vai trò 4, Flow 4 | `Application/Settings/RentalSettings.cs`, `Domain/Constants/RentalConstants.cs`, `Domain/Entities/PolicyVersion.cs` | Cao | **Mở**. Không controller nào nhắc tới `PolicyVersion`/`RentalSettings` |
| 1.3 | **Phí trễ hạn cố định trong code** (bắt buộc 150% tiền thuê ngày). | Vai trò 4 "quản lý phí quá hạn" | `Domain/Errors/OperationsErrors.cs:29` | Trung bình | **Mở** |
| 1.4 | **Xuất báo cáo hạn chế.** Chỉ có một nút xuất CSV trên dashboard Admin; chưa lọc/xuất theo loại kho hay trạng thái thuê. | Vai trò 4 "xuất báo cáo" | `frontend/src/pages/AdminDashboard.jsx:27,50,223` | Trung bình | **Mở** |
| 1.5 | **Chưa có lịch hẹn check-in.** Entity `Appointment` không service nào dùng (xem BR-05). | Flow 2 | `Domain/Entities/Appointment.cs` | Trung bình | **Mở** |
| 1.6 | **"Danh sách hằng ngày" của staff không lọc theo ngày.** | Staff "theo dõi danh sách hằng ngày" | `frontend/src/pages/StaffDashboard.jsx` | Thấp | **Mở** |

## 2. Giới hạn môi trường làm chặn việc test

| # | Vấn đề | Ảnh hưởng | Ưu tiên | Trạng thái (03/12) |
|---|---|---|---|---|
| 2.1 | **Chưa có sandbox thanh toán (SePay / VietQR) hay quy trình giả lập webhook.** | Không test trọn Flow 2, 3, 6 và phần lớn Flow 7. | Cao | **Mở**. `scripts/` chỉ có `setup-local.ps1`; không có endpoint hay script giả lập |
| 2.2 | **Chưa cấu hình email OTP và Google login** cho môi trường test chung. | Không test được đăng ký bằng OTP. | Trung bình | **Chưa xác minh**: cấu hình thật nằm ngoài repo. Kiểm tra lại khi dựng xong Render staging |
| 2.3 | **Không có dữ liệu seed cho hợp đồng đang thuê, quá hạn, sắp hết hạn.** | Flow 6 phụ thuộc thời gian; dễ bị sửa tay database. | Trung bình | **Mở**. `DbSeeder.cs` không tạo `RentalAgreement` nào |

## 3. Lỗi quy tắc nghiệp vụ (BR)

| ID | Vấn đề | Vị trí | Ưu tiên | Trạng thái (03/12) |
|---|---|---|---|---|
| BR-07 | Chuyển ô miễn phí hoàn tất ngay, **giải phóng ô cũ** (`Available`, allocation `Released`) bỏ qua `MoveOutDate`, trong khi hàng của khách có thể vẫn còn bên trong. Nhánh trả phí xem E-03. | `Services/CustomerRentalService.cs:1941-1961` | Cao | **Mở** |
| BR-06 | Không có luồng đánh giá, duyệt và chi trả đền bù hàng hư hỏng. | — | Trung bình | **Mở** |
| BR-05 | Reservation không gắn với khung giờ có nhân sự trực. | `Domain/Entities/Reservation.cs` | Trung bình | **Mở** |
| BR-04 | Hàng lưu kho chỉ do khách tự khai; staff không xác nhận được. | `Domain/Entities/StoredItem.cs`, `CustomerRentalsController.cs:149` | Trung bình | **Mở** |
| BR-03 | Staff không gửi được yêu cầu đổi ca; manager không duyệt được. | `ManagerController.cs:215,255,297` | Thấp | **Mở** |
| BR-02 | Có access log nhưng không có thống kê theo giờ để xếp ca. | `RentalsV1Controller.cs:102` | Thấp | **Mở** |
| BR-01 | Giới hạn số lần chuyển kho (mặc định 2) chỉ đổi được trong cấu hình. | `RentalSettings.cs:23`, `RentalConstants.cs:240` | Thấp | **Mở** |

## 4. Vấn đề kỹ thuật và chất lượng code (đợt rà soát đầu, 01/12)

| # | Vấn đề | Vị trí | Ưu tiên | Trạng thái (03/12) |
|---|---|---|---|---|
| 4.1 | **Cột decimal không khai báo precision** (`PricingConfig.PricePerSquareMeter`, `StorageCategory.SurchargeAmount`, `StorageUnit.BasePricePerSqm`, `CategorySurcharge`, `CustomAreaM2`, `CustomHeightM`, `CustomLengthM`, `CustomWidthM`, `CustomMonthlyRate`). | `Infrastructure/Persistence` | Trung bình | **dev: Mở** (EF cảnh báo "No store type was specified"). **pg: Một phần**: các cột là `numeric` không giới hạn nên không bị làm tròn, nhưng vẫn chưa có `HasPrecision` |
| 4.2 | npm báo lỗ hổng mức high. | `frontend/package.json` | Thấp | **Mở lại 05/12/2026**: `npm audit` báo 6 dependency mức high: follow-redirects, react-router, react-router-dom, source-map-js, vite, ws. Cần cập nhật dependency và kiểm thử riêng; CI chưa chạy audit (E-23). |
| 4.3 | **Hai phiên bản API song song** `/api/...` và `/api/v1/...` (Staff 36/19 endpoint, Manager 57/7), có route trùng. | `backend/SelfStorageSystem/Controllers` | Trung bình | **Mở** |
| 4.4 | **Tên vai trò trùng**: kiểm tra bằng cả mã (`facility_manager`) lẫn tên (`Manager`). | `RoleConstants.cs:18-20`, `JwtTokenService.cs` | Thấp | **Mở** |
| 4.5 | **Thông báo lỗi trộn tiếng Việt và tiếng Anh.** | `Domain/Errors/AuthErrors`, `RentalErrors`, `ManagerErrors`, `StaffErrors` | Thấp | **Mở** |
| 4.6 | **Cảnh báo CS8602** khi build. | `FacilityManagerService.Agreements.cs:211` | Thấp | **Mở** (cả hai nhánh) |
| 4.7 | **Log SQL quá nhiều khi chạy Development**: thiếu mục `Logging` trong file example. | `backend/SelfStorageSystem/appsettings.example.json` | Thấp | **Mở** (cả hai nhánh) |
| 4.8 | **13 test tự động fail** (01/12). Chi tiết bên dưới. | `backend/SelfStorageSystem.Tests` | Cao | **Một phần**: nhóm B đã sửa; nhóm A bị loại khỏi CI (`LiveSql`); 6 test nhóm C vẫn fail, đang cách ly bằng `Quarantine` |
| 4.9 | **Model EF và migration lệch nhau.** | `Infrastructure/Persistence/Migrations` | Cao | **dev: Mở** (`has-pending-model-changes` báo có thay đổi; snapshot thiếu `PricingConfig`). **pg: Đã sửa** ("No changes have been made"). CI chưa có bước kiểm tra (E-22) |
| 4.10 | **35 trigger chỉ có trong script SQL, không có trong migration EF.** | `database/SelfStoragePRN222_SQLServer_CleanInstall.sql` | Cao | **dev: Mở. pg: Đã sửa**: migration `20261202091815_AddBusinessTriggers` + `Migrations/Sql` (37 trigger PL/pgSQL) |
| 4.11 | **.NET 8 hết hỗ trợ** từ 10/11/2026. | `backend/*/*.csproj` | Thấp | **Mở**: cả 6 csproj vẫn `net8.0` |

### 4.8 chi tiết: các test fail

Số test hiện tại: trên `feat/postgres`, CI chạy 1040 test với bộ lọc `Category!=Quarantine&Category!=LiveSql`, pass hết. Trên `dev`, CI chạy 329 test, pass hết.

**Nhóm A: 3 test `LiveSqlServer_*`.** Trạng thái: **Một phần**. Đường dẫn script đã đúng (`database/`, `Phase3Group1SkepticVerificationTests.cs:474-477`); mô tả cũ "fixture tìm trong `DB/`" không còn đúng. Các test mang `[Trait("Category","LiveSql")]` (`Phase3Group1SkepticVerificationTests.cs:597`, `Phase3Group2Flow3And6Tests.cs:576`) nên CI bỏ qua. Trên `feat/postgres` chúng vẫn chạy script SQL Server, nên phải viết lại cho PostgreSQL hoặc xoá (E-21).

**Nhóm B: 4 test cũ theo mô hình 3 vai trò.** Trạng thái: **Đã sửa** (commit `3e6b0c6`, test đã đổi tên và cập nhật cho 4 vai trò).

**Nhóm C: 6 test cần xác định code sai hay test sai.** Trạng thái: **Mở**. Đang mang `[Trait("Category","Quarantine")]`; chạy `--filter Category=Quarantine` trên `feat/postgres` vẫn fail 6/6.

| Test | Lỗi | Vị trí trait |
|---|---|---|
| `FacilityStaffServiceTests.SubmitInspectionReport_WhenDamageExceedsDeposit_ZerosOutAgreementDepositBalance` | Số dư cọc `-500000`, mong `0`. Có thể là lỗi nghiệp vụ thật | `FacilityStaffServiceTests.cs:985` |
| `Cum1E2ETests.Cum1_FullFlow_RegisterProfile_ReservePay_CheckInSwapCccd_Pin_AutoTransfer_MoveOutNegativeDebt` | API trả `500` | `Cum1E2ETests.cs:33` |
| `CustomerRentalServiceTests.ChangePinAsync_ShouldSucceedAndReturnPendingSyncStatus_WhenValid` | Mong `"pending"`, nhận `"synced"` | `CustomerRentalServiceTests.cs:703` |
| `FacilityManagerServiceTests.GetFacilityStaffsAsync_IncludesInactiveStaff_WithUserStatusInactive` | Mong 3 staff, nhận 2 | `FacilityManagerServiceTests.cs:1642` |
| `FacilityStaffServiceTests.LookupReservationsAndGetMoveOuts_FiltersByStaffFacilityAndBlocksCrossFacility` | Danh sách rỗng | `FacilityStaffServiceTests.cs:933` |
| `FacilityStaffServiceTests.ProcessCounterCashPayout_WithMoveOutRequestIdFallback_Succeeds` | Danh sách rỗng | `FacilityStaffServiceTests.cs:1569` |

## 5. Lỗi phát hiện từ đợt rà soát 02–03/12/2026

| Mã | Mức | Phần | Vấn đề | Vị trí | Hướng sửa | Trạng thái |
|---|---|---|---|---|---|---|
| E-01 | **Cao** | BE | `TransferExpiryWorker` tải yêu cầu chuyển ô `PendingPayment`/`Paid` rồi ghi đè thành huỷ và trả ô đích về `Available`, không kiểm tra lại trạng thái lúc ghi. Webhook thanh toán hoặc staff thao tác xen giữa thì lần chuyển ô đã trả tiền bị huỷ và ô đích mở cho người khác. `ReservationHoldExpiryService` có kiểm tra lại trong transaction nhưng không khoá dòng nên còn khe hở nhỏ | `BackgroundJobs/TransferExpiryWorker.cs:84-112`, `Services/ReservationHoldExpiryService.cs:42-63` | Cập nhật có điều kiện (`ExecuteUpdate ... WHERE status = <cũ>`) hoặc khoá dòng (`SELECT ... FOR UPDATE`); thêm test đồng thời | **Mở** |
| E-02 | Cao | BE | Đơn đặt chỗ hết hạn sau khi khách đã trả một phần thì không được hoàn tiền hay ghi có | Luồng hết hạn giữ chỗ (`ReservationHoldExpiryService`) | Tạo khoản hoàn tiền/ghi có khi đơn hết hạn có tiền đã trả | **Mở** |
| E-03 | Trung bình | BE | Chuyển ô trả phí: ô cũ được giải phóng ngay; trạng thái `Paid`/`MovedOutInTransit` không bao giờ được dùng (cùng gốc với BR-07) | Luồng chuyển ô, `CustomerRentalService` | Thống nhất máy trạng thái chuyển ô | **Mở** |
| E-04 | **Cao** | BE | Không giới hạn số lần đăng nhập sai | `Program.cs` (không có `AddRateLimiter`) | ASP.NET Core rate limiting cho endpoint đăng nhập, OTP | **Mở** |
| E-05 | Trung bình | BE/FE | Google Client ID viết cứng | `Services/GoogleAuthService.cs:50`, `frontend/src/pages/AuthScene.jsx:88` | Lấy từ cấu hình (`GoogleAuthSettings__ClientId`, biến `VITE_*`) | **Mở** |
| E-06 | Trung bình | BE | CORS chấp nhận mọi `*.vercel.app` và mọi cổng `localhost` kèm credentials | `Program.cs:160-185` | Chỉ nhận origin trong `CorsSettings.AllowedOrigins`; bỏ credentials nếu không dùng cookie (E-13) | **Mở** |
| E-07 | **Cao** | BE | Hai khoá mã hoá PIN viết cứng trong code public. Ngoài Production, thiếu khoá thì mã hoá bằng khoá cứng; khi giải mã, code thử cả hai khoá cứng ở mọi môi trường, kể cả Production | `Services/PinProtectionHelper.cs:20`, `:24`, `:66`, `:135` | Bỏ khoá cứng khỏi danh sách giải mã ở Production; chuyển dữ liệu cũ sang khoá mới | **Mở** |
| E-08 | Trung bình | BE | `GET api/v1/pricing-config` không cần đăng nhập nhưng có thể ghi dữ liệu (`Add` + `SaveChanges`) | `Controllers/PricingConfigController.cs:17-27` | GET chỉ đọc; tạo mặc định trong seeder | **Mở** |
| E-09 | Trung bình | FE | Ngày bắt đầu mặc định khi tính giá lấy theo UTC (`toISOString`), sai một ngày từ 00:00 đến 07:00 giờ Việt Nam | `frontend/src/api/pricingService.js:9` | Lấy ngày theo giờ địa phương | **Mở** |
| E-10 | Trung bình | BE | Nhiều service lấy "hôm nay" theo ngày UTC thay vì giờ của cơ sở | `AuthService.cs:747`; `FacilityManagerService.Agreements.cs:474,702,1024`; `FacilityManagerService.Financials.cs:215`; `FacilityManagerService.UnitsAndMap.cs:1046`; `FacilityStaffService.ShiftsAndLegacy.cs:854`; `FacilityStaffService.TicketsAndInspections.cs:380,1187` | Một helper "hôm nay theo cơ sở" dùng chung (`TimeZoneHelper`) | **Mở** |
| E-11 | Trung bình | BE | `POST api/v1/pricing/quote` tính giảm giá khác `PricingEngine` | `Controllers/FacilitiesV1Controller.cs:68` | Gọi chung `PricingEngine` | **Mở** |
| E-12 | Trung bình | FE | SignalR không kết nối lại sau khi `withAutomaticReconnect` bỏ cuộc: `onclose` không gọi `scheduleRetry()` | `frontend/src/services/signalrService.js:86` | Gọi `scheduleRetry()` trong `onclose` khi không phải người dùng chủ động ngắt | **Mở** |
| E-13 | Thấp | FE | `withCredentials: true` không cần (xác thực bằng JWT trong header) | `frontend/src/api/apiClient.js:11` | Bỏ, rồi bỏ `AllowCredentials` ở backend (E-06) | **Mở** |
| E-14 | Thấp | FE | Lint cảnh báo: tạo component trong lúc render; thiếu dependency `useEffect` | `frontend/src/pages/ManagerShifts.jsx:242,261,323` | Đưa component ra ngoài; sửa dependency | **Mở** |
| E-15 | **Cao** | BE | Đối chiếu giao dịch SePay với hoá đơn có bước dự phòng so khớp chuỗi con hai chiều (`Contains`), có thể gắn tiền nhầm hoá đơn. Khoá chống xử lý trùng có lúc dùng `string.GetHashCode()`, giá trị đổi sau mỗi lần khởi động lại app | `Services/CustomerPaymentService.cs:674`, `:686`, `:1658` | So khớp chính xác mã; khoá trùng bằng mã giao dịch SePay hoặc hash cố định (SHA-256) | **Mở** |
| E-16 | Thấp | Deploy | Gói free Render có thể chặn SMTP; ảnh upload lưu trên ổ đĩa nên mất sau mỗi lần deploy | Hạ tầng; GĐ8 trong `DEPLOY_PLAN.md` | Kiểm tra SMTP trên staging; làm GĐ8 (Supabase Storage) | **Mở** |
| E-17 | Thấp | QA/Docs | Tài liệu nhắc tới test Playwright (E2E) nhưng repo chưa có | `docs/` | Viết test E2E hoặc sửa tài liệu | **Mở** |
| E-18 | Trung bình | CI | Ruleset `protect-main` bật "branch phải cập nhật" + merge commit, nên sau mỗi release phải merge PR `main` → `dev`, nếu không PR release sau bị chặn | GitHub ruleset `protect-main` | Nhóm quyết: giữ bước đồng bộ (`WORKFLOW.md` 4.5) hoặc admin tắt strict | **Chờ quyết định** |
| E-19 | Cao | Deploy | Render staging phải có `PIN_PROTECTION_KEY` (thiếu thì check-in, đổi PIN, đổi ô trả 500) và connection string có tham số pool | Biến môi trường Render | Đặt biến theo `DEPLOY_PLAN.md` | **Mở** |
| E-20 | **Cao** | BE/Docs | Trên `feat/postgres`, `scripts/setup-local.ps1` vẫn dựng SQL Server (`SqlConnectionStringBuilder`, chạy script `.sql` của SQL Server) và ghi chuỗi kết nối SQL Server vào `appsettings.json`, trong khi app cần chuỗi Npgsql. Làm theo README sau khi PR #1 merge sẽ không chạy được | `scripts/setup-local.ps1:9-41` (nhánh pg) | Viết lại script cho PostgreSQL (`dotnet ef database update` + `--seed`) trước khi merge PR #1 | **Mở** (chỉ pg) |
| E-21 | Trung bình | BE/QA | Phần SQL Server còn sót trên `feat/postgres`: script trong `database/`, package `Microsoft.EntityFrameworkCore.SqlServer` trong project test, 3 test `LiveSql` chạy trên schema SQL Server | `database/`, `SelfStorageSystem.Tests.csproj:16` (nhánh pg) | Xoá hoặc viết lại cho PostgreSQL | **Mở** (chỉ pg) |
| E-22 | Trung bình | CI | CI không chạy `dotnet ef migrations has-pending-model-changes`, nên model và migration có thể lệch lại mà không ai biết (4.9) | `.github/workflows/backend-ci.yml` | Thêm bước kiểm tra vào job `build-test` | **Mở** |
| E-23 | Thấp | CI | CI frontend không chạy `npm audit` | `.github/workflows/frontend-ci.yml` | Thêm `npm audit --audit-level=high` | **Mở** |
| E-41 | Thấp | Docs | Luồng đọc tài liệu: (1) `docs/upstream/ROLES_AND_PERMISSIONS.md` có 2 link `file:///d:/SWP391/...` trỏ vào máy cá nhân và 1 link mục lục sai anchor; (2) báo cáo rà soát 03/12 chép lại lỗi mà không ghi mã `E-xx`, không link về ERROR_STATUS, và mô tả E-01 theo bản cũ (cho thuê trùng ô, mức Cao); (3) README mới (trên `feat/postgres`) không liệt kê `docs/reports/`, `SOUL.md` và vẫn ghi Playwright (E-17) | `docs/upstream/ROLES_AND_PERMISSIONS.md:15,88`; `docs/reports/2026-12-03-bao-cao-ra-soat-he-thong.md`; `README.md` trên `feat/postgres` | (1), (2) sửa trên nhánh `docs/fix-doc-links`; (3) sửa trên `feat/postgres` vì README đã được viết lại ở PR #1 | **Đang sửa (AI agent, `docs/fix-doc-links` + `feat/postgres`)** |
| E-42 | Trung bình | FE | PR #9 (`codex/separate-storage-booking`, chưa merge): danh sách ô kho chuyển từ `/home` sang `/unknown-storage`, nhưng các nút "Thuê kho" vẫn `navigate("/home")`, đưa khách về trang giới thiệu không có danh sách ô | `frontend/src/pages/CustomerMyUnits.jsx:260,332`, `CustomerPaymentCheckout.jsx:95,255,273` (trên nhánh PR) | Trỏ về route trang đặt kho, dùng hằng route chung | **Mở** (đã báo trong review PR #9). **Đã tái hiện** 03/12/2026: chạy nhánh `beaaedf` trên máy, đăng nhập khách, vào "Kho của tôi", bấm "Thuê kho" thì bị đưa về `/home` |
| E-43 | Trung bình | FE | PR #9: trang chủ mới bỏ spinner và thông báo lỗi; API danh mục lỗi thì trang chỉ còn chữ tĩnh, không báo gì (`error` chỉ dùng để ẩn số ô trống) | `frontend/src/pages/CustomerHome.jsx:11-19` (trên nhánh PR) | Hiện trạng thái loading và lỗi, kèm nút thử lại hoặc link sang trang đặt kho | **Mở** (đã báo trong review PR #9). **Đã tái hiện** 03/12/2026: chạy nhánh `beaaedf` trên máy (SQL Server local), tắt backend rồi tải lại `/home`, trang không hiện thông báo lỗi nào |
| E-44 | Trung bình | FE | PR #9: route `/unknown-storage` render `CustomerStorageBooking` trực tiếp, không qua `RoleAwareHome`, nên Staff/Manager/Admin vào được giao diện đặt kho của khách (trước đây `/home` tự chuyển họ về dashboard) | `frontend/src/routes/AppRoutes.jsx:101` (trên nhánh PR) | Áp cùng logic chuyển hướng theo role hoặc guard chỉ cho khách; cân nhắc bọc cả `/storage-detail` (route này cũng không có guard trên `dev`) | **Mở** (đã báo trong review PR #9). **Đã tái hiện** 03/12/2026: chạy nhánh `beaaedf` trên máy, đăng nhập `staff.hcm@example.test`, gõ `/unknown-storage` thì vẫn thấy danh sách ô của khách. Chưa kiểm tra backend có chặn staff khi đặt kho thật |
| E-45 | Thấp | FE/Docs | PR #9, các điểm nhỏ: (1) dòng nhật ký mới trong ERROR_STATUS có dòng trống phía trước nên tách khỏi bảng; (2) số ô trống trên thẻ kích thước đếm theo `sizeCategory` nhưng thẻ gắn ảnh và loại kho cụ thể; (3) chữ "Unknown" tiếng Anh viết cứng ở ảnh thiếu (`coverflow-carousel.tsx:370`, `CustomerStorageDetail.jsx`); (4) path `/unknown-storage` không mô tả trang; (5) đổi tên GoBox nhưng `SUPPORT_EMAIL`, `SUPPORT_HOTLINE` vẫn là VaultSpace (`frontend/src/constants/brand.js:5`); (6) PR gộp nhiều việc, trái WORKFLOW 4.2 | Nhánh `codex/separate-storage-booking` | Sửa trong PR #9 hoặc tách PR | **Mở** (đã báo trong review PR #9) |
| E-46 | Thấp | CI/FE | PR #9 thêm script `npm test` (`node --test src/domain/usecases/*.test.js`, 2 file test) nhưng CI frontend không chạy nó; test có thể hỏng mà PR vẫn xanh | `frontend/package.json` (trên nhánh PR), `.github/workflows/frontend-ci.yml` | Thêm bước `npm test` vào job `lint-build` | **Mở** |
| E-47 | Thấp | FE | Có từ trước PR #9 (PR chỉ đổi tên thương hiệu): trang hồ sơ hiện tên cơ sở giả `Kho Thủ Đức - ... Hồ Chí Minh` khi người dùng chưa được gán cơ sở, thay vì để trống hoặc ghi "Chưa phân công" | `frontend/src/pages/Profile.jsx:452` | Bỏ giá trị giả, hiện "Chưa phân công" | **Mở** |
| E-48 | Trung bình | FE | Sau khi tách website và dapp, home hiện Đăng nhập dù app còn phiên; đồng bộ bằng iframe phụ thuộc khả năng đọc storage nhúng | `frontend/src/components/PublicAccount.jsx`, `PortalSessionStatus.jsx`, `routes/AppRoutes.jsx` | Kiểm tra phiên ở top-level app, trả riêng tên hiển thị và dashboard về home; bỏ qua login khi còn phiên. Tái hiện: đăng nhập app, bấm logo về home | **Đã sửa** trong PR #9, 04/12/2026; kiểm tra Brave với API giả lập và storage nhúng bị chặn |

## 6. Đã sửa trong đợt rà soát 02–03/12/2026

| Mã | Phần | Vấn đề | Sửa ở |
|---|---|---|---|
| E-24 | BE/Deploy | Backend crash ngay khi khởi động trên Render vì thiếu `appsettings.json` | `3282028` (pg) |
| E-25 | BE | Dashboard Manager so mốc thời gian không phải UTC với cột `timestamptz` | `bf46ed6` (pg) |
| E-26 | BE | Mã khuyến mãi, voucher phân biệt hoa thường | `bf46ed6` (pg) |
| E-27 | BE/Deploy | Không có endpoint health check cho Render | `bf46ed6` (pg), `GET /health` |
| E-28 | BE | Gửi mail không có timeout, request có thể treo | `bf46ed6` (pg), timeout 15 giây |
| E-29 | QA | Test chuyển ô đồng thời lúc pass lúc fail | `09be76c` (pg) |
| E-30 | QA | Test `DemoUatReservationFlowTests` fail khi chạy từ 00:00 đến 07:00 giờ Việt Nam | `4c362c4` (pg), PR #4 (dev) |
| E-31 | CI | Bước lọc thay đổi lỗi thì job build bị skip và GitHub tính là pass | PR #4 |
| E-32 | CI | Check `source-branch` chấp nhận nhánh `dev` từ fork | PR #4 |
| E-33 | CI | Run bị huỷ khi push liên tiếp hiện thành check lỗi trên PR | PR #4, `feat/postgres` |
| E-34 | Docs | `DEPLOY_PLAN.md` sai so với code (thiếu `PIN_PROTECTION_KEY`, sai route webhook, biến thừa) | PR #4 |
| E-35 | Docs | README, `TESTING.md`, `SUPABASE_MIGRATION_PLAN.md` sai tài khoản seed, trigger CI, CORS | `0742f52` (pg) |
| E-36 | FE | Thiếu `VITE_API_URL` thì frontend gọi vào backend production | PR #3 |
| E-37 | FE | SignalR không thử lại khi lần kết nối đầu thất bại | PR #5 |
| E-38 | FE | Sau khi deploy, trang đang mở lỗi vì file JS cũ đã bị xoá; `vercel.json` trả HTML cho file `/assets/` không tồn tại | PR #5 |
| E-39 | FE | Callback đăng nhập Google giữ hàm cũ | PR #5 |

## Nhật ký cập nhật

| Ngày | Người cập nhật | Nội dung |
|---|---|---|
| 01/12/2026 | Tester | Tạo danh sách ban đầu (`INITIAL_ISSUES.md`) |
| 03/12/2026 | Tester + AI agent | Đổi tên thành `ERROR_STATUS.md`. Kiểm tra lại trạng thái mọi mục cũ trên `dev` và `feat/postgres`. Thêm E-01…E-23 (mở) và E-24…E-39 (đã sửa). Sửa mô tả sai ở 4.8 nhóm A: fixture đã dùng thư mục `database/` |
| 03/12/2026 | zaris0406 | Kiểm tra bản FE GoBox và trang đặt kho riêng: lint không có error, vẫn có warning React hooks/static-components (bao gồm E-14); build PASS; 8/8 domain tests PASS. Giữ các bản sửa E-36–E-39 từ dev. Chưa kiểm thử thanh toán end-to-end. |
| 03/12/2026 | AI agent | Thêm E-41 (luồng đọc tài liệu). Sửa link trong `ROLES_AND_PERMISSIONS.md`, gắn mã `E-xx` và link ERROR_STATUS cho báo cáo rà soát 03/12, sửa mô tả E-01 trong báo cáo cho khớp ERROR_STATUS trên `feat/postgres` |
| 03/12/2026 | AI agent | Thêm E-42 → E-45 từ review PR #9 (`codex/separate-storage-booking`): 3 lỗi mức Trung bình (nút Thuê kho trỏ sai trang, trang chủ không báo lỗi API, `/unknown-storage` không chặn theo role) và các điểm nhỏ |
| 03/12/2026 | Tester + AI agent | E-43: tái hiện bằng tay trên nhánh PR #9 (`beaaedf`), tắt backend thì trang chủ không báo lỗi |
| 03/12/2026 | Tester + AI agent | E-42: tái hiện bằng tay trên nhánh PR #9 (`beaaedf`), nút "Thuê kho" ở "Kho của tôi" đưa về `/home` |
| 03/12/2026 | Tester + AI agent | E-44: tái hiện bằng tay trên nhánh PR #9 (`beaaedf`), tài khoản staff vào được `/unknown-storage` |
| 03/12/2026 | AI agent | Thêm E-46, E-47 khi rà tiếp phần logic còn lại của PR #9 (CI không chạy `npm test`; tên cơ sở giả trên trang hồ sơ, có từ trước) |

| 03/12/2026 | zaris0406 | PR #9: bổ sung popup dịch vụ, giới thiệu GoBox, bản đồ và tiện ích hai cơ sở. Build PASS, 8/8 domain tests PASS; lint còn warning hiện có. E-45 (1) đã nối lại bảng nhật ký; (2) bỏ số lượng ô trên thẻ dịch vụ theo thiết kế đã chốt. Các mục còn lại E-42–E-47 vẫn mở. Đồng bộ dev và giữ cả hai phần nhật ký khi giải quyết xung đột. Chưa kiểm thử lại toàn bộ luồng BE/E2E. |
| 04/12/2026 | zaris0406 | PR #9: thay mục lợi ích bằng dải ảnh lưu trữ, hover zoom/tạm dừng, thống nhất tiêu đề; cập nhật FAQ theo BE và liên kết chọn hai cơ sở. Build PASS, lint exit 0 (warning hiện có), 8/8 domain tests PASS. Đã kiểm tra mở FAQ và chọn Cầu Giấy/Thủ Đức từ liên kết trên local. Không thay đổi trạng thái các lỗi nghiệp vụ đã ghi nhận; chưa chạy lại BE/E2E. |

| 04/12/2026 | zaris0406 | PR #9: tách website/dapp, thêm dashboard và 5 menu neo trang chủ; sửa E-48 bằng kiểm tra phiên top-level. 12 domain tests PASS; bài kiểm tra trình duyệt ở repo B dùng Brave/API giả lập bao phủ đi về home, tải lại, hết phiên và chặn storage iframe. Chưa kiểm thử OAuth/thanh toán thật hoặc triển khai DNS. Giữ các sửa lỗi cấu hình API và Vercel của repo A. |

| 05/12/2026 | zaris0406 | PR #9: đồng bộ giao diện Hân và booking 5 bước, báo giá/ship/promo/thanh toán/hoàn tất dạng preview FE. Không sửa BE/database. Giữ E-36–E-39. npm ci, 12/12 tests, lint (warning có sẵn), build PASS; browser tests booking và portal trên bản B cùng mã nguồn PASS. Audit báo 6 high, mở lại mục 4.2; chưa nâng dependency trong bản giao diện này. Các lỗi nghiệp vụ khác giữ nguyên trạng thái. |
