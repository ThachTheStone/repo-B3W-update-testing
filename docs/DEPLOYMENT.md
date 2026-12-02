# Deploy — so sánh nơi host và lý do chọn

Ngày lập: 02/12/2026 · Bản code: nhánh `main` của repo A.

Tài liệu này giúp nhóm chọn nơi host backend, database và frontend, đồng thời giải thích được **ưu điểm, nhược điểm và lý do chọn** khi trình bày với giảng viên. Giảng viên cho phép dùng host bất kỳ.

> Giá và chính sách gói miễn phí của các nhà cung cấp thay đổi thường xuyên. Bảng dưới chỉ so sánh đặc điểm; **kiểm tra lại giá trên trang của nhà cung cấp** trước khi chọn.

---

## 1. Code đòi hỏi gì ở nơi host

Tiêu chí chọn host lấy từ chính code, không phải từ sở thích. Đây là phần nên trình bày đầu tiên.

| # | Yêu cầu | Lấy từ đâu trong code | Nếu host không đáp ứng |
|---|---|---|---|
| R1 | **Chạy liên tục, không "ngủ"** | 3 tác vụ nền chạy chung tiến trình với API: `ReservationHoldExpiryWorker` (hủy giữ chỗ quá hạn), `TransferExpiryWorker` (chuyển kho hết hạn), `StorageLifecycleBackgroundService` (vòng đời kho, mặc định mỗi 60 giây) | Giữ chỗ quá 15 phút không tự hủy, kho bị khóa sai, quá hạn không được xử lý |
| R2 | **Chỉ chạy 1 bản backend** | Các tác vụ nền không có khóa phân tán (`TECH_STACK_ASSESSMENT.md` mục 2) | Chạy 2 bản thì tác vụ chạy trùng: hủy giữ chỗ hai lần, cộng phí trễ hạn hai lần. Không bật tự động tăng số bản (autoscale) |
| R3 | **Hỗ trợ WebSockets** | SignalR `/hubs/notifications` | Mất thông báo realtime |
| R4 | **Nơi lưu ảnh bền vững** | `MediaService` ghi ảnh vào ổ đĩa (`wwwroot/uploads/media`) | Host dạng container xóa ảnh mỗi lần deploy lại |
| R5 | **Chạy được .NET 8** | 6 project `net8.0` | Host không hỗ trợ .NET sẵn thì phải đóng gói bằng Docker |
| R6 | **Database đúng loại** | SQL Server: 35 trigger, 5 sequence, 181 ràng buộc `CHECK` | Muốn dùng PostgreSQL (Supabase) phải chuyển đổi trước, khoảng 15–22 ngày công (`SUPABASE_MIGRATION_PLAN.md`) |
| R7 | **Có HTTPS và URL công khai cố định** | Webhook SePay gọi vào `/api/v1/webhooks/...`; Google Sign-In cần tên miền cố định | Không nhận được xác nhận thanh toán, không đăng nhập Google được |
| R8 | **Máy chủ gần Việt Nam** | Người dùng ở Việt Nam | Phản hồi chậm hơn |

**Lưu ý về ảnh:** `MediaService.BuildAbsoluteUrl` lưu vào database **đường dẫn ảnh đầy đủ, kèm cả tên miền**. Đổi tên miền hoặc đổi host là toàn bộ ảnh cũ hỏng link. Ngoài ra, ảnh được phục vụ bằng `UseStaticFiles()`, nên ai có link đều xem được mà không cần đăng nhập. Nên sửa phần này trước khi deploy bản chạy thật (giai đoạn 8 của `SUPABASE_MIGRATION_PLAN.md`).

---

## 2. So sánh nơi host backend .NET

