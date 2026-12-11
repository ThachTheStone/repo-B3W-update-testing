# Quy ước cơ sở và ô kho

Áp dụng cho danh mục local từ 10/12/2026.

| Cơ sở | Mã nội bộ giữ nguyên | Địa chỉ |
| --- | --- | --- |
| Gobox 1 | HCM-TD | 01 Võ Văn Ngân, Thủ Đức |
| Gobox 2 | HN-CG | 10 Trần Thái Tông, Cầu Giấy |

Tên ô không có khoảng trắng: `Gobox{cơ sở}-[COLD-]{nhóm}{số}`.
A = nhỏ, B = vừa, C = lớn. Số 1 và 2 phân biệt hai ô cùng loại.

| Loại nội bộ | Gobox 1 | Gobox 2 |
| --- | --- | --- |
| STD-S | Gobox1-A1, Gobox1-A2 | Gobox2-A1, Gobox2-A2 |
| STD-M | Gobox1-B1, Gobox1-B2 | Gobox2-B1, Gobox2-B2 |
| STD-L | Gobox1-C1, Gobox1-C2 | Gobox2-C1, Gobox2-C2 |
| FRZ-S | Gobox1-COLD-A1, Gobox1-COLD-A2 | Gobox2-COLD-A1, Gobox2-COLD-A2 |
| FRZ-M | Gobox1-COLD-B1, Gobox1-COLD-B2 | Gobox2-COLD-B1, Gobox2-COLD-B2 |
| FRZ-L | Gobox1-COLD-C1, Gobox1-COLD-C2 | Gobox2-COLD-C1, Gobox2-COLD-C2 |

Danh mục có 24 ô, 12 ô mỗi cơ sở. Mã loại STD/FRZ và khóa chính không đổi:
đó là định danh nghiệp vụ, không phải tên ô hiển thị cho khách.

## Cập nhật database local

1. Sao lưu SQL Server bằng COPY_ONLY, CHECKSUM và kiểm tra RESTORE VERIFYONLY.
2. Database phải có Migration_Storage_Model_V2.sql và Local_Storage_Model_V2_Seed.sql.
3. Chạy database/Local_Gobox_Catalog_Normalize.sql. Script kiểm tra đủ 24 ô,
   đổi tên trên ID hiện có, sửa ô lạnh lớn bị gán sang loại cũ, chạy lại không nhân đôi ô.
4. Đối chiếu số bản ghi và checksum hợp đồng, đặt chỗ, phân bổ trước/sau.

Script xóa ô legacy không có liên kết nghiệp vụ, cùng vị trí bản đồ và lịch sử trạng thái
của riêng các ô đó. Ô legacy có lịch sử nghiệp vụ được ẩn khỏi danh mục thuê và đổi mã
`Gobox{cơ sở}-ARCHIVE{id}`. Không xóa hợp đồng, đặt chỗ, thanh toán, PIN hoặc phân bổ.
Lần chuyển local này xóa 5 ô cũ, giữ Gobox2-ARCHIVE5 do có 3 phân bổ đã kết thúc.

CleanInstall là baseline lịch sử, không chạy lại trên database đang dùng.
Sau khi cài mới cần chạy các migration và bước chuẩn hóa trên; không chạy Demo_Catalog_Seed.sql
để bù ô cho danh mục mới. Local_Storage_Model_V2_Seed.sql nhận diện cả mã V2 cũ và Gobox mới.

## Giao diện Customer

Trang Kho của tôi chỉ giữ tiêu đề ngắn và bộ lọc; bỏ tên cơ sở ở đầu trang,
mô tả liệt kê chức năng, tiêu đề Hợp đồng đang thuê và tên cơ sở lặp trong bộ chọn ô.
Địa chỉ/cơ sở vẫn nằm trong thông tin chi tiết. Các thao tác PIN, gia hạn, chuyển kho,
trả kho và hợp đồng giữ nguyên.

Hướng thiết kế tiếp theo cho PIN: bộ chọn ô gọn ở đầu, thẻ mở kho/PIN là nội dung chính;
thông số và hợp đồng mở trong mục chi tiết, thay vì chiếm diện tích trước PIN.
