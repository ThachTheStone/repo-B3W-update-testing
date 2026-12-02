# Initial issues — baseline review (01/12/2026)

This list comes from reading the code on the baseline (branch `main`, commit `c3bab26`) and starting it locally. It compares the code against the teacher's requirements (5 roles, Flows 1–7). None of the business flows have been run end to end yet. Use [TESTING.md](TESTING.md) to confirm each item.

Priority: **High** = blocks a required (must-have) feature or the demo. **Medium** = a feature is incomplete or a business rule is wrong. **Low** = code quality or maintenance.

## 1. Gaps against the teacher's requirements

| # | Problem | Requirement affected | Where | Priority |
|---|---|---|---|---|
| 1.1 | The **Business Operations Manager role does not exist**. It was merged into Facility Manager (`[Obsolete]` constant). Its features are split between Manager and Admin. | Role 4, Flow 4 | `backend/SelfStorageSystem.Domain/Constants/RoleConstants.cs` | High |
| 1.2 | **Rental policies cannot be managed.** Deposit, renewal, cancellation, return and overdue rules live only in config (`RentalSettings`, `ReservationSettings`), in constants (`RentalPolicyConstants`) or as seeded `PolicyVersion` rows. No API or screen creates or edits them. The fee catalog is the exception: Manager and Admin can create and edit fees through `PUT pricing/fees` (screen `ManagerPricing.jsx`), but the late fee is locked (see 1.3). | Role 4 "set general rental policies", Flow 4 | `Application/Settings/RentalSettings.cs`, `Domain/Constants/RentalConstants.cs`, `Domain/Entities/PolicyVersion.cs` | High |
| 1.3 | **The late-fee rule is fixed in code** (must be 150% of daily rent). Managers cannot set a different overdue fee or waiver policy, except a waiver on individual delinquency cases. | Role 4 "manage overdue fees", Flow 4 | `Domain/Errors/OperationsErrors.cs` (`InvalidLateFee`) | Medium |
| 1.4 | **Report export is limited.** One CSV export exists on the Admin dashboard (per-facility figures). There is no filtering or export by unit type or rental status. | Role 4 "view and export system-wide reports" | `frontend/src/pages/AdminDashboard.jsx` | Medium |
| 1.5 | **Check-in appointments are not implemented.** An `Appointment` entity exists but no service uses it. Check-in is based on the reservation and QR code, not a scheduled appointment slot (see also BR-05). | Customer "check in based on the scheduled appointment", Flow 2 | `Domain/Entities/Appointment.cs` | Medium |
| 1.6 | **The staff "daily list" is not filtered by day.** The staff dashboard lists check-ins, move-outs and tickets, but not "today's" customers to receive, return or support. | Staff "track the daily list" | `frontend/src/pages/StaffDashboard.jsx` | Low |

## 2. Environment limits that block testing

| # | Problem | Effect | Priority |
|---|---|---|---|
| 2.1 | **Payment (SePay / VietQR) is not configured.** | No reservation can become paid, so check-in (Flow 2), rented-unit management (Flow 3), renewal (Flow 6) and most of Flow 7 cannot be tested end to end. We need a sandbox or a documented test-webhook procedure. | High |
| 2.2 | **Email OTP and Google login are not configured.** | New customer registration with OTP cannot be tested; only demo accounts work. | Medium |
| 2.3 | **There is no test data for active, overdue or expiring rentals.** | Flow 6 (overdue, delinquency, liquidation) depends on dates passing. Without seeded cases, testers are tempted to edit the database, which proves nothing. | Medium |

## 3. Known business-rule bugs (from TESTING.md, not yet fixed)

| ID | Problem | Priority |
|---|---|---|
| BR-07 | A unit transfer (free or paid branch) can complete immediately and **release the old unit before the real move-out/handover date**, while the customer's goods may still be inside. | High |
| BR-06 | No flow to assess, approve and pay compensation for damaged goods; only rent/deposit refunds exist. | Medium |
| BR-05 | Reservations are not tied to a staffed time slot, so nobody guarantees staff are present at check-in. | Medium |
| BR-04 | Stored items are declared by the customer only; staff cannot confirm or reject quantities. | Medium |
| BR-03 | Staff cannot request a shift swap; managers cannot approve one. | Low |
| BR-02 | Access logs exist, but there is no statistics view by hour to plan shifts. | Low |
| BR-01 | The transfer limit (default 2 per agreement) can only be changed in config, not by an admin screen. | Low |

## 4. Technical and code-quality issues

