# Kế hoạch tới buổi demo thứ 3, 08/12/2026

Lập ngày: thứ 7, 05/12/2026. **Cập nhật: thứ 2, 07/12/2026** theo các quyết định ngày 06/12 (xem mục 0).

## 0. Thay đổi so với bản 05/12

- **Demo chỉ chạy 3 luồng trên app: Flow 1, Flow 2, Flow 3.** Không đủ thời gian cho Flow 4 và Flow 5. Hai luồng này chỉ trình bày bằng tài liệu (PRD/design doc), nói rõ là chưa chạy trên app.
- Phạm vi sản phẩm cho Flow 1–5 đã được chốt trong buổi brainstorm 06/12: [docs/srs/brainstorm/2026-12-06-demo-prd-design.md](../srs/brainstorm/2026-12-06-demo-prd-design.md) (quyết định D1–D16). Các quyết định này **làm sau buổi demo**, không đưa vào trước giờ đóng băng code.
- Bản SRS chính: `docs/SRS.md` v1.2 làm nền, viết lại bằng Markdown, sau đó chuyển sang Word (D11). Mục E-58 đã có quyết định.
- Sửa tên GitHub của BE 2: `HTnguyen91` (bản cũ ghi sai `nguyeht-se`).

## 1. Mục tiêu buổi demo

Buổi demo là **MVP**. Thầy xem 3 phần rồi góp ý để nhóm về làm tiếp:

1. **Chạy app thật** trên **máy local** (không dùng staging Render/Vercel vì staging chưa xong): **Flow 1, 2, 3**.
2. **Tài liệu SRS và thiết kế**: SRS v1.2, design doc / PRD cho Flow 1–5, sơ đồ kiến trúc.
3. **Tiến độ và quy trình** làm việc của nhóm.

Hệ quả:

- Mục tiêu là **3 luồng chạy ổn và bộ tài liệu demo gọn, trung thực**.
- App lúc demo vẫn chạy **theo code hiện tại** (khách chọn ô trên sơ đồ, check-in bằng QR, BOM gộp trong Manager/Admin). Khi trình bày, nói rõ phần nào **đã chốt đổi** và sẽ làm sau demo (mục 5, `KNOWN_ISSUES_AND_QUESTIONS.md`).
- Trước giờ đóng băng **BE và FE chỉ sửa lỗi chặn Flow 1–3, không thêm tính năng.**

## 2. Ba luồng demo

