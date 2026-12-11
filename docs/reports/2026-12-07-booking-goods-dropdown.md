# Bộ chọn loại hàng — Issue #36

> Nhật ký theo từng lần sửa. Các chẩn đoán danh mục/giá cũ ở dưới đã được xử lý bằng mô hình V2; xem [bản bàn giao cuối](2026-12-07-goods-storage-handoff.md) và [kết quả kiểm thử cuối](2026-12-07-issues-35-36-verification.md).

- Gộp 8 loại hàng vào dropdown, tìm kiếm ở trên, danh sách checkbox cuộn phía dưới.
- Thu nhỏ thanh chọn, ô tìm kiếm và từng dòng; danh sách cao tối đa 164px.
- Sửa mất focus khi bấm tên: chỉ đóng khi bấm ra ngoài, Tab ra ngoài, Escape hoặc Xong. Bấm tên hoặc checkbox đều chọn được và giữ bảng mở.
- Giữ chọn nhiều loại, nhãn có nút bỏ chọn, bắt buộc ít nhất một loại; Khác yêu cầu mô tả.
- Kiểm tra: script check-booking-goods.cjs đạt VI/EN, click tên, tìm không dấu, chọn nhiều, Other, Escape, mobile 390px. FE build thành công; 37 unit tests đạt trước tinh chỉnh kích thước.
- Chưa commit/push. Kiểm tra UI dùng API fixture, không tạo đơn/thanh toán thật.

## Cuộn chuột trong dropdown
- Tách cuộn của bảng chọn khỏi Lenis của trang. Lăn trên ô tìm kiếm hoặc danh sách chỉ cuộn danh sách; chạm đầu/cuối không cuộn trang phía sau. Ctrl + wheel vẫn dành cho zoom trình duyệt.
- Playwright VI/EN đạt: wheel trên search, cuộn lên/xuống, chạm cả hai biên và xác nhận window.scrollY không đổi. Build FE đạt.

## Cảnh báo hàng cấm bước 3 và điều tra báo giá
- FE kiểm tra mô tả theo nguyên từ/cụm từ, chuẩn hóa chữ thường, Unicode, bỏ dấu và dấu phân cách; đồng bộ danh sách từ khóa hiện tại của BE. Lỗi hiển thị ngay khi nhập và khóa Xem báo giá. Giữ nội dung để khách sửa; không thay thế kiểm tra bắt buộc ở BE khi tạo đơn/kê khai hàng.
- Các ca Ma túy, Ma tuý, ma tuy, MA   TUY, ma-tuý, dấu Unicode tổ hợp bị chặn. Burgundy sofa, Drugstore, Drugstore display shelf hợp lệ.
- Kiểm tra FE: 38/38 unit tests; browser VI/EN xác nhận nút bị khóa và chưa gọi quote cho từ cấm, được mở với mô tả hợp lệ; build đạt.
- Báo giá local được kiểm tra qua API thật, không tạo đơn: ngày 17/12/2026, 1 tháng, cơ sở 1/2. MINI-DRY (6), L-WARM (4), XL-CLIMATE (5) đều trả 404 Reservation.NoPublishedRate. S-DRY (1) trả 900.000/850.000đ; M-DRY (2) trả 1.500.000/1.400.000đ.
- PricingEngine lọc facility_rates theo facilityId, unitTypeId và khoảng hiệu lực ngày thuê. Lỗi không liên quan mô tả hàng hóa; API quote không nhận mô tả.
- Seed CleanInstall chỉ tạo 5 dòng giá cho S/M và M-SEAFOOD, không có MINI/L/XL. Demo_Catalog_Seed.sql có bổ sung giá và kho demo cho mọi loại; chưa chạy script này trong lượt kiểm tra, chưa sửa DB.
- FE bước chọn kích thước lấy danh mục unit-types chung và chỉ kiểm tra capacity > 0; chưa đối chiếu cơ sở có giá/kho thực tế. Cần lọc khả năng đặt theo cơ sở và kiểm tra giá theo ngày thuê; không tự gán giá mẫu khi BE lỗi.
- Bộ lọc từ khóa chỉ kiểm tra nội dung khai báo, không xác minh hàng thực tế khi khách khai gian.
- BE: 46/46 tests thuộc BookingGoodsRulesTests, CustomerStoredItemServiceTests và DemoUatReservationFlowTests đạt; có cảnh báo CS8602 hiện hữu tại FacilityManagerService.Agreements.cs:211.