| Host | Ưu điểm | Nhược điểm | Đáp ứng R1–R8 |
|---|---|---|---|
| **Azure App Service** | Hỗ trợ .NET sẵn, không cần Docker. Có Azure SQL cùng hệ sinh thái. Azure for Students cho tín dụng miễn phí, chỉ cần email sinh viên. Có ổ đĩa lưu bền (`/home`). Có máy chủ Đông Nam Á (Singapore). Bật WebSockets và Always On bằng một công tắc. | Giao diện quản lý phức tạp với người mới. Gói Free F1 không có Always On và giới hạn CPU mỗi ngày, nên phải dùng gói B1 trở lên (tốn tín dụng). Hết tín dụng là phải trả phí. | Đủ, với gói B1 + Always On |
| **Render** | Dễ dùng nhất: nối GitHub là tự deploy sau mỗi lần push. Có máy chủ Singapore. Có WebSockets, HTTPS tự động. Gói trả phí có giá cố định, dễ dự trù. | Phải viết Dockerfile cho .NET. Gói miễn phí ngủ sau một thời gian không có truy cập, nên tác vụ nền dừng. Ổ đĩa lưu bền chỉ có ở gói trả phí. Không có SQL Server được quản lý sẵn. | Đủ R1, R3, R7, R8 với gói trả phí; R4 cần ổ đĩa trả phí hoặc chuyển ảnh sang kho lưu ngoài |
| **Railway** | Không ngủ. Có ổ đĩa lưu bền (volume). Tính tiền theo mức dùng thực tế, app nhỏ thì rẻ. Giao diện đơn giản, nối GitHub được. | Gần như không còn gói miễn phí lâu dài. Hóa đơn thay đổi theo mức dùng nên khó dự trù. Cần Docker. Không có SQL Server được quản lý sẵn. | Đủ, trừ R6 nếu giữ SQL Server |
| **Fly.io** | Có máy chủ Singapore, chạy nhanh, có ổ đĩa lưu bền. | Cấu hình chủ yếu bằng dòng lệnh, khó với người mới. Không còn gói miễn phí cho tài khoản mới. Không có SQL Server được quản lý sẵn. | Đủ, trừ R6 nếu giữ SQL Server |
| **VPS** (Oracle Cloud Always Free, DigitalOcean, Vultr…) | Toàn quyền: tự cài được cả SQL Server lẫn backend trên một máy. Oracle có máy ảo miễn phí khá mạnh. | Phải tự cài đặt, tự bảo mật, tự cấu hình HTTPS, tự sao lưu. Oracle thường khó tạo máy do hết tài nguyên. Hỏng là cả nhóm phải tự sửa, rủi ro cao trước ngày demo. | Đủ nếu có người rành Linux |
| **MonsterASP.NET / Somee** | Miễn phí, hỗ trợ .NET và SQL Server sẵn, quen thuộc với sinh viên. | App ngủ khi không dùng, nên tác vụ nền không đáng tin. Database bị giới hạn dung lượng. WebSockets không ổn định. Ít quyền cấu hình. | Không đủ R1, R3 |

## 3. So sánh nơi host database

| Lựa chọn | Ưu điểm | Nhược điểm |
|---|---|---|
| **Azure SQL Database** | Là SQL Server thật, chạy được 35 trigger và sequence mà không phải sửa code. Có sao lưu tự động. Dùng tín dụng Azure for Students. | Đắt hơn PostgreSQL. Script cài đặt hiện tại **không chạy thẳng được**: script mở đầu bằng `USE [master]`, `CREATE DATABASE` và có nhiều lệnh `USE [SelfStoragePRN222]`, mà Azure SQL không cho dùng `USE`. Cần bản script bỏ các dòng này. |
| **SQL Server tự cài trên VPS** | Không tốn phí database riêng. | Tự lo sao lưu, bảo mật, cập nhật. SQL Server cần khá nhiều RAM. |
| **Supabase (PostgreSQL)** | Có gói miễn phí, kèm Supabase Storage để lưu ảnh (giải quyết R4). PostgreSQL rẻ hơn khi mở rộng. | **Phải chuyển đổi code trước**, khoảng 15–22 ngày công. Gói miễn phí tự tạm dừng nếu không có hoạt động trong khoảng 1 tuần. Supabase không host được backend .NET, vẫn cần một host backend riêng. |

## 4. Host frontend

**Vercel** là lựa chọn rõ ràng nhất và gần như không cần so sánh thêm:

- `frontend/vercel.json` đã có sẵn cấu hình chuyển mọi đường dẫn về `index.html` cho ứng dụng một trang.
- CORS của backend đã cho phép mọi tên miền `*.vercel.app` (`Program.cs`), nên không phải sửa code.
- Gói miễn phí đủ cho đồ án; tự deploy sau mỗi lần push.

Lựa chọn thay thế: Netlify hoặc Cloudflare Pages (tương tự Vercel, nhưng phải thêm tên miền vào `CorsSettings:AllowedOrigins`).

---

## 5. Khuyến nghị

### Phương án A — Giữ SQL Server (khuyến nghị cho giai đoạn hiện tại)

**Frontend Vercel + Backend Azure App Service (B1, bật Always On và WebSockets) + Azure SQL Database.**

Lý do chọn:
- Đây là cách duy nhất đáp ứng đủ R1–R8 mà **không phải sửa code database**. Render, Railway và Fly.io đều không có SQL Server được quản lý sẵn.
- Không đụng tới phần sửa nghiệp vụ BR-01 → BR-07 đang làm song song.
- Azure for Students cho tín dụng miễn phí, đủ chạy gói B1 trong thời gian đồ án.
- Backend và database cùng một nhà cung cấp, cùng vùng Singapore, nên kết nối nhanh và dễ cấu hình bảo mật.

Đánh đổi chấp nhận: giao diện Azure phức tạp hơn Render; hết tín dụng thì phải trả phí hoặc chuyển đi.

