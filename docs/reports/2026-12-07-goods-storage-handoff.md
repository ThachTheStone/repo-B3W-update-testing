# Bàn giao hàng hóa #35/#36 và mô hình kho V2

Ngày 07/12/2026. Bản tổng hợp cuối để review commit; các báo cáo cùng ngày khác là nhật ký từng giai đoạn. Gói này bao gồm SQL, BE, FE và test, không chỉ FE. Giữ nền customer portal/Flow 1–2 từ PR #9. Không tự merge vào dev/main.

## Thay đổi hành vi

- Khách chọn ít nhất một trong 8 loại hàng ở bước 3: furniture, electronics, documents, clothing, household, personal, commercial, other. Other bắt buộc mô tả; tối đa 1000 ký tự. Dropdown có tìm kiếm không dấu, chọn nhiều, click cả nhãn, cuộn riêng và dùng được trên mobile.
- FE cảnh báo hàng cấm ngay khi nhập; BE luôn kiểm tra lại khi tạo booking và thêm/sửa từng món sau check-in. Chuẩn hóa Unicode, bỏ dấu, chữ thường và so nguyên từ/cụm từ; không chặn nhầm Burgundy/Drugstore. Không coi bộ lọc là xác minh hàng thực tế.
- Loại hàng/mô tả được lưu cùng reservation; Customer chi tiết đơn, Staff lookup/quét QR và FM chi tiết hợp đồng đều đọc lại. Email xác nhận có dữ liệu và HTML encoding. Email hiện vẫn dùng mã loại hàng tiếng Anh.
- Sau check-in khách vẫn có luồng khai báo từng món riêng; không biến khai báo sơ bộ lúc đặt kho thành biên bản kiểm đếm.
- Staff chỉ xem đơn ở cơ sở được phân công: đơn HN-CG không xuất hiện cho Staff HCM-TD. Không thêm cơ chế gán riêng từng khách cho từng nhân viên.

## Mô hình kho và giá

| Size | Kích thước | Diện tích / thể tích | Thường mỗi tháng | Đông lạnh mỗi tháng |
|---|---|---|---|---|
| Nhỏ | 2 × 2 × 2,5 m | 4 m² / 10 m³ | 100.000đ | 200.000đ |
| Vừa | 4 × 5 × 3 m | 20 m² / 60 m³ | 1.000.000đ | 2.000.000đ |
| Lớn | 10 × 12 × 4 m | 120 m² / 480 m³ | 10.000.000đ | 20.000.000đ |

- Sáu mã STD-S/M/L, FRZ-S/M/L; bỏ lựa chọn phụ phí điều hòa. Cả catalog và booking đọc cùng API, không dùng giá mẫu khi lỗi.
- Giá seed local: cọc bằng một tháng thuê; phí đặt chỗ thường 50.000đ, đông lạnh 75.000đ. Tổng cuối vẫn do API pricing tính theo thời hạn/quy tắc áp dụng.
- Khách chọn cơ sở, loại bảo quản và size. BE tự phân bổ ô đủ điều kiện, giữ ô trong giao dịch khi tạo đơn; với loại V2 không cho client ép chọn ô cụ thể. Nếu tổng tiền khác expectedFirstPaymentAmount, trả conflict để khách xem lại.
- Giữ khung preview lớn, ô nhập thể tích gọn, ghi chú tím và tuyết khi chọn đông lạnh. Ghi chú không làm nhảy layout; hiệu ứng không chặn chuột và tắt theo reduced motion.
- Ô V2 trong seed là dữ liệu mô phỏng; chưa xác định nhiệt độ vận hành/tải trọng/pallet và không chứng minh cơ sở có thiết bị đông lạnh thật.

## SQL: cập nhật database có sẵn

Sao lưu trước, chạy bằng tài khoản quản trị DB vào đúng database đích, theo thứ tự:

