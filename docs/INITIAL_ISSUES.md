# Các vấn đề ban đầu — rà soát baseline (01/12/2026)

Danh sách này có được từ việc đọc code trên baseline (nhánh `main`, commit `c3bab26`) và chạy thử ở máy local, đối chiếu với yêu cầu của giảng viên (5 vai trò, Flow 1–7). Chưa có luồng nghiệp vụ nào được chạy trọn vẹn từ đầu đến cuối. Dùng [TESTING.md](TESTING.md) để xác nhận từng mục.

Mức ưu tiên: **Cao** = chặn một chức năng bắt buộc (must-have) hoặc buổi demo. **Trung bình** = chức năng chưa hoàn chỉnh hoặc quy tắc nghiệp vụ sai. **Thấp** = chất lượng code hoặc bảo trì.

## 1. Thiếu sót so với yêu cầu của giảng viên

| # | Vấn đề | Yêu cầu bị ảnh hưởng | Vị trí | Ưu tiên |
|---|---|---|---|---|
| 1.1 | **Không có vai trò Business Operations Manager (BOM).** Vai trò này đã bị gộp vào Facility Manager (hằng số bị đánh dấu `[Obsolete]`). Chức năng của BOM bị chia ra giữa Manager và Admin. | Vai trò 4, Flow 4 | `backend/SelfStorageSystem.Domain/Constants/RoleConstants.cs` | Cao |
| 1.2 | **Không quản lý được chính sách thuê.** Các quy tắc về cọc, gia hạn, hủy, trả kho và quá hạn chỉ nằm trong cấu hình (`RentalSettings`, `ReservationSettings`), trong hằng số (`RentalPolicyConstants`) hoặc trong các dòng `PolicyVersion` được seed sẵn. Không có API hay màn hình nào để tạo hoặc sửa. Ngoại lệ là danh mục phí: Manager và Admin tạo, sửa phí được qua `PUT pricing/fees` (màn hình `ManagerPricing.jsx`), nhưng phí trễ hạn bị khóa (xem 1.3). | Vai trò 4 "thiết lập chính sách thuê chung", Flow 4 | `Application/Settings/RentalSettings.cs`, `Domain/Constants/RentalConstants.cs`, `Domain/Entities/PolicyVersion.cs` | Cao |
| 1.3 | **Quy tắc phí trễ hạn bị cố định trong code** (bắt buộc 150% tiền thuê ngày). Manager không đặt được mức phí quá hạn hay chính sách miễn giảm khác, ngoại trừ miễn giảm cho từng hồ sơ nợ quá hạn riêng lẻ. | Vai trò 4 "quản lý phí quá hạn", Flow 4 | `Domain/Errors/OperationsErrors.cs` (`InvalidLateFee`) | Trung bình |
| 1.4 | **Xuất báo cáo còn hạn chế.** Chỉ có một nút xuất CSV trên dashboard Admin (số liệu theo từng cơ sở). Chưa lọc hoặc xuất được theo loại kho hay trạng thái thuê. | Vai trò 4 "xem và xuất báo cáo toàn hệ thống" | `frontend/src/pages/AdminDashboard.jsx` | Trung bình |
| 1.5 | **Chưa có lịch hẹn check-in.** Có entity `Appointment` nhưng không service nào dùng. Check-in dựa trên reservation và mã QR, không dựa trên khung giờ hẹn (xem thêm BR-05). | Khách hàng "check-in theo lịch hẹn", Flow 2 | `Domain/Entities/Appointment.cs` | Trung bình |
| 1.6 | **"Danh sách hằng ngày" của staff không lọc theo ngày.** Dashboard staff liệt kê check-in, move-out và ticket, nhưng không có danh sách khách "hôm nay" cần nhận kho, trả kho hoặc hỗ trợ. | Staff "theo dõi danh sách hằng ngày" | `frontend/src/pages/StaffDashboard.jsx` | Thấp |

## 2. Giới hạn môi trường làm chặn việc test

| # | Vấn đề | Ảnh hưởng | Ưu tiên |
|---|---|---|---|
| 2.1 | **Chưa cấu hình thanh toán (SePay / VietQR).** | Không reservation nào chuyển sang trạng thái đã thanh toán, nên không test trọn vẹn được check-in (Flow 2), quản lý kho đang thuê (Flow 3), gia hạn (Flow 6) và phần lớn Flow 7. Cần có sandbox hoặc quy trình giả lập webhook được ghi lại thành tài liệu. | Cao |
| 2.2 | **Chưa cấu hình email OTP và Google login.** | Không test được đăng ký khách hàng mới bằng OTP; chỉ dùng được các tài khoản demo. | Trung bình |
| 2.3 | **Không có dữ liệu test cho hợp đồng đang thuê, quá hạn hoặc sắp hết hạn.** | Flow 6 (quá hạn, nợ, thanh lý) phụ thuộc vào thời gian trôi qua. Nếu không có dữ liệu seed sẵn, tester dễ sửa thẳng database, và cách đó không chứng minh được gì. | Trung bình |

