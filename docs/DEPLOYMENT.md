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
| **AWS Elastic Beanstalk** (môi trường *single instance*) | Hỗ trợ .NET sẵn, không cần Docker. Có RDS for SQL Server cùng hệ sinh thái. Chạy liên tục, có WebSockets. Chế độ *single instance* chỉ chạy đúng 1 máy, không có bộ cân bằng tải, nên tự đáp ứng R2. Có máy chủ Singapore (`ap-southeast-1`). | Phải tự cấu hình IAM, VPC, security group, khó hơn Azure với người mới. Chưa chắc có tín dụng miễn phí cho sinh viên: chương trình miễn phí của AWS thay đổi nhiều lần, còn AWS Academy Learner Lab tự tắt theo phiên nên không chạy liên tục được. Ổ đĩa của máy bị mất khi AWS thay máy, nên R4 cần chuyển ảnh sang S3 (phải sửa `MediaService`). HTTPS cần thêm chứng chỉ, ví dụ đặt CloudFront phía trước. | Đủ R1, R2, R3, R5, R6, R7, R8; R4 cần chuyển ảnh sang S3 |
| **AWS Lightsail** (máy ảo giá cố định) | Giá cố định theo tháng, dễ dự trù. Ổ đĩa lưu bền nên R4 không vướng. Có máy chủ Singapore. Giao diện đơn giản hơn phần còn lại của AWS. | Thực chất là VPS: phải tự cài .NET, tự cấu hình HTTPS (Nginx + Let's Encrypt), tự cập nhật và bảo mật. Không tự deploy khi push, trừ khi tự viết bước deploy trong CI. | Đủ nếu có người rành Linux |
| **Render** | Dễ dùng nhất: nối GitHub là tự deploy sau mỗi lần push. Có máy chủ Singapore. Có WebSockets, HTTPS tự động. Gói trả phí có giá cố định, dễ dự trù. | Phải viết Dockerfile cho .NET. Gói miễn phí ngủ sau một thời gian không có truy cập, nên tác vụ nền dừng. Ổ đĩa lưu bền chỉ có ở gói trả phí. Không có SQL Server được quản lý sẵn. | Đủ R1, R3, R7, R8 với gói trả phí; R4 cần ổ đĩa trả phí hoặc chuyển ảnh sang kho lưu ngoài |
| **Railway** | Không ngủ. Có ổ đĩa lưu bền (volume). Tính tiền theo mức dùng thực tế, app nhỏ thì rẻ. Giao diện đơn giản, nối GitHub được. | Gần như không còn gói miễn phí lâu dài. Hóa đơn thay đổi theo mức dùng nên khó dự trù. Cần Docker. Không có SQL Server được quản lý sẵn. | Đủ, trừ R6 nếu giữ SQL Server |
| **Fly.io** | Có máy chủ Singapore, chạy nhanh, có ổ đĩa lưu bền. | Cấu hình chủ yếu bằng dòng lệnh, khó với người mới. Không còn gói miễn phí cho tài khoản mới. Không có SQL Server được quản lý sẵn. | Đủ, trừ R6 nếu giữ SQL Server |
| **VPS** (Oracle Cloud Always Free, DigitalOcean, Vultr…) | Toàn quyền: tự cài được cả SQL Server lẫn backend trên một máy. Oracle có máy ảo miễn phí khá mạnh. | Phải tự cài đặt, tự bảo mật, tự cấu hình HTTPS, tự sao lưu. Oracle thường khó tạo máy do hết tài nguyên. Hỏng là cả nhóm phải tự sửa, rủi ro cao trước ngày demo. | Đủ nếu có người rành Linux |
| **MonsterASP.NET / Somee** | Miễn phí, hỗ trợ .NET và SQL Server sẵn, quen thuộc với sinh viên. | App ngủ khi không dùng, nên tác vụ nền không đáng tin. Database bị giới hạn dung lượng. WebSockets không ổn định. Ít quyền cấu hình. | Không đủ R1, R3 |

## 3. So sánh nơi host database

| Lựa chọn | Ưu điểm | Nhược điểm |
|---|---|---|
| **Azure SQL Database** | Là SQL Server thật, chạy được 35 trigger và sequence mà không phải sửa code. Có sao lưu tự động. Dùng tín dụng Azure for Students. | Đắt hơn PostgreSQL. Script cài đặt hiện tại **không chạy thẳng được**: script mở đầu bằng `USE [master]`, `CREATE DATABASE` và có nhiều lệnh `USE [SelfStoragePRN222]`, mà Azure SQL không cho dùng `USE`. Cần bản script bỏ các dòng này. |
| **AWS RDS for SQL Server** (bản Express hoặc Web) | Là SQL Server thật, chạy được 35 trigger và sequence mà không phải sửa code. Khác Azure SQL, RDS **cho phép `CREATE DATABASE` và `USE`**, nên script cài đặt hiện tại chạy được gần như nguyên vẹn. Có sao lưu tự động. Bản Express rẻ nhất, giới hạn 10 GB, đủ cho đồ án. | Có giá cao nếu hết miễn phí; cần kiểm tra chương trình miễn phí hiện hành của AWS. Phải mở cổng 1433 trong security group chỉ cho backend, không mở ra Internet. Bản Express không có Multi-AZ. |
| **SQL Server tự cài trên VPS** | Không tốn phí database riêng. | Tự lo sao lưu, bảo mật, cập nhật. SQL Server cần khá nhiều RAM. |
| **Supabase (PostgreSQL)** | Có gói miễn phí, kèm Supabase Storage để lưu ảnh (giải quyết R4). PostgreSQL rẻ hơn khi mở rộng. | **Phải chuyển đổi code trước**, khoảng 15–22 ngày công. Gói miễn phí tự tạm dừng nếu không có hoạt động trong khoảng 1 tuần. Supabase không host được backend .NET, vẫn cần một host backend riêng. |

## 4. Host frontend

**Vercel** là lựa chọn rõ ràng nhất và gần như không cần so sánh thêm:

- `frontend/vercel.json` đã có sẵn cấu hình chuyển mọi đường dẫn về `index.html` cho ứng dụng một trang.
- CORS của backend đã cho phép mọi tên miền `*.vercel.app` (`Program.cs`), nên không phải sửa code.
- Gói miễn phí đủ cho đồ án; tự deploy sau mỗi lần push.

Lựa chọn thay thế: Netlify hoặc Cloudflare Pages (tương tự Vercel, nhưng phải thêm tên miền vào `CorsSettings:AllowedOrigins`).

## 5. Dịch vụ bổ trợ: Cloudflare

Cloudflare **không host được backend và database** của dự án, nhưng bổ trợ tốt cho các phương án ở mục 6.

**Không dùng được cho backend và database:**

| Dịch vụ | Lý do |
|---|---|
| **Workers** | Chỉ chạy JavaScript, TypeScript và WebAssembly trên runtime riêng của Cloudflare, không chạy được ASP.NET Core. |
| **Containers** | Chạy được Docker, nhưng container được thiết kế để tắt khi không có truy cập và tự tăng số bản, trái với R1 và R2. Không có ổ đĩa lưu bền (R4). Dịch vụ còn mới, nên kiểm tra lại khi chọn host. |
| **D1** | Là SQLite, không phải SQL Server. Phải viết lại 35 trigger và 5 sequence, còn nặng hơn chuyển sang PostgreSQL. |
| **Hyperdrive** | Chỉ hỗ trợ PostgreSQL và MySQL, không hỗ trợ SQL Server. |

**Dùng được để bổ trợ:**

| Dịch vụ | Giải quyết yêu cầu nào | Ghi chú |
|---|---|---|
| **Pages** | Host frontend | Ngang Vercel. Phải thêm tên miền vào `CorsSettings:AllowedOrigins`. |
| **R2** (kho lưu file, tương thích S3) | R4 | Lưu ảnh bền vững, không mất phí băng thông khi tải ảnh ra. Thay được S3 hoặc Supabase Storage. Vẫn phải sửa `MediaService` để ghi ảnh lên R2 thay vì ổ đĩa. |
| **DNS + proxy** | R7 | Tên miền cố định kèm HTTPS miễn phí, hỗ trợ WebSockets (R3). Đặt trước Lightsail, VPS hoặc Elastic Beanstalk thì không phải tự cài Let's Encrypt hay CloudFront. Có tên miền riêng thì đổi host sau này không làm hỏng link ảnh (xem lưu ý ở mục 1). |
| **Tunnel** | R7, chỉ để demo | Đưa backend chạy trên máy cá nhân ra Internet qua HTTPS mà không mở cổng. Hợp để demo hoặc thử webhook SePay, không hợp để chạy thật lâu dài vì máy cá nhân không chạy liên tục (R1). |

**Cách kết hợp nên cân nhắc:** Backend AWS Lightsail + database AWS RDS for SQL Server + Cloudflare (DNS, HTTPS, R2 lưu ảnh) + frontend Vercel hoặc Cloudflare Pages. Cloudflare lấp được hai điểm yếu của Lightsail là tự cài HTTPS và lưu ảnh.

---

## 6. Khuyến nghị

### Phương án A — Giữ SQL Server (khuyến nghị cho giai đoạn hiện tại)

**Frontend Vercel + Backend Azure App Service (B1, bật Always On và WebSockets) + Azure SQL Database.**

Lý do chọn:
- Đáp ứng đủ R1–R8 mà **không phải sửa code database**. Render, Railway và Fly.io đều không có SQL Server được quản lý sẵn. AWS cũng đáp ứng được (phương án C) nhưng khó cấu hình hơn và không có tín dụng sinh viên dễ lấy như Azure.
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

### Phương án C — AWS, giữ SQL Server

**Frontend Vercel + Backend AWS Elastic Beanstalk (single instance) + AWS RDS for SQL Server (Express), cùng vùng Singapore.**

Chọn phương án này khi nhóm đã có tín dụng AWS hoặc muốn học AWS.

Ưu điểm so với phương án A:
- Script cài đặt database chạy gần như nguyên vẹn trên RDS, không cần bản bỏ `USE` như Azure SQL.
- Chế độ single instance khóa cứng 1 máy backend, nên không lo vô tình bật autoscale (R2).

Phải làm thêm:
- Chuyển ảnh sang S3 hoặc Cloudflare R2 (R4), vì ổ đĩa máy Elastic Beanstalk không bền. Nếu chưa sửa được `MediaService`, dùng Lightsail thay cho Elastic Beanstalk.
- Cấu hình security group: chỉ backend được kết nối cổng 1433 của RDS.
- Thêm HTTPS cho URL backend (R7), ví dụ đặt CloudFront hoặc Cloudflare proxy phía trước (mục 5).

Đánh đổi chấp nhận: cấu hình khó hơn phương án A; chi phí phụ thuộc vào chương trình miễn phí của AWS tại thời điểm tạo tài khoản, cần tính trước bằng AWS Pricing Calculator.

### Phương án D — Cloud Server Linux tại Việt Nam, backend và database chung một máy

**Frontend Vercel + một VPS Linux đặt tại Việt Nam chạy cả backend .NET 8 và SQL Server Express 2022 for Linux.**

Chọn phương án này khi nhóm muốn chi phí cố định trả bằng VND, máy chủ ở Việt Nam, và có ít nhất một người quen Linux.

**Cấu hình máy:** 2 vCPU, **4 GB RAM**, khoảng 40–60 GB SSD, Ubuntu 22.04 (bản SQL Server 2022 hỗ trợ chính thức; kiểm tra lại danh sách hỗ trợ của Microsoft trước khi cài). Bảng giá tham khảo ngày 02/12/2026: gói 2 Core / 4 GB / 60 GB khoảng 254.000 đ/tháng khi trả trước 12 tháng.

RAM là thông số quyết định:

| Thành phần | RAM ước tính |
|---|---|
| SQL Server Express | Bộ cài yêu cầu tối thiểu 2 GB; bộ đệm dữ liệu tự giới hạn khoảng 1,4 GB |
| Backend .NET 8 (API, SignalR, 3 tác vụ nền) | 300–500 MB |
| Ubuntu, Nginx, SSH | 300–500 MB |

- Gói 1 GB không cài được SQL Server. Gói 2 GB cài được nhưng thiếu RAM khi chạy thêm backend, dễ bị hệ điều hành tắt SQL Server.
- Gói từ 6 GB trở lên là thừa: SQL Server Express giới hạn bộ đệm khoảng 1,4 GB và tối đa 4 nhân CPU.

**Vì sao database là SQL Server Express trên cùng máy:**
- Không phải sửa code. 35 trigger, 5 sequence và 181 ràng buộc `CHECK` chạy được trên SQL Server for Linux. Ba script trong `database/` không dùng tính năng chỉ có trên Windows (CLR, `xp_cmdshell`, FILESTREAM, full-text, đường dẫn file Windows), và `CREATE DATABASE` không chỉ định đường dẫn file, nên chạy nguyên vẹn.
- Miễn phí và được phép dùng cho môi trường chạy thật. Giới hạn 10 GB mỗi database là đủ cho đồ án. Không dùng bản Developer vì giấy phép cấm dùng cho môi trường chạy thật.
- Kết nối qua `localhost`: không trễ mạng, không tốn phí database riêng.

**Đáp ứng R1–R8:**

| # | Cách đáp ứng |
|---|---|
| R1 | Backend chạy thành dịch vụ `systemd`, tự khởi động lại khi lỗi hoặc khi máy khởi động lại |
| R2 | Chỉ một tiến trình backend trên một máy |
| R3 | Nginx làm reverse proxy, bật header `Upgrade`/`Connection` cho `/hubs/notifications` |
| R4 | Ảnh lưu ở `wwwroot/uploads` trên ổ VPS, không bị xóa khi deploy lại; sao lưu cùng database |
| R5 | Cài .NET 8 runtime trên Ubuntu |
| R6 | SQL Server Express 2022 for Linux |
| R7 | Cần một tên miền. HTTPS bằng Let's Encrypt (Certbot) hoặc trỏ tên miền qua Cloudflare proxy (mục 5) |
| R8 | Máy chủ đặt tại Việt Nam |

**Việc phải làm khi cài đặt:**
1. Đổi connection string sang tài khoản SQL, vì `Trusted_Connection=True` (Windows auth) không chạy trên Linux. Tạo một tài khoản riêng cho ứng dụng, không dùng `sa`, rồi khai báo qua biến môi trường `ConnectionStrings__DefaultConnection`, ví dụ `Server=localhost;Database=SelfStoragePRN222;User Id=selfstorage_app;Password=...;TrustServerCertificate=True`. Không phải sửa code.
2. Tường lửa chỉ mở cổng 22, 80 và 443. **Không mở cổng 1433 ra Internet**; cần quản lý database từ xa thì dùng SSH tunnel.
3. Tắt đăng nhập SSH bằng mật khẩu, chỉ dùng SSH key.
4. Tạo 2 GB swap để máy chạy chậm lại thay vì tắt SQL Server khi RAM bị dùng hết đột ngột.
5. Sao lưu hằng ngày: lệnh `BACKUP DATABASE` qua `sqlcmd` và nén thư mục `wwwroot/uploads`, chép sang Object Storage của nhà cung cấp hoặc một máy khác. Giữ khoảng 7 bản gần nhất. Hỏi nhà cung cấp gói có kèm snapshot không.
6. Có thể tự động deploy: GitHub Actions chạy `dotnet publish`, chép bản build lên VPS qua SSH rồi khởi động lại dịch vụ `systemd`.

Ưu điểm so với phương án A và C:
- Chi phí cố định, trả bằng VND, không phụ thuộc tín dụng hay chương trình miễn phí.
- Máy chủ ở Việt Nam, phản hồi nhanh nhất cho người dùng.
- Script database chạy nguyên vẹn, môi trường giống máy local nhất.

Đánh đổi chấp nhận: nhóm tự lo bảo mật, cập nhật hệ điều hành và sao lưu. Backend và database chung một máy, nên máy hỏng là dừng toàn bộ hệ thống; phải có bản sao lưu ở nơi khác và người nắm quy trình khôi phục trước ngày demo.

### Câu trả lời ngắn khi trình bày

> Nhóm chọn host theo các yêu cầu bắt buộc của code: tác vụ nền cần server chạy liên tục, SignalR cần WebSockets, ảnh cần nơi lưu bền, và database dùng trigger của SQL Server. Trong các host đáp ứng đủ mà không phải sửa database, còn lại Azure, AWS và VPS tự quản lý. Nhóm chọn Azure App Service + Azure SQL vì dễ cấu hình hơn AWS và có tín dụng sinh viên. Frontend đặt trên Vercel vì dự án đã có sẵn cấu hình và CORS cho Vercel.

Nếu chọn phương án D:

> Nhóm chọn một Cloud Server Linux đặt tại Việt Nam chạy cả backend .NET 8 và SQL Server Express, vì đây là cách đáp ứng đủ yêu cầu của code mà không phải sửa database, chi phí cố định thấp, và máy chủ gần người dùng nhất. Cấu hình 4 GB RAM được chọn vì SQL Server cần tối thiểu 2 GB, phần còn lại dành cho backend và hệ điều hành; gói lớn hơn không giúp gì vì SQL Server Express tự giới hạn bộ nhớ và CPU. Đổi lại, nhóm tự chịu trách nhiệm bảo mật và sao lưu hằng ngày.

---

## 7. Biến môi trường cần khai báo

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

## 8. Danh sách kiểm tra

### Trước khi deploy

- [ ] Đã chọn phương án và báo nhóm.
- [ ] Có bản script SQL dùng được cho nơi host database (phương án A: bỏ `USE`/`CREATE DATABASE`).
- [ ] **Không** chạy `database/Local_Test_Accounts.sql` trên bản công khai (đặt mật khẩu `1` cho mọi tài khoản). Tài khoản demo phải dùng mật khẩu mạnh.
- [ ] Đã khai báo đủ biến môi trường ở mục 7.
- [ ] `npm audit` không còn lỗ hổng mức high.
- [ ] Biết rằng BR-07 (chuyển kho giải phóng kho cũ quá sớm) chưa sửa; hạn chế dùng chức năng chuyển kho trên bản công khai.

### Sau khi deploy

- [ ] Thêm tên miền frontend vào Google OAuth (Authorized JavaScript origins).
- [ ] Trỏ webhook SePay về URL API thật.
- [ ] Kiểm tra SignalR kết nối được (thông báo realtime hiện lên).
- [ ] Upload thử một ảnh, deploy lại, kiểm tra ảnh vẫn còn.
- [ ] Chạy smoke test trong `TESTING.md` trên bản đã deploy và ghi kết quả.
