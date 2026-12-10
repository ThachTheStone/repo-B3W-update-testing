# Charter test khám phá luồng 2 và 3 trước demo 08/12/2026

| | |
|---|---|
| Môi trường | Local: API `http://localhost:51283` (Development), FE `http://localhost:5173`, DB `SelfStoragePRN222` |
| Bản code | `dev` tại `743c029` (sau PR #100) |
| Tài khoản | `customer.one`, `customer.two`, `staff.hcm`, `manager.hcm` (Thủ Đức, HCM-TD); `staff.hn`, `staff.hn2`, `manager.hn` (Cầu Giấy, HN-CG); `@example.test`, mật khẩu theo `database/Local_Test_Accounts.sql` |
| Thời gian | Chiều 08/12, trước giờ demo: tổng khoảng 2 giờ 30 phút |
| Nguồn yêu cầu | `docs/SRS.md` mục 4.2 (Flow 2) và 4.3 (Flow 3); quyết định D13/D16 trong `docs/srs/brainstorm/2026-12-06-demo-prd-design.md` (đã bỏ QR check-in, #52) |

Trạng thái lỗi lấy theo GitHub Issues. File này là ảnh chụp tại thời điểm chạy.

## Tổng quan rủi ro

E2E hiện có (19/19 pass, `docs/qa/2026-12-08-e2e-report.md`) chỉ phủ đăng nhập và luồng 1. Luồng 2 và 3 chưa có test tự động nào. Thứ tự ưu tiên:

1. **Bàn giao kho (luồng 2).** Đây là bước thầy sẽ thấy ngay sau khi thanh toán. Nó đổi trạng thái ở 3 bảng (agreement, reservation, unit) và cấp PIN. Lỗi cũ: #70 (FM giao việc bị gỡ phân công), đã sửa ở #96.
2. **Thu hồi quyền ra vào sau khi trả kho (luồng 3).** #71 còn mở: PIN vẫn mở được cửa sau khi trả kho. Đây là lỗi bảo mật, demo dễ bị hỏi.
3. **Tiền hoàn cọc (luồng 3).** Gồm phí phát sinh, FM duyệt và ghi nhận chi trả. Lỗi cũ: #58 (payout lỗi 500, lý do dài hơn 255 ký tự).
4. **Phân quyền theo cơ sở.** Staff chỉ thấy đơn của cơ sở mình; seed Cầu Giấy vừa được thêm ở PR #100 nên chưa ai thử.
5. **Thông báo realtime.** SignalR báo cho Staff khi được giao việc hoặc giao ca (PR #96, #100).

## Charter

### C1 — Bàn giao kho ở Thủ Đức (P1, 45 phút)

> Khám phá luồng từ đơn đã thanh toán tới bàn giao ô, dùng `customer.one`, `manager.hcm`, `staff.hcm`, để tìm chỗ trạng thái không khớp giữa các vai trò hoặc PIN không được cấp.

- **Phạm vi:** khách có đơn `confirmed` (tạo bằng luồng 1 và nút giả lập SePay); FM giao việc cho đúng một Staff; Staff tra cứu đơn theo mã, số điện thoại hoặc tên, kiểm tra CCCD, chọn ô (nếu chưa gán), kiểm tra tình trạng ô, xác nhận bàn giao; khách xem hợp đồng và PIN.
- **Cách thử:**
  - Nhập CCCD sai một chữ số rồi đúng.
  - Bấm bàn giao hai lần liên tiếp.
  - Tải lại trang giữa chừng.
  - Staff thứ hai (không được giao) mở cùng đơn.
  - Tra cứu đơn `pending` chưa trả tiền và đơn đã hủy.
- **Dấu hiệu sai:**
  - SRS FR-2-09: sau bàn giao, agreement `active`, reservation `converted`/`checked_in`, unit `occupied`, khách có PIN 6 số.
  - Lỗi CCCD hiện ngay trên nút bàn giao (PR #97).
  - Đơn chưa trả tiền hoặc đã hủy thì không bàn giao được và có lý do (SRS 2a).
- **Chuẩn bị:** một đơn `confirmed` ở HCM-TD; đối chiếu bằng truy vấn `core.reservations`, `core.rental_agreements`, `core.storage_units`.

### C2 — Thu hồi PIN sau khi trả kho (P1, 30 phút)

> Khám phá điều gì xảy ra với PIN và quyền ra vào sau khi hợp đồng `completed`, dùng hợp đồng tạo ở C1, để xác nhận hoặc bác bỏ #71.

- **Phạm vi:** khách mở khóa bằng PIN khi hợp đồng `active`; sau khi trả kho, thử lại PIN cũ; xem trang quyền ra vào của khách.
- **Cách thử:**
  - Thử PIN trước và sau mỗi bước của luồng trả kho (yêu cầu, kiểm tra, hoàn cọc, hoàn tất).
  - Thử ở tab cũ chưa tải lại.
- **Dấu hiệu sai:**
  - SRS FR-3-15: sau trả kho, mọi credential bị thu hồi.
  - Không có thao tác mở cửa nào thành công sau `completed`.
  - Mỗi lần thử đều có dòng trong access log.
- **Chuẩn bị:** hợp đồng `active` từ C1; truy vấn `core.access_credentials`.

### C3 — Trả kho và hoàn cọc (P1, 45 phút)

> Khám phá luồng trả kho từ yêu cầu của khách tới chi trả hoàn cọc, dùng `customer.one`, `staff.hcm`, `manager.hcm`, để tìm sai lệch số tiền hoặc trạng thái kẹt.

- **Phạm vi:**
  - Khách yêu cầu trả kho, nhập ngân hàng, xem ước tính hoàn cọc.
  - FM giao Staff (#96).
  - Staff kiểm tra ô, đề xuất phí dọn dẹp hoặc sửa chữa.
  - FM duyệt phí và duyệt hoàn cọc, ghi chi trả (chuyển khoản có mã giao dịch hoặc tiền mặt).
  - Khách thấy kết quả.
- **Cách thử:**
  - Phí bằng 0, phí nhỏ hơn cọc, phí lớn hơn cọc.
  - Ghi chú dài hơn 255 ký tự (#58).
  - Bấm hoàn tất kiểm tra khi ô chưa trống.
  - FM từ chối phí rồi Staff đề xuất lại.
- **Dấu hiệu sai:**
  - SRS FR-3-13: hoàn = cọc − tiền thuê chưa trả − phí đã duyệt; nếu âm thì có hóa đơn phần chênh.
  - Ước tính ở bước yêu cầu khớp số cuối cùng khi không có phí.
  - Badge "Đã hoàn tất chuyển khoản hoàn cọc" chỉ hiện khi đã chi trả thật (PR #97).
  - Sau cùng: agreement `completed`, unit `cleaning`.
- **Chuẩn bị:** hợp đồng `active` từ C1 (nên chạy C3 trước bước cuối của C2).

### C4 — Bàn giao ở Cầu Giấy và phân quyền theo cơ sở (P2, 30 phút)

> Khám phá luồng 2 ở HN-CG với tài khoản seed mới, để tìm chỗ Staff hoặc FM thấy, hoặc thao tác được, trên đơn của cơ sở khác.

- **Phạm vi:** đơn `confirmed` ở HN-CG; `manager.hn` giao việc cho `staff.hn`; `staff.hn2` và `staff.hcm` thử mở đơn đó.
- **Cách thử:** đổi URL sang ID đơn của cơ sở khác; gọi lại API bằng token của Staff khác cơ sở.
- **Dấu hiệu sai:**
  - SRS FR-2-04: chỉ thấy đơn của cơ sở mình.
  - Staff không được giao không bàn giao được (#70).
- **Chuẩn bị:** một đơn `confirmed` ở HN-CG.

### C5 — Thông báo realtime cho Staff (P3, 15 phút)

> Khám phá thông báo SignalR khi FM giao việc trả kho hoặc giao ca, để tìm thông báo gửi nhầm người hoặc danh sách không tự làm mới.

- **Phạm vi:** hai cửa sổ: FM và Staff. Giao việc trả kho, giao ca.
- **Dấu hiệu sai:**
  - Chỉ Staff được giao nhận thông báo (#96).
  - Lịch ca và danh sách trả kho tự làm mới mà không cần F5.

## Báo cáo mỗi phiên

Mỗi phiên ghi lại ở cuối file này:

- Charter đã chạy, người chạy, thời gian, bản code, công cụ (tay, Playwright MCP, script).
- Phần đã phủ và phần chưa phủ.
- Lỗi tìm được: số GitHub Issue (nhãn `sev:*`, `area:*`), hoặc comment thêm bằng chứng vào issue đã có.
- Câu hỏi hoặc rủi ro mới, và charter cần chạy tiếp.

## Phiên 1 — 08/12/2026, chiều

| | |
|---|---|
| Người chạy | Tester (ThachTheStone) cùng Claude Code |
| Bản code | `dev` @ `743c029`, API Development, DB đã chạy lại `Local_Test_Accounts.sql` |
| Công cụ | Script Playwright tạm (Chromium 1255, mỗi tài khoản một storage state), đối chiếu DB bằng `sqlcmd`. Không dùng Playwright MCP vì server không kết nối được |
| Dữ liệu | Đơn `RSV-20261208-01013` (Thủ Đức), `RSV-20261207-01001` (Cầu Giấy), đều của `customer.one` |

### Kết quả theo charter

| Charter | Kết quả | Đã phủ | Chưa phủ |
|---|---|---|---|
| C1 Bàn giao Thủ Đức | Đạt | FM giao `staff.hcm`; CCCD sai → 422 `Staff.IdentityNumberMismatch`, lỗi hiện tại form, đơn vẫn `confirmed`; CCCD đúng → reservation `converted`, agreement `active`, ô `occupied`, credential `active`; khách thấy hợp đồng và PIN 6 số; đơn đã hủy không tra cứu được | Bấm bàn giao hai lần; tải lại trang giữa chừng; đơn `pending` chưa trả tiền |
| C2 Thu hồi PIN | **Không đạt (#71)** | Sau khi FM chi trả: agreement `completed`, credential vẫn `active`; `POST /api/customer/rentals/10/unlock` bằng PIN cũ trả `unlocked: true` | Access log từng lần thử; tab cũ chưa tải lại |
| C3 Trả kho, hoàn cọc | Đạt luồng chính, có lỗi phụ | Khách gửi yêu cầu + STK, ước tính 100.000 đ; FM giao Staff (danh sách chỉ có Staff cùng cơ sở); Staff nghiệm thu phí 30.000 đ, ghi chú 300 ký tự (không lỗi 500); FM chi trả 70.000 đ có ảnh UNC + mã GD → refund `completed`, agreement `completed`, ô `cleaning` | Phí bằng cọc, lớn hơn cọc; chi trả tiền mặt; bấm hoàn tất khi ô chưa trống |
| C4 Cầu Giấy, phân quyền | Đạt | `staff.hcm` tra cứu và bàn giao đơn Cầu Giấy qua API → 403 `Staff.NotAssignedToFacility`; `staff.hn2` (không được giao) → 403 `Staff.CheckInNotAssigned`; `staff.hn` bàn giao thành công | Đổi ID trong URL ở trang FM |
| C5 SignalR | Chưa chạy | | Toàn bộ |

### Lỗi tìm được

| Issue | Mức | Nội dung |
|---|---|---|
| #71 (comment) | đã có | PIN vẫn mở cửa sau khi hợp đồng `completed`; `FacilityManagerService.Tickets.cs:1941` không thu hồi credential, không ghi `checked_out_at` |
| #103 | sev:medium | Refund hủy đơn hiện và chi trả bằng tiền cọc (100.000 đ) thay vì số refund (250.000 đ) ở trang FM duyệt hoàn tiền |
| #104 | sev:low | Số hợp đồng gán cứng tiền tố `AGR-HCM` cho mọi cơ sở |
| #105 | sev:low | SRS FR-3-12 còn ghi FM duyệt phí hư hại, trái với D17 |
| #79 (comment) | đã có | Tên loại kho V2 lỗi mã hóa ở trang PIN khách và trang trả kho của FM |

### Ghi nhận khác, chưa mở issue

- Phí hư hại trừ thẳng vào cọc, không qua FM duyệt riêng: đúng quyết định D17 (PR #85), không phải lỗi.
- Tra cứu đơn đã hủy chỉ báo "Không tìm thấy đơn đặt chỗ đã xác nhận", không nói đơn đã hủy (SRS 2a muốn có lý do). Cần nhóm quyết có coi là lỗi không.
- Ở `/customer/my-units`, Playwright `click()` vào thẻ chọn ô (`button[role=listitem]`) hết thời gian chờ, còn `element.click()` trong DOM thì chạy. Có thể một lớp khác đè lên thẻ. Chưa kiểm bằng tay.
- Cột `move_out_requests.reason` lưu cả JSON STK ngân hàng, trùng với các cột `bank_*`.

### Việc chạy tiếp

1. C5 (SignalR) và các mục chưa phủ của C1, C3 ở trên.
2. Chạy lại C2 sau khi sửa #71: mở cửa bằng PIN cũ ở từng bước trả kho, kiểm tra `access_events`.
3. Viết E2E cho luồng 2 (bàn giao) và luồng 3 (trả kho đến chi trả); tất cả bước trong phiên này đã có selector chạy được.
