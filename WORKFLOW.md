# WORKFLOW — Quy trình làm việc với 2 repository

Tài liệu này dành cho thành viên nhóm và AI agent (Claude Code, Codex…) làm việc trên dự án SWP391 Self Storage. **Đọc hết trước khi commit hoặc push.**

## 1. Hai repository và vai trò

| | Repo A — repo làm việc | Repo B — repo nộp theo ngày |
|---|---|---|
| URL | https://github.com/ThachTheStone/repo-B3W-update-testing | https://github.com/DungShunNguyen/SWP_BL3W_FULL |
| Git remote (máy local) | `origin` | `daily` |
| Mục đích | Nơi nhóm push **toàn bộ code** và cập nhật tính năng mới liên tục | Nơi push code **theo plan từng ngày**, đúng luật của giảng viên: mỗi ngày chỉ đưa lên phần việc đã được giao |
| Ai quyết định nội dung | Nhóm | Bảng phân công hằng ngày (vai trò, repo, file, commit message) |
| Cấu trúc thư mục | Monorepo phẳng (xem mục 2) | `be/` (backend) và `fe/` (frontend) |

**Quy tắc quan trọng nhất:** repo B mô phỏng tiến độ làm việc đều đặn. **Không bao giờ** push toàn bộ code của repo A sang repo B, cũng không push trước file của những ngày sau. Chỉ push đúng các file có trong bảng phân công của ngày hôm đó.

## 2. Ánh xạ đường dẫn A → B

| Repo A | Repo B |
|---|---|
| `backend/…` | `be/backend/…` |
| `database/…` | `be/database/…` |
| `docs/…` | `be/docs/…` |
| `scripts/…` | `be/scripts/…` |
| `frontend/…` | `fe/…` |

Trong bảng phân công, cột repo `SWP_BL3W_BE` nghĩa là thư mục `be/`, còn `SWP_BL3W_FE` nghĩa là thư mục `fe/` của repo B. Đường dẫn trong bảng phân công (ví dụ `docs/TESTING.md`) là đường dẫn **bên trong** `be/` hoặc `fe/`.

## 3. Thiết lập remote (làm một lần)

```bash
git remote -v
# Cần có:
#   origin  https://github.com/ThachTheStone/repo-B3W-update-testing.git
#   daily   https://github.com/DungShunNguyen/SWP_BL3W_FULL.git
git remote add daily https://github.com/DungShunNguyen/SWP_BL3W_FULL.git   # nếu chưa có
```

Lịch sử commit của hai repo **không liên quan** với nhau. Không `merge`, `rebase` hay `pull` chéo giữa `origin/main` và `daily/main`.

## 4. Làm việc hằng ngày trên repo A

1. `git pull origin main` trước khi bắt đầu.
2. Code/tài liệu làm trên nhánh riêng nếu thay đổi lớn, hoặc trực tiếp trên `main` nếu nhóm đồng ý.
3. Commit theo Conventional Commits: `feat(be): …`, `fix(fe): …`, `docs(qa): …`, `chore: …`.
4. `git push origin <branch>`.

## 5. Push phần việc trong ngày lên repo B

Đầu vào: một dòng trong bảng phân công gồm **vai trò**, **repo** (`SWP_BL3W_BE`/`SWP_BL3W_FE`), **danh sách file** và **commit message**.

Dùng một worktree tạm dựng từ `daily/main` để không ảnh hưởng nhánh làm việc của repo A:

```bash
git fetch daily
git worktree add -b daily-task ../b-worktree daily/main

# Copy đúng các file được giao, theo ánh xạ ở mục 2. Ví dụ với SWP_BL3W_BE:
mkdir -p ../b-worktree/be/docs
cp docs/TESTING.md ../b-worktree/be/docs/

cd ../b-worktree
git add be/docs/TESTING.md          # chỉ add các file được giao, KHÔNG dùng `git add .`
git status                          # kiểm tra không có file thừa
git commit -m "<commit message đúng như bảng phân công>"
git push daily HEAD:main

cd -
git worktree remove ../b-worktree
git branch -D daily-task
```

Kiểm tra trước khi push lên B:

- [ ] Chỉ có đúng các file trong bảng phân công, không thiếu, không thừa.
- [ ] Commit message giống hệt bảng phân công, không thêm dòng `Co-Authored-By` hay ghi chú AI nào.
- [ ] Đường dẫn đã đổi đúng theo mục 2 (`be/…` hoặc `fe/…`).
- [ ] Nếu file đã tồn tại trên B: xem `git diff` để chắc chắn chỉ thay đổi phần được giao.
- [ ] Nếu push bị từ chối vì người khác vừa push: `git fetch daily`, rebase worktree lên `daily/main`, rồi push lại. Không dùng `--force`.

## 6. Quy tắc chung cho cả hai repo

- **Bảo mật:** cả hai repo đều public. Không commit `appsettings.json`, `.env*` (trừ `.env.example`), file `.pfx`/`.pem`, JWT, API key, mật khẩu thật, CCCD hoặc ảnh giấy tờ thật. `.gitignore` đã chặn phần lớn, nhưng vẫn phải xem lại `git status` trước khi commit.
- Dữ liệu test chỉ dùng tài khoản giả (`@example.test`, xem `database/Local_Test_Accounts.sql`).
- Không commit `node_modules/`, `bin/`, `obj/`, `dist/`, log, file upload.
- Không `push --force` lên `main` của bất kỳ repo nào.
- Agent chỉ commit/push khi được người dùng yêu cầu, và phải báo lại repo, nhánh, commit hash vừa push.
- Không thêm `Co-Authored-By: Claude …` hay bất kỳ dòng ghi công AI nào vào commit message hoặc mô tả PR, trên cả hai repo.

## 7. Tài liệu liên quan

- `README.md`: cài đặt và chạy dự án.
- `docs/SRS.md`: đặc tả yêu cầu.
- `docs/ROADMAP.md`: thứ tự sửa các nghiệp vụ BR-01…BR-07.
- `docs/TESTING.md`, `docs/BASELINE_VERIFICATION.md`: hướng dẫn test và kết quả baseline.
- `docs/SUPABASE_MIGRATION_PLAN.md`: kế hoạch chuyển sang PostgreSQL/Supabase (chưa thực hiện).
- `docs/upstream/`: API contract, DB schema, phân quyền.
