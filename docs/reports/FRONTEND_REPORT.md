# Báo cáo cho team Frontend

> **Tài liệu snapshot** — chỉ đúng tại 03/12/2026, nhánh `dev` / `feat/postgres`, commit `cec1c70`.
> Không phản ánh trạng thái hiện tại. Trạng thái lỗi mới nhất: [docs/ERROR_STATUS.md](../ERROR_STATUS.md).

Cập nhật: 03/12/2026. Áp dụng cho nhánh `dev` (commit `cec1c70` trở đi).

Đọc trước khi làm việc tiếp: [WORKFLOW.md](../../WORKFLOW.md) mục "Nhớ nhanh" và mục 4. Lỗi mở của frontend nằm trong [ERROR_STATUS.md](../ERROR_STATUS.md), lọc theo cột **Phần** = `FE`.

## 1. Điều cần biết ngay

1. **Không còn push thẳng lên `dev` hay `main`.** Mỗi việc: pull `dev` → tạo nhánh `feature/…` hoặc `fix/…` → push → mở PR vào `dev` → chờ check `lint-build` xanh → 1 người duyệt → Squash and merge.
2. **CI frontend (`lint-build`)** chạy `npm ci`, `npm run lint`, `npm run build` trong `frontend/` khi PR có sửa thư mục đó. Chạy cả ba lệnh ở máy trước khi push để khỏi chờ CI báo đỏ.
3. **Gặp lỗi thì ghi vào [ERROR_STATUS.md](../ERROR_STATUS.md)**, kể cả lỗi bên backend mà bạn thấy từ giao diện.
4. **Backend sắp chuyển sang PostgreSQL** (PR #1, nhánh `feat/postgres`). API không đổi, nhưng tài khoản demo sẽ đổi sang `*@selfstorage.local` sau khi PR #1 được merge (xem `docs/TESTING.md`).

## 2. Những gì đã thay đổi trong `frontend/`

| PR | Thay đổi | Ảnh hưởng tới bạn |
|---|---|---|
| #3 | `src/config/appConfig.js`: bỏ URL backend production dự phòng. Không có `VITE_API_URL` thì app gọi `http://localhost:51283/api` | Chạy local không cần làm gì thêm. Không được viết cứng URL backend ở bất kỳ file nào; luôn lấy từ `appConfig` |
| #3 | `vite.config.js`: build trên Vercel **báo lỗi** nếu `VITE_API_URL` trống hoặc không có dạng `https://<host>/api` | Chỉ ảnh hưởng build trên Vercel; build local và CI không bị kiểm tra |
| #5 | `src/services/signalrService.js`: nếu lần kết nối đầu thất bại (ví dụ backend Render đang ngủ), tự thử lại sau 2s, 5s, 10s, 30s. Có `onConnectionChange` để giao diện biết đang mất kết nối | `SignalRContext.jsx` đã dùng sẵn. Màn hình nào cần hiện trạng thái kết nối thì lấy từ context, không tự tạo kết nối mới |
| #5 | `src/main.jsx`: khi file JS cũ bị xóa sau một lần deploy mới (`vite:preloadError`), trang tự tải lại một lần (chặn lặp trong 10 giây) | Không cần làm gì |
| #5 | `vercel.json`: rewrite về `index.html` trừ thư mục `/assets/` | File JS/CSS không tồn tại sẽ trả 404 thật, không trả về HTML nữa |
| #5 | `src/pages/AuthScene.jsx`: sửa callback đăng nhập Google bị giữ hàm cũ; dòng gợi ý origin `localhost` chỉ hiện khi chạy dev | — |
| #5 | `src/api/staffSupportService.js`, `src/api/managerUserService.js`: bỏ các URL dự phòng không dùng tới | — |

## 3. Chạy local

```powershell
cd frontend
npm ci
npm run dev        # cổng mặc định 5174 (vite.config.js)
npm run lint
npm run build
```

- Đăng nhập Google chỉ chạy trên origin đã khai báo với Google (`http://localhost:5173`). Muốn test Google thì chạy `npm run dev -- --port 5173`.
- Backend local mặc định ở `http://localhost:51283`. Muốn trỏ chỗ khác thì tạo `frontend/.env.local` với `VITE_API_URL=...` (đừng commit file này).

## 4. Deploy (đang tạm dừng)

Vercel staging đang dừng để rà soát hệ thống. Khi làm lại:

- Root Directory = `frontend`. Biến `VITE_API_URL` = `https://<render-staging>.onrender.com/api`, đặt cho môi trường **Preview, áp dụng mọi nhánh**.
- Biến `VITE_*` được gắn vào bundle lúc build. Đổi biến xong phải **Redeploy**.
- Tắt Vercel Authentication trong Deployment Protection để cả nhóm mở được bản preview.

## 5. Lỗi mở của frontend

Chi tiết và trạng thái mới nhất ở [ERROR_STATUS.md](../ERROR_STATUS.md). Tóm tắt lúc viết báo cáo:

| Mã | Mức | Vấn đề | Vị trí |
|---|---|---|---|
| E-09 | Trung bình | Ngày bắt đầu mặc định khi tính giá lấy theo UTC (`toISOString`), nên từ 00:00 đến 07:00 giờ Việt Nam sẽ là ngày hôm trước | `src/api/pricingService.js:9` |
| E-12 | Trung bình | SignalR không tự kết nối lại sau khi `withAutomaticReconnect` bỏ cuộc: `onclose` chỉ báo mất kết nối, không gọi `scheduleRetry()`. Người dùng phải tải lại trang mới nhận lại thông báo realtime | `src/services/signalrService.js:86` |
| E-05 | Trung bình | Google Client ID viết cứng làm giá trị dự phòng | `src/pages/AuthScene.jsx:88` |
| E-13 | Thấp | `withCredentials: true` không cần thiết vì xác thực bằng JWT trong header; nó buộc backend phải bật CORS kèm credentials | `src/api/apiClient.js:11` |
| E-14 | Thấp | Lint còn cảnh báo: tạo component bên trong lúc render (state bị reset mỗi lần render) và thiếu dependency của `useEffect` | `src/pages/ManagerShifts.jsx:242`, `:261`, `:323` |
| E-17 | Thấp | Tài liệu nhắc tới test Playwright (E2E) nhưng repo chưa có test nào | — |

Đề xuất thứ tự: E-12 và E-09 trước (ảnh hưởng người dùng thật), rồi E-14; E-05 và E-13 làm cùng backend vì phải đổi cả hai phía.
