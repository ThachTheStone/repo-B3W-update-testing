# Home Core — triển khai và kiểm chứng 09/12/2026

Chuẩn được duyệt: [HOME_CORE.md](HOME_CORE.md). Tài liệu và thay đổi ở local, chưa commit/push; chưa có khẳng định đã xuất hiện trên GitHub.

## Đã triển khai

- Home là nguồn thiết kế chính thức; README và AGENTS dẫn đến chuẩn mới. Genesis/Trello đánh dấu legacy, chỉ giữ tương thích cho management chưa chuyển đổi.
- Customer/Staff có theme riêng theo route: nền kem, bề mặt ấm, chữ than, CTA đen, focus rust, logo Home. Theme bao gồm header và dialog được render vào body.
- Customer dashboard và booking dùng palette mới; booking dùng lại ảnh kho ấm của Home. Giữ stepper, validation, disabled/coming-soon và dữ liệu API.
- Navbar Customer có icon nét đồng bộ, Help dùng Headset, language dùng cờ, account dùng CircleUserRound; vẫn có menu tài khoản/đăng xuất.
- Customer bỏ Pricing ở desktop/mobile, footer và liên kết từ chi tiết kho/booking cũ. Điểm vào thuê là `/customer/booking`. Public Pricing vẫn giữ nguyên.
- Staff giữ bố cục vận hành, trạng thái và thao tác; inspection/move-out dùng cùng header.
- Manager/Admin/Ops không nhận theme Customer/Staff. Logo trắng trên sidebar Manager và đen trên sidebar/topbar Admin dùng đúng asset Home.

## Kiểm chứng

- `npm --prefix frontend run build`: pass.
- `npm --prefix frontend test`: 67/67 pass.
- Lint các file thay đổi: không có lỗi. Còn warning hiện có: Header export context cùng component; biến chưa dùng trong BookingFlow/CustomerStorageDetail; set-state-in-effect và dependency `lang` trong CustomerStorageBooking. Không chỉnh logic nghiệp vụ chỉ để dọn warning trong đợt UI này.
- `git diff --check`: pass.
- Playwright với Microsoft Edge headless, đăng nhập bằng tài khoản test hiện có; không reset/seed, không tạo đơn hoặc thực hiện giao dịch.
- Đã mở 6 route Customer: dashboard, booking, my-units, billing, access-control, support; theme Customer đúng, logo mới, không có link Pricing trong header, không overflow ngang desktop.
- Đã mở Staff dashboard, shifts, inspections; theme Staff đúng, không overflow ngang desktop.
- Đã mở Manager/Admin dashboard: không có attribute theme mới, giữ màu/layout management và có logo mới.
- Chụp Customer/Staff ở viewport 390×844; kiểm tra chiều rộng document không vượt viewport. Navigation mobile cuộn ngang từ đầu, không ép thu nhỏ nhãn.
- Không có lỗi JavaScript `pageerror` trong lần chạy smoke.
- Bằng chứng local (không đưa lên Git): `.local/home-core-smoke.mjs`, `.local/home-core-smoke.log`, `.local/core-*.png`, `.local/home-core-build.log`, `.local/home-core-tests.log`.

## Giới hạn

Đây là kiểm tra giao diện và route đọc dữ liệu, không phải nghiệm thu mọi luồng nghiệp vụ. Chưa chạy end-to-end đặt đơn → thanh toán → nhận/trả kho, chưa gửi mail/OTP hoặc kiểm tra thanh toán thật. Ảnh smoke có thể ghi lại trạng thái đang tải của các khối API; không dùng ảnh đó làm bằng chứng về số lượng tài sản/đơn. Chưa duyệt bằng mắt mọi dialog, mọi trạng thái lỗi và toàn bộ màn ở cả hai ngôn ngữ.

Manager/Admin đang là ngoại lệ có chủ đích, không phải đã hoàn tất chuyển đổi Home Core. Khi được duyệt tiếp, chuyển chúng theo chuẩn này rồi mới loại bỏ CSS legacy toàn cục. Không áp màu ấm đè lên ý nghĩa của status, cảnh báo, QR hoặc bằng chứng ảnh.
