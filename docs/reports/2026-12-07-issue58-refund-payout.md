# Issue #58 — Ngăn xác nhận hoàn cọc bằng dữ liệu giả

Ngày 07/12/2026. Nhánh codex/issue58-refund-payout từ origin/dev@1779f41. Issue: https://github.com/ThachTheStone/repo-B3W-update-testing/issues/58

## Thay đổi

- Thẻ duyệt hoàn cọc và modal dùng chung quy tắc: chỉ lấy bankName/bankAccountNumber/bankAccountHolder từ DTO server; không lấy tài khoản từ localStorage, tên khách hoặc mặc định MBBank/0987654321.
- Thiếu bất kỳ thông tin ngân hàng nào thì khóa xác nhận; thiếu tài khoản hiển thị thông báo chờ khách cung cấp. Không tạo mã FT theo thời gian. Mã giao dịch ngân hàng thực tế bắt buộc; chứng từ đính kèm tùy chọn.
- Upload lỗi hoặc không trả HTTP(S) URL thì dừng, không gọi payout. Preview, data:, blob:, local: không được gửi làm bằng chứng. Bank không nhận diện được không bị đoán thành MB để tạo QR.
- API refund-approvals nạp MoveOutRequest. Ưu tiên các cột ngân hàng khách đã lưu; nếu dữ liệu cấu trúc có nhưng thiếu trường thì không ghép với tài khoản cũ. Tương thích dữ liệu legacy trong refund.reason, sau đó move_out_requests.reason khi không có dữ liệu cấu trúc.
- BE payout tự đọc ngân hàng đã lưu, không tin thông tin ngân hàng FE gửi. Từ chối thiếu ngân hàng, mã giao dịch trống/quá 100 ký tự, proof URL không HTTP(S), hoặc JSON bằng chứng vượt cột reason nvarchar(255), trước mọi cập nhật refund/agreement/move-out/notification.
- Quyết định approval lưu approved theo CHECK constraint; trạng thái refund vẫn completed. Không ghi decision=completed gây lỗi SQL.

## Kiểm chứng

- BE theo filter Category!=Quarantine&Category!=LiveSql: 393/393 đạt (385 baseline + 8 regression cases).
- Test BE bổ sung: thiếu ngân hàng/mã giao dịch, tài khoản cấu trúc thiếu trường không fallback tài khoản cũ, local/data proof, quá giới hạn chứng từ; xác minh không đổi refund/agreement/move-out, không có approval/notification khi lỗi. Thành công với ngân hàng cấu trúc và legacy; danh sách API service trả đúng STK.
- FE: 44/44 unit tests đạt; lint exit 0 (còn warnings hiện hữu); build đạt.
- node scripts/check-refund-payout.cjs: 4/4 browser fixture cases đạt: missing, direct-upload-failure, modal-upload-failure, valid. Fake localStorage không xuất hiện; lỗi upload không gọi payout; thành công gửi đúng tài khoản/mã GD.
- git diff --check đạt.
- Lượt test đầu có 6 failure do assertion dùng AppException thay vì AppValidationException của dự án; sửa đúng kiểu exception và chạy lại toàn suite đạt. Browser fixture đầu tìm tên nút fallback thay vì bản dịch đang hiển thị; đã sửa selector và chạy lại đạt.

## Giới hạn và bàn giao

- Người dùng đã yêu cầu kiểm thử SQL Server, restart API, sau khi đạt thì commit/push, mở PR vào dev và đóng #58. Chưa đồng bộ Dũng. Báo cáo local-resume cũ giữ nguyên.
- Không chạy migration/reset DB đang dùng hoặc chuyển tiền thật; không gửi email Internet. Browser dùng API fixtures; BE unit tests dùng in-memory và có thêm HTTP integration trên SQL Server thật như dưới đây.
- Cột refund_approvals.reason chỉ có 255 ký tự cho toàn bộ JSON bằng chứng. Bản sửa trả validation nếu vượt giới hạn, không cắt chứng từ; chưa mở rộng schema. URL HTTP(S) và mã nhập thủ công không xác minh giao dịch thực sự đã diễn ra tại ngân hàng; FM vẫn chịu trách nhiệm đối chiếu.
- Nhánh feat/demo-3flows-5roles có sửa một phần theo comment issue, chưa ở dev tại lúc bắt đầu. Không merge/cherry-pick toàn nhánh đó.

## Kiểm thử SQL Server và restart theo yêu cầu

- Thêm RefundPayoutLiveSqlTests (Category=LiveSql): HTTP TestServer + localhost SQL Server, database SelfStorageTest_<GUID> do fixture tạo riêng và dọn sau test. Không dùng CleanInstall trên SelfStoragePRN222.
- Dựng booking → thanh toán webhook mô phỏng → Staff check-in bằng API; seed refund test và trạng thái checkout_pending/settlement_pending trong DB tạm; email được mock/capture, hosted workers bị tắt trong test.
- Kiểm tra: thiếu tài khoản server dù request đưa STK giả → 422; danh sách trả đúng ngân hàng từ move-out; mã GD trắng, local/data URL, bằng chứng quá dài → 422; Customer gọi payout → 403. Các ca lỗi không đổi refund/move-out/agreement và không thêm approval/notification.
- Payout hợp lệ → 200; đọc lại SQL bằng DbContext mới xác nhận refund completed, mã GD đã trim, approval approved, JSON chứng từ nguyên vẹn, agreement completed/deposit balance 0, move-out completed và đúng 1 notification. Payout lặp → 409. Giữ tất cả constraint/trigger SQL.
- Kết quả cuối: 1/1 LiveSql integration test đạt (nhiều assertion/HTTP cases). Hai lượt đầu fixture dùng sai trạng thái move-out và hợp đồng active; SQL từ chối đúng, đã sửa fixture đúng trạng thái nghiệp vụ và chạy lại. Không nới constraint hoặc bỏ assert.
- Build Release mới và restart API HTTP localhost:51283, PID 4448; Development, override MailSettings Host=127.0.0.1/Port=1 để chặn SMTP Internet, không cài certificate. Catalog HTTP 200.
- DB local trước/sau vẫn 6 reservations, 3 refunds. Payout test chỉ tác động DB tạm.
- Sau restart: check-five-roles-realtime.cjs đạt cả 5 đăng nhập/SignalR/guard/API permission và QR fixtures; không tạo payout thật.