| # | Problem | Where | Priority |
|---|---|---|---|
| 4.1 | **Decimal columns have no explicit precision.** EF Core warns at every startup. Values fall back to `decimal(18,2)`, so area/size values with more than 2 decimals are silently rounded. Fix with `.HasPrecision(...)` in the model configuration and a migration. Fields: `PricingConfig.PricePerSquareMeter`, `StorageCategory.SurchargeAmount`, `StorageUnit.BasePricePerSqm`, `CategorySurcharge`, `CustomAreaM2`, `CustomHeightM`, `CustomLengthM`, `CustomWidthM`, `CustomMonthlyRate`. | `backend/SelfStorageSystem.Infrastructure/Persistence` | Medium |
| 4.2 | ~~**npm reports 5 high-severity vulnerabilities**~~ **Re-checked 01/12/2026:** `npm audit` now reports 0 vulnerabilities. Keep `npm audit` in CI to catch new ones. | `frontend/package.json` | Low |
| 4.3 | **Two parallel API versions.** Part of the Staff and Manager features exist twice, under `/api/...` and `/api/v1/...`: `StaffController` has 36 endpoints and `StaffV1Controller` 19; `ManagerController` has 57 and `ManagerV1Controller` 7. Some routes overlap (e.g. `my-facility`, `units`). Overlapping fixes must be applied twice, and the two can drift apart. Decide which one the frontend uses and retire the other. | `backend/SelfStorageSystem/Controllers` | Medium |
| 4.4 | **Duplicate role names.** Roles are checked both by code (`facility_manager`) and by display name (`Manager`). It works today because the JWT contains both, but it is easy to break. Use one set of constants everywhere. | `RoleConstants.cs`, `JwtTokenService.cs`, `[Authorize(Roles = "Manager")]` in V1 controllers | Low |
| 4.5 | **Mixed Vietnamese and English error messages.** Some API errors are in Vietnamese, most are in English, so the UI shows inconsistent messages. | `backend/SelfStorageSystem.Domain/Errors/*.cs` | Low |
| 4.6 | **Nullable warning CS8602** (possible null dereference) at build time. | `FacilityManagerService.Agreements.cs:211` | Low |
| 4.7 | **Very verbose SQL logging in Development.** Background jobs log full SQL queries every 30–60 s, which buries real errors in the console. No `Logging` section exists, so EF Core logs at the default `Information` level. Add a `Logging` section that sets `Microsoft.EntityFrameworkCore.Database.Command` to `Warning`. Put it in `appsettings.example.json`: `appsettings.json` is ignored by Git and generated from the example by `scripts/setup-local.ps1`, so a change there would not reach the team. | `backend/SelfStorageSystem/appsettings.example.json` | Low |
| 4.8 | **10 automated tests fail.** Run on 01/12/2026: 338 tests, 325 passed, 13 failed. 3 failures need a live SQL Server (`LiveSqlServer_*`); **10 are real failures** (e.g. `ChangePinAsync_ShouldSucceedAndReturnPendingSyncStatus_WhenValid`, `EnumDbMapper_RoleCode_...`, `SelfStorageDbContext_ModelMatchesClean58TableSchemaAndConstraints`). Also, 22 of 28 test files use EF InMemory, which does not run triggers or constraints. | `backend/SelfStorageSystem.Tests` | High |
| 4.9 | **EF model and migrations are out of sync.** `dotnet ef migrations has-pending-model-changes` fails: "Changes have been made to the model since the last migration". The `StorageUnit.Custom*` / `PricingConfig` changes exist only in the hand-written `database/Migration_Add_StorageUnitCustomFields_And_PricingConfig.sql`; `PricingConfig` is in `SelfStorageDbContext` but not in the model snapshot. The backend CI (`backend-ci.yml`: restore, build, test) does not check this, so the drift goes unnoticed. Add a migration, and add a `dotnet ef migrations has-pending-model-changes` step to CI. | `Infrastructure/Persistence/Migrations`, `database/*.sql` | High |
| 4.10 | **The 35 database triggers exist only in the SQL script, not in EF migrations.** The migration contains 0 trigger statements; `SelfStoragePRN222_SQLServer_CleanInstall.sql` has 35 (`trg_unit_allocation_no_overlap`, `trg_agreement_status_transition`, `trg_invoice_lines_refresh_totals`, `trg_payments_refresh_invoices`…). A database created with `dotnet ef database update` has no double-booking guard, no status-transition guard and no invoice total recalculation. Move the triggers into a migration with `migrationBuilder.Sql(...)`, or move the rules into C# and drop them. | `database/SelfStoragePRN222_SQLServer_CleanInstall.sql` | High |
| 4.11 | **.NET 8 is out of support** since 10/11/2026 (no more security patches). Upgrade to .NET 10 LTS in a separate PR once CI is green. | `backend/*/*.csproj` | Low |

Technology background for these items: [TECH_STACK_ASSESSMENT.md](TECH_STACK_ASSESSMENT.md).

## Suggested order

1. Get a payment sandbox or a test-webhook procedure (2.1) so Flows 2, 3, 6 and 7 can be tested at all.
2. Run the automated tests (4.8) and the manual smoke test to get a real baseline.
3. Contain BR-07 (transfer releases the old unit early).
4. Add the Business Operations Manager role (1.1) and policy management (1.2), because they are must-have for Flow 4.
5. Then appointments (1.5 / BR-05), report export (1.4) and the remaining BR items.
6. Clean up technical issues (section 4) along the way.
