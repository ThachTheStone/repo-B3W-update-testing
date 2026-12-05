# Charter test khám phá trước demo 08/12/2026

| | |
|---|---|
| Môi trường | Local: API `http://localhost:51283` (SQL Server, DB `SelfStoragePRN222`), FE `http://localhost:5173` |
| Bản code | `dev` tại `e3aa527` |
| Tài khoản | `customer.one`, `customer.two`, `staff.hcm`, `manager.hcm`, `operations`, `administrator` (`@example.test`, mật khẩu theo `database/Local_Test_Accounts.sql`) |
| Thời gian còn lại | 05/12 → code freeze 12:00 thứ Hai 07/12 |
| Người viết | Tester (Thạch) + AI agent |

Trạng thái lỗi luôn lấy theo [docs/ERROR_STATUS.md](../../ERROR_STATUS.md); file này là ảnh chụp tại thời điểm chạy.

## Tổng quan rủi ro

Thứ tự ưu tiên dựa trên: phần nào **thầy sẽ xem trong demo**, phần nào **mất tiền hoặc sai dữ liệu nếu sai**, và phần nào **đã có lỗi trong lịch sử**.

1. **Luồng đặt kho và thanh toán của customer.** Đây là luồng chính của demo, chạm tới tiền và khóa ô kho. Có hai đường vào: `/storage-detail` (đang chạy) và luồng 5 bước của PR #9 (FE làm trước, BE chưa nối, E-60/E-61).
2. **Giữ chỗ và tranh chấp ô kho.** Khi chọn ô dùng transaction và lock SQL. Unit test chạy bằng InMemory nên không phủ được (E-68 tìm ra ở đây).
3. **Dữ liệu demo.** Seed hiện tại thiếu giá và thiếu dữ liệu nghiệp vụ, nên nhiều màn hình trống (E-69).
4. **Staff check-in bằng QR.** Cần reservation đã trả tiền. Chưa có cách giả lập thanh toán (mục 2.1 trong ERROR_STATUS).
5. **Manager đổi giá, promotion và hệ quả bên customer.** Phải nhất quán giữa hai cổng.
6. **Phân quyền và điều hướng giữa các portal.** Lỗi cũ: E-44 (staff vào được trang của customer).

## Charter

### C1 — Luồng đặt kho của customer trên giao diện (P1, 90 phút)

> **Charter:** Khám phá luồng `/home` → `/storage-detail` → `/checkout` bằng tài khoản `customer.one`, với nhiều cặp cơ sở × loại kho, thời hạn và voucher khác nhau, để tìm chỗ hiển thị sai giá, chặn sai, hoặc kẹt luồng trước mặt thầy.

- **Phạm vi:** chọn cơ sở, chọn loại kho, chọn ô trên sơ đồ, ngày bắt đầu, thời hạn 1–12 tháng, voucher, hai ô đồng ý điều khoản, nút đặt, trang checkout (QR, đồng hồ đếm 15 phút), "Kho của tôi", lịch sử thanh toán.
- **Ý tưởng test:**
  - Thời hạn biên: 1 tháng, 12 tháng, và 13 tháng nếu nhập được. Ngày bắt đầu là hôm nay, ngày trong quá khứ, hoặc rất xa.
  - Voucher rỗng, voucher sai, voucher có khoảng trắng.
  - Chọn cặp chưa có giá (HN-CG + loại 5).
  - Bấm đặt hai lần liên tiếp; F5 ở trang checkout; nhấn nút Back sau khi đặt.
  - Hai tab, hai customer cùng đặt một ô.
  - Đặt khi chưa đăng nhập.
- **Oracle:**
  - Số tiền ở checkout phải khớp `POST /api/v1/pricing/quote`, theo công thức trong `PricingEngine.cs` (tiền thuê + cọc + phí đặt − giảm giá).
  - Thông báo lỗi phải đúng với mã lỗi BE (422 voucher, 409 ô đã bị đặt, 404 chưa có giá).
  - Không được tạo hai reservation cho một lần bấm (đã có idempotency key).
  - Người dùng phải hiểu bước tiếp theo.
