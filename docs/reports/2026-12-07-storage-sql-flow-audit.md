# Đối chiếu SQL kho và hai luồng GoBox — 07/12/2026

## Phạm vi và bằng chứng
Kiểm tra chỉ đọc SQL Server localhost, database SelfStoragePRN222 bằng Windows authentication; đối chiếu API local :51283 và source GoBox_Release_Thach_20261207. Không đọc secret, không seed/reset/sửa DB, không sửa luồng trong lượt audit này. Số ô trống là ảnh chụp thời điểm kiểm tra, không cam kết giữ chỗ.

## Danh mục SQL
2 cơ sở active: 1 HCM-TD (Thủ Đức), 2 HN-CG (Cầu Giấy).
8 unit_types active, 6 storage_units, 5 facility_rates, 3 price_ranges.

| ID | Code | Diện tích / thể tích | Ô tại Thủ Đức | Ô tại Cầu Giấy | Giá Thủ Đức / Cầu Giấy (đ/tháng) |
|---|---|---|---:|---:|---|
| 6 | MINI-DRY | 1 m² / 1,2 m³ | 0 | 0 | Chưa có / Chưa có |
| 1 | S-DRY | 3 m² / 7,5 m³ | 2 | 1 | 900.000 / 850.000 |
| 7 | S-SEAFOOD | 3 m² / 7,5 m³ | 0 | 0 | Chưa có / Chưa có |
| 2 | M-DRY | 6 m² / 15 m³ | 1 | 1 | 1.500.000 / 1.400.000 |
| 3 | M-SEAFOOD | 6 m² / 15 m³ | 1 | 0 | 2.100.000 / Chưa có |
| 8 | M-WARM | 6 m² / 15 m³ | 0 | 0 | Chưa có / Chưa có |
| 4 | L-WARM | 10 m² / 28 m³ | 0 | 0 | Chưa có / Chưa có |
| 5 | XL-CLIMATE | 16 m² / 48 m³ | 0 | 0 | Chưa có / Chưa có |

Tất cả 5 dòng giá valid_from=2026-01-01, valid_to=NULL; cọc bằng một tháng, booking_fee=50.000 trừ M-SEAFOOD=75.000. Price ranges chỉ có S-DRY 700.000–1.300.000, M-DRY 1.200.000–2.200.000, M-SEAFOOD 1.700.000–3.000.000.

## Ô kho thực tế
- Thủ Đức: A-101 S-DRY occupied; A-102 S-DRY available; A-105 M-DRY available; A-108 M-SEAFOOD available.
- Cầu Giấy: HN-101 S-DRY reserved, có allocation active thuộc reservation confirmed; HN-105 M-DRY available.
- API available trả 3 ô Thủ Đức và 1 ô Cầu Giấy, khớp dữ liệu kiểm tra. HN-101 không phải hold hết hạn tự mở vì đơn đã confirmed.
- A-101 có custom_monthly_rate=300, khác giá loại S=900.000; hiện occupied nên chưa ảnh hưởng danh sách ô trống. Không tự sửa vì chưa xác định mục đích dữ liệu.

## Các chỗ lệch giữa hai luồng
1. frontend/src/data/bookingOptions.js có 5 mẫu cố định MINI-DRY/S-DRY/M-DRY/L-WARM/XL-CLIMATE. CustomerStorageBooking dựng sizes theo mẫu này và capacity>0, không lọc theo cơ sở/giá/ô trống. Bỏ sót S-SEAFOOD/M-SEAFOOD/M-WARM khi đi trực tiếp; cho chọn MINI/L/XL dù không có ô và giá.
2. frontend/src/data/storageCatalog.js tạo tích Descartes mọi facility × mọi unit_type rồi ghép ô trống. StorageCatalog và StorageTypeDetail gọi count=0 là Hết chỗ, không phân biệt chưa triển khai/không có ô/chưa có giá. groupCatalogOffers cộng facilities nên nhãn 2 cơ sở có thể bao gồm nơi không có ô loại đó (M-SEAFOOD chỉ có ở Thủ Đức).
3. useStorageCatalog bắt lỗi từng API available bằng catch(()=>[]); lỗi tải bị hiểu thành hết chỗ.
4. Khi đi từ catalog vào booking, chosen.type giữ đúng mã loại được chọn, nhưng tên size vẫn lấy mẫu 5 loại theo code/diện tích gần nhất. Cần giữ tên và đặc tính chính xác, nhất là M khô/M lạnh/M ấm.
5. CustomerCatalogService ưu tiên custom_monthly_rate theo ô; PricingEngine và reservation snapshot dùng facility_rates theo loại. Chưa thống nhất quy tắc giá riêng từng ô. Không nên hiển thị một giá rồi quote giá khác.
6. Catalog dùng giá hiệu lực hôm nay và trạng thái khả dụng hiện tại; quote dùng ngày thuê. Chênh lệch theo thời điểm phải được diễn giải và kiểm tra lại, không thể đồng nhất bằng copy số tiền.
7. CustomerStorageBooking shownVolume ưu tiên thể tích khách nhập trước capacity. Ví dụ nhập 1 m³, chọn XL thì summary vẫn có thể hiển thị 1 m³; đây là nhu cầu đồ gửi, không phải dung tích ô kho. Cần tách hai nhãn.

## Hướng xử lý đề xuất
- Chọn mô hình hiện tại: giá theo cơ sở × loại kho × thời gian hiệu lực làm nguồn chuẩn của quote/đơn. Nếu muốn giá riêng từng ô phải mở rộng quote với storageUnitId và áp dụng nhất quán, không trộn hai quy tắc.
- Một nguồn offer chung cho catalog và booking, có facilityId, unitTypeId, tên/đặc tính, dimensions/capacity, tổng ô, số ô khả dụng, trạng thái giá, lý do không đặt được. Không suy ra cơ sở có cung cấp chỉ từ danh mục loại kho chung.
- Giữ giao diện 5 nhóm kích thước nếu muốn, nhưng nhóm S/M phải cho chọn đúng biến thể. Ẩn/khóa lựa chọn chưa triển khai, thiếu giá hoặc hết chỗ với nhãn đúng.
- Bước 3 kiểm tra quote theo ngày/thời hạn; bước 4 hiển thị giá BE; tạo đơn kiểm tra lại chỗ và giá theo chính sách xác nhận thay đổi.
- Muốn demo đủ 8 loại ở cả 2 cơ sở: cần bổ sung price_ranges, facility_rates và storage_units. Repo có Demo_Catalog_Seed.sql cho mục đích này; chưa chạy. Chỉ thêm giá không đủ vì hiện nhiều loại có 0 ô.
- Chưa commit/push hoặc gửi thông báo GitHub; báo cáo local để thống nhất phạm vi sửa.
