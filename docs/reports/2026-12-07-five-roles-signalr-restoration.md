# Khôi phục 5 vai trò và SignalR — 2026-12-07

## Phạm vi và nguồn đối chiếu

Đối chiếu nhánh của nhóm `feat/flow-1-2-booking-payment-checkin`, commit `112c2d5`, với PR #42 trước bản sửa (`b8df7ad`). FE đã gộp BOM vào Facility Manager, bỏ menu/route vận hành riêng và bỏ đăng ký SignalR ở CustomerQrPayment. BE RoleConstants, CapabilitiesService và AuthService vẫn giữ phần tách vai trò; không phải toàn bộ SignalR bị mất.

Bản sửa ghép lại các phần này trên UI và URL hiện tại. Không rollback mô hình kho V2, loại hàng, chặn hàng cấm, báo giá BE, phân bổ ô kho, đơn cũ hay portal site/app. Không sửa nghiệp vụ BE trong đợt này. Chưa merge PR, chưa đóng issue; #26 vẫn chỉ Refs vì khôi phục phần đã có không đồng nghĩa hoàn thành toàn bộ BOM.

## Vai trò và URL

| Vai trò | Trang mặc định | Phạm vi FE |
| --- | --- | --- |
| Customer | `/customer/dashboard` | Đặt kho, thanh toán, kho của tôi |
| Staff | `/staff/dashboard` | Nghiệp vụ nhân viên |
| Facility Manager | `/manager/dashboard` | Quản lý cơ sở; giữ quyền vào các trang Staff như trước |
| Business Operations Manager | `/ops/dashboard` | Báo cáo, doanh thu, công suất, cơ sở, giá |
| System Admin | `/admin/dashboard` | Người dùng, nhật ký; giữ các màn cơ sở/giá đã có |

- `/customer/my-units` vẫn chỉ cho Customer. Bốn vai trò còn lại bị điều hướng về dashboard của mình.
- BOM không còn nằm trong MANAGER_ROLES. Guard riêng chặn BOM vào `/manager/*`, `/staff/*`, `/admin/*`; không mở rộng quyền BE.
- Khôi phục lựa chọn BOM khi quản lý người dùng, menu vận hành, nhãn hồ sơ và đường về dashboard BOM.
- Các URL `/ops-overview`, `/ops-revenue`, `/ops-capacity`, `/ops-facility-report`, `/ops-facilities/:id`, `/ops-pricing` chuyển sang namespace mới, giữ ID/query/hash.
- Màn báo cáo dùng link theo portal. Màn giá nhận quyền BOM/Admin theo policy BE sẵn có. BOM lấy danh sách cơ sở qua API trung tâm, không gọi/poll nghiệp vụ chuyển kho FM.

## SignalR

CustomerQrPayment đăng ký lại PaymentConfirmed (tương thích cũ), PaymentSucceeded, ReservationConfirmed và PaymentPartialReceived. Chỉ sự kiện có paymentId/reservationId/invoiceId khớp đơn hiện tại mới gọi lại API trạng thái. Payload sự kiện không được dùng làm bằng chứng đã trả tiền. Giữ polling 5 giây, nút kiểm tra và QR check-in từ API; tháo listener/timer khi rời màn hoặc đã thanh toán.

SignalRContext, các listener ở usePaymentCheckout, retry/reconnect hiện tại được giữ nguyên. Không tạo đơn hay chuyển tiền thật để thử bản vá này.

## SQL và vận hành local

**Cần áp dụng migration đã tồn tại:** `database/Migration_Split_BusinessOperationsManager_Role.sql` trước khi kiểm thử BOM trên DB cũ. Migration bổ sung role business_operations_manager, cập nhật CHECK role và chuyển tài khoản demo operations@example.test khỏi facility_manager sang BOM; có transaction và chạy lặp lại được. Không sửa đơn thuê, hợp đồng hay bảng giá.

Local `SelfStoragePRN222` ban đầu còn gán tài khoản operations là facility_manager. Đã chạy migration trên localhost, đăng nhập lại trả BusinessOperationsManager. Không tạo migration mới và không áp dụng lên database remote. Session/token cũ cần đăng xuất và đăng nhập lại để nhận role mới.

## Kiểm chứng

- `npm test`: 42/42 đạt, gồm 5 role, alias giữ ID/query/hash, next URL theo role và lọc/unsubscribe sự kiện thanh toán.
- `npm run build`: đạt. `npm run lint`: không có lỗi; repository vẫn còn cảnh báo.
- `node scripts/check-five-roles-realtime.cjs`: đăng nhập 5 tài khoản demo qua API HTTP thật :51283; mở trình duyệt FE :5174, SignalR kết nối thật cho cả 5 role; Customer vào my-units, 4 role khác bị guard chặn. BOM bị chặn khỏi Staff/FM/Admin, alias báo cáo và hồ sơ BOM đúng.
- Cũng trong script: API dashboard cho BOM/Admin 200, Customer/Staff/FM 403; API users chỉ Admin 200, bốn role khác 403. Không đổi phân quyền BE.
- QR integration dùng **fixture đơn và API trạng thái**, phát sự kiện vào subscriber registry thật của FE: sự kiện sai đơn không đọc lại API; đúng đơn nhưng API pending không hiển thị thành công; API paid mới hiện thành công và QR check-in. Đây không phải webhook SePay/tiền thật, không chứng minh toàn bộ thanh toán production.
- `node scripts/check-e62-portals.cjs`: production build, auth/API fixture; 48 trường hợp `/`, URL sai, URL trực tiếp trên chung origin và tách domain, mỗi trường hợp reload lại, đều đạt (guest + 5 role).
- Không cài chứng chỉ, không gửi email Internet. Đăng nhập kiểm thử có ghi audit login; không tạo đơn/thanh toán mới.

## Chạy lại

Tại frontend (Dũng: fe), chạy npm test, npm run build, npm run lint. Với FE/API local đang chạy và tài khoản demo được seed, chạy script check-five-roles-realtime.cjs; mật khẩu local mặc định 1 hoặc biến GOBOX_TEST_PASSWORD. Script E62 tự build và dùng cổng 5188/5189. Không dùng tài khoản production.