- **Chuẩn bị:** chạy lại `Local_Test_Accounts.sql` nếu đăng nhập lỗi. Dùng các cặp có giá: HCM-TD loại 1–3, HN-CG loại 1–2.

### C2 — Giữ chỗ, chọn ô tự động và tranh chấp (P1, 60 phút)

> **Charter:** Khám phá `POST /api/v1/reservations` khi có và khi không có `storageUnitId`, khi gửi đồng thời và khi hết hạn giữ chỗ, để tìm lỗi khóa ô, ô bị đặt trùng, hoặc lỗi 500.

- **Phạm vi:** nhánh tự chọn ô, nhánh chọn ô cụ thể, `idempotencyKey`, hủy reservation, hold hết hạn sau 15 phút, worker giải phóng ô.
- **Ý tưởng test:**
  - Gửi lại cùng một `idempotencyKey`.
  - Gửi 5 request song song cho cùng một ô, và cho cùng một loại kho chỉ có 1 ô.
  - Hủy rồi đặt lại ô vừa hủy.
  - Chờ hold hết hạn, kiểm tra ô có trở lại trạng thái trống không.
- **Oracle:**
  - Mỗi ô chỉ có tối đa một reservation còn hiệu lực.
  - Request thua trả 409, không trả 500.
  - Trạng thái ô trong `core.storage_units` khớp với reservation.
- **Chuẩn bị:** script gọi API (xem phiên 1); quyền đọc DB local để đối chiếu.

### C3 — Staff check-in và tra cứu (P2, 60 phút)

> **Charter:** Khám phá màn hình tra cứu reservation và quét QR của `staff.hcm`, với reservation ở các trạng thái khác nhau, để tìm chỗ cho check-in sai trạng thái hoặc sai cơ sở.

- **Ý tưởng test:**
  - Reservation đang chờ thanh toán, đã trả, đã hủy, đã hết hạn.
  - Reservation thuộc cơ sở khác (HN-CG trong khi staff thuộc HCM-TD).
  - QR sai định dạng, QR đã dùng rồi.
  - Gán ô khác với ô đã đặt.
- **Oracle:**
  - Chỉ reservation đã trả tiền, đúng cơ sở mới check-in được.
  - QR sai trả 422 `Staff.QrCodeInvalid`.
  - Sau check-in phải có rental agreement.
- **Chặn:** chưa có cách đưa reservation sang trạng thái đã thanh toán trên local (mục 2.1). Cần BE xác nhận cách giả lập webhook SePay trước khi chạy phiên này.

### C4 — Manager đổi giá, promotion và báo giá của customer (P2, 45 phút)

> **Charter:** Khám phá màn hình giá và promotion của `manager.hcm`, rồi đối chiếu báo giá bên customer, để tìm chỗ hai cổng không nhất quán.

- **Ý tưởng test:**
  - Đổi giá tháng rồi báo giá lại.
  - Tạo promotion có ngày bắt đầu ở tương lai, promotion đã hết hạn, promotion đã đạt giới hạn lượt dùng.
  - Manager HCM thử sửa giá của cơ sở HN-CG.
- **Oracle:**
  - Báo giá dùng giá mới; reservation cũ giữ snapshot giá cũ.
  - Promotion hết hạn trả 422 `Reservation.PromotionInvalidOrExpired`.
  - Manager không sửa được cơ sở không được giao.

### C5 — Phân quyền và điều hướng giữa các portal (P3, 45 phút)

> **Charter:** Khám phá các route FE và API bằng 6 tài khoản, gõ URL trực tiếp, để tìm trang lộ sai vai trò hoặc trang trắng.

- **Ý tưởng test:**
  - Đăng nhập từng vai trò rồi gõ URL của vai trò khác.
  - Hết hạn token giữa chừng.
  - Đăng xuất rồi nhấn Back.
- **Oracle:**
  - API trả 403 khi sai vai trò, 401 khi chưa đăng nhập.
  - FE chuyển về đúng trang của vai trò.
  - Không hiện dữ liệu của người khác.

