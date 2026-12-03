# Bản đồ tài liệu

## Thứ tự đọc cho agent hoặc thành viên mới

1. [SOUL.md](../SOUL.md): ràng buộc cho AI agent.
2. [WORKFLOW.md](../WORKFLOW.md): nhánh, PR, CI và quy tắc repo B.
3. [ERROR_STATUS.md](ERROR_STATUS.md): lỗi đang mở và trạng thái.
4. [README.md](../README.md): cài đặt, chạy, kiểm thử.
5. [SRS.md](SRS.md): yêu cầu đã duyệt.
6. Tài liệu theo việc đang làm (bảng dưới).

## Muốn biết gì thì đọc đâu

Mỗi loại thông tin chỉ có một nguồn. Nơi khác nói khác thì nguồn này đúng.

| Muốn biết | Nguồn |
|---|---|
| Trạng thái một lỗi | [ERROR_STATUS.md](ERROR_STATUS.md) |
| Quy trình git, PR, CI, repo B | [WORKFLOW.md](../WORKFLOW.md) |
| Yêu cầu nghiệp vụ, số vai trò phải có | [SRS.md](SRS.md) |
| Vai trò và quyền mà code đang có | [upstream/ROLES_AND_PERMISSIONS.md](upstream/ROLES_AND_PERMISSIONS.md) (4 vai trò; thiếu BOM là lỗi mở) |
| Môi trường, biến cấu hình, deploy | [DEPLOY_PLAN.md](DEPLOY_PLAN.md) |
| Schema database | Migration trong `backend/SelfStorageSystem.Infrastructure/Persistence/Migrations/`, sau đó [upstream/DB_SCHEMA.md](upstream/DB_SCHEMA.md) |
| Tiến độ chuyển sang PostgreSQL | [SUPABASE_MIGRATION_PLAN.md](SUPABASE_MIGRATION_PLAN.md) |
| Cách test tay | [TESTING.md](TESTING.md) |

## Tài liệu sống và tài liệu snapshot

- **Sống** (được cập nhật, tin được): `ERROR_STATUS.md`, `../WORKFLOW.md`, `SRS.md`, `DEPLOY_PLAN.md`, `SUPABASE_MIGRATION_PLAN.md`, `TESTING.md`. `ROADMAP.md` cũng là tài liệu sống nhưng phần baseline ở đầu file đang lỗi thời.
- **Snapshot** (đúng tại ngày ghi ở đầu file, không sửa số liệu): `TECH_STACK_ASSESSMENT.md`, `BASELINE_VERIFICATION.md`, `reports/*`.
- **Thiết kế gốc** `upstream/*`: mô tả code hiện tại, không phải yêu cầu đã duyệt.
