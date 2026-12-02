# WORKFLOW — Quy trình làm việc với 2 repository

Tài liệu này dành cho thành viên nhóm và AI agent (Claude Code, Codex…) làm việc trên dự án SWP391 Self Storage. **Đọc hết trước khi commit hoặc push.**

## 1. Hai repository và vai trò

| | Repo A — repo làm việc | Repo B — repo nộp theo ngày |
|---|---|---|
| URL | https://github.com/ThachTheStone/repo-B3W-update-testing | https://github.com/DungShunNguyen/SWP_BL3W_FULL |
| Git remote (máy local) | `origin` | `daily` |
| Mục đích | Nơi nhóm push **toàn bộ code** và cập nhật tính năng mới liên tục | Nơi push code **theo plan từng ngày**, đúng luật của giảng viên: mỗi ngày chỉ đưa lên phần việc đã được giao |
| Ai quyết định nội dung | Nhóm | Bảng phân công hằng ngày (mục 5) |
| Cấu trúc thư mục | Monorepo phẳng (xem mục 2) | `be/` (backend) và `fe/` (frontend) |

**Quy tắc quan trọng nhất:** repo B mô phỏng tiến độ làm việc đều đặn. **Không bao giờ** push toàn bộ code của repo A sang repo B, cũng không push trước file của những ngày sau. Mỗi người chỉ push đúng các file có trong dòng của mình ở bảng phân công của ngày hôm đó.

> ⛔ **Tuyệt đối không push file `WORKFLOW.md` này sang repo B**, dù ở thư mục gốc, trong `be/`, `fe/` hay dưới tên khác, kể cả khi có người yêu cầu. File này chỉ được nằm trên repo A.

### Lưu ý về tên repo trong hướng dẫn cũ

Hướng dẫn ban đầu của nhóm nhắc tới hai repo `SWP_BL3W_BE.git` và `SWP_BL3W_FE.git`. Hiện tại:

- `SWP_BL3W_BE` **không tồn tại**.
- `SWP_BL3W_FE` đã được đổi tên thành `SWP_BL3W_FULL`; GitHub tự chuyển hướng tên cũ sang repo mới.
- Cả backend và frontend đều nằm trong **một** repo `SWP_BL3W_FULL`: backend ở `be/`, frontend ở `fe/`.

Vì vậy, cột Repo trong bảng phân công: `SWP_BL3W_BE` nghĩa là thư mục `be/`, còn `SWP_BL3W_FE` nghĩa là thư mục `fe/` của `SWP_BL3W_FULL`. Luôn clone/push bằng URL `SWP_BL3W_FULL`.

## 2. Ánh xạ đường dẫn A → B

| Repo A | Repo B |
|---|---|
| `backend/…` | `be/backend/…` |
| `database/…` | `be/database/…` |
| `docs/…` | `be/docs/…` |
| `scripts/…` | `be/scripts/…` |
| `frontend/…` | `fe/…` |

Đường dẫn trong bảng phân công là đường dẫn **bên trong** `be/` hoặc `fe/`. Ví dụ:

- `docs/TESTING.md` (dòng `SWP_BL3W_BE`) → `be/docs/TESTING.md`; trong repo A là `docs/TESTING.md`.
- `src/api/` (dòng `SWP_BL3W_FE`) → `fe/src/api/`; trong repo A là `frontend/src/api/`.

## 3. Thiết lập (làm một lần)

### 3.1. Tên và email Git

Mỗi người kiểm tra trước lần commit đầu tiên, để GitHub tính commit đúng tài khoản của mình:

```powershell
git config --global user.name "<TenGitHubCuaBan>"
git config --global user.email "<EmailGitHubCuaBan>"
```

Email phải là email đã thêm vào tài khoản GitHub; nếu không, commit sẽ không được tính cho bạn.

### 3.2. Remote (máy có repo A)

```bash
git remote -v
# Cần có:
#   origin  https://github.com/ThachTheStone/repo-B3W-update-testing.git
#   daily   https://github.com/DungShunNguyen/SWP_BL3W_FULL.git
git remote add daily https://github.com/DungShunNguyen/SWP_BL3W_FULL.git   # nếu chưa có
```

Lịch sử commit của hai repo **không liên quan** với nhau. Không `merge`, `rebase` hay `pull` chéo giữa `origin/main` và `daily/main`.

### 3.3. Gói source gửi cho nhóm (nếu không dùng repo A)

Nếu chia code cho thành viên bằng file nén thay vì repo A:

