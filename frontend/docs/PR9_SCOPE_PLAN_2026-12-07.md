# Phương án phạm vi PR #9 — E-67

Trạng thái: bản đề xuất local để người dùng/reviewer quyết định. Chưa gửi bình luận, chưa tách branch, chưa commit/push. Không thể đánh dấu E-67 đã đóng chỉ bằng tài liệu này.

## Cách chia đề xuất

| Nhóm PR | Phạm vi chính | Kiểm tra và phụ thuộc |
|---|---|---|
| 1. Routing và phiên đăng nhập | role guards, routePaths, AppRoutes, portalOrigins, loginDestination, popup Home, AuthHandoff; xóa session-status; cập nhật link theo vai trò | roleRoutes/loginDestination/portalRouting, alias state/query/hash, shared/split origin. Giữ các link thay đổi cùng guard để không sinh trạng thái trung gian hỏng. |
| 2. Booking và thanh toán Customer | Catalog/detail, wizard, quote thật, reservation/checkout, QR, My Units; E-61/E-63 | Dựa trên nhóm 1 và contract BE Flow 1–2. Browser quote error/retry và payment alias; retest Dev payment trên môi trường test trước merge. |
| 3. Giao diện, thương hiệu và hồ sơ | Liên hệ GoBox, fallback ảnh VI/EN, Profile facility; UI/menu admin không cần cho booking | Không đưa thay đổi menu/report admin không liên quan vào nhóm 2. Tách từng thay đổi có thể kiểm tra độc lập. |
| 4. Độ bền deploy và CI | API config, SignalR retry, preload/assets rewrite; npm test trong workflow | So với dev trước: chỉ lấy sửa còn thiếu, không chép đè bản mới của BE/FE. Run tests/lint/build và kiểm tra cấu hình build. |

## Thực hiện trước khi xuất bản

1. Giữ nguyên workspace local đang có nhiều thay đổi; tạo checkout/worktree riêng từ dev mới nhất khi được yêu cầu chuẩn bị PR.
2. So sánh từng nhóm với dev và head PR #9, loại phần đã có trên dev. Không merge toàn bộ local vào PR cũ một lần, không reset hoặc ghi đè file mới.
3. Nếu các nhóm phụ thuộc nhau, tạo PR nối tiếp và ghi base/phụ thuộc rõ ràng; mỗi PR phải build/test ở chính head của nó.
4. Docs và kết quả kiểm tra đi cùng nhóm code; không kèm build artifacts, cấu hình bí mật, database hay tài liệu ngoài phạm vi.
5. Đề nghị reviewer chọn tách PR theo nhóm trên. Nếu reviewer chấp thuận giữ PR tổng hợp, ghi rõ ngoại lệ và các nhóm diff trong mô tả; nhiều commit trong một PR không tự giải quyết yêu cầu tách phạm vi.

## Nội dung đề nghị reviewer (chưa gửi)

Bản local đã tích hợp URL theo vai trò, booking/QR theo BE Flow 1–2 và sửa các lỗi review. Để xử lý E-67, đề xuất tách routing/auth, booking/payment, UI/brand/profile và deploy/CI thành các PR có kiểm tra riêng; bỏ các diff đã có trên dev. Xin thống nhất cách chia trước khi thay đổi PR #9. Bản local đầy đủ sẽ được bảo toàn, không dùng thao tác reset hoặc chép đè toàn bộ repo.
