# Kiểm thử trước commit: issue #35 và #36

Ngày: 2026-12-07. Checkout: `GoBox_Release_Thach_20261207`, nhánh `codex/issue36-booking-goods`.

## Phạm vi và cách ly

- Không commit/push/close issue trong lần kiểm tra này.
- Người dùng từ chối hộp thoại cài chứng chỉ. Kiểm tra CurrentUser/Root: chứng chỉ localhost không tồn tại; đã dừng tiến trình SMTP thử nghiệm.
- Không gửi email ra Internet. Test thay `IEmailService` bằng bộ thu trong bộ nhớ; không khởi tạo kết nối SMTP. Chỉ xác minh lời gọi gửi và nội dung HTML, không khẳng định thư đến hộp thư thật.
- API đang chạy `http://localhost:51283`: đăng nhập và thử sáu yêu cầu booking hàng cấm, đều bị từ chối trước tạo đơn. Không sửa đơn cũ.
- Luồng đầy đủ dùng ASP.NET TestServer (HTTP/controller/auth/service thật) với SQL Server thật trong database tạm do fixture tạo và xóa. Đây không phải toàn bộ chuỗi chạy qua cổng 51283, cũng không phải mock repository hay EF InMemory. Customer hiện tại trên runtime chỉ có hợp đồng draft, nên không đổi trạng thái đơn đó để thử khai báo hàng sau check-in.

## #35 — hàng cấm

Đạt trong bài kiểm thử `BookingGoodsLiveSqlTests`:
- Sau đặt kho, thanh toán và check-in, POST items chấp nhận `Burgundy sofa`, `Drugstore display shelf`.
- POST items từ chối `Ma túy`, `Ma tuý`, `ma tuy`, `MA TUY`, Unicode dấu tách rời, trả HTTP 422.
- PUT items chặn `ma tuy` ở cả tên, mô tả và vị trí hàng. GET cuối chỉ có hai hàng hợp lệ, không lưu các lần thử bị chặn.
- HTTP tới API runtime: `Ma túy`, `Ma tuý`, `ma tuy`, `MA   TUY`, `ma-tuý`, Unicode dấu tách rời đều trả 422 / `BookingGoods.ProhibitedContent` khi tạo booking.
- Không kết luận bộ lọc từ khóa phát hiện được khách cố ý khai sai hàng; đây là kiểm tra nội dung khai báo, không thay kiểm tra hàng thực tế.

## #36 — truyền khai báo hàng xuyên suốt

Cùng một đơn trong database kiểm thử:
1. Thiếu loại hàng, loại không hợp lệ, Other bỏ trống và mô tả hàng cấm bị BE từ chối 422.
2. Tạo đơn với furniture + other và mô tả `Burgundy sofa & Drugstore display shelf <test>` thành công.
3. Customer GET chi tiết đơn trả đúng các loại và mô tả.
4. Webhook SePay mô phỏng nội bộ xác nhận đủ tiền (`confirmed_full`); không giao dịch ngân hàng thật.
5. Staff lookup đơn confirmed và verify QR đều trả đúng khai báo hàng.
6. Staff check-in tạo hợp đồng; FM GET chi tiết hợp đồng trả đúng khai báo.
7. Email được thu có loại hàng và mô tả, mã hóa `&`, `<`, `>` thành HTML entities.
8. Sau check-in vẫn khai báo từng món được; Customer khác truy cập đơn bị 403.

## Kiểm tra và kết quả

- BE: **60/60 đạt**: BookingGoodsLiveSqlTests, BookingGoodsRulesTests, CustomerStoredItemServiceTests, DemoUatReservationFlowTests, OperationsConsumerCompatibilityTests.
- Browser `node scripts/check-booking-goods.cjs`: tiếng Việt/Anh đạt; dropdown, search, chọn nhiều, scroll, Other, Escape, mobile, cảnh báo hàng cấm và chặn tiếp tục khi báo giá lỗi. Bài browser này dùng API fixture, không phải bằng chứng giao dịch thật.
- CustomerReservationDetail, StaffReservationLookup và ManagerAgreementDetailPage đều dùng GoodsSummary với dữ liệu API tương ứng. Lần này kiểm tra xuyên vai trò bằng API; chưa chạy một chuỗi click trình duyệt đầy đủ cho cả ba vai trò trên cùng đơn.
- `git diff --check`: đạt.

Lệnh chạy lại:

```powershell
dotnet test backend/SelfStorageSystem.Tests --filter "FullyQualifiedName~BookingGoodsLiveSqlTests|FullyQualifiedName~BookingGoodsRulesTests|FullyQualifiedName~CustomerStoredItemServiceTests|FullyQualifiedName~DemoUatReservationFlowTests|FullyQualifiedName~OperationsConsumerCompatibilityTests"
# Trong frontend:
node scripts/check-booking-goods.cjs
```

## Còn cần lưu ý trước commit / close

- Không phát hiện lỗi chức năng #35/#36 trong các ca đã chạy. Đủ bằng chứng API và SQL cho khai báo/kiểm tra/truyền dữ liệu, nhưng chưa phải chứng nhận SMTP hay browser end-to-end toàn vai trò.
- Staff lookup đang theo cơ sở được phân công. Nếu “khách được giao” nghĩa là gán riêng từng khách cho từng Staff, cần chốt nghiệp vụ; bài này không chứng minh cơ chế gán riêng đó.
- Email hiện dùng mã loại hàng như `furniture`, `other`; có thể đổi sang nhãn dễ đọc trước demo, không mất dữ liệu.
- Báo cáo storage-model-v2 đã ghi toàn suite BE 371 pass / 7 fail và tái hiện baseline ở HEAD. Lần này không chạy lại toàn suite, không coi 60 test liên quan đạt là toàn dự án xanh.
- Bài LiveSql không chạy trong CI hiện tại (workflow loại Category=LiveSql). Khi review cần chạy lệnh trên với SQL Server hoặc bổ sung job SQL riêng.
- Working tree còn gộp goods #35/#36 với storage model V2 và UI. Trước commit cần chọn phạm vi, đưa đủ migration/docs/test vào commit; không commit các log hay file SMTP tạm. Muốn close bằng PR cần mô tả bằng chứng và liên kết issue sau khi kiểm tra/merge ở nhánh đích.

Thay đổi trong lần kiểm tra: thêm bài kiểm thử tích hợp SQL trên và báo cáo này; không thay luồng nghiệp vụ.