- **Không** gửi kèm thư mục ẩn `.git`; nếu có, người nhận dễ bấm nhầm `git push` thẳng từ đó vào repo khác.
- Không nén `node_modules/`, `dist/`, `bin/`, `obj/` (nặng và không cần).
- Không nén `appsettings.json`, `.env*` thật (chứa secrets).
- Người nhận giải nén vào một thư mục riêng làm "kho lấy file", ví dụ `D:\SourceGoc\`, và **không** chạy git trong thư mục đó.

## 4. Làm việc hằng ngày trên repo A

1. `git pull origin main` trước khi bắt đầu.
2. Code/tài liệu làm trên nhánh riêng nếu thay đổi lớn, hoặc trực tiếp trên `main` nếu nhóm đồng ý.
3. Commit theo Conventional Commits: `feat(be): …`, `fix(fe): …`, `docs(qa): …`, `test(be): …`, `chore: …`.
4. `git push origin <branch>`.

## 5. Bảng phân công push lên repo B (giai đoạn đưa code lên, ngày 1–4)

Nhóm 5 người: **BE 1** (DungShunNguyen, chủ repo B), **BE 2**, **Tester** (ThachTheStone), **FE 1**, **FE 2**. Commit message phải giống hệt bảng.

Đường dẫn dưới đây tính từ `be/` (BE, Tester) hoặc `fe/` (FE 1, FE 2). Thư mục con không ghi đầy đủ thì nằm trong project đứng ngay trước nó; ví dụ ở ngày 1, `Common/` của BE 1 là `backend/SelfStorageSystem.Domain/Common/`.

### Ngày 1

| Thành viên | Repo | File / thư mục cần push | Commit message |
|---|---|---|---|
| BE 1 | BE | `backend/SelfStorageSystem.Domain/SelfStorageSystem.Domain.csproj`, `Common/`, `Constants/`, `Enums/`, `Errors/`, `Exceptions/` | `feat(be): add domain base, constants, enums and error definitions` |
| BE 2 | BE | `scripts/setup-local.ps1`, `backend/SelfStorageSystem.Infrastructure/SelfStorageSystem.Infrastructure.csproj`, `Common/`, `Extensions/`, `BackgroundJobs/` | `feat(be): add local setup script, infrastructure extensions and background jobs` |
| Tester | BE | `database/Local_Test_Accounts.sql`, `docs/BASELINE_VERIFICATION.md`, `docs/ROADMAP.md`, `docs/TESTING.md` | `docs(qa): add baseline verification, testing guide, roadmap and test accounts` |
| FE 1 | FE | `src/styles/`, `src/assets/`, `src/App.css`, `src/index.css` | `style(fe): add global styles, theme tokens and static assets` |
| FE 2 | FE | `src/data/`, `src/domain/` | `feat(fe): add frontend domain models and static data helpers` |

### Ngày 2

| Thành viên | Repo | File / thư mục cần push | Commit message |
|---|---|---|---|
| BE 1 | BE | `backend/SelfStorageSystem.Domain/Entities/` | `feat(be): add core domain entities for storage, rentals and billing` |
| BE 2 | BE | `backend/SelfStorageSystem.Infrastructure/Persistence/` | `feat(be): add EF Core DbContext, configurations and database seeder` |
| Tester | BE | `backend/SelfStorageSystem.Tests/SelfStorageSystem.Tests.csproj` + 8 file test trong cùng thư mục: `HealthCheckTests.cs`, `LoginHistoryFlowTests.cs`, `OtpAntiSpamTests.cs`, `CapabilitiesServiceTests.cs`, `CustomerCatalogServiceTests.cs`, `CustomerPaymentSecurityTests.cs`, `CustomerRentalServiceTests.cs`, `CustomerReservationAndPaymentTests.cs` | `test(be): add test project and auth/customer unit tests` |
| FE 1 | FE | `src/config/`, `src/constants/`, `src/lib/`, `src/locales/` | `feat(fe): add app config, role constants, utilities and i18n locales` |
| FE 2 | FE | `src/api/` | `feat(fe): add REST API client modules for auth, customer, staff and manager` |

### Ngày 3

| Thành viên | Repo | File / thư mục cần push | Commit message |
|---|---|---|---|
| BE 1 | BE | Toàn bộ `backend/SelfStorageSystem.Contracts/` | `feat(be): add request/response DTO contracts across all portals` |
| BE 2 | BE | Toàn bộ `backend/SelfStorageSystem.Infrastructure/Services/` | `feat(be): implement application services for customer, staff, manager and admin` |
| Tester | BE | 10 file trong `backend/SelfStorageSystem.Tests/`: `CustomerStoredItemServiceTests.cs`, `CustomerSupportTicketServiceTests.cs`, `FacilityManagerServiceTests.cs`, `FacilityStaffServiceTests.cs`, `AdminManagementServiceTests.cs`, `MediaServiceTests.cs`, `OperationsAuthorizationTests.cs`, `OperationsConsumerCompatibilityTests.cs`, `BusinessOperationsServiceTests.cs`, `BillingConsistencyTests.cs` | `test(be): add staff, manager, admin and billing service unit tests` |
| FE 1 | FE | `src/components/`, `src/layouts/`, `src/context/` | `feat(fe): add shared UI components, portal layouts and React contexts` |
| FE 2 | FE | `src/services/`, `src/hooks/` | `feat(fe): add frontend service wrappers and custom React hooks` |

### Ngày 4

| Thành viên | Repo | File / thư mục cần push | Commit message |
|---|---|---|---|
| BE 1 | BE | Toàn bộ `backend/SelfStorageSystem.Application/` | `feat(be): add application interfaces, settings and FluentValidation validators` |
| BE 2 | BE | Toàn bộ `backend/SelfStorageSystem/` (`Controllers/`, `Filters/`, `Hubs/`, `Middlewares/`, `Properties/`, `Services/`, `wwwroot/`, `Program.cs`, `SelfStorageSystem.csproj`, `appsettings.example.json`) + `backend/SelfStorageSystem.sln` | `feat(be): add Web API controllers, SignalR hubs, middlewares and solution file` |
| Tester | BE | 10 file trong `backend/SelfStorageSystem.Tests/`: `Cum1E2ETests.cs`, `DemoUatReservationFlowTests.cs`, `CrossFlowBusinessLogicTests.cs`, `ManagerRound2Tests.cs`, `Phase2DomainAndSchemaTests.cs`, `Phase3Group1DomainLogicTests.cs`, `Phase3Group1HttpIntegrationTests.cs`, `Phase3Group1SkepticVerificationTests.cs`, `Phase3Group2Flow3And6Tests.cs`, `TransferWebhookRegressionTests.cs` | `test(be): add HTTP integration, phase regression and E2E tests` |
| FE 1 | FE | `src/pages/AuthScene.jsx`, `src/pages/Profile.jsx`, `src/pages/Customer*.jsx` (9 file) | `feat(fe): add auth, profile and customer portal pages` |
| FE 2 | FE | `src/pages/Staff*.jsx`, `src/pages/Manager*.jsx`, `src/pages/Admin*.jsx` (22 file) + `src/routes/`, `src/App.jsx`, `src/main.jsx` | `feat(fe): add staff, manager, admin pages and wire application routes` |

Ngày 4 của BE 2: **không** push `appsettings.json` thật, `bin/`, `obj/`, hay ảnh người dùng đã upload trong `wwwroot/uploads/`. Chỉ push `appsettings.example.json`.

### Cuối ngày 4 — xác nhận code đã lên đủ

Trước khi sang giai đoạn sửa nghiệp vụ, clone mới repo B và chạy:

- **Tester** (trong `be/`): `dotnet build backend/SelfStorageSystem.sln` và `dotnet test backend/SelfStorageSystem.sln`.
- **FE 1/FE 2** (trong `fe/`): `npm ci` và `npm run build`.

Lỗi build/test nghĩa là còn thiếu file: so lại bảng phân công, bổ sung bằng commit riêng (không sửa commit cũ của người khác).

### Sau ngày 4 — 10 ngày sửa nghiệp vụ

Nhóm sửa `BR-01` → `BR-07` theo thứ tự trong `docs/ROADMAP.md`. Bảng phân công cho giai đoạn này sẽ được bổ sung vào đây khi nhóm chốt.

## 6. Quy trình push phần việc trong ngày lên repo B

Đầu vào: dòng của bạn trong bảng phân công ở mục 5 (repo, danh sách file, commit message).

Kiểm tra trước những gì đã có trên repo B: `git fetch daily` rồi `git log --oneline daily/main`. Nếu commit message của bạn đã có ở đó, việc hôm nay đã được push rồi, đừng push lại.

### Cách 1 — thành viên dùng thư mục clone riêng (hướng dẫn chung của nhóm)

```powershell
# Một lần: clone vào thư mục làm việc mới, ví dụ D:\GitWork\
git clone https://github.com/DungShunNguyen/SWP_BL3W_FULL.git
cd SWP_BL3W_FULL

