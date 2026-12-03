# Báo cáo rà soát hệ thống, CI/CD và staging

Ngày: 03/12/2026. Phạm vi: nhánh `main`, `dev`, `feat/postgres` (PR #1) và các PR #2 → #5 trên repo A (`origin`).

> Báo cáo này là ảnh chụp ngày 03/12/2026. Trạng thái lỗi hiện tại xem [ERROR_STATUS.md](../ERROR_STATUS.md); quy trình nhánh và CI xem [WORKFLOW.md](../../WORKFLOW.md).

## 1. Tóm tắt

- Đã có nhánh `dev` làm bước thử nghiệm trước `main`. Cả `dev` và `main` được bảo vệ bằng ruleset: phải qua PR và CI phải xanh.
- PR #3, #4 và #5 đã được merge vào `dev` sau khi CI xanh.
- PR #1 (`feat/postgres`, chuyển SQL Server → PostgreSQL/Supabase) đã được gộp `dev` vào. PR này hiện không conflict, CI xanh và 1040/1040 test pass trên máy local. **PR #1 chưa được merge**: đây là đợt chuyển database lớn, cả nhóm cần quyết định.
- Deploy Vercel đang **tạm dừng**.
- Còn 9 nhóm lỗi đã tìm thấy nhưng chưa sửa ([mục 7](#7-lỗi-đã-tìm-thấy-nhưng-chưa-sửa)). Các lỗi mức Cao còn mở: E-02, E-04, E-07, E-15 (code) và E-19 (cấu hình staging).

## 2. Quy trình nhánh và bảo vệ nhánh

### 2.1. Luồng nhánh

```
feature/* , fix/* , chore/*  --PR (squash)-->  dev  --PR release (merge commit)-->  main
hotfix/*  --PR-->  main  rồi đồng bộ main --> dev
```

- `dev` là nhánh tích hợp và staging. Code được test ở đây trước khi vào `main`.
- `main` là bản production. Chỉ nhận PR từ `dev` hoặc từ `hotfix/*` cùng repo (workflow `branch-policy.yml`, check tên `source-branch`).

### 2.2. Ruleset trên GitHub

| | `protect-dev` (id 28575137) | `protect-main` (id 28575138) |
|---|---|---|
| Xoá nhánh, force push | Cấm | Cấm |
| Bắt buộc PR | Có, 1 approval, approval cũ mất hiệu lực khi có commit mới, phải resolve hết thread | Có |
| Kiểu merge | Squash | Merge commit |
| Check bắt buộc | `build-test`, `lint-build` | `build-test`, `lint-build`, `source-branch` |
| Nhánh nguồn phải cập nhật với nhánh đích (strict) | Không | **Có** |
| Bypass | Admin, chỉ qua PR | Admin, chỉ qua PR |

### 2.3. Bước đồng bộ bắt buộc sau mỗi release

`main` bật strict và dùng merge commit, nên mỗi lần merge PR release sẽ tạo ra một merge commit chỉ có trên `main`. Nếu `dev` không có commit đó thì PR release lần sau bị chặn.

**Sau mỗi release (và sau mỗi hotfix):** mở PR `main` → `dev` và merge bằng **Create a merge commit**. Không dùng squash, vì squash tạo commit mới nên `dev` vẫn thiếu commit của `main`.

> Cần quyết định: muốn bỏ bước này thì admin tắt "Require branches to be up to date" trong `protect-main`. Mình không tự tắt (lệnh bị chặn), nên đã ghi bước đồng bộ vào `docs/DEPLOY_PLAN.md`.

## 3. CI

### 3.1. CI chạy khi push và CI chạy trên PR

| | Push | Pull request |
|---|---|---|
| Khi nào chạy | Chỉ khi push lên `main` hoặc `dev` | Mọi PR, kể cả Draft PR |
| Mục đích | Kiểm tra lại code sau khi đã merge | Chặn code lỗi trước khi merge (đây là check bắt buộc) |

- Nhánh feature không chạy CI khi push mà chạy qua PR, để tránh chạy trùng.
- Concurrency gom theo từng nhánh/PR (`${{ github.ref }}`): có lần push mới thì run cũ bị huỷ. Trước đây các run bị huỷ hiện thành "lỗi", nên PR #1 từng báo 4/8 check fail dù code không lỗi.

### 3.2. Lọc theo thư mục thay đổi

- Job `changes` dùng `dorny/paths-filter`: PR chỉ sửa frontend thì `build-test` (backend) được **skip**, và GitHub coi skip là pass.
- **Fail-closed:** nếu chính job `changes` bị lỗi thì job build vẫn chạy, để lỗi của bộ lọc không bị biến thành "pass" giả:
  ```yaml
  if: ${{ !cancelled() && (needs.changes.result != 'success' || needs.changes.outputs.backend == 'true') }}
  ```
- Bước đăng kết quả test (`dorny/test-reporter`) có `continue-on-error: true`, nên lỗi khi đăng báo cáo không làm fail build.
- Test backend trên CI bỏ qua category `Quarantine` và `LiveSql` (cần SQL Server thật). Test PostgreSQL chạy bằng Testcontainers.

## 4. Những gì đã sửa

### 4.1. Đã merge vào `dev`

| PR | Nội dung |
|---|---|
| #2 | Tạo flow nhánh `dev`, CI dùng được làm check bắt buộc, workflow `branch-policy` (bạn merge tay) |
| #4 | CI fail-closed; kiểm tra nhánh nguồn phải cùng repo; sửa `DEPLOY_PLAN` cho khớp code (`PIN_PROTECTION_KEY`, route webhook `/api/v1/webhooks/sepay`, `/health`, bước đồng bộ `main` → `dev`, không seed production); sửa test `DemoUat` phụ thuộc giờ |
| #3 | Frontend bỏ URL production dự phòng (mặc định chỉ còn `http://localhost:51283/api`); build trên Vercel fail nếu `VITE_API_URL` trống hoặc không có dạng `https://<host>/api` |
| #5 | SignalR tự thử kết nối lại khi lần đầu thất bại (2s/5s/10s/30s); tự tải lại trang khi file JS cũ bị xoá sau redeploy; sửa callback đăng nhập Google; `vercel.json` không rewrite `/assets/`; bỏ URL dự phòng thừa trong `staffSupportService.js` và `managerUserService.js` |

### 4.2. Trên `feat/postgres` (PR #1, chưa merge)

| Commit | Nội dung |
|---|---|
| `3282028` | `appsettings.json` thành tuỳ chọn. Đây là nguyên nhân Render crash: image Docker không có file này và trên Render mọi cấu hình lấy từ biến môi trường |
| `09be76c` | Sửa test chuyển ô đồng thời lúc pass lúc fail |
| `bf46ed6` | Mốc thời gian dashboard Manager theo UTC; mã khuyến mãi không phân biệt hoa thường; endpoint `/health`; SMTP timeout 15 giây |
| `0742f52` | Sửa README, `TESTING.md`, `SUPABASE_MIGRATION_PLAN.md` cho đúng code (tài khoản seed `*@selfstorage.local`, trigger CI, CORS, …) |
| `4c362c4` | Test `DemoUat` dùng ngày theo giờ của cơ sở (Việt Nam) thay vì ngày UTC |
| `f546e8f` | Khoá SePay mẫu trong `appsettings.example.json` là `CHANGE_ME`, được webhook coi là chưa cấu hình |
| `962b353` | Gộp `dev` vào, không conflict |

Kết quả kiểm tra trên `962b353`: build backend 0 lỗi, 1040/1040 test pass, lint frontend chỉ có warning cũ, build frontend OK, CI PR #1 xanh.

### 4.3. Sự cố trong đêm 02 → 03/12

- GitHub Actions bị sập vài giờ, CI không chạy cho các lần push. Khi GitHub ổn lại, mỗi nhánh được đẩy một commit rỗng để CI chạy lại.
- PR #4 fail 5 test `DemoUat` vì CI chạy lúc 02:16 giờ Việt Nam, khi ngày UTC và ngày Việt Nam lệch nhau (lỗi có sẵn trên `dev`). Đã cherry-pick bản sửa chỉ đụng file test từ `feat/postgres`, sau đó CI xanh.

## 5. Staging

### 5.1. Staging là gì

Staging là bản chạy thật trên internet, giống production nhưng dùng database và khoá riêng, để cả nhóm test trước khi release. Ở đây: Render staging (backend) + Vercel Preview (frontend) + Supabase (database và storage, Singapore).

### 5.2. Supabase

- Connection string: dùng **Session pooler, cổng 5432** (có IPv4, Render kết nối được), thêm `SSL Mode=Require`. Không cần làm theo hướng dẫn thư viện `supabase-csharp` trong màn Connect, vì backend kết nối thẳng PostgreSQL qua EF Core/Npgsql.
- Chạy `dotnet ef database update` lên Supabase trước, vì backend không tự chạy migration khi khởi động.
- Chỉ seed (`--seed`) trên staging. **Không seed production**, vì mật khẩu demo nằm công khai trong code.
- Bucket Storage đã tạo, nhưng code chưa dùng (GĐ8). Hiện ảnh vẫn lưu trên ổ đĩa server nên mất sau mỗi lần deploy.

### 5.3. Render (backend)

- Web Service, Docker, Root Directory = `backend`, Auto-Deploy bật, Health Check Path = `/health`.
- **Branch = `feat/postgres` cho đến khi PR #1 merge, sau đó đổi sang `dev`.** Bản `dev` hiện tại vẫn dùng SQL Server nên không chạy được trên Render.
- Gói free ngủ sau khoảng 15 phút nên tác vụ nền không chạy liên tục, và có thể chặn SMTP.

Biến môi trường. Tên biến lấy từ các section trong `appsettings.example.json`; .NET đọc biến môi trường với `__` thay cho dấu `:` giữa các cấp.

| Mức | Biến | Ghi chú |
|---|---|---|
| Bắt buộc | `ConnectionStrings__DefaultConnection` | Session pooler, thêm `;SSL Mode=Require;Maximum Pool Size=10;Timeout=15;Keepalive=30` |
| Bắt buộc | `JwtSettings__Secret` | Chuỗi ngẫu nhiên ≥ 32 ký tự, tạo mới |
| Bắt buộc | `CorsSettings__AllowedOrigins__0` | URL Vercel, không có `/` ở cuối |
| Bắt buộc | `PIN_PROTECTION_KEY` | Chuỗi ngẫu nhiên ≥ 32 ký tự, **giữ cố định**. Thiếu thì check-in, đổi PIN, đổi ô báo lỗi 500 |
| Nên đặt | `JwtSettings__Issuer`, `JwtSettings__Audience` | Để trống thì backend bỏ qua kiểm tra issuer/audience |
| Nên đặt | `PaymentSettings__SePay__ApiKey` | Để trống thì webhook trả 503 |
| Nên đặt | `PaymentSettings__VietQr__BankCode`, `__AccountNo`, `__AccountName` | Tạo mã QR thanh toán |
| Nên đặt | `MailSettings__SenderEmail`, `__SenderName`, `__Username`, `__Password` | Gửi OTP; thiếu thì không đăng ký được tài khoản mới |
| Nên đặt | `GoogleAuthSettings__ClientId` | Đăng nhập Google |
| Tuỳ chọn | `SecuritySettings__QrSigningKey` | Để trống thì dùng JWT secret |
| Không đặt | `PORT`, `ASPNETCORE_ENVIRONMENT`, `MediaSettings__PublicBaseUrl` | Render và Dockerfile tự lo |

Mail, Google, SePay có thể để trống lúc đầu: app vẫn chạy, chỉ những tính năng đó không hoạt động.

### 5.4. Vercel (frontend), đang tạm dừng

- Root Directory = `frontend`, framework Vite.
- `VITE_API_URL` = `https://<render-staging>.onrender.com/api`, đặt cho môi trường **Preview, áp dụng mọi nhánh**. Production trỏ về Render production. Biến `VITE_*` được gắn vào lúc build, nên đổi biến xong phải redeploy.
- Settings → Deployment Protection: tắt Vercel Authentication.
- Sau khi có URL Vercel, cập nhật `CorsSettings__AllowedOrigins__0` trên Render.

## 6. Việc cần làm ngay

1. Đặt `PIN_PROTECTION_KEY` trên Render staging.
2. Thêm các tham số pool vào connection string trên Render.
3. Quyết định về strict của `protect-main` (mục 2.3).
4. Review rồi quyết định merge PR #1 vào `dev`. Sau khi merge, đổi branch của Render staging sang `dev`.
5. Tiếp tục deploy Vercel khi nhóm sẵn sàng.

## 7. Lỗi đã tìm thấy nhưng chưa sửa

Mã lỗi trỏ tới [ERROR_STATUS.md](../ERROR_STATUS.md). Mức độ và trạng thái lấy theo ERROR_STATUS; nếu hai nơi khác nhau thì ERROR_STATUS đúng.

| Mã | Mức | Vấn đề | Hướng sửa |
|---|---|---|---|
| E-01 | Trung bình | `TransferExpiryWorker` ghi đè trạng thái yêu cầu chuyển ô mà không kiểm tra lại; một xung đột làm rollback cả lượt quét. Test trên PostgreSQL cho thấy concurrency token của ô kho chặn được việc cho thuê trùng ô | Cập nhật có điều kiện theo trạng thái; lưu từng yêu cầu riêng |
| E-02 | Cao | Khách trả một phần cho đơn đã hết hạn thì không được hoàn tiền | Tạo khoản hoàn tiền hoặc ghi có |
| E-03 | Trung bình | Chuyển ô xong là ô cũ được giải phóng ngay; trạng thái Paid/MovedOutInTransit không bao giờ được dùng | Thống nhất luồng trạng thái chuyển ô |
| E-04 → E-08 | Cao (E-04, E-07) | Bảo mật: không giới hạn đăng nhập sai; Google Client ID viết cứng (backend `GoogleAuthService.cs:50` và frontend `AuthScene`); CORS nhận mọi `*.vercel.app` và mọi `localhost` kèm cookie (`Program.cs` 160-174); `PinProtectionHelper` có khoá dự phòng viết cứng; GET bảng giá không cần đăng nhập mà vẫn ghi database | Rate limiting, lấy từ cấu hình, giới hạn origin, bỏ khoá dự phòng |
| E-09, E-10 | Trung bình | Lệch ngày giữa UTC và giờ Việt Nam ở hạn thông tin đăng nhập, thời gian ân hạn, ngày bắt đầu mặc định khi tính giá ở frontend | Dùng giờ của cơ sở |
| E-11 | Trung bình | API báo giá cũ tính giảm giá theo công thức khác API mới | Dùng chung `PricingEngine` |
| E-15 | Cao | Thanh toán: đối chiếu giao dịch có bước dự phòng so khớp chuỗi con (`Contains`); chống xử lý trùng có lúc dựa vào `GetHashCode` | So khớp chính xác; dùng mã giao dịch cố định |
| E-12, E-13, E-16 | Thấp | Hạ tầng: Render free có thể chặn SMTP; ảnh mất sau mỗi lần deploy (chờ GĐ8); SignalR không khởi động lại sau khi lần tự kết nối lại của thư viện bỏ cuộc; `withCredentials` không cần thiết | Theo dõi trên staging; làm GĐ8 |
| E-17 | Thấp | Docs nhắc tới test Playwright nhưng repo chưa có; một số test khác vẫn dùng ngày UTC (hiện đang pass) | Viết test E2E hoặc sửa docs |

Đề xuất: ưu tiên các lỗi mức Cao. E-15 có thể ghi tiền vào hoá đơn của người khác; E-19 làm check-in, đổi PIN, đổi ô trả lỗi 500 trên staging.
