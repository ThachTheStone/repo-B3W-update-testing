# Kế hoạch kiểm thử hồi quy trước buổi demo chuyển khoản thật (12/12/2026)

**Bản cần kiểm:** `dev` @ `743c4ef` (code giống `f5e75b0`).
**Mốc so sánh:** bản demo 08/12, `dev` @ `743c029`.
**Phạm vi demo:** Flow 1–3 chạy trên app; Flow 4–5 trình bày bằng tài liệu (`docs/plans/PLAN TILL 8-12.md`). Thanh toán Flow 1 là **chuyển khoản thật 5.000 đ** qua webhook SePay (`docs/qa/real-payment-demo.md`).
**Giả định (chưa chốt):** demo chạy trên một môi trường có URL công khai cho webhook (Render staging hoặc tunnel), DB không phải production, đã đặt giá loại kho demo 2.000 + 2.000 + 1.000.

## 1. Phân tích thay đổi

Từ `743c029` đến `743c4ef`: 180 file trong `backend/`, `frontend/`, `database/` (+12.107 / −3.353 dòng), từ 7 PR có code.

| PR | Thay đổi | Ảnh hưởng trực tiếp | Ảnh hưởng gián tiếp | Rủi ro |
|---|---|---|---|---|
| #110 | Giao diện Home Core, luồng đặt kho gộp `/storage` → chi tiết → báo giá, bản đồ vị trí ô | `CustomerStorageBooking.jsx`, `StorageCatalog.jsx`, `BookingFlow.jsx`, 34 component, 20 file style | Mọi trang khách hàng; trang đăng nhập (`AuthScene.jsx`, `PortalAuthPage.jsx`) | **Cao**: thay đổi lớn nhất, chạm cả Flow 1 và các trang khách hàng của Flow 3 |
| #106 | Trang QR: QR ngân hàng thật hoặc báo lỗi rõ, nút giả lập chỉ ở DEV | `CustomerQrPayment.jsx`, `VietQrUrlBuilder.cs`, `CustomerPaymentService.cs` | Webhook, trạng thái đơn | **Cao**: chính là bước tiền thật |
| #10 | Khớp chính xác mã `INV-`/`RSV-`, khóa chống trùng SHA-256 | `CustomerPaymentService.cs` (`MatchInvoiceAsync`, `ResolveExternalEventId`) | Mọi giao dịch SePay | **Cao**: tiền thật; đường `DH<invoiceId>` không đổi |
| #124 | Bỏ số tài khoản mặc định trong `sepayConfig.js` | Trang QR của đơn không đi qua backend | Không ảnh hưởng đơn thật (lấy tài khoản từ backend) | Trung bình: thiếu cấu hình thì QR báo lỗi |
| #101 | Gán staff theo `employeeId`, giao diện cổng Staff mới | `StaffDashboard.jsx`, `FacilityStaffService.CheckInV1.cs` | Flow 2 (bàn giao) | **Cao**: Flow 2 không có E2E |
| #109 | Giữ số tiền hoàn khi hủy; số hợp đồng dùng mã cơ sở | `AgreementNoBuilder.cs`, `FacilityManagerService.Financials.cs`, `ManagerRefundApprovals.jsx` | Flow 3 (hoàn cọc), hợp đồng mới | Trung bình |
| #113 và các PR docs | Không có code | — | — | Thấp |

