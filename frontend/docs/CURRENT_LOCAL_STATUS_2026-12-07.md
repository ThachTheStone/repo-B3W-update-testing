> Kết quả chốt trước xuất bản: [RELEASE_REVIEW_2026-12-07.md](RELEASE_REVIEW_2026-12-07.md). Bảng dưới là mốc trước các sửa cuối khuyến mại/tổng hợp đồng/AC/Footer.

# Trạng thái local hiện tại — 07/12/2026

Đây là bản tổng hợp trạng thái cuối của các sửa đổi local. Các mục theo ngày trong UPDATE_2026-12-07.md và ERROR_STATUS.md là lịch sử kiểm tra, không thay thế bảng này. Chưa commit/push/merge; không coi lỗi trên PR đã đóng.

| Mã | Trạng thái local | Hành vi cuối / bằng chứng |
|---|---|---|
| E-36–E-38 | Đã sửa, đã kiểm tra | Khôi phục API config validation, retry SignalR, preload recovery từ PR #9; RESTORE_E36_E38_2026-12-07.md. |
| E-42 | Đã sửa | Ba CTA checkout về /customer/dashboard; hóa đơn về /customer/billing. |
| E-43 | Đã sửa, đã kiểm tra | Home có loading/error/retry tại Hệ thống kho; giữ giao diện. |
| E-44 | Đã sửa, đã kiểm tra | Guard theo vai trò; URL /customer/*; alias cũ giữ state/query/hash. ROLE_URL_MIGRATION_2026-12-07.md. |
| E-45 | Đã sửa phần liên hệ/ảnh | Liên hệ GoBox; ảnh thiếu VI/EN. Đây không phải tuyên bố hoàn tất mọi tiểu mục lịch sử E-45; docs/phạm vi PR theo E-66/E-67. |
| E-46 | Đã sửa cấu hình local | CI npm ci → lint → npm test → build; nhận fe/ hoặc frontend/. Chưa chạy Actions remote. |
| E-47 | Đã sửa | Profile dùng cơ sở từ API, thiếu thì Chưa được phân công / Not assigned. |
| E-61 | Đã sửa, browser VI/EN đạt | Không dùng giá mẫu khi thiếu báo giá BE. Loading/error/retry, khóa thanh toán, ẩn số tiền khi lỗi. Giá cũ bị bỏ khi quay lại bước báo giá; bỏ nhãn giảm 10/15/20% không có căn cứ BE. |
| E-62 / E-64 | Đã sửa, đã kiểm tra local | Root/URL sai/reload với chung origin và tách host; HTTPS không tự gắn :80. E62_PORTAL_ROUTING_2026-12-07.md. Chưa xác minh deploy thật. |
| E-63 | Đã sửa, browser VI/EN đạt | Link kho trống về /storage?available=true; filter giữ qua reload, có thể bật/tắt. |
| E-65 | Đã gỡ, browser VI/EN đạt | Gỡ PortalSessionStatus, route đặc biệt, ngoại lệ API, publicSession helper/test. /session-status theo fallback route thông thường, không ghi tên vào hash. AuthHandoff đăng nhập vẫn giữ. |
| E-66 | Đã chuẩn hóa local | Tách trạng thái hiện tại và nhật ký; sửa dòng bảng lỗi; dùng LOCAL-AUTH-03 cho thay đổi Home, không tạo E-48 thứ hai. Chưa sửa docs trên PR. |
| E-67 | Chờ thống nhất phạm vi PR | Đã có phương án tại PR9_SCOPE_PLAN_2026-12-07.md. Chưa tách branch/PR, chưa liên hệ reviewer. |

## Quy tắc mã lỗi và lịch sử

- Giữ E-xx theo danh mục chung; không tự cấp lại E-48 cho luồng Home. Mục Home từng được PR gọi E-48 được đối chiếu bằng LOCAL-AUTH-03 trong bản local này. Không đổi nghĩa mã E-48 của nhánh khác.
- Luồng cuối LOCAL-AUTH-03: /home là landing page khách; vào Home sẽ xóa phiên theo yêu cầu người dùng. Không hiển thị tài khoản và không có liên kết cố định tới my-units.
- URL /dashboard, /my-units, /checkout, /unknown-storage trong kết quả kiểm tra cũ là alias lịch sử. URL chính hiện tại: /customer/dashboard, /customer/my-units, /customer/checkout, /customer/booking. /storage là danh mục công khai.
- Đường dẫn repo local: fe/ và be/. Khi chuyển sang repo Thạch cần ánh xạ sang frontend/ và các thư mục BE ở gốc repo, không chép nguyên thư mục lồng nhau.

## Kiểm tra đợt E-61 / E-63 / E-65

- npm test: 34/34 đạt; giảm từ 35 do bỏ test cho publicSession đã xóa.
- Browser script scripts/check-review-flows.cjs: VI/EN, fixture API/auth; lỗi 503 → retry thành công → quay lại cùng lựa chọn và lỗi → không giữ giá cũ; không tạo reservation/payment. Link danh mục + filter + reload; /session-status về dashboard không mang hash tài khoản.
- Build đạt; lint exit 0, 238 cảnh báo. check-route-alias.cjs đạt: checkout alias giữ state đơn, query/hash và reload.
- Không thay BE/database. Chưa kiểm tra ngân hàng thật, email hoặc deploy; pickup/AC/card/COD vẫn chưa nối đầy đủ và bị khóa xác nhận như trước.
