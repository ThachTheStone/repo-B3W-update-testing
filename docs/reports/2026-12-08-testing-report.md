# Báo cáo kiểm thử — 08/12/2026

> Phiên QA/automation trên nhánh `dev`. Báo cáo là ảnh chụp tại thời điểm chạy; trạng thái lỗi luôn lấy theo GitHub Issues của repo A.

## 1. Thông tin phiên

| Mục | Giá trị |
|---|---|
| Vai trò | Tester / QA + automation |
| Repo | repo A — `ThachTheStone/repo-B3W-update-testing` |
| Nhánh | `dev` |
| Commit | `468c78f` (2026-12-08 00:40:40 +0700, Zaris) |
| So với remote | Trùng `origin/dev` (0 ahead / 0 behind) tại thời điểm bắt đầu |
| Thời gian chạy | 08/12/2026, khoảng 01:30–01:40 (SEAST) |
| Hệ điều hành | Windows 10.0.26300, x64 |
| .NET | SDK 10.0.400/401; build target `net8.0`; runtime `Microsoft.NETCore.App 8.0.31` |
| Node/npm | Node v24.14.0; npm 11.8.0 |
| Trình duyệt tự động | Playwright 1.64.1, kênh `msedge` (headless) |
| Log gốc | [`docs/reports/logs/2026-12-08/`](logs/2026-12-08/) |

**Khác biệt môi trường so với CI:** CI dùng `setup-dotnet 8.0.x` và `node-version 22`. Máy local dùng SDK 10 (build net8.0) và Node 24. Kết quả tương đương về hành vi nhưng **không phải môi trường CI y hệt**; sai khác nhỏ về phiên bản công cụ là rủi ro tồn dư.

## 2. Phạm vi và phương pháp

Mô phỏng đúng các bước CI của repo, cộng bộ script browser fixture có sẵn.

- **Backend** (theo `.github/workflows/backend-ci.yml`): `dotnet restore` → `dotnet build -c Release` → `dotnet test` với `--filter "Category!=Quarantine&Category!=LiveSql"`.
- **Frontend** (theo `.github/workflows/frontend-ci.yml`): `npm ci` → `npm run lint` (oxlint) → `npm test` (`node --test`) → `npm run build` (vite).
- **Browser fixture** (Playwright, chặn API bằng `page.route`): `check-staff-statistics`, `check-review-flows`, `check-route-alias`, `check-refund-payout`, `check-booking-goods`, chạy trên Vite dev `http://localhost:5173`.

**Không chạy trong phiên này:** các bộ `Category=LiveSql` (cần SQL Server thật), các test `Category=Quarantine` (lỗi đã biết), E2E DB thật, thanh toán/email thật, kiểm thử thủ công 5 vai trò trên dữ liệu thật.

## 3. Kết quả tự động — Backend

| Bước | Kết quả |
|---|---|
| `dotnet restore` | Thành công |
| `dotnet build -c Release` | **Build succeeded** — 0 error |
| Warning | 1 × `CS8602` tại `FacilityManagerService.Agreements.cs:211` (đã có từ baseline 01/12, **không phải mới**) |
| `dotnet test` (loại Quarantine + LiveSql) | **Passed 395 / 395**, Failed 0, Skipped 0 (≈12s) |

- Tổng số test chạy được tăng từ 393 (báo cáo 07/12) lên 395.
- Bằng chứng: [`backend-ci.log`](logs/2026-12-08/backend-ci.log); TRX: `backend/TestResults/test-results.trx`.

## 4. Kết quả tự động — Frontend

| Bước | Kết quả |
|---|---|
| `npm ci` | added 232 packages, **0 vulnerabilities** |
| `npm run lint` (oxlint) | **0 error**, 236 warning — exit 0 (cảnh báo hiện hữu, không chặn CI) |
| `npm test` (`node --test`) | **52 / 52 pass** (07/12 là 45) |
| `npm run build` (vite 8.4.0) | **OK**, built in ~578ms |

- Chunk lớn (quan sát hiệu năng, không phải lỗi test): `index` 859 kB (gzip 261 kB), `StaffDashboard` 499 kB (gzip 138 kB), `CustomerStorageBooking` 232 kB.
- Bằng chứng: [`frontend-ci-fresh.log`](logs/2026-12-08/frontend-ci-fresh.log) (bản cài sạch — xem mục 6).

## 5. Kiểm thử browser fixture (Playwright)

Chạy lại trên Vite dev sạch (v8.4.0, cổng 5173). Tất cả đạt:

