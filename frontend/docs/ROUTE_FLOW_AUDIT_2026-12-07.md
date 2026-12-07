# Rà soát cấu trúc URL và phân quyền — 2026-12-07

## Phạm vi và kết luận
Rà soát source local GoBox/fe và GoBox/be/backend, không phải xác nhận branch remote hay production. 63 khai báo route (gồm alias và catch-all); tìm theo chuỗi prefix có 92 file JS/JSX nhắc route, gồm tests và API nên không đồng nghĩa 92 file cần sửa. Chưa đổi route hoặc quyền trong đợt audit này.

Có thể đổi URL theo nhóm vai trò mà giữ API/DB hiện tại. Đây là refactor FE xuyên suốt, không chỉ sửa AppRoutes. Không cần migration DB chỉ để đổi path. Không đổi domain trong cùng đợt này.

## Các điểm cần xử lý
1. E-44: AppRoutes nhóm dashboard, unknown-storage, my-units, access-control, storage-pass chỉ RequireAuth không allowedRoles. storage-detail và booking còn public. Phải phân biệt catalog công khai với thao tác Customer; guest có thể xem nhưng tài khoản vai trò khác không được thực hiện booking Customer.
2. roles.js: Operations và Facility Manager dùng chung MANAGER_ROLES/dashboard. Manager được vào Staff; Admin được vào Manager. Giữ ma trận quyền hiện tại khi đổi URL, không tự suy ra mỗi prefix chỉ cho đúng một role. BE ManagerController còn có action chỉ BusinessOperationsOrAdmin.
3. getDefaultRouteForUser ưu tiên Manager rồi Staff rồi Admin, mặc định Customer kể cả role không biết. Cần chính sách đa vai trò rõ ràng, unknown role phải từ chối thay vì tự vào Customer.
4. RequireAuth hiện trả giao diện access denied, chưa tự về dashboard như phương án đã thảo luận. Có nút Home gây logout và gợi ý admin@gmail.com cố định. Cần dùng điểm về mặc định theo role, không hard-code tài khoản.
5. AuthHandoff dùng next trước default role; loginReturnPath chỉ kiểm tra đường dẫn nội bộ, chưa kiểm tra quyền. useLogin và GuestAuth còn so sánh chuỗi /dashboard. Cần resolver thống nhất: next hợp lệ và được phép mới dùng, nếu không về dashboard role.
6. Header, SHELL_PATHS, AdminLayouts, useManagementShell nhận diện route bằng chuỗi /staff-, /manager-, /admin-. Đổi bảng route mà không sửa sẽ sai menu active/layout/header. Footer, HelpCenter, các CTA và notification navigation cũng cần đổi.
7. Hai luồng đang tồn tại: unknown-storage → qr-payment (wizard hiện tại) và booking/storage-detail → checkout (legacy); checkout còn dùng cho hóa đơn, gia hạn, phí/phạt. Không xóa checkout chỉ vì đã có qr-payment.
8. usePaymentCheckout lấy invoiceId/reservationId/renewalId/checkout từ location.state; CustomerQrPayment lấy state.order hoặc sessionStorage. Alias phải giữ state + search + hash + replace. Hard redirect toàn trang có thể làm mất state; bookmark/deep link checkout chưa có dữ liệu cần hiển thị lỗi có lối về đúng dashboard.
9. Root / và catch-all đang chọn dashboard dựa origin, không theo role (liên quan E-62). Không đưa role lạ về Customer, không đưa URL sai về Home gây logout ngoài ý muốn.
10. Home vẫn là landing tự logout theo quyết định hiện tại. Không dùng /home làm fallback cho lỗi điều hướng nội bộ. Profile dùng chung nhiều role nên không tự khóa thành Customer; support/help cần tách trang trợ giúp công khai và thao tác có quyền.

## Tác động BE và hosting
- ReservationsV1Controller, PaymentsV1Controller, RentalsV1Controller có Authorize Customer. JwtTokenService phát cả canonical role lẫn role code. Đổi đường dẫn FE không đổi các API này.
- SePay webhook /api/v1/webhooks/sepay giữ nguyên. Thanh toán hiện tại kiểm tra trạng thái API, không tìm thấy returnUrl FE trong contract thanh toán đã rà soát.
- Google FE nhận credential, gọi /v1/auth/google-login; BE không redirect sang dashboard. Sửa đích FE/handoff; chưa kiểm thử Google thật hoặc cấu hình console bên ngoài.
- QrTokenService tạo token ký chứa reservation/agreement/customer/facility/time, không chứa URL dashboard. VietQrUrlBuilder tạo ảnh ngân hàng, không phải link FE.
- Email OTP, xác nhận/thiếu thanh toán và cảnh báo công nợ đã xem không chứa link route FE cần đổi; realtime payload liên quan dùng ID. Chưa kiểm chứng template/config ngoài repo hoặc thông báo đã lưu trong DB.
- fe/vercel.json có rewrite /(.*) → /index.html, phù hợp deep-link SPA. Chưa xác nhận cấu hình production thực tế. getPortalOrigins và getPortalRedirect còn phân site/app; cần test same-origin và split-origin, giữ origin để không đổi CORS/storage cùng lúc.

