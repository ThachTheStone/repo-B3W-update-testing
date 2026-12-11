# Charter test khám phá: rủi ro tiền và quyền truy cập trước demo chuyển khoản thật (12/12/2026)

Charter theo Session-Based Test Management. Mỗi charter là một phiên có giới hạn thời gian; không phải kịch bản từng bước. Chỉ chạy trên local hoặc staging, tài khoản `@example.test`. **Không chuyển tiền thật trong các phiên này**, trừ C1 phần B, do người (không phải agent) thực hiện đúng 5.000 đ theo `docs/qa/real-payment-demo.md`.

Không lặp lại C1–C5 của `2026-12-08-flow2-3-charter.md` (bàn giao, trả kho, hoàn cọc, realtime). C2 ngày 08/12 đã tìm ra #71; ở đây chỉ kiểm tra lại các đường kết thúc hợp đồng khác.

## Tổng quan rủi ro

| Rủi ro | Vì sao ưu tiên | Issue |
|---|---|---|
| Đơn không được xác nhận khi khách chuyển đúng 5.000 đ | Giảng viên chấm bằng giao dịch thật; số tiền phải khớp tuyệt đối | `real-payment-demo.md` mục 3 |
| Khách mất tiền khi trả một phần rồi hết hạn giữ chỗ | Có tiền thật; code hiện không tạo khoản hoàn | #24 |
| Webhook và job hết hạn chạy gần nhau | Ghi đè trạng thái, có thể hủy đơn đã trả | #20, #24 |
| Hợp đồng kết thúc nhưng PIN vẫn mở cửa | Bảo mật vật lý; mới thấy ở đường trả kho thường | #71 |
| Đăng nhập không giới hạn số lần sai | Dò mật khẩu; kẻ xấu khóa người khác khi đã sửa | #23 |
| Mã khuyến mại sai làm hỏng báo giá | Ngoại lệ 3a của Flow 1 không demo được | #73 |

## Charter

### C1 — Số tiền và nội dung chuyển khoản của đơn 5.000 đ (P1, 60 phút)

> **Charter:** Khám phá báo giá, trang QR và webhook SePay với loại kho giá demo, dùng các biến thể về số tiền và nội dung chuyển khoản, để tìm mọi trường hợp đơn đúng 5.000 đ không được xác nhận hoặc bị xác nhận sai.

- **Phạm vi:** trang báo giá, nút "Thanh toán …", trang QR (số tiền, nội dung `DH<invoiceId>`, tên và số tài khoản), `POST /api/v1/webhooks/sepay`, trạng thái invoice/reservation.
- **Cách thăm dò:**
  - A (giả lập, không tiền thật): gọi webhook bằng API key local với số tiền 4.999 / 5.000 / 5.001; nội dung đúng, viết thường (`dh123`), có khoảng trắng (`DH 123`), có chữ thêm trước/sau, mã hóa đơn khác (`DH1234` khi đơn là `DH123`); gửi lại đúng payload hai lần (chống trùng).
  - Thời hạn 1 tháng vs 3 tháng; có/không voucher; cơ sở có quy tắc thuế (nếu tạo tạm trên DB local).
  - B (tiền thật, người làm): một giao dịch 5.000 đ với nội dung đúng, theo `real-payment-demo.md` mục 3.4.