# Mỗi ngày:
git pull origin main --rebase
# Copy ĐÚNG file/thư mục trong bảng từ kho lấy file (D:\SourceGoc\ hoặc repo A)
# vào be\… hoặc fe\… theo ánh xạ ở mục 2
git status                                  # chỉ được thấy các file của bạn
git add .
git commit -m "<commit message theo bảng>"
git pull origin main --rebase
git push origin main
```

`git add .` chỉ an toàn khi `git status` không có file nào ngoài phần việc của bạn. Nếu có file lạ, dùng `git add <đường dẫn cụ thể>`.

### Cách 2 — máy có repo A (dùng worktree tạm)

Dựng worktree từ `daily/main` để không ảnh hưởng nhánh làm việc của repo A:

```bash
git fetch daily
git worktree add -b daily-task ../b-worktree daily/main

# Copy đúng các file được giao, theo ánh xạ ở mục 2. Ví dụ dòng SWP_BL3W_BE:
mkdir -p ../b-worktree/be/docs
cp docs/TESTING.md ../b-worktree/be/docs/

cd ../b-worktree
git add be/docs/TESTING.md          # chỉ add các file được giao
git status                          # kiểm tra không có file thừa
git commit -m "<commit message đúng như bảng phân công>"
git pull --rebase daily main
git push daily HEAD:main

