# Kế hoạch tới buổi demo thứ 3, 08/12/2026

Lập ngày: thứ 7, 05/12/2026. Còn 3 ngày làm việc: **T7 05/12, CN 06/12, T2 07/12**.

## 1. Mục tiêu buổi demo

Buổi demo là **MVP**. Thầy xem 3 phần rồi góp ý để nhóm về làm tiếp:

1. **Chạy app thật** trên **máy local** (không dùng staging Render/Vercel vì staging chưa xong).
2. **Tài liệu SRS và thiết kế.**
3. **Tiến độ và quy trình** làm việc của nhóm.

Hệ quả:

- Mục tiêu là **app chạy ổn và bộ tài liệu demo gọn, trung thực**. Không viết lại toàn bộ tài liệu trước thứ 3.
- Viết lại SRS đầy đủ để **sau demo**, vì góp ý của thầy sẽ thay đổi yêu cầu.
- Trong 3 ngày này **BE và FE chỉ sửa lỗi chặn demo, không thêm tính năng.**

## 2. Vấn đề phải xử lý ngay

So sánh repo A với repo B ngày 05/12 cho thấy hai bên lệch nhau. Chi tiết ở [ERROR_STATUS.md](../ERROR_STATUS.md):

| Mã | Mức | Vấn đề | Ảnh hưởng |
|---|---|---|---|
| E-57 | Cao | Giao diện **GoBox** chưa vào `dev`: trên repo A chỉ nằm ở **PR #9** (CI xanh, chờ review, còn lỗi E-42 → E-45); trên repo B đã ở `fe/` của `main`, push ngoài bảng phân công ngày 1–4. `frontend/src` của PR #9 và `fe/src` của repo B khác nhau 33 file. Chưa biết GoBox gọi API thật hay dùng dữ liệu tĩnh | Chưa biết demo bản FE nào. Ảnh hưởng phần "tiến độ và quy trình" |
| E-58 | Cao | Có hai bản SRS: `docs/SRS.md` v1.2 (repo A) và `SRS_Self_Storage_System.docx` v3.0 (repo B) | Chưa biết nộp hoặc trình bày bản nào |
| E-59 | Trung bình | Repo B chưa có project API `be/backend/SelfStorageSystem/` và file `SelfStorageSystem.sln` (phần ngày 4 của BE 2) | Chưa build hoặc chạy được backend từ repo B |

Các lỗi đã biết khác ảnh hưởng tới demo:

- **2.1:** chưa có sandbox thanh toán SePay/VietQR, nên không demo trọn được luồng thanh toán.
- **Thiếu dữ liệu seed** cho hợp đồng đang thuê, quá hạn, sắp hết hạn. Nếu không tạo, màn hình Staff và Manager sẽ trống.
- **1.1, 1.2:** thiếu vai trò Business Operations Manager và màn hình quản lý chính sách thuê. Đưa vào danh sách câu hỏi xin góp ý.

## 3. Họp nhóm hôm nay (T7 05/12), khoảng 30 phút

Cần chốt 5 việc:

- [ ] **Demo bản FE nào:** GoBox (PR #9 / repo B) hay frontend hiện có trên `dev`. Tiêu chí: bản nào gọi API thật và chạy được trọn luồng. FE báo kết quả kiểm tra GoBox trong cuộc họp.
- [ ] **Bản SRS chính:** `.docx` v3.0 hay `SRS.md` v1.2. Nếu thầy chấm bằng file Word thì nhiều khả năng bản `.docx` là bản chính. Bản còn lại ghi rõ là bản cũ, hoặc gộp vào bản chính.
- [ ] **4–5 luồng demo.** Chỉ chọn luồng chạy được hoặc sửa kịp trước CN.
- [ ] **Thanh toán:** (a) demo tới bước hiện mã QR rồi nói rõ phần còn lại (khuyến nghị, an toàn); hoặc (b) BE 2 làm script giả lập webhook chỉ cho môi trường dev, chỉ khi chắc chắn xong trong CN.
- [ ] **Máy chạy demo và người trình bày.**

Kết quả họp ghi vào mục 7 của file này.

## 4. Phân việc

| Người | T7 05/12 | CN 06/12 | T2 07/12 | T3 08/12 (demo) |
|---|---|---|---|---|
| **BE 1** (DungShunNguyen, chủ repo B) | Chủ trì họp. Cùng Thạch so `.docx` v3.0 với `SRS.md` để chốt bản SRS chính (E-58) | Cập nhật SRS bản chính theo phạm vi MVP. Viết **script SQL dữ liệu demo** (hợp đồng đang thuê, quá hạn, sắp hết hạn) | Duyệt tài liệu demo. Duyệt PR sửa lỗi | Mở đầu: bài toán, SRS, phân công, quy trình |
| **BE 2** (nguyeht-se) | **Push phần ngày 4 lên repo B** (project API và `.sln`, E-59). Dựng backend chạy được trên **máy demo** bằng `scripts/setup-local.ps1` | Sửa lỗi BE chặn demo theo danh sách của Thạch, mỗi lỗi một nhánh `fix/*` có PR vào `dev`. Nếu chọn hướng (b) thì làm script giả lập webhook | Trước 12h: merge xong và đóng băng code. Chiều: dựng lại DB sạch và nạp dữ liệu demo trên máy demo | Lo máy demo, backend và DB. Xử lý sự cố |
| **FE** (zaris0406, Nguyen Ngoc Han) | **Kiểm tra GoBox (nhánh PR #9) có gọi API thật không**, chạy thử với backend repo A, báo trong cuộc họp (E-57) | Sửa lỗi FE chặn demo. Nếu chọn GoBox: sửa E-42 → E-45 trên PR #9, đồng bộ 33 file đang khác với `fe/` repo B, nhờ duyệt và **merge PR #9 vào `dev` trước 12h T2** | Trước 12h: đóng băng code. Chiều: tổng duyệt, **quay video dự phòng** từng luồng demo | Thao tác demo trên giao diện |
| **Tester** (Thạch) | Dựng app trên local từ nhánh `dev`, smoke test các luồng chính theo vai trò, gửi **danh sách lỗi chặn demo** trước tối nay (ghi vào `ERROR_STATUS`) | Viết bộ tài liệu demo (mục 5) | Chạy lại smoke test sau khi đóng băng. Điều phối tổng duyệt có bấm giờ | Trình bày test, lỗi đã biết và câu hỏi xin góp ý. Ghi lại góp ý của thầy |

Hai người FE tự chia nhau: một người lo luồng **Customer**, một người lo màn hình **Staff, Manager, Admin**.

Smoke test của Thạch (T7) phủ các luồng:

- **Customer:** đăng ký/đăng nhập, xem kho, đặt chỗ, thuê.
- **Staff:** check-in.
- **Manager:** dashboard, giá.
- **Admin:** quản lý người dùng.

## 5. Bộ tài liệu demo (Thạch, CN 06/12)

Định dạng Markdown. Khi có mẫu Word của giảng viên thì chuyển sang mẫu đó.

| Tài liệu | Nội dung |
|---|---|
| `docs/demo/MVP_SCOPE.md` | 1 trang: vai trò, luồng đã làm, luồng chưa làm, lấy từ bản SRS chính |
| `docs/architecture/` | Sơ đồ C4 Context và Container, ERD (Mermaid) lấy từ `docs/upstream/DB_SCHEMA.md` |
| `docs/demo/DEMO_SCRIPT.md` | Kịch bản từng bước: tài khoản test (`@example.test`), dữ liệu, ai bấm gì, nói gì, thời lượng |
| `docs/qa/test-cases/` | Test case cho các luồng demo, lấy từ `SelfStorage_Test_Case_Detailed.xlsx` |
| `docs/demo/KNOWN_ISSUES_AND_QUESTIONS.md` | Lỗi đã biết, và câu hỏi xin góp ý (vai trò BOM 1.1, chính sách thuê 1.2, thanh toán 2.1) |

## 6. Nguyên tắc cho cả nhóm trong 3 ngày

1. **Chỉ sửa lỗi chặn demo**, không thêm tính năng. Mỗi bản sửa đi qua PR vào `dev`, CI xanh, có người duyệt.
2. **Đóng băng code 12h trưa T2 07/12.** Sau giờ đó không merge gì nữa. Mọi người demo từ cùng một bản `dev`.
3. Lỗi chưa sửa kịp thì đưa vào danh sách "lỗi đã biết". Nói trước với thầy tốt hơn là để lỗi lộ ra giữa buổi demo.
4. Phát hiện lỗi thì ghi vào [ERROR_STATUS.md](../ERROR_STATUS.md).
5. Push lên repo B đúng bảng phân công trong `WORKFLOW.md` mục 5, commit message giống hệt bảng (xem E-56). FE cần thống nhất lại phần đang lệch bảng (E-57).
6. **Phương án dự phòng:** nếu app lỗi lúc demo thì chiếu video đã quay ở T2.
7. Tối T2: không sửa gì nữa.

## 7. Kết quả họp T7 05/12

_Điền sau cuộc họp._

| Việc | Quyết định | Người chốt |
|---|---|---|
| Bản FE demo | | |
| Bản SRS chính | | |
| Luồng demo | | |
| Thanh toán | | |
| Máy demo, người trình bày | | |

## 8. Sau buổi demo (từ 09/12)

- Ghi góp ý của thầy vào `docs/reports/2026-12-08-feedback-demo.md`, rồi chuyển thành mục trong `ERROR_STATUS.md` và `ROADMAP.md`.
- Viết lại SRS từng bước (bối cảnh → vấn đề → nhu cầu → tầm nhìn → yêu cầu chức năng), có truy vết yêu cầu.
- Bổ sung ADR (vì sao chọn PostgreSQL, Render + Vercel + Supabase).
- Dọn tài liệu: thống nhất mã lỗi trong `ERROR_STATUS.md`, cập nhật phần đầu `ROADMAP.md` đang lỗi thời.
- Khi quay lại code: dựng bộ test E2E Playwright.
