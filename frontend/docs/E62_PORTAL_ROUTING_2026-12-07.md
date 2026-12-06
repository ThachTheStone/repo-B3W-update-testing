# E-62 — kiểm chứng định tuyến site/app (2026-12-07)

## Kết quả và phạm vi
Đã kiểm chứng bản build production local ở 2 cấu hình, với Guest + Customer + Staff + Manager + Business Operations Manager + Admin. 48 trường hợp điều hướng, mỗi trường hợp chạy lại bằng reload (96 lượt tổng). Không 404 ở deep link và không lặp redirect trong các ca này. Phiên/auth/API dùng fixture nhằm kiểm chứng định tuyến độc lập BE; không tạo đơn hoặc sửa DB trong lượt E-62.

| Cấu hình | Site origin | App origin |
| --- | --- | --- |
| Chung origin | http://localhost:5188 | http://localhost:5188 |
| Tách hostname | http://localhost:5189 | http://app.localhost:5189 |

Hai bản được build với VITE_SITE_ORIGIN, VITE_APP_ORIGIN, VITE_API_URL riêng. Server kiểm thử phục vụ JS/CSS production và trả index.html cho URL trang, mô phỏng SPA fallback trong fe/vercel.json. Browser Edge thực sự đi qua hai origin ở cấu hình tách; không chỉ gọi hàm kiểm tra URL.

## Hành vi đã kiểm tra
- Chung origin: / và URL sai → Guest về /home; tài khoản đã đăng nhập về dashboard đúng role.
- Tách hostname: app / và URL sai → dashboard theo phiên app; Guest → site /home.
- Site / → Home công khai khi site không có phiên; không suy ra phiên đăng nhập của app từ storage của site.
- URL sai trên site được chuyển sang app để xử lý fallback theo phiên app; Guest cuối cùng về site Home, tài khoản có phiên app về dashboard.
- Mở trực tiếp dashboard từng role và reload vẫn đúng trang. Guest mở /customer/my-units → site Home mở popup login, giữ next=/customer/my-units; reload vẫn hiện popup.
- Kiểm 5 mã role, bao gồm business_operations_manager bằng fixture; không phụ thuộc tài khoản operations local đang trả Manager.

## Sửa trong lượt này
- RoleLanding từ đợt refactor trước đã thay điều kiện origin === portals.app bằng trạng thái phiên/vai trò; lượt này xác nhận hoạt động trong cả hai cấu hình.
- Sửa getPortalOrigins: HTTPS local không có cổng không còn bị thêm :80. Giữ cổng mặc định của URL; cổng explicit vẫn được giữ. Thêm regression test HTTP/HTTPS mặc định.
- Thêm test chung origin không phát sinh chuyển host cho /, URL sai, Home và deep link.
- 32/32 unit tests đạt; hai build production đạt; diff check đạt.

## Chạy lại
Từ thư mục fe, chạy:

```powershell
npm test
node scripts/check-e62-portals.cjs
```

Cần Node, dependencies FE (Playwright) và Microsoft Edge. Cổng 5188/5189 phải trống. Script tự build vào thư mục tạm gobox-e62-* rồi mở server và đóng browser/server khi xong. Không chỉnh .env, không dừng Vite 5174, không gọi API BE thật.

## Cấu hình triển khai
- Chung origin: VITE_SITE_ORIGIN và VITE_APP_ORIGIN cùng origin thật.
- Tách domain: đặt đúng hai origin; cả hai host phải phục vụ cùng bản FE và có SPA fallback. VITE_API_URL trỏ BE thật, không dùng các địa chỉ fixture ở trên.
- Biến VITE_* được áp dụng lúc build; đổi giá trị phải build/deploy lại.
- Giữ rewrite trong fe/vercel.json cho Vercel, hoặc cấu hình tương đương trên hosting khác.

## Trạng thái chốt
E-62 đã xử lý và kiểm chứng ở source + cấu hình build/deploy mô phỏng local. Chưa xác minh DNS/TLS, cấu hình nhà cung cấp hosting thực tế, Google OAuth hay phiên đăng nhập xuyên domain trên production. Không tuyên bố đã deploy hoặc đóng issue GitHub. Các giới hạn production là kiểm tra sau deploy, không phải lỗi định tuyến còn tái hiện trong ma trận E-62 trên.
