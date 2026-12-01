# SWP391 — Self Storage (Backend)

Repository Backend (.NET 8 + SQL Server) tách từ monorepo `swp391-self-storage-main`. Phần Frontend nằm ở repository riêng (`swp391-self-storage-fe`).

## Yêu cầu

- Windows, Git, .NET SDK 8, SQL Server 2019+ đang chạy (cho phép tài khoản Windows hiện tại kết nối và tạo database).

## Cài đặt & chạy local

Máy chưa có database `SelfStoragePRN222`:

```powershell
powershell -ExecutionPolicy Bypass -File .\scripts\setup-local.ps1 -InitializeDatabase
```

(Nếu dùng SQL Express, thêm `-SqlServer '.\SQLEXPRESS'`.)

Máy đã có database sẵn (chỉ tạo `appsettings.json`, giữ nguyên DB):

```powershell
powershell -ExecutionPolicy Bypass -File .\scripts\setup-local.ps1
```

Khởi chạy API:

```powershell
dotnet restore .\backend\SelfStorageSystem.sln
dotnet run --project .\backend\SelfStorageSystem --launch-profile http
```

- API: `http://localhost:51283`
- Swagger (Development): `http://localhost:51283/swagger`
- Chạy unit/integration test: `dotnet test .\backend\SelfStorageSystem.sln`

## Lưu ý cấu hình & bảo mật

- File `backend/SelfStorageSystem/appsettings.json` được `.gitignore` bỏ qua (chứa connection string, JWT secret và webhook key). Không commit secrets thật lên Git.
- CORS mặc định trong [appsettings.example.json](backend/SelfStorageSystem/appsettings.example.json) cho phép `http://localhost:5173` và `http://127.0.0.1:5173` (cổng local của repo FE). Nếu deploy FE lên domain khác (như Vercel), bổ sung domain vào `CorsSettings.AllowedOrigins`.
- Tài liệu kiểm thử và danh sách nghiệp vụ cần xử lý (`BR-01` → `BR-07`) xem tại [docs/ROADMAP.md](docs/ROADMAP.md) và [docs/TESTING.md](docs/TESTING.md).
