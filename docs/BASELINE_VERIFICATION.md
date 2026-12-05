# Kết quả chuẩn bị bản test — 01/12/2026

> **Ảnh chụp tại thời điểm 01–02/12/2026, chỉ để tham khảo, không cập nhật tiếp.** Trạng thái lỗi hiện tại xem [ERROR_STATUS.md](ERROR_STATUS.md); thứ tự sửa nghiệp vụ xem [ROADMAP.md](ROADMAP.md).

- Backend: `dotnet build backend/SelfStorageSystem.sln --nologo` PASS, 0 lỗi; có 1 warning CS8602 tại `FacilityManagerService.Agreements.cs:211` từ source gốc.
- Frontend: `npm ci` và `npm run build` PASS. npm báo 5 lỗ hổng mức high trong dependency; chưa xử lý trong đợt đóng gói baseline. Kiểm tra lại ngày 02/12/2026 sau khi cập nhật `package-lock.json`: `npm audit` báo 0 lỗ hổng.
- Setup: đã chạy tạo config, kiểm tra chạy lặp giữ nguyên config; config thật và `.env.local` được Git ignore.
- Setup: đã xác nhận từ chối database tồn tại; đã cài mới thành công database demo riêng `SelfStoragePRN222_Fixes` bằng script.
- Đã rà danh sách file staged: không đưa node_modules, bin/obj, logs, config thật hoặc dữ liệu upload vào repository. Quét mẫu token phổ biến không có kết quả; đây không phải kiểm toán bảo mật đầy đủ.
- Chưa chạy lại kiểm thử giao diện/end-to-end hoặc toàn bộ unit tests trong đợt đóng gói. Build thành công không chứng minh các luồng nghiệp vụ đúng.
- Email, Google login và thanh toán thật chưa được cấu hình. Bảy hạng mục trong ROADMAP chưa được sửa.