### C6 — Độ sẵn sàng của dữ liệu demo (P3, 30 phút)

> **Charter:** Đi qua kịch bản demo trên DB vừa dựng bằng `setup-local.ps1` để tìm màn hình trống hoặc lựa chọn dẫn tới lỗi.

- **Oracle:**
  - Mỗi màn hình trong `DEMO_SCRIPT.md` có ít nhất 1 dòng dữ liệu.
  - Mọi loại kho đang hiển thị đều báo giá được.

## Báo cáo mỗi phiên

Mỗi phiên ghi lại:

- Charter đã chạy, người chạy, thời gian, bản code.
- Phần đã phủ và phần chưa phủ.
- Lỗi tìm được: mã `E-xx`, kèm link bug report trong `docs/qa/bugs/`.
- Câu hỏi hoặc rủi ro mới, và charter cần chạy tiếp.

## Phiên 1 — 05/12/2026, smoke test API (một phần C1, C2, C3, C5)

**Cách chạy:** script Python gọi HTTP thẳng vào API. Không dùng trình duyệt vì trên máy chưa có công cụ điều khiển trình duyệt. **Chưa test giao diện FE.**

**Kết quả lần chạy cuối:** 38 request, tất cả đúng như mong đợi, trừ E-68 đã được tách ra chạy riêng.

| Vai trò | Request | Kết quả |
|---|---|---|
| Customer | đăng nhập, `me`, danh sách cơ sở, loại kho, chi tiết cơ sở, ô trống | 200 |
| Customer | báo giá HCM-TD loại 1, 3 tháng | 200 (900.000 đ/tháng, phí đặt 50.000 đ) |
| Customer | báo giá với voucher sai | 422 `Catalog.InvalidVoucher` |
| Customer | báo giá HN-CG loại 5 | 404 `Reservation.NoPublishedRate` → **E-69** |
| Customer | đặt chỗ **không** có `storageUnitId` | **500** → **E-68** |
| Customer | đặt chỗ có `storageUnitId=1` | 201, giữ 15 phút |
| Customer | checkout `bank_transfer`, trạng thái thanh toán | 200 (1.850.000 đ, `pending`) |
| Customer | reservation của tôi, rental, lịch sử thanh toán, hóa đơn chưa trả | 200 |
| Staff | cơ sở được giao, ô, ticket, task, move-out | 200 (danh sách trống) |
| Staff | xác minh QR sai | 422 `Staff.QrCodeInvalid` |
| Manager | cơ sở, giá, phí, promotion, staff, customer, refund | 200 (phí, promotion, customer, refund trống) |
| Operations | cấu hình giá | 200 |
| Admin | user, tổng quan, cơ sở, audit log | 200 |
| Phân quyền | customer → API admin; staff → API manager; chưa đăng nhập → rental | 403; 403; 401 |

**Ghi chú môi trường:** lần chạy đầu `customer.one` bị 401 vì mật khẩu trên DB local đã bị đổi trong một lần test tay ngày 02/12. Đã chạy lại `Local_Test_Accounts.sql`; nếu chạy bằng `sqlcmd` thì phải thêm `-I`. Lần chạy để lại reservation `RSV-20261205-01001` (chờ thanh toán, tự hết hạn).

**Lỗi tìm được:**
- [E-68](../bugs/E-68-reservation-auto-select-500.md) (Cao)
- [E-69](../bugs/E-69-demo-seed-missing-rates.md) (Trung bình)

**Chưa phủ:**
- Toàn bộ giao diện FE.
- Gửi đồng thời và hết hạn giữ chỗ (C2).
- Check-in thật (C3, đang bị chặn vì chưa giả lập được thanh toán).
- Ghi dữ liệu ở màn hình manager (C4).
- Luồng 5 bước của PR #9 (chưa vào `dev`).

**Tiếp theo:**
- Chạy C1 trên giao diện khi có trình duyệt (Claude in Chrome hoặc Playwright MCP).
- Hỏi BE cách giả lập thanh toán để mở khóa C3.
- C6 chạy sau khi có script seed demo.