| Flow | Nội dung chạy trên app | Ghi chú |
|---|---|---|
| **1. Đặt kho** | Xem danh mục → chọn cơ sở, loại kho → đặt → báo giá, voucher → giữ ô 15 phút → trang thanh toán VietQR | Thanh toán: dùng **nút giả lập thanh toán** nếu BE làm xong trước 12h; không xong thì **dừng ở bước hiện mã QR** và nói rõ phần còn lại. Kiểm tra lại nhánh tự gán ô (E-68) |
| **2. Nhận kho và bàn giao** | Staff tìm đơn → xác minh CCCD → bàn giao → hợp đồng `active`, cấp PIN | Cần **đơn đã thanh toán** trong dữ liệu demo nếu không có giả lập thanh toán |
| **3. Quản lý ô đang thuê** | Khách xem hợp đồng, PIN, kê khai đồ gửi, hóa đơn; yêu cầu trả kho; Staff nghiệm thu; FM duyệt hoàn cọc | Cần hợp đồng **đang thuê** trong dữ liệu demo. Không demo chuyển kho (lỗi BR-07, #25) |

Flow 4 (BOM) và Flow 5 (FM): chỉ trình bày bằng design doc / PRD.

## 3. Vấn đề còn mở ảnh hưởng tới demo

| Mã | Vấn đề | Trạng thái |
|---|---|---|
| E-57 | Giao diện **GoBox** chưa vào `dev` (PR #9); `frontend/src` của PR #9 và `fe/src` của repo B khác nhau 33 file | Chưa có quyết định trong file này: bản FE demo (mục 7) |
| E-58 | Hai bản SRS | **Đã chốt:** `SRS.md` v1.2 làm nền (D11) |
| E-59 | Repo B chưa có project API và `.sln` (ngày 4 của BE 2) | Chưa kiểm tra lại |
| 2.1 | Chưa có sandbox SePay | **Đã chốt:** chỉ thanh toán tự động qua webhook SePay; demo bằng nút giả lập chỉ bật ở môi trường dev (D3, D4) |
| E-69 | Dữ liệu seed thiếu giá và dữ liệu nghiệp vụ | Cần dữ liệu cho Flow 2–3: đơn đã thanh toán, hợp đồng đang thuê |
| #26 | Vai trò BOM | **Đã chốt** là vai trò riêng (D2). Flow 4 không demo, nên **đề xuất làm sau demo**; nếu BE đã làm nhưng chưa merge thì không merge trước giờ đóng băng (rủi ro hỏng quyền Manager/Admin) |
| #35 | Kiểm tra hàng cấm chặn nhầm / bỏ lọt | Không chặn demo; làm sau |
| #36 | Khai loại hàng lúc đặt kho | Làm sau demo |

## 4. Phân việc (T2 07/12 và T3 08/12)

| Người | T2 07/12 | T3 08/12 (demo) |
|---|---|---|
| **BE 1** (DungShunNguyen, chủ repo B) | Duyệt tài liệu demo. Duyệt PR sửa lỗi chặn Flow 1–3. Viết **script SQL dữ liệu demo** cho Flow 2–3 (đơn đã thanh toán, hợp đồng đang thuê) nếu chưa có | Mở đầu: bài toán, SRS, phân công, quy trình |
| **BE 2** (HTnguyen91) | Trước 12h: merge xong sửa lỗi chặn Flow 1–3 và **nút giả lập thanh toán** nếu kịp, rồi đóng băng code. Chiều: dựng lại DB sạch, nạp dữ liệu demo trên máy demo | Lo máy demo, backend và DB. Xử lý sự cố |
| **FE 1, FE 2** (zaris0406, ngochan0120) | Trước 12h: sửa lỗi FE chặn Flow 1–3, đóng băng code. Chiều: tổng duyệt, **quay video dự phòng** Flow 1, 2, 3 | Thao tác demo trên giao diện |
| **Tester** (ThachTheStone) | Hoàn thiện bộ tài liệu demo (mục 5). Chạy smoke test Flow 1–3 sau khi đóng băng. Điều phối tổng duyệt có bấm giờ | Trình bày test, lỗi đã biết, các quyết định đã chốt và câu hỏi xin góp ý. Ghi lại góp ý của thầy |

## 5. Bộ tài liệu demo (Tester)

Định dạng Markdown. Khi có mẫu Word của giảng viên thì chuyển sang mẫu đó.

| Tài liệu | Nội dung |
|---|---|
| `docs/srs/brainstorm/2026-12-06-demo-prd-design.md` | Đã có. Quyết định D1–D16 và chi tiết Flow 1–5, bảng PRD tiếng Việt |
| `docs/demo/MVP_SCOPE.md` | 1 trang: vai trò, **Flow 1–3 chạy trên app**, Flow 4–5 đã thiết kế, phần chưa làm |
| `docs/demo/DEMO_SCRIPT.md` | Kịch bản Flow 1–3: tài khoản test (`@example.test`), dữ liệu, ai bấm gì, nói gì, thời lượng. Chạy hết happy path trước, exception sau |
| `docs/architecture/` | Sơ đồ C4 Context và Container, ERD (Mermaid) |
| `docs/qa/test-cases/` | Test case cho Flow 1–3, lấy từ `docs/qa/test-cases/SelfStorage_Test_Case_Detailed.xlsx` |
| `docs/demo/KNOWN_ISSUES_AND_QUESTIONS.md` | Lỗi đã biết; **những gì app đang khác với quyết định 06/12** (chọn ô, QR, BOM, PIN qua email, loại hàng); câu hỏi xin góp ý Q1–Q6 trong design doc |

## 6. Nguyên tắc cho cả nhóm tới buổi demo

1. **Chỉ sửa lỗi chặn Flow 1–3**, không thêm tính năng. Ngoại lệ duy nhất: nút giả lập thanh toán (chỉ bật ở dev), nếu xong trước 12h. Mỗi bản sửa đi qua PR vào `dev`, CI xanh, có người duyệt.
2. **Đóng băng code 12h trưa T2 07/12.** Sau giờ đó không merge gì nữa. Mọi người demo từ cùng một bản `dev`.
3. Lỗi chưa sửa kịp thì đưa vào danh sách "lỗi đã biết". Nói trước với thầy tốt hơn là để lỗi lộ ra giữa buổi demo.
4. Phát hiện lỗi thì mở GitHub Issue (WORKFLOW mục 4.4).
5. Push lên repo B đúng bảng phân công trong `WORKFLOW.md` mục 5, commit message giống hệt bảng (xem E-56). FE cần thống nhất lại phần đang lệch bảng (E-57).
6. **Phương án dự phòng:** nếu app lỗi lúc demo thì chiếu video đã quay ở T2.
7. Tối T2: không sửa gì nữa.

## 7. Kết quả chốt

| Việc | Quyết định | Người chốt | Ngày |
|---|---|---|---|
| Bản FE demo | _chưa ghi_ | | |
| Bản SRS chính | `SRS.md` v1.2 làm nền, viết lại Markdown rồi chuyển Word | Tester | 06/12 |
| Luồng demo | **Flow 1, 2, 3** trên app; Flow 4, 5 bằng tài liệu | Tester | 07/12 |
| Thanh toán | SePay webhook tự động; demo bằng nút giả lập (dev) nếu kịp, không thì dừng ở mã QR | Tester | 06/12 |
| Máy demo, người trình bày | _chưa ghi_ | | |

Bản 05/12 dự định chọn 4–5 luồng demo và chốt trong buổi họp T7; phần đó được thay bằng bảng trên.

## 8. Sau buổi demo (từ 09/12)

- Ghi góp ý của thầy vào `docs/reports/2026-12-08-feedback-demo.md`, rồi chuyển thành GitHub Issue và cập nhật `ROADMAP.md`.
- Viết PRD `docs/PRD.md` cho Flow 1–5 từ design doc 06/12; sau đó viết lại SRS từng bước (`problem-based-srs`), có truy vết yêu cầu.
- Làm các quyết định 06/12, mỗi việc một issue:
  - tách vai trò BOM (#26) và chính sách thuê (#27);
  - khách chỉ chọn loại kho, hệ thống gán ô, FM đổi được ô;
  - email xác nhận có thông tin ô và PIN, PIN chỉ có hiệu lực sau bàn giao (BR-RSV-04 mới);
  - bỏ QR nhận kho và QR cổng; Staff thấy danh sách khách được giao;
  - khai loại hàng lúc đặt kho (#36), sửa kiểm tra hàng cấm (#35);
  - nút giả lập thanh toán nếu chưa làm.
- Viết Flow 6–7 cho PRD dựa trên code đang chạy.
- Bổ sung ADR (vì sao chọn PostgreSQL, Render + Vercel + Supabase).
- Dọn tài liệu: thống nhất mã lỗi trong `ERROR_STATUS.md`, cập nhật phần đầu `ROADMAP.md` đang lỗi thời.
- Khi quay lại code: dựng bộ test E2E Playwright.