- **Oracle:** `real-payment-demo.md` mục 2 (khớp `DH<invoiceId>` trước, thiếu → `partially_paid`, thừa → `REFUND-OVERPAY`); số trên nút "Thanh toán" bằng số trên QR bằng `invoice.total_amount`; gửi trùng không tạo payment thứ hai (PR #10).
- **Dữ liệu:** một loại kho giá 2.000 + 2.000 + 1.000 trên DB local; `customer.one@example.test`; API key SePay local (không ghi vào báo cáo).

### C2 — Trả một phần, hết hạn giữ chỗ, rồi trả nốt (P1, 45 phút)

> **Charter:** Khám phá vòng đời reservation khi khách trả thiếu, dùng các thời điểm trả khác nhau so với `HoldUntil`, để tìm chỗ khách mất tiền hoặc bị hoàn tiền hai lần.

- **Phạm vi:** reservation `awaiting_deposit` → hết hạn; invoice `partially_paid`; bảng `core.refunds`; trang "Hoàn tiền" của FM.
- **Cách thăm dò:** trả 2.000 rồi chờ hết hạn (hoặc chỉnh `hold_until` trên DB local); trả nốt 3.000 sau khi hết hạn; trả đủ đúng giây hết hạn; hết hạn lúc FM đang mở trang hoàn tiền.
- **Oracle:** tổng hoàn = tổng đã trả khi đơn không thành; mỗi payment có tối đa một khoản hoàn; FM thấy khoản hoàn đúng loại (`payment_adjustment`).
- **Kỳ vọng hiện tại:** bước "trả một phần rồi hết hạn" sẽ không có khoản hoàn (#24). Ghi bằng chứng mới vào #24, không mở issue trùng.

### C3 — Mọi đường kết thúc hợp đồng có thu hồi PIN không (P1, 45 phút)

> **Charter:** Khám phá các đường đưa hợp đồng về `completed`/`terminated` ngoài trả kho thường, dùng PIN cũ và API mở khóa, để tìm đường nào còn để PIN mở cửa.

- **Phạm vi:** thanh lý (FM, Flow 6), hủy khẩn cấp và hoàn tiền, hoàn cọc qua quầy, trả kho có phí hư hại, chuyển ô (ô cũ).
- **Cách thăm dò:** sau mỗi đường, gọi `POST /api/v1/rentals/{id}/unlock` với PIN cũ; xem `core.access_credentials`; thử đổi PIN sau khi kết thúc; với chuyển ô, thử PIN của ô cũ trước và sau ngày dọn.
- **Oracle:** design doc Flow 3 bước 6; `docs/plans/2026-12-12-open-issues-fix-plan.md` Task 1 (danh sách điểm kết thúc).
- **Kỳ vọng hiện tại:** phần lớn đường còn mở cửa được (#71). Ghi đường nào đúng, đường nào sai vào #71.

### C4 — Đăng nhập sai liên tục và dò tài khoản (P2, 30 phút)

> **Charter:** Khám phá form và API đăng nhập dưới nhiều lần sai liên tiếp, dùng tài khoản có thật và email không tồn tại, để tìm cách dò mật khẩu hoặc dò email.

- **Phạm vi:** `POST /api/v1/auth/login`, form đăng nhập, OTP quên mật khẩu, lịch sử đăng nhập của Admin.
- **Cách thăm dò:** 20 lần sai liên tiếp cho `customer.two@example.test`; so thông báo lỗi và thời gian phản hồi giữa email có thật và email không có; đổi IP không làm được nên chỉ ghi nhận; xem Admin có thấy chuỗi lần sai không.
- **Oracle:** #23; thông báo lỗi giống nhau cho mọi trường hợp; Admin thấy được lần sai.
- **Kỳ vọng hiện tại:** không bị chặn (#23).

### C5 — Mã khuyến mại và báo giá (P3, 30 phút)

> **Charter:** Khám phá báo giá khi bật lại ô mã khuyến mại trên local, dùng mã hợp lệ, hết hạn, hết lượt, sai loại kho, để xem lỗi nào làm mất báo giá.

- **Phạm vi:** `BookingQuote.jsx` (`SHOW_PROMO_CODE` bật tạm trên máy, không commit), `POST /api/v1/pricing/quote`.
- **Oracle:** Flow 1 ngoại lệ 3a; #73; báo giá không voucher vẫn hiện và nút thanh toán vẫn bật.

## Báo cáo mỗi phiên

Ghi ngay dưới file này, theo mẫu của `2026-12-08-flow2-3-charter.md`:

- Ngày, người chạy, commit, thời gian thực tế.
- Charter nào, phần nào đã đi qua, phần nào chưa.
- Lỗi tìm được: số issue (mới hoặc comment vào issue có sẵn). Không ghi API key, số tài khoản, mật khẩu thật.
- Rủi ro hoặc câu hỏi mới; charter tiếp theo nếu cần.
