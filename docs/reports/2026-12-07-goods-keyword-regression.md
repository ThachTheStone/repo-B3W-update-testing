# #35 — Sửa chặn nhầm từ tiếng Việt và bỏ lọt số nhiều (2026-12-07)

## Lỗi đã tái hiện

Review đúng: bỏ dấu toàn bộ khiến `súng` và `sung`, `hàng cấm` và `hàng cam` trùng nhau; so nguyên từ lại không bắt dạng số nhiều `guns/drugs/weapons`. Đã thêm regression tests và chạy C# trước sửa: 9 ca thất bại (ba số nhiều và sáu ví dụ tiếng Việt có/không dấu). FE cũng tái hiện lỗi. Kết luận kiểm thử #35 trước đây chưa đủ; không nên dựa vào bộ ca cũ để đóng issue.

## Cách sửa

- FE và BE cùng giữ dấu đối với hai từ/cụm dễ nhập nhằng `súng`, `hàng cấm`; chuẩn hóa NFC, chữ thường, khoảng trắng và ranh giới từ. `su` + dấu sắc dạng tổ hợp + `ng` vẫn bị bắt.
- Các từ khóa còn lại tiếp tục chuẩn hóa dấu để bắt `Ma túy`, `Ma tuý`, `ma tuy`, chữ hoa, dấu tổ hợp và dấu phân cách.
- Bổ sung rõ `guns`, `drugs`, `weapons`, giữ so nguyên từ để Burgundy/Drugstore không bị chặn.
- `Thực phẩm bổ sung`, `quả sung`, `hàng cam` (và phiên bản không dấu) được chấp nhận. `súng`, `hàng cấm`, các biến thể ma túy và số nhiều tiếng Anh bị từ chối.
- Quy tắc dùng chung BookingGoodsRules ở BE tiếp tục kiểm tra khai báo đặt kho và kê khai vật phẩm. FE chỉ cảnh báo sớm; không thể bỏ qua BE bằng cách tắt JS.

Giới hạn: `sung` hoặc `hang cam` không dấu có nghĩa nhập nhằng, không tự kết luận là hàng cấm. Bộ lọc keyword không xác minh đồ thực tế, không hiểu phủ định/ngữ cảnh và không bảo đảm chống cố tình khai gian. Giữ bước kiểm tra bàn giao của Staff; không tuyên bố giải quyết mọi ngôn ngữ né lọc.

## Kiểm thử

- 67/67 tests nhóm BookingGoodsRules, CustomerStoredItemService, DemoUatReservationFlow và BookingGoodsLiveSql đạt.
- HTTP TestServer + SQL Server thật trong database tạm: chặn guns/drugs/weapons ngay API đặt kho, cho mô tả gồm ba ví dụ hợp lệ đi qua đặt kho → thanh toán mô phỏng → Staff/check-in → FM → email capture. API kê khai vật phẩm lưu đúng 5 món hợp lệ, không lưu các lần gửi hàng cấm.
- Assert số lượng lưu được cập nhật từ 2 thành 5 vì test thêm đúng 3 món hợp lệ; không nới assert hay bỏ ca thất bại.
- FE 42/42, build đạt, lint không lỗi (còn warnings).
- Không email Internet, không cài chứng chỉ, không chỉnh đơn/giá trong DB local đang phục vụ người dùng. Bài HTTP dùng bản code mới trong TestServer; không phải webhook thanh toán production. Process API :51283 đang chạy trước bản vá cần khởi động lại để nạp binary mới.

## Hai mục tooling còn sót từ PR #9

- `npm run backend` chuyển từ đường dẫn máy cá nhân sang script Node tìm project theo vị trí checkout. Hỗ trợ frontend/backend (Thạch) và fe/be/backend (Dũng), chạy HTTP localhost:51283, không launch profile HTTPS/cài certificate. Đã kiểm tra `npm run backend -- --help` resolve project và gọi .NET CLI; không khởi động API thứ hai đè runtime hiện tại. Máy cần .NET SDK và cấu hình DB local.
- Xóa bản trùng `frontend/.github/ISSUE_TEMPLATE/bug_report.md`. Repo Thạch đã có bản giống hệt tại `.github/ISSUE_TEMPLATE/bug_report.md`; giữ bản root có hiệu lực. Bản Dũng đặt template ở `.github/ISSUE_TEMPLATE/bug_report.md`, không đặt dưới fe.

PR #42 và bản Dũng được cập nhật; chờ reviewer kiểm tra lại. Chưa merge, không đóng #35 hoặc #26.