## 3. Lỗi quy tắc nghiệp vụ đã biết (từ TESTING.md, chưa sửa)

| ID | Vấn đề | Ưu tiên |
|---|---|---|
| BR-07 | Chuyển kho (nhánh miễn phí hoặc trả phí) có thể hoàn tất ngay và **giải phóng kho cũ trước ngày dọn đi/bàn giao thực tế**, trong khi hàng của khách có thể vẫn còn bên trong. | Cao |
| BR-06 | Không có luồng đánh giá, duyệt và chi trả đền bù hàng hư hỏng; chỉ có hoàn tiền thuê/cọc. | Trung bình |
| BR-05 | Reservation không gắn với khung giờ có nhân sự trực, nên không có gì đảm bảo staff có mặt lúc check-in. | Trung bình |
| BR-04 | Hàng lưu kho chỉ do khách tự khai; staff không xác nhận hay từ chối được số lượng. | Trung bình |
| BR-03 | Staff không gửi được yêu cầu đổi ca; manager không duyệt được. | Thấp |
| BR-02 | Có access log nhưng không có thống kê theo giờ để xếp ca. | Thấp |
| BR-01 | Giới hạn số lần chuyển kho (mặc định 2 lần mỗi hợp đồng) chỉ đổi được trong cấu hình, không có màn hình admin. | Thấp |

## 4. Vấn đề kỹ thuật và chất lượng code