| Script | Kết quả | Nội dung kiểm chứng |
|---|---|---|
| `check-staff-statistics.cjs` | **PASS** | Dashboard Staff đọc `physicalStatus`, KPI 17%, đếm 2/1/1/1/1 (xác nhận #55) |
| `check-review-flows.cjs` | **PASS** (vi + en) | Không bắt chọn ca; giờ mở cửa 08:30–20:15 lấy từ API; hàng bắt buộc; quote loading/error/retry/re-entry; route cũ bị bỏ (liên quan #51, #53) |
| `check-route-alias.cjs` | **PASS** | Alias checkout cũ giữ nguyên invoice/reservation/renewal, query, hash và sống qua reload |
| `check-refund-payout.cjs` | **PASS 4/4** | missing / direct-upload-failure / modal-upload-failure / valid (xác nhận #58) |
| `check-booking-goods.cjs` | **PASS** (vi + en) | Thu gọn, tìm kiếm, chọn nhiều, cuộn, Other, Escape, mobile (liên quan #36) |

- Bằng chứng: [`browser-checks-fresh.log`](logs/2026-12-08/browser-checks-fresh.log), [`browser-checks-fresh2.log`](logs/2026-12-08/browser-checks-fresh2.log).

## 6. Sự cố môi trường trong phiên (không phải lỗi sản phẩm)

Lần chạy đầu gặp sự cố dưới đây; đã khắc phục và chạy lại để không báo nhầm là lỗi code:

1. `npm ci` tại máy báo `EPERM` khi xoá `node_modules/@rolldown/binding-win32-x64-msvc/*.node` — file native đang bị **Vite dev server cũ** giữ. Do npm ci xoá `node_modules` trước khi cài, thư mục bị thiếu một phần khiến `lint`/`build` không tìm thấy `vite`/`oxlint` ở lần đó (riêng `npm test` vẫn đạt 52/52 vì dùng `node --test`).
2. Khắc phục: chạy toàn bộ pipeline frontend trên **bản sao sạch** (thư mục tạm, loại `node_modules`) → lint/Test/Build đều đạt; khôi phục `node_modules` tại chỗ từ bản cài sạch; dừng Vite cũ, xoá cache `node_modules/.vite`, khởi động lại Vite 8.4.0 tại 5173.
3. Trên server cũ, `check-staff-statistics` và `check-review-flows` timeout (module graph cũ). Sau khi restart Vite, **cả hai đều PASS** — do đó đây là lỗi môi trường, không phải hồi quy sản phẩm.

**Trạng thái sau phiên:** Vite dev đã khởi động lại tại `http://localhost:5173`; `node_modules` đã phục hồi (139 package, có `.bin`); không thay đổi file tracked nào — `git status` chỉ có untracked: `.qoder/`, `SelfStorage_Test_Case_Detailed.xlsx`, `docs/architecture/`, `docs/reports/logs/`.

## 7. Đánh giá code/review các PR vừa merge vào `dev` (07–08/12)

Các commit trong đợt: #63 (#58 hoàn cọc), #64 (#52 bỏ QR check-in), #65 (#53 bản địa hoá lỗi), #69 (#56/#57/#59 FM giao việc & PIN chờ bàn giao), #68 (#60 move-out form & refund state từ server), #67 (#50/#51/#55).

- **Không thấy hồi quy** trong phạm vi unit/integration chạy được: BE 395/395, FE 52/52, 5 script browser đạt.
- **#58/#60:** FE đọc STK và trạng thái hoàn cọc từ server, không còn ghi localStorage; khớp với `refundPayout.test.js` và `check-refund-payout.cjs`.
- **#55:** `unitStatistics.js` ưu tiên `physicalStatus`, fallback `status`, không gộp `pending_inspection`/`out_of_service` vào trống/đang thuê — khớp yêu cầu; browser đạt.
- **#70 (mở, sev:high):** rà code cho thấy nguyên nhân cũ (dropdown `value = undefined`) đã được #69 xử lý — select dùng `value={staffDrafts[id] ?? ""}` và option `value={String(st.userId || st.id)}`, `handleAssignStaff` gửi `Number(...)` (`ManagerDashboard.jsx:405–427`). **Cần retest end-to-end rồi đóng issue**; chưa tuyên bố đã sửa.
- **#71 (mở, sev:high):** cổng mở kho yêu cầu credential `Status == Active` (`CustomerRentalService.cs:829`); có thu hồi credential khi trả kho (`FacilityManagerService.Flow6V1.cs:114`, `FacilityStaffService.Flow3And6V1.cs:595`). **Chưa xác minh mọi nhánh trả kho đều thu hồi** → cần retest LiveSql/end-to-end; chưa tuyên bố đã sửa.
- **Không phát hiện lỗi sản phẩm mới** trong phạm vi đã chạy, nên phiên này **không mở GitHub Issue mới**; các lỗi đang mở giữ nguyên theo GitHub.

## 8. Lỗi đang mở (GitHub Issues, repo A)

Tổng **24 issue mở**: 11 `sev:high`, 7 `sev:medium`, 6 `sev:low`; **2 chưa gán người**.

### High (11)

| Issue | Khu vực | Mô tả ngắn |
|---|---|---|
| #71 | be | Flow 3: PIN vẫn mở được cửa sau khi hợp đồng đã trả kho |
| #70 | fe | Flow 2: FM "Giao việc" lại gỡ phân công (dropdown value = undefined) |
| #66 | fe | QR thanh toán trống, copy mã đơn sai, nút kiểm tra gọi mô phỏng SePay *(chưa gán)* |
| #27 | be,fe | 1.2: Không quản lý được chính sách thuê |
| #26 | be,fe | 1.1: Thiếu vai trò Business Operations Manager (BOM) |
| #25 | be | BR-07: Chuyển ô giải phóng ô cũ trước ngày dọn đi |
| #24 | be | E-02: Đơn hết hạn sau khi đã trả một phần không được hoàn tiền |
| #23 | be | E-04: Không giới hạn số lần đăng nhập sai |
| #22 | be | E-07: Khoá mã hoá PIN hardcode trong code public |
| #21 | be | E-15: Đối chiếu tiền SePay so khớp chuỗi con; chống trùng dựa GetHashCode |
| #20 | be | E-01: TransferExpiryWorker có thể huỷ lần chuyển ô đã trả tiền |

### Medium (7)

`#47` (food chỉ đặt kho đông lạnh), `#48` (dữ liệu kho V2 kích thước/giá, thiếu CHECK), `#61` (nhánh `feat/demo-3flows-5roles` lệch dev), `#62` (FM không thấy reservation trước thanh toán — *chưa gán*), `#72` (ước tính hoàn cọc vượt tiền đã trả), `#73` (mã khuyến mại sai mất báo giá, khóa Thanh toán — Flow 1), `#77` (trả kho ghi "Hoàn trả 100% cọc" dù có hư hại).

### Low (6)

`#40` (LiveSql Flow 1-2 fail khi chạy chung DB), `#46` (build với .NET SDK 8.0.1xx lỗi CS0121), `#74` (còn nhãn tiếng Anh trên UI tiếng Việt), `#75` (thẻ mở kho còn QR/token thô), `#76` (từ khoá hàng cấm thiếu), `#78` (nút "Hôm nay" lệch múi giờ).

## 9. PR đang mở

9 PR mở; CI xanh phần lớn (`lint-build`/`build-test` SUCCESS hoặc SKIPPED).

| PR | Nhánh | Review | Ghi chú |
|---|---|---|---|
| #54 | `claude/project-thread-74bsex` | REVIEW_REQUIRED | Playwright e2e 5 vai trò + Flow 1 SePay; CI xanh |
| #49 | `test/e40-isolate-livesql-e68` | REVIEW_REQUIRED | Tách LiveSql E-68 sang class/DB riêng (#40); CI xanh |
| #44 | `fix/storagesv-remove-pricing` | REVIEW_REQUIRED | Cập nhật kích thước kho home, ẩn tab Bảng giá |
| #34 | `docs/srs-use-case-diagram` | **CHANGES_REQUESTED** | Sơ đồ use case UC-01..UC-20 |
| #19 | `main` → `dev` | REVIEW_REQUIRED | Đồng bộ `main` sau release #11 |
| #12 | `docs/error-status-repo-b-commit-msg` | REVIEW_REQUIRED | Log E-56 repo B |
| #10 | `fix/e15-sepay-matching-idempotency` | REVIEW_REQUIRED | Siết so khớp SePay + SHA-256 idempotency (E-15) |
| #7 | `docs/error-status-e40` | REVIEW_REQUIRED | Log E-40 force push repo B |
| #1 | `feat/postgres` | draft | Chuyển SQL Server → PostgreSQL/Supabase |

## 10. Rủi ro tồn dư và phần chưa kiểm thử

- **Chưa chạy LiveSql** (5 nhóm: Booking goods, Refund payout, Storage size, Phase3 Group1/Group2) — trigger/constraint SQL và các luồng DB thật chưa được xác nhận trong phiên này.
- **Chưa chạy 6 test Quarantine** — các ca lỗi đã biết vẫn tách riêng.
- **Không E2E trên DB/thanh toán/email thật** — browser dùng fixture, không chứng minh tích hợp ngân hàng/SMTP thật.
- **Demo 08/12 (Flow 1–3)** đang có lỗi high mở liên quan trực tiếp: **#66** (QR thanh toán trống — Flow 1), **#70** (FM giao việc — Flow 2, cần retest), **#71** (PIN sau trả kho — Flow 3). Ngoài ra **#73** (voucher, medium) ảnh hưởng Flow 1 ngoại lệ.
- **Lệch công cụ** Node 24 / .NET SDK 10 so với CI (Node 22 / SDK 8).

## 11. Khuyến nghị (go/no-go)

**No-go cho demo đầy đủ Flow 1–3** cho tới khi xử lý hoặc vô hiệu hoá ba lỗi high trực tiếp trên luồng demo (**#66, #70, #71**) và retest.

Nếu buộc phải demo ngay, dùng **Go có điều kiện**:
1. **Flow 1:** tránh bước QR thanh toán bị #66 (dùng phương án dự phòng), hoặc sửa #66 trước; tránh nhập voucher sai (#73).
2. **Flow 2:** chỉ demo giao việc sau khi **retest #70** trên `dev` hiện tại (code đã được #69 chỉnh) và xác nhận đạt.
3. **Flow 3:** tránh thao tác mở cửa sau khi đã trả kho cho tới khi **retest #71** đạt.
4. Giữ CI xanh; chạy bộ LiveSql booking/refund/storage-size nếu demo cần DB thật.

## 12. Việc cần làm tiếp

- [x] Retest **#70** trên `dev@468c78f` qua UI — **vẫn FAIL**, đã bổ sung bằng chứng vào issue (mục 14).
- [ ] Retest **#71** trên `dev@468c78f` (chưa chạy trong phiên UI smoke này).
- [ ] Sửa **#66** (QR) và **#73** (voucher) trước demo Flow 1.
- [ ] Chạy LiveSql: `BookingGoodsLiveSqlTests`, `RefundPayoutLiveSqlTests`, `StorageSizeLiveSqlTests` nếu demo dùng DB thật.
- [ ] Phân công 2 issue chưa gán người: **#66**, **#62**.

## 13. Kết luận lượt chạy

Đã pull/đồng bộ `dev` (đã ở `468c78f`, khớp `origin/dev`), chạy lại toàn bộ kiểm thử tương đương CI và bộ browser fixture: **tất cả đạt** (BE 395/395, FE 52/52, lint 0 error, build OK, 5 script browser PASS). Không có lỗi sản phẩm mới. Rủi ro release/demo nằm ở các **issue high đang mở**, đặc biệt #66/#70/#71 cho ba luồng demo. Không commit/push/merge/đóng issue trong lượt này; Vite dev đã được khởi động lại phục vụ kiểm thử.

> **Cập nhật sau lượt chạy (mục 14):** UI smoke thật trên Playwright MCP phát hiện thêm **#79** (tên loại kho V2 bị mojibake, High), **#80/#81** (Low); xác nhận **#70 vẫn tái hiện** trên `dev@468c78f`. Flow 1–3 vẫn chạy được nhưng Flow 2 phải bypass giao việc qua API.

## 14. Bổ sung: UI smoke 5 vai trò + Flow 1–3 bằng Playwright MCP

- **Nhánh / commit:** `dev` @ `468c78f`
- **Thời điểm:** 2026-12-08 07:21–07:30 (SEA), local
- **Môi trường:** Vite `http://localhost:5173` + `app.localhost:5173`, API `http://localhost:51283`, SQL Server `SelfStoragePRN222`
- **Công cụ:** Microsoft Playwright MCP (Chromium), tài khoản `@example.test`, dữ liệu giả; không thanh toán thật
- **Không sửa mã nguồn**; chỉ chạy migration cần thiết và ghi nhận bằng chứng

### Chuẩn bị môi trường (không phải lỗi sản phẩm)
- Backend không chạy lúc bắt đầu (:51283 không listen) → khởi động `dotnet run --project backend/SelfStorageSystem --launch-profile http`; log tại `docs/reports/logs/2026-12-08/backend-run.log`.
- `POST /api/v1/reservations` trả 500 `Invalid column name 'assigned_at' / 'assigned_staff_id'` do DB local chưa áp migration; đã chạy `database/Migration_Reservation_CheckIn_Assignment.sql` (đúng script trong repo) rồi thao tác lại thành công.
- Google GSI trả 403 trên localhost: bỏ qua nút Google, dùng đăng nhập email/mật khẩu demo.

### Kết quả theo luồng
| Bước | Kết quả | Bằng chứng |
|---|---|---|
| Flow 1 — đặt kho customer.two, báo giá 250.000 đ, QR SePay, giả lập thanh toán | PASS phần UI; invoice `INV-20261208-01002` ghi nhận, reservation `RSV-20261208-01002` confirmed | `01-quote-step.png`, `02-qr-payment.png` |
| Flow 2 — FM giao việc cho staff | **FAIL qua UI** (issue #70, retest vẫn lỗi) — payload gửi `staffUserId: null`; bypass bằng API cùng endpoint với `{"staffUserId":3}` để chạy tiếp | — |
| Flow 2 — staff KYC & bàn giao với CCCD đã đăng ký (giả) `079200000002` | PASS: reservation `converted`, agreement `AGR-HCM-20261208-0002` `active` + `checked_in_at`, unit `V2-HCM-TD-STD-S-1` `occupied`, credential PIN `active` | `03-staff-dashboard.png`, `04-handover-form.png`, `05-handover-success.png` |
| Flow 3 — "Kho của tôi" hiển thị hợp đồng active, cọc 100.000 đ, hạn 08/01/2027 | PASS | `06-customer-active-unit.png` |
| Flow 3 — Thẻ mở kho & PIN | PASS một phần: thẻ QR + trạng thái khóa hiển thị, modal nhập PIN chặn khi <4 ký tự; không thể xác nhận mở cửa vì PIN chỉ lưu dạng hash/mã hóa — **BLOCKED** cho bước xác thực PIN | — |
| Flow 3 — hóa đơn | PASS: hóa đơn 250.000 đ hiển thị trong "Thanh toán & hóa đơn" | `07-customer-billing.png` |
| Flow 3 — ước tính hoàn cọc | PASS số liệu (cọc 100.000 đ, thực nhận 100.000 đ); phát hiện lỗi nhãn (bên dưới) | `08-refund-preview.png` |
| Flow 3 — panel chuyển kho | PASS hiển thị; **không submit** để tránh hệ quả BR-07 khi chưa chốt quy trình | — |
| Smoke 5 vai trò | Customer, Staff, Manager, Operations (`/ops/dashboard`), Admin (`/admin/dashboard`, `/admin/users`) đều tải được, 0 console error ở Ops/Admin | `00-customer-dashboard.png`, `09-ops-dashboard.png`, `10-admin-dashboard.png` |

### Lỗi phát hiện trong lượt này
| Issue | Mức | Mô tả |
|---|---|---|
| **#70** (comment) | High | FM "Giao việc" gửi `staffUserId: null` → gỡ phân công, staff không thấy đơn; blocker Flow 2 qua UI |
| **#79** (mới) | High | Tên 6 loại kho V2 (id 9–14) bị mojibake trong DB/UI do seed UTF-8 không BOM (`Kho th?ng Nh?`…); bước 2 booking che lỗi vì dùng nhãn FE |
| **#80** (mới) | Low | `pattern` số điện thoại không hợp lệ dưới cờ `/v` → tắt kiểm tra định dạng, lỗi console |
| **#81** (mới) | Low | Ước tính hoàn cọc hiển thị hai dòng cùng nhãn "Khấu trừ" (phí vệ sinh và phí sửa chữa dùng chung khóa dịch) |
| **#74** (comment) | Low | Bổ sung chuỗi tiếng Anh trên UI VI: nhãn "Deposit Balance / Unused Rent Refund / Early Termination Fee" và toast "Payment confirmed — Reservation …" |

### Ghi chú
- `GET /api/v1/rentals/{id}/transfer` trả 404 khi chưa có yêu cầu chuyển — FE đã bắt 404 và coi là trạng thái bình thường (`rentalApi.js:118-126`); console log 404 không phải lỗi.
- Modal mở kho yêu cầu nhập đúng PIN tại cửa; không thể kiểm thử end-to-end nếu không biết PIN (chỉ lưu hash/AES), nên ghi BLOCKED thay vì PASS.
- Toàn bộ ảnh chụp nằm trong `docs/reports/logs/2026-12-08/screens/`.