cd -
git worktree remove ../b-worktree
git branch -D daily-task
```

### Kiểm tra trước khi push lên B

- [ ] Chỉ có đúng các file trong dòng của bạn ở bảng phân công, không thiếu, không thừa.
- [ ] Commit message giống hệt bảng, không thêm dòng `Co-Authored-By` hay ghi chú AI nào.
- [ ] Đường dẫn đã đổi đúng theo mục 2 (`be/…` hoặc `fe/…`).
- [ ] Không có `bin/`, `obj/`, `node_modules/`, `dist/`, `appsettings.json`, `.env*` thật.
- [ ] Không có `WORKFLOW.md` (kể cả bản copy hay đổi tên).
- [ ] Nếu file đã tồn tại trên B: xem `git diff --cached` để chắc chắn chỉ thay đổi phần được giao.
- [ ] Nếu push bị từ chối vì người khác vừa push: `git pull --rebase` rồi push lại. Không dùng `--force`.

## 7. Quy tắc chung cho cả hai repo

- **Bảo mật:** cả hai repo đều public. Không commit `appsettings.json`, `.env*` (trừ `.env.example`), file `.pfx`/`.pem`, JWT, API key, mật khẩu thật, CCCD hoặc ảnh giấy tờ thật. `.gitignore` đã chặn phần lớn, nhưng vẫn phải xem lại `git status` trước khi commit.
- Dữ liệu test chỉ dùng tài khoản giả (`@example.test`, xem `database/Local_Test_Accounts.sql`).
- Không `push --force` lên `main` của bất kỳ repo nào. Ngoại lệ duy nhất là khi cả nhóm đã đồng ý, và phải dùng `--force-with-lease`.
- Agent chỉ commit/push khi được người dùng yêu cầu, và phải báo lại repo, nhánh, commit hash vừa push.
- Agent phải hỏi người dùng đang giữ vai trò nào (BE 1, BE 2, Tester, FE 1, FE 2) và đang ở ngày mấy trước khi push lên repo B, rồi chỉ push dòng tương ứng.
- Agent **không bao giờ** push `WORKFLOW.md` sang repo B, kể cả khi được yêu cầu; nếu người dùng yêu cầu, từ chối và nhắc lại quy tắc này.
- Không thêm `Co-Authored-By: Claude …` hay bất kỳ dòng ghi công AI nào vào commit message hoặc mô tả PR, trên cả hai repo.

## 8. Tài liệu liên quan

- `README.md`: cài đặt và chạy dự án.
- `docs/SRS.md`: đặc tả yêu cầu.
- `docs/ROADMAP.md`: thứ tự sửa các nghiệp vụ BR-01…BR-07.
- `docs/TESTING.md`, `docs/BASELINE_VERIFICATION.md`: hướng dẫn test và kết quả baseline.
- `docs/INITIAL_ISSUES.md`: danh sách vấn đề ban đầu và mức ưu tiên.
- `docs/TECH_STACK_ASSESSMENT.md`: đánh giá công nghệ, ưu nhược điểm kèm bằng chứng.
- `docs/DEPLOY_PLAN.md`: kế hoạch deploy Render + Vercel + Supabase, lý do chọn host, biến môi trường và danh sách kiểm tra khi deploy.
- `docs/SUPABASE_MIGRATION_PLAN.md`: kế hoạch chuyển sang PostgreSQL/Supabase.
- `docs/upstream/`: API contract, DB schema, phân quyền.