1. `database/Migration_Booking_Goods_Declaration.sql`: thêm nullable goods_categories_json, goods_description vào core.reservations.
2. `database/Migration_Storage_Model_V2.sql`: thêm storage_mode, size_code, is_bookable; tạo sáu loại mới; ngừng bán mới các loại cũ được liệt kê trong script.
3. `database/Migration_Storage_Size_Code_Legacy.sql`: gán size_code cho 8 mã loại cũ theo bảng ánh xạ rõ ràng; không đổi diện tích, giá hoặc đơn.
4. **Chỉ môi trường local/demo**: `database/Local_Storage_Model_V2_Seed.sql` thêm giá và 24 ô mô phỏng tại HCM-TD/HN-CG (2 ô mỗi loại mỗi cơ sở). Script kiểm tra tên DB SelfStoragePRN222; không bỏ điều kiện để chạy vào production.
5. `database/Migration_Reservation_CheckIn_Assignment.sql` (issue #56): thêm `assigned_staff_id`, `assigned_at` vào core.reservations để FM giao việc nhận kho cho Staff. **Bắt buộc** với BE từ nhánh sửa #56/#57/#59 trở đi; thiếu cột này thì mọi truy vấn đơn đặt kho lỗi "Invalid column name". Đơn cũ để trống, Staff chỉ thấy và bàn giao được sau khi FM giao.
6. Khởi động lại BE rồi FE. Kiểm tra unit-types, danh mục theo cơ sở và báo giá trước khi tạo đơn.

Không chạy CleanInstall lên DB có đơn. Cài mới có thể dùng CleanInstall rồi ba migration và cấu hình giá/ô phù hợp. Production phải cấu hình ô thực và published facility_rates cho từng loại/cơ sở; chỉ thêm danh mục không tự có giá và tồn khả dụng.

Migration thêm cột/dữ liệu, không xóa hoặc đổi mã ô/hợp đồng/giá cũ. Đơn cũ không khai hàng vẫn đọc được (nullable); không ép khai lại. Không xóa sáu loại mới để rollback khi đã có đơn tham chiếu. Rollback cần đánh giá các đơn mới và dùng backup/migration bù phù hợp, không reset DB.

## Hợp đồng API

POST `/api/v1/reservations` thêm:

```json
{
  "goodsCategories": ["furniture", "other"],
  "goodsDescription": "Burgundy sofa and display shelf",
  "expectedFirstPaymentAmount": 2050000
}
```

Đây là các trường bổ sung vào request hiện có (facilityId, unitTypeId, startDate, durationMonths, idempotencyKey); ví dụ tổng tiền chỉ minh họa, caller phải lấy tổng từ quote hiện tại. expectedFirstPaymentAmount optional để tương thích caller cũ; goodsCategories bắt buộc cho đơn mới.

Lỗi khai báo: HTTP 422 với BookingGoods.Required / InvalidCategory / DescriptionRequired / DescriptionTooLong / ProhibitedContent. Dữ liệu goodsCategories, goodsDescription được trả trong chi tiết/list reservation, Staff lookup/QR và FM agreement detail. UnitType DTO thêm storageMode, sizeCode; availability có dữ liệu thể tích phục vụ chọn size.

## Kiểm thử và giới hạn

- Chạy lại trước commit: 61/61 BE liên quan (gồm kiểm tra #39) đạt (có HTTP TestServer + SQL Server thật + payment webhook + check-in + email capture); 40/40 FE unit tests, lint và build đạt, lint còn cảnh báo hiện hữu.
- Browser Việt/Anh đã đạt cho chọn hàng, tìm kiếm, cuộn, Other và cảnh báo. Chi tiết bằng chứng: [kiểm thử #35/#36](2026-12-07-issues-35-36-verification.md), [mô hình V2](2026-12-07-storage-model-v2.md).
- Không cài chứng chỉ và không gửi SMTP ra Internet. Email chỉ kiểm tra lời gọi/nội dung thu trong bộ nhớ; không kiểm tra khả năng gửi đến hộp thư thật.
- Full suite trước đó còn 7 lỗi baseline: xem báo cáo V2. Không gọi toàn dự án xanh chỉ từ nhóm test liên quan. LiveSql bị loại khỏi CI hiện tại; reviewer cần SQL Server để chạy nhóm này.
- Không tự đóng #35/#36 trước merge; PR ghi Fixes và comment liên kết. Chỉ đóng sau khi xác nhận PR đã vào dev. PR mới chứa nền PR #9 nên phải phối hợp thứ tự merge, tránh coi đây là patch độc lập chỉ hai issue.

## Bổ sung issue #39: một phân loại size xuyên BE/FE

Nguồn duy nhất là `core.unit_types.size_code` (small/medium/large). BE Staff lọc đúng trường này thay vì ngưỡng <=5, <=15 m²; StaffUnitGridDto trả sizeCode/storageMode. FE Home lấy sizeCode từ UnitTypeDto, bỏ UNIT_SIZING và bộ phân loại diện tích riêng. FE Staff hiển thị size/mode/diện tích từ DTO, không đoán size theo tên. Bộ lọc và bảng hướng dẫn Home lấy kích thước từ danh mục API, bỏ nhãn 3/6/10/16 m² viết cứng.

Migration legacy ánh xạ MINI-DRY/S-DRY/S-SEAFOOD → small; M-DRY/M-SEAFOOD/M-WARM → medium; L-WARM/XL-CLIMATE → large. Chỉ cập nhật size_code còn NULL; không ghi đè phân loại đã thiết lập. Loại tự tạo không có trong bảng giữ NULL và không được tự đoán: xuất hiện trong danh sách tất cả, giữ tên gốc trên Staff, cần quản trị phân loại rõ ràng. Không thay FK, mã ô, trạng thái đơn hay tiền của hợp đồng cũ.

Nhóm đã chốt 3 size, thay cho đề xuất 5 size ban đầu trong issue #39. Cột chuẩn tên `size_code`, API `sizeCode`; query Staff vẫn tên `sizeCategory` để tương thích URL hiện có. Kiểm thử SQL riêng áp dụng hai migration V2 + legacy, tạo sáu ô ở database tạm và kiểm tra bộ lọc Staff trả đúng nhóm/cả hai mode, đặc biệt medium 20 m². FE test xác nhận tên gây nhiễu không ảnh hưởng phân loại.

## Kiểm tra cuối theo phạm vi CI

Sau đồng bộ origin/dev (054a82e), `dotnet test --filter "Category!=Quarantine&Category!=LiveSql"` đạt **368/368**. Nhóm kiểm thử SQL/hàng hóa/size riêng đạt **61/61**, FE đạt **40/40**, lint không có error, build đạt. Kết quả này không bao gồm các bài đã gắn Quarantine và không xóa kết quả baseline lịch sử ở báo cáo trước.


## Bổ sung sau rà soát vai trò/SignalR

Xem [khôi phục 5 vai trò và SignalR](2026-12-07-five-roles-signalr-restoration.md): BOM đã tách khỏi FM, QR nhận lại sự kiện thanh toán. DB cũ cần migration tách BOM; kiểm thử mới 42 FE, 5 role API thật và 48 trường hợp portal. Phần khôi phục này không kết luận toàn bộ #26 đã xong.

## Bổ sung review #35 và tooling PR #9

[Bằng chứng tái hiện và sửa bộ lọc](2026-12-07-goods-keyword-regression.md): giữ dấu ở từ nhập nhằng, bắt số nhiều tiếng Anh; cập nhật script backend portable và template GitHub. Kết quả test cũ chưa đủ cho các ca phản biện; dùng báo cáo bổ sung này khi review #35.