## Cấu trúc đề xuất
| Nhóm | URL chuẩn đề xuất | Ghi chú |
| --- | --- | --- |
| Public | /home, /storage, /storage/:unitTypeId, /contact, /help | Giữ link marketing/catalog |
| Customer | /customer/dashboard, /customer/booking, /customer/my-units | booking là wizard unknown-storage hiện tại |
| Customer payment | /customer/qr-payment, /customer/checkout, /customer/billing | Giữ hai cơ chế hiện tại trước khi hợp nhất nghiệp vụ |
| Customer access | /customer/access-control, /customer/storage-pass, /customer/reservations/:id | Guard Customer chung |
| Staff | /staff/dashboard, /staff/shifts, /staff/inspections | Giữ quyền Manager được phép nếu hiện tại có |
| Manager | /manager/dashboard, /manager/units, /manager/agreements/:id, ... | Giữ quyền Admin/Operations theo chính sách hiện tại |
| Admin | /admin/dashboard, /admin/users, /admin/facilities, ... | Nhóm quản trị |
| Shared | /account/profile | Guard đăng nhập, dùng chung role |

Operations: có thể dùng /operations/dashboard để phân biệt vai trò, nhưng hiện vẫn dùng màn hình Manager. Chỉ tách namespace/entry riêng không tạo ra nghiệp vụ BOM mới; cần lập ma trận chức năng trước khi tách toàn bộ menu Operations. Không nhân bản page code.

## Thứ tự triển khai
1. Tạo constants route + bảng role/đích mặc định, tách route public/customer/staff/management/admin và layout tương ứng.
2. Guard nhóm, resolver next sau login, xử lý role không biết và đa role; giữ hành vi Home đã chốt.
3. Chuyển mọi link nội bộ sang route chuẩn; cập nhật active menu/layout, cả wizard và các checkout hóa đơn/gia hạn/phạt.
4. Alias URL cũ giữ query/hash/state, replace và guard; giữ các alias trong giai đoạn chuyển tiếp.
5. Tests + docs mapping, rồi mới commit/PR. Không gộp đổi DB, thanh toán, role BE hay tách domain vào refactor URL.

## Tiêu chí kiểm thử trước khi chốt
- Guest + 5 vai trò: đăng nhập, URL trực tiếp, reload, Back, URL cũ/mới; chặn Customer ↔ nhân viên/quản lý/admin, không render nội dung trái quyền khi đang hydrate.
- Ma trận quyền chéo hợp lệ Manager→Staff, Admin→Manager và Operations được kiểm theo chính sách; account đa role/role lạ.
- Booking query facilityId/unitTypeId/duration/step, state đơn checkout, reload QR, thanh toán Dev → Kho của tôi; xác nhận lặp không thu trùng.
- Checkout hóa đơn/gia hạn/phí/phạt: success/failed/expired/no pending, về dashboard; check-in và PIN dùng đúng hợp đồng.
- Login popup/password/Google handoff và next, Home logout, profile dùng chung; next trái role/external bị chặn.
- API BE trả 401/403 và kiểm tra ownership độc lập guard FE.
- Desktop/mobile VI/EN, menu active, deep link hosting, same/split origin, build/unit tests.

Đây là kiểm tra source và phương án chuyển đổi, chưa chạy E2E ma trận trên URL mới vì chưa triển khai URL mới; chưa đóng E-44 hay issue GitHub.

## Danh sách route hiện tại (source AppRoutes)
- `/`
- `/login`
- `/register`
- `/auth-handoff`
- `/home`
- `/contact`
- `/storage-detail`
- `/support`
- `/help`
- `/help/:topicId`
- `/booking`
- `/storage`
- `/storage/:unitTypeId`
- `/dashboard`
- `/unknown-storage`
- `/profile`
- `/my-units`
- `/my-storages`
- `/access-control`
- `/access-ccontrol`
- `/storage-pass`
- `/storage-management`
- `/checkout`
- `/qr-payment`
- `/reservations/:id`
- `/payment`
- `/billing`
- `/staff-dashboard`
- `/staff-shifts`
- `/staff-support-tickets`
- `/staff-tickets`
- `/staff-move-outs`
- `/staff-inspections`
- `/walk-in`
- `/walk-in-booking`
- `/staff-walk-in`
- `/staff-booking`
- `/manager-dashboard`
- `/manager-units`
- `/manager-transfer-requests`
- `/manager-shifts`
- `/manager-tickets`
- `/manager-move-outs`
- `/manager-expiring-contracts`
- `/manager-charge-proposals`
- `/manager-refund-approvals`
- `/manager-agreements`
- `/manager-agreements/:id`
- `/manager-delinquent-cases`
- `/manager-users`
- `/manager-facility-users`
- `/admin`
- `/admin-overview`
- `/admin-revenue`
- `/admin-capacity`
- `/admin-facility-report`
- `/admin-facilities`
- `/admin-facilities/:id`
- `/admin-users`
- `/admin-users/:id`
- `/admin-audit-log`
- `/admin-pricing`
- `*`
