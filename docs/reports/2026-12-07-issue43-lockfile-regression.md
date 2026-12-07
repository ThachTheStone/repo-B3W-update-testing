# Issue #43 — Khôi phục lockfile FE đã vá

Ngày 07/12/2026. Issue: https://github.com/ThachTheStone/repo-B3W-update-testing/issues/43

## Nguyên nhân và thay đổi

PR #42 (acad72b) đưa các phiên bản dependency đã vá trên dev@054a82e về bản cũ, gây hồi quy 6 cảnh báo high. Đây không chỉ là cảnh báo tồn đọng như cách mô tả trong báo cáo local-resume trước đó.

Nhánh local: codex/issue43-fe-lockfile-regression, từ dev@acad72b. Khôi phục frontend/package-lock.json từ 054a82e rồi npm install theo package.json hiện tại để giữ dependency react-day-picker mới. Không đổi package.json, không dùng audit fix --force, không nâng major hay sửa UI/nghiệp vụ.

| Dependency | Trước sửa | Sau sửa |
| --- | --- | --- |
| vite | 8.3.0 | 8.4.0 |
| react-router / react-router-dom | 7.18.4 | 7.18.7 |
| follow-redirects | 1.16.0 | 1.16.3 |
| ws | 7.5.13 | 7.5.14 |
| source-map-js | 1.2.1 | 1.3.0 |
| react-day-picker | 9.14.0 | 9.14.0 |

Các dependency bắc cầu tương ứng được khôi phục cùng lockfile đã vá (gồm Rolldown/PostCSS).

## Kiểm chứng

- npm install: 0 vulnerabilities.
- npm ci cài sạch thành công; npm audit --json: info/low/moderate/high/critical/total đều 0 tại thời điểm chạy.
- npm test: 42/42 đạt.
- npm run lint: exit 0, còn warnings hiện hữu.
- npm run build: đạt với Vite 8.4.0.
- git diff --check: đạt.
- FE local :5174 đã restart với Vite 8.4.0. API :51283 giữ runtime đã kiểm tra ở lượt trước.

## Phạm vi bàn giao

Bản vá được chuẩn bị cho PR vào dev, liên kết Fixes #43. Người dùng đã yêu cầu commit/push, mở PR và đóng issue sau khi có liên kết PR; việc đóng issue không có nghĩa PR đã merge. Bản Dũng chưa được đồng bộ bản vá này; không coi PR Dũng #1 đã hết cảnh báo. Không chạy lại BE suite vì chỉ thay lockfile FE; không gửi email Internet, không tạo đơn hoặc thanh toán thật.

Giữ nguyên báo cáo local-resume đang untracked từ lượt trước. Kết quả audit là ảnh chụp theo advisory tại thời điểm kiểm tra, không bảo đảm mọi lỗ hổng đều đã được biết.

Browser smoke check-five-roles-realtime.cjs đạt: đăng nhập/SignalR/guard và API permission đủ 5 role; QR fixture bỏ qua sự kiện sai đơn, pending API không báo thành công, paid API mới hiện check-in QR. Login ghi audit local, không tạo đơn mới.