**Vùng rủi ro cao:** (1) Flow 1 từ chọn kho tới QR và webhook (giao diện mới + tiền thật); (2) Flow 2 bàn giao (cổng Staff mới, không có E2E); (3) Flow 3 trả kho và hoàn cọc (đã có lỗi #71: PIN vẫn mở cửa sau khi trả kho).

## 2. Phạm vi theo tầng

### Tầng 1 — Smoke (mỗi lần dựng môi trường demo, ≤ 10 phút)

| # | Kiểm | Cách | Đạt khi |
|---|---|---|---|
| S1 | Build và unit test | `dotnet test` (bỏ `Quarantine`, `LiveSql`); `npm test`; `npm run build` | 0 fail |
| S2 | Đăng nhập 5 vai trò vào đúng dashboard | `npx playwright test auth/login-roles.spec.js` | 8/8 pass |
| S3 | Webhook công khai trả lời | Gọi `POST /api/v1/webhooks/sepay` không có key | 401 hoặc 503 đúng như `real-payment-demo.md` mục 2 (không phải 404/timeout) |
| S4 | Giá demo | Mở báo giá loại kho demo, thời hạn 1 tháng, không voucher | Nút "Thanh toán 5.000 đ" |

### Tầng 2 — Theo thay đổi (một lần trên môi trường demo, ≈ 2 giờ)

| # | Kiểm | Cách | Nguồn kỳ vọng |
|---|---|---|---|
| T1 | Flow 1 tự động | Cả bộ E2E `npx playwright test --workers=1` | 19/19 pass (`docs/qa/2026-12-12-e2e-report.md`) |
| T2 | Đơn 5.000 đ: số tiền, nội dung `DH<id>`, tài khoản trên QR khớp backend | Charter C1 phần A (`docs/qa/exploratory/2026-12-12-payment-money-risks-charter.md`) | `real-payment-demo.md` mục 2–3 |
| T3 | **Một giao dịch thật 5.000 đ** (người làm, không phải agent) | `real-payment-demo.md` mục 3.4 | Đơn `confirmed` trong vòng vài giây sau khi SePay gửi webhook; FM được thông báo |
| T4 | Flow 2 bàn giao ở Thủ Đức với cổng Staff mới | Charter C1 ngày 08/12 (`2026-12-08-flow2-3-charter.md`) | Design doc Flow 2; PR #101 |
| T5 | Flow 3: xem hợp đồng, PIN, mở cửa, trả kho, hoàn cọc | Charter C2–C3 ngày 08/12 | Design doc Flow 3; PR #109 |
| T6 | Số hợp đồng mới có mã cơ sở | Đặt một đơn ở mỗi cơ sở, xem số hợp đồng | `AGR-HCM-TD-…`, `AGR-HN-CG-…` (PR #109) |

### Tầng 3 — Đầy đủ (không chạy cho buổi demo này)

Toàn bộ test case trong `docs/qa/test-cases/SelfStorage_Test_Case_Detailed.xlsx` và charter C2–C5 ngày 12/12. Dành cho bản release lên `main` sau khi sửa các issue P0 trong `docs/plans/2026-12-12-open-issues-fix-plan.md`.

## 3. Bỏ qua và rủi ro còn lại

| Bỏ qua | Lý do | Rủi ro còn lại |
|---|---|---|
| Flow 4–7 trên app | Không demo trên app | Thấp cho demo |
| Lỗi đã biết, chưa sửa: #71, #24, #20, #23, #25 | Đã có issue và plan; sửa cần code (🔒) | **#71:** nếu demo bước trả kho rồi mở cửa lại bằng PIN cũ thì cửa vẫn mở. **#24:** nếu khách chuyển thiếu rồi hết hạn giữ chỗ thì không có khoản hoàn. Tránh hai bước này khi demo hoặc nói rõ là lỗi đã biết |
| Ngoại lệ mã khuyến mại (3a) | Ô nhập mã đang ẩn (#73) | Không demo được ngoại lệ 3a |
| Trình duyệt khác Chrome, điện thoại | Không đủ thời gian | Giao diện mới (#110) chưa kiểm trên màn hình nhỏ |
| Webhook trên production | Không dùng production cho demo | Không áp dụng |

## 4. Ứng viên tự động hoá

| Ưu tiên | Ca | Vì sao | Ghi chú |
|---|---|---|---|
| 1 | Flow 2 bàn giao ở Thủ Đức (staff quét QR, xác minh CCCD, bàn giao, PIN kích hoạt) | Rủi ro cao, không có E2E, đổi giao diện ở #101 | 🔒 viết spec mới |
| 2 | Flow 3 trả kho → PIN bị thu hồi | Khóa lỗi #71 sau khi sửa | 🔒, viết cùng Task 1 của plan sửa issue |
| 3 | Webhook giả lập với số tiền 4.999 / 5.000 / 5.001 qua API | Ổn định, không cần trình duyệt | Có thể làm test HTTP integration backend thay cho E2E |
| Giữ thủ công | Giao dịch thật 5.000 đ (T3) | Không tự động hoá được, cần chuyển khoản thật | Người làm |

## 5. Cách chạy và tiêu chí

**Thứ tự:** S1 → S2 → S3 → S4 → T1 → T2 → T6 → T4 → T5 → T3 (giao dịch thật làm cuối, khi mọi thứ khác đã đạt, để không mất tiền vào môi trường chưa sẵn sàng).

**Điều kiện bắt đầu:**
- Môi trường demo đã dựng: backend có URL công khai, `PaymentSettings:SePay:ApiKey` và `PaymentSettings:VietQr` cấu hình bằng biến môi trường (không commit), SePay theo dõi đúng tài khoản in trên QR.
- DB có giá demo và tài khoản `@example.test` (`database/Local_Test_Accounts.sql`).

**Điều kiện kết thúc (đủ để ký go):**
- S1–S4 đạt.
- T1 19/19, T2 không có sai lệch số tiền hoặc nội dung, T3 đơn thật được xác nhận tự động.
- T4, T5 không có lỗi mới mức `sev:high`. Lỗi mới mở thành GitHub Issue trước khi ký.
- Danh sách lỗi đã biết (mục 3) được đọc trước người trình bày.

**Ký:** dùng `qa-release-signoff`, lưu ở `docs/qa/release/`. Quyết định go/no-go là của nhóm.