| # | Vấn đề | Vị trí | Ưu tiên |
|---|---|---|---|
| 4.1 | **Các cột decimal không khai báo precision.** EF Core cảnh báo mỗi lần khởi động. Giá trị rơi về mặc định `decimal(18,2)`, nên diện tích/kích thước có hơn 2 chữ số thập phân bị làm tròn âm thầm. Sửa bằng `.HasPrecision(...)` trong cấu hình model và thêm migration. Các trường: `PricingConfig.PricePerSquareMeter`, `StorageCategory.SurchargeAmount`, `StorageUnit.BasePricePerSqm`, `CategorySurcharge`, `CustomAreaM2`, `CustomHeightM`, `CustomLengthM`, `CustomWidthM`, `CustomMonthlyRate`. | `backend/SelfStorageSystem.Infrastructure/Persistence` | Trung bình |
| 4.2 | ~~**npm báo 5 lỗ hổng mức high**~~ **Kiểm tra lại 01/12/2026 và 02/12/2026:** `npm audit` báo 0 lỗ hổng. Nên giữ `npm audit` trong CI để phát hiện lỗ hổng mới. | `frontend/package.json` | Thấp |
| 4.3 | **Hai phiên bản API song song.** Một phần chức năng của Staff và Manager có hai bản, dưới `/api/...` và `/api/v1/...`: `StaffController` có 36 endpoint, `StaffV1Controller` có 19; `ManagerController` có 57, `ManagerV1Controller` có 7. Một số route trùng nhau (ví dụ `my-facility`, `units`). Lỗi ở phần trùng phải sửa hai lần, và hai bản dễ lệch nhau. Cần chốt frontend dùng bản nào và bỏ bản còn lại. | `backend/SelfStorageSystem/Controllers` | Trung bình |
| 4.4 | **Tên vai trò bị trùng.** Vai trò được kiểm tra bằng cả mã (`facility_manager`) lẫn tên hiển thị (`Manager`). Hiện vẫn chạy vì JWT chứa cả hai, nhưng rất dễ hỏng. Nên dùng một bộ hằng số thống nhất ở mọi nơi. | `RoleConstants.cs`, `JwtTokenService.cs`, `[Authorize(Roles = "Manager")]` trong các controller V1 | Thấp |
| 4.5 | **Thông báo lỗi trộn tiếng Việt và tiếng Anh.** Một số lỗi API bằng tiếng Việt, phần lớn bằng tiếng Anh, nên giao diện hiển thị không thống nhất. | `backend/SelfStorageSystem.Domain/Errors/*.cs` | Thấp |
| 4.6 | **Cảnh báo nullable CS8602** (có thể truy cập tham chiếu null) khi build. | `FacilityManagerService.Agreements.cs:211` | Thấp |
| 4.7 | **Log SQL quá nhiều khi chạy Development.** Các job nền ghi toàn bộ câu SQL mỗi 30–60 giây, làm lỗi thật bị chìm trong console. Không có mục `Logging` nào, nên EF Core ghi log ở mức mặc định `Information`. Thêm mục `Logging` đặt `Microsoft.EntityFrameworkCore.Database.Command` ở mức `Warning`. Phải thêm vào `appsettings.example.json`: `appsettings.json` bị Git bỏ qua và được `scripts/setup-local.ps1` sinh ra từ file example, nên sửa ở đó thì nhóm không nhận được. | `backend/SelfStorageSystem/appsettings.example.json` | Thấp |
| 4.8 | **13 test tự động bị fail.** Chạy ngày 01/12/2026 và chạy lại 02/12/2026 cùng kết quả: 338 test, 325 pass, 13 fail. 3 test `LiveSqlServer_*` fail vì sai đường dẫn tới script SQL, chưa đến bước kết nối SQL Server. 4 test đã cũ so với code hiện tại. 6 test còn lại cần xác định code sai hay test sai. Xem chi tiết từng test ở [mục 4.8 chi tiết](#48-chi-tiết-các-test-fail). Ngoài ra, 22/28 file test dùng EF InMemory, vốn không chạy trigger và không kiểm tra ràng buộc. | `backend/SelfStorageSystem.Tests` | Cao |
| 4.9 | **Model EF và migration bị lệch nhau.** `dotnet ef migrations has-pending-model-changes` báo lỗi: "Changes have been made to the model since the last migration". Thay đổi `StorageUnit.Custom*` / `PricingConfig` chỉ có trong script viết tay `database/Migration_Add_StorageUnitCustomFields_And_PricingConfig.sql`; `PricingConfig` có trong `SelfStorageDbContext` nhưng không có trong model snapshot. CI backend (`backend-ci.yml`: restore, build, test) không kiểm tra điểm này, nên độ lệch không ai phát hiện. Cần thêm migration, và thêm bước `dotnet ef migrations has-pending-model-changes` vào CI. | `Infrastructure/Persistence/Migrations`, `database/*.sql` | Cao |
| 4.10 | **35 trigger của database chỉ có trong script SQL, không có trong migration EF.** Migration có 0 lệnh trigger; `SelfStoragePRN222_SQLServer_CleanInstall.sql` có 35 (`trg_unit_allocation_no_overlap`, `trg_agreement_status_transition`, `trg_invoice_lines_refresh_totals`, `trg_payments_refresh_invoices`…). Database tạo bằng `dotnet ef database update` không chặn đặt trùng kho, không chặn chuyển trạng thái sai và không tính lại tổng tiền hóa đơn. Cần đưa trigger vào migration bằng `migrationBuilder.Sql(...)`, hoặc chuyển các quy tắc này sang C# rồi bỏ trigger. | `database/SelfStoragePRN222_SQLServer_CleanInstall.sql` | Cao |
| 4.11 | **.NET 8 đã hết hỗ trợ** từ 10/11/2026 (không còn bản vá bảo mật). Nâng lên .NET 10 LTS trong một PR riêng, sau khi CI đã xanh. | `backend/*/*.csproj` | Thấp |

### 4.8 chi tiết: các test fail

Chạy ngày 02/12/2026 bằng `dotnet test` (SDK 10.0.401, runtime .NET 8.0.31, xUnit 2.9.2):

```
cd backend
dotnet test SelfStorageSystem.Tests/SelfStorageSystem.Tests.csproj --logger "trx;LogFileName=results.trx"
```

Nếu backend đang chạy, build sẽ lỗi vì các file DLL trong `bin/` bị khóa. Khi đó có thể tắt backend, hoặc thêm `--artifacts-path <thư mục khác>` để build ra chỗ khác.

**Nhóm A: sai đường dẫn (3 test).** Fixture `SqlServerCleanInstallFixture` (`Phase3Group1SkepticVerificationTests.cs:474`) tìm script ở `DB/SelfStoragePRN222_SQLServer_CleanInstall.sql`, nhưng repo đặt file trong thư mục `database/`. Test fail với lỗi `CleanInstall SQL script not found` trước khi kết nối SQL Server. Sửa đường dẫn xong thì có thể chạy với SQL Server local.

| Test | Lỗi |
|---|---|
| `Phase3Group1SqlServerEndToEndTests.LiveSqlServer_TriggersAndConstraints_PassFullFlow1And2AndEdgeCases` | Không tìm thấy script SQL |
| `Phase3Group2SqlServerEndToEndTests.LiveSqlServer_TriggersAndConstraints_PassFullFlow3AndFlow6Lifecycle` | Không tìm thấy script SQL |
| `Phase3Group2SqlServerEndToEndTests.LiveSqlServer_ManagerLiquidation_PassesAllTriggersAndConstraints` | Không tìm thấy script SQL |

**Nhóm B: test đã cũ so với code (4 test).** Các test này viết theo mô hình 3 vai trò và schema 58 bảng. Code hiện tại có vai trò Admin riêng và thêm bảng mới. Cần cập nhật test sau khi chốt mô hình vai trò (mục 1.1, 4.4) và migration (mục 4.9).

| Test | Lỗi |
|---|---|
| `Phase2DomainAndSchemaTests.EnumDbMapper_RoleCode_MapsLegacyAndCanonicalRolesIntoThreeRoles(raw: "admin")` | Mong `Manager`, nhận `Admin` |
| `Phase2DomainAndSchemaTests.EnumDbMapper_RoleCode_MapsLegacyAndCanonicalRolesIntoThreeRoles(raw: "system_administrator")` | Mong `Manager`, nhận `Admin` |
| `Phase2DomainAndSchemaTests.DbSeeder_SeedsAllThreeRolesAndSevenFlowsIdempotently` | Seed ra 4 vai trò (thừa `system_administrator`), mong 3 |
| `Phase2DomainAndSchemaTests.SelfStorageDbContext_ModelMatchesClean58TableSchemaAndConstraints` | Model có 60 bảng, mong 58 |

**Nhóm C: cần đọc code để xác định code sai hay test sai (6 test).**

| Test | Lỗi | Ghi chú |
|---|---|---|
| `FacilityStaffServiceTests.SubmitInspectionReport_WhenDamageExceedsDeposit_ZerosOutAgreementDepositBalance` | Số dư cọc `-500000`, mong `0` | Có thể là lỗi nghiệp vụ: số dư cọc bị âm khi thiệt hại vượt quá tiền cọc. Nên xem trước. |
| `Cum1E2ETests.Cum1_FullFlow_RegisterProfile_ReservePay_CheckInSwapCccd_Pin_AutoTransfer_MoveOutNegativeDebt` | API trả về `500 InternalServerError` ở `Cum1E2ETests.cs:49` | Cần xem log server để tìm exception. Nên xem trước. |
| `CustomerRentalServiceTests.ChangePinAsync_ShouldSucceedAndReturnPendingSyncStatus_WhenValid` | Mong `"pending"`, nhận `"synced"` | Logic đồng bộ PIN đã thay đổi. |
| `FacilityManagerServiceTests.GetFacilityStaffsAsync_IncludesInactiveStaff_WithUserStatusInactive` | Mong 3 staff, nhận 2 | Không trả về staff đã ngừng hoạt động. |
| `FacilityStaffServiceTests.LookupReservationsAndGetMoveOuts_FiltersByStaffFacilityAndBlocksCrossFacility` | Danh sách rỗng (`FacilityStaffServiceTests.cs:973`) | Lọc theo cơ sở của staff loại mất dữ liệu hợp lệ. |
| `FacilityStaffServiceTests.ProcessCounterCashPayout_WithMoveOutRequestIdFallback_Succeeds` | Danh sách rỗng (`FacilityStaffServiceTests.cs:1606`) | Nhánh dự phòng tìm theo `MoveOutRequestId` không tạo bản ghi chi trả. |

Giải thích về mặt công nghệ cho các mục trên: [TECH_STACK_ASSESSMENT.md](TECH_STACK_ASSESSMENT.md).

## Thứ tự xử lý đề xuất

1. Có sandbox thanh toán hoặc quy trình giả lập webhook (2.1), để test được Flow 2, 3, 6 và 7.
2. Chạy test tự động (4.8) và smoke test thủ công để có baseline thật.
3. Khoanh vùng BR-07 (chuyển kho giải phóng kho cũ quá sớm).
4. Thêm vai trò Business Operations Manager (1.1) và quản lý chính sách (1.2), vì đây là yêu cầu bắt buộc của Flow 4.
5. Sau đó làm lịch hẹn (1.5 / BR-05), xuất báo cáo (1.4) và các mục BR còn lại.
6. Dọn các vấn đề kỹ thuật (mục 4) song song trong quá trình làm.
