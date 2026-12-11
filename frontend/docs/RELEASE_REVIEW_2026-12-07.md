# GoBox — bản tích hợp sạch ngày 07/12/2026

## Phạm vi được chốt

- Giữ giao diện Hân, gồm bộ lọc và tìm kiếm ngoài thanh công cụ; không khôi phục filter popup cũ.
- FE dùng URL theo vai trò, guard Customer, alias giữ thông tin checkout, Home là trang khách và tự xóa phiên theo quyết định sản phẩm.
- Giữ booking thật: quote → reservation → checkout QR → BE xác nhận → Kho của tôi. Development dùng API giả lập của BE, production không tự xác nhận chuyển khoản.
- Tích hợp BE Flow 1–2 từ nhánh feat/flow-1-2-booking-payment-checkin (112c2d5): E-68 READPAST/transaction, DevPaymentsController và phân biệt vai trò; giữ dev hiện tại. Không chạy seed/migration.

## Sửa cuối sau review

| Mục | Kết quả |
|---|---|
| Mã khuyến mại bị từ chối | Giữ ô nhập khi quote lỗi, sửa/xóa mã và lấy báo giá mới mà không mất draft. |
| Giá nhiều tháng | Chi tiết thuê/VAT toàn kỳ cộng vào Tổng hợp đồng; Thanh toán lần đầu và nút thanh toán dùng firstPaymentAmount. Không cộng trộn hai khoản. |
| Điều hòa | Không cho bật dịch vụ bổ sung khi BE chưa hỗ trợ, có giải thích VI/EN. Không giả lập phụ phí thành tiền thật. Yêu cầu +200.000 đ/tháng chưa hoàn thành phía BE, không tuyên bố E-71 hoàn tất toàn bộ. |
| Footer Bảng giá | Về /storage, không về /home#sizes gây logout. |
| E-61 / E-63 / E-65 | Bỏ fallback giá mẫu; link danh mục bật sẵn available=true; gỡ session-status và dữ liệu tên tài khoản trong URL. |
| E-42 / E-43 / E-44 / E-62 | Điều hướng CTA, loading/error/retry Home, guard/URL theo vai trò, root/fallback dùng chung origin và tách host. |
| E-45 / E-46 / E-47 | Liên hệ GoBox/ảnh thiếu song ngữ; CI chạy npm test; Profile không dùng cơ sở giả. |
| E-36–E-38 | Giữ API config an toàn, retry SignalR, preload recovery và asset rewrite. |

E-70–E-74 từng được dùng trong báo cáo FE cũ không được coi là mã mới của danh mục chung: dev đã dùng E-70 cho việc đồng bộ main/dev. Các phát hiện mới trong đợt này được mô tả theo tên chức năng, không cấp lại mã lỗi.

## Phạm vi giữ lại / chưa hỗ trợ

- Giao tại kho + QR là luồng thanh toán được nối. Pickup, thẻ, COD, bổ sung điều hòa chưa hoàn chỉnh; không tạo đơn thành công giả.
- Cấu hình ngân hàng, email, Google OAuth thật và triển khai thật cần kiểm thử riêng.
- Docs ghi rõ kết quả local và kết quả CI remote là hai loại bằng chứng khác nhau. Các ghi chú cũ trong UPDATE là lịch sử; báo cáo này thay thế phần trạng thái trước khi xuất bản.

## PR #9 và issue #28

- Bản này chuẩn bị đồng bộ cùng FE giữa frontend/ của Thạch và fe/ của Dũng; không copy appsettings.json, .env thật, bin/obj, node_modules, dist, dữ liệu cá nhân hay WORKFLOW sang Dũng.
- PR #9 cần mô tả có Fixes #28, CI của head mới đạt, một người duyệt và merge vào dev. Không đóng issue chỉ vì đã push.
- E-67: phạm vi hiện là bản tích hợp demo đã được người dùng yêu cầu. Chia commit/ghi nhóm nguồn giúp kiểm tra nhưng không thay thế sự đồng ý của reviewer với PR lớn; vẫn cần reviewer chấp thuận phạm vi hoặc yêu cầu tách tiếp.
- Không push trực tiếp dev/main của Thạch, không force-push, không bypass review. Repo Dũng cập nhật main theo yêu cầu người dùng; chỉ source/demo workflow được chốt, không đưa tài liệu ngoài công việc.

## Kiểm thử

- Local runtime: 35/35 unit tests, build; browser VI/EN với fixture API cho quote loading/error/retry, sửa mã khuyến mại, khóa AC, link danh mục + bộ lọc + reload, Footer Pricing, bỏ session-status.
- Unit test mới kiểm tra tiền hợp đồng 3 tháng có mã giảm giá tách biệt lần thanh toán đầu.
- Hai checkout sạch: npm ci, 35/35 tests và build đạt; lint không lỗi, còn 238 cảnh báo có sẵn.
- BE checkout sạch: 340/340 tests đạt theo filter CI (loại Quarantine và LiveSql); còn cảnh báo CS8602 có sẵn.
- Browser trên FE checkout sạch: VI/EN quote, promo recovery, AC, catalog và footer đạt; không ghi DB.
- CI remote được ghi trong mô tả PR sau khi chạy; không coi local pass là CI pass.
