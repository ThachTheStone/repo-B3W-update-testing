# Đổi URL theo vai trò — 2026-12-07

## Đã sửa
- Customer: `/customer/dashboard`, `/customer/booking` (wizard 5 bước), `/customer/my-units`, `/customer/qr-payment`, `/customer/checkout`, `/customer/billing`, `/customer/access-control`, `/customer/storage-pass`, `/customer/reservations/:id`, `/customer/support`.
- Staff: `/staff/...`; Manager và Operations: `/manager/...`; Admin: `/admin/...`. Giữ các trang và quyền chéo hiện tại (Manager vào Staff, Admin vào Manager), không nhân bản giao diện hay thay đổi API BE.
- Hồ sơ chung: `/account/profile`. Public giữ `/home`, `/storage`, `/storage/:unitTypeId`, `/contact`, `/help`. Bảng giá công khai không phải trang quản lý giá; quản lý giá ở `/admin/pricing`.
- E-44: guard Customer cho toàn bộ nhóm nghiệp vụ khách, bao gồm storage-detail, legacy booking và support. Guest cần đăng nhập trước các trang này; danh mục và trợ giúp vẫn công khai.
- Handoff/login dùng chung resolver kiểm tra role cho next. Mặc định Admin > Manager/Operations > Staff > Customer khi có nhiều role; role không biết vào access-denied, không tự coi là Customer. Root/catch-all dùng đích theo vai trò, không đẩy tài khoản đã đăng nhập về Home gây logout.
- Cập nhật menu/header/sidebar/layout và link nội bộ. Giữ Home tự logout theo quyết định trước đó. Sửa link hoàn cọc cũ /manager-refunds sang /manager/refund-approvals.
- URL cũ chuyển tiếp bằng Navigate replace, giữ location.state + query + hash, cả đường dẫn có ID. Danh sách mapping nằm tại src/constants/routePaths.js. Các alias phụ cũng giữ state.
- Không hợp nhất nghiệp vụ hai flow thanh toán: /customer/legacy-booking + /customer/checkout vẫn phục vụ flow cũ/hóa đơn/gia hạn/phí; wizard hiện tại dùng /customer/booking + /customer/qr-payment.

## Kiểm tra
- 30/30 unit tests đạt, gồm alias, ID/query/hash, không lặp redirect, 5 mã role, multi-role/unknown-role và next trái quyền. Build đạt; lint các file routing/auth mới sửa không lỗi; diff check đạt.
- Edge headless + BE local: tài khoản customer.one, staff.hcm, manager.hcm, operations, administrator đăng nhập qua API; root về dashboard tương ứng; mở trực tiếp URL Customer cũ/mới, reload, shared profile và trang Admin đều đúng guard. Guest vào URL Customer được mở popup login.
- Lưu ý: API local của tài khoản operations trả role Manager; riêng business_operations_manager được kiểm bằng unit test, chưa có lượt E2E bằng tài khoản local mang đúng mã role đó.
- Popup Customer đã đăng nhập thành công sang /customer/dashboard. Wizard từ link cũ tạo đơn RSV-20261206-01003 / invoice 3 / payment 3. Test runner ban đầu dừng vì đọc response chưa xong; tiếp tục đúng đơn 3 qua checkout API hiện có, không tạo thêm đơn để né lỗi. QR URL cũ chuyển về URL mới, reload vẫn có đơn; nhấn Tôi đã chuyển khoản gọi Dev SePay thành công. Kho của tôi có AGR-HCM-20261206-0003, HN-101, draft/Chờ nhận kho; reload vẫn còn. Xác nhận lại trả already_paid, paidAmount không đổi.
- Test browser dùng API giả lập xác nhận /checkout?source=renewal#payment → /customer/checkout giữ nguyên invoice/reservation/renewal state và số tiền 1.234.567, reload không mất state. Có thể chạy lại từ fe: `node scripts/check-route-alias.cjs` khi Vite localhost:5174 đang chạy (Edge + Playwright).

- Bổ sung browser: checkout không có đơn → nút về dashboard; Customer mở Admin rồi Back không vào được nội dung Admin. Kiểm trang bảng giá công khai và dashboard mobile 390px, chụp/kiểm tra giao diện.
- Hỗ trợ cả mã BOM chuẩn business_operations_manager và tên legacy BusinessOperationsManager do BE công bố.

## Giới hạn
- Thanh toán là giả lập Dev, không chuyển khoản thật. Đã thêm 1 đơn test local và hợp đồng draft nêu trên; không reset/seed DB hay sửa BE.
- Chưa thực hiện giao dịch gia hạn/phạt mới hoặc staff check-in; đã kiểm state checkout cho các dữ liệu liên quan bằng fixture.
- Chưa kiểm Google login thật, production hosting và handoff giữa hai domain. Alias bảo toàn router state khi điều hướng trong cùng origin; không tuyên bố giữ state qua chuyển domain hoặc gửi bookmark cho thiết bị khác.
- Một lượt lặp test popup login timeout sau nhiều lần đăng nhập; tiếp tục xác nhận thanh toán bằng phiên test còn hợp lệ. Lượt popup login trước đó đạt, chưa kết luận nguyên nhân timeout.
- Chưa commit/push/merge hoặc đóng issue GitHub. Không thay đổi quyền API BE.