### Phương án B — Sau khi chuyển sang Supabase

**Frontend Vercel + Backend Render (gói trả phí thấp nhất) + Supabase (database và Storage).**

Lý do chọn:
- Render dễ vận hành nhất: nối GitHub là tự deploy, có Singapore, WebSockets, HTTPS, giá cố định.
- Nhược điểm lớn nhất của Render (không có ổ đĩa lưu bền ở gói thấp) được giải quyết khi ảnh chuyển sang Supabase Storage.
- Không dùng gói miễn phí của Render vì app sẽ ngủ, làm dừng tác vụ nền (R1).

Chỉ làm phương án B sau khi đã sửa xong BR và giảng viên đồng ý đổi database. Làm trên nhánh `feat/postgres`, không làm trên `main` (xem `WORKFLOW.md` và `SUPABASE_MIGRATION_PLAN.md`).

### Câu trả lời ngắn khi trình bày

> Nhóm chọn host theo các yêu cầu bắt buộc của code: tác vụ nền cần server chạy liên tục, SignalR cần WebSockets, ảnh cần nơi lưu bền, và database dùng trigger của SQL Server. Trong các host đáp ứng đủ, nhóm so sánh độ dễ vận hành và chi phí, rồi chọn Azure App Service + Azure SQL vì đây là lựa chọn duy nhất không phải sửa database, và có tín dụng sinh viên. Frontend đặt trên Vercel vì dự án đã có sẵn cấu hình và CORS cho Vercel.

---

## 6. Biến môi trường cần khai báo

Không commit `appsettings.json` thật. Khai báo trong phần Environment variables của nơi host (dấu `__` thay cho dấu `:` của cấu hình .NET).

### Backend

| Biến | Bắt buộc | Ghi chú |
|---|---|---|
| `ASPNETCORE_ENVIRONMENT` | Có | `Production`. Ở môi trường này Swagger bị tắt |
| `ConnectionStrings__DefaultConnection` | Có | Chuỗi kết nối database |
| `JwtSettings__Secret` | Có | Chuỗi ngẫu nhiên **tối thiểu 32 ký tự**; ngắn hơn là API dừng khi khởi động |
| `JwtSettings__Issuer`, `JwtSettings__Audience` | Có | Ví dụ `SelfStorage` |
| `CorsSettings__AllowedOrigins__0` | Có | URL frontend, ví dụ `https://<ten-app>.vercel.app`. **Thiếu biến này là API dừng ngay khi khởi động** ở môi trường Production |
| `PaymentSettings__SePay__ApiKey` | Khi test thanh toán | Key webhook SePay |
| `PaymentSettings__VietQr__BankCode`, `__AccountNo`, `__AccountName` | Khi test thanh toán | Thông tin tài khoản nhận tiền để tạo ảnh VietQR |
| `MailSettings__SenderEmail`, `__Username`, `__Password` | Khi dùng OTP email | Mặc định host `smtp.gmail.com`, cổng 587; Gmail cần App Password |
| `GoogleAuthSettings__ClientId`, `__ClientSecret` | Khi dùng Google login | |
| `MediaSettings__PublicBaseUrl` | Nên có | URL công khai của API, dùng để tạo đường dẫn ảnh |

### Frontend (Vercel)

| Biến | Ghi chú |
|---|---|
| `VITE_API_URL` | `https://<ten-api>/api` |
| `VITE_GOOGLE_CLIENT_ID` | Cùng Client ID với backend |

Trên Vercel đặt **Root Directory = `frontend`**.

---

## 7. Danh sách kiểm tra

### Trước khi deploy

- [ ] Đã chọn phương án và báo nhóm.
- [ ] Có bản script SQL dùng được cho nơi host database (phương án A: bỏ `USE`/`CREATE DATABASE`).
- [ ] **Không** chạy `database/Local_Test_Accounts.sql` trên bản công khai (đặt mật khẩu `1` cho mọi tài khoản). Tài khoản demo phải dùng mật khẩu mạnh.
- [ ] Đã khai báo đủ biến môi trường ở mục 6.
- [ ] `npm audit` không còn lỗ hổng mức high.
- [ ] Biết rằng BR-07 (chuyển kho giải phóng kho cũ quá sớm) chưa sửa; hạn chế dùng chức năng chuyển kho trên bản công khai.

### Sau khi deploy

- [ ] Thêm tên miền frontend vào Google OAuth (Authorized JavaScript origins).
- [ ] Trỏ webhook SePay về URL API thật.
- [ ] Kiểm tra SignalR kết nối được (thông báo realtime hiện lên).
- [ ] Upload thử một ảnh, deploy lại, kiểm tra ảnh vẫn còn.
- [ ] Chạy smoke test trong `TESTING.md` trên bản đã deploy và ghi kết quả.
