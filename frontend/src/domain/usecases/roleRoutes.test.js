import { test } from "node:test";
import assert from "node:assert/strict";
import { canonicalPath, LEGACY_ROUTES } from "../../constants/routePaths.js";
import { resolveLoginDestination } from "./loginDestination.js";
import { getDefaultRouteForUser } from "../../constants/roles.js";

test("legacy aliases preserve dynamic IDs, query and hash without redirect loops", () => {
  for (const [old, target] of Object.entries(LEGACY_ROUTES)) {
    assert.equal(canonicalPath(old + "?step=details#payment"), target + "?step=details#payment");
    assert.equal(canonicalPath(target), target);
  }
  assert.equal(canonicalPath("/reservations/42?invoiceId=7#payment"), "/customer/reservations/42?invoiceId=7#payment");
  assert.equal(canonicalPath("/admin/users/42"), "/admin/users/42");
  assert.equal(canonicalPath("/dashboard-other"), "/dashboard-other");
});
test("all five roles have destinations; unknown roles fail closed; admin wins multi-role", () => {
  for (const [role, expected] of [["storage_customer","customer"],["facility_staff","staff"],["facility_manager","manager"],["business_operations_manager","ops"],["system_administrator","admin"]]) {
    const user = { roles:[role] };
    assert.equal(getDefaultRouteForUser(user), `/${expected}/dashboard`);
    assert.equal(resolveLoginDestination(user,"/customer/my-units"), role === "storage_customer" ? "/customer/my-units" : `/${expected}/dashboard`);
  }
  assert.equal(getDefaultRouteForUser({roles:["BusinessOperationsManager"]}), "/ops/dashboard");
  assert.equal(getDefaultRouteForUser({roles:["unknown"]}), "/access-denied");
  assert.equal(getDefaultRouteForUser({roles:["facility_manager","system_administrator"]}), "/admin/dashboard");
});
test("login next respects role boundaries and preserves deep links", () => {
  const customer = {roles:["storage_customer"]};
  assert.equal(resolveLoginDestination(customer,"/unknown-storage?step=details&unitTypeId=1#form"), "/customer/booking?step=details&unitTypeId=1#form");
  for(const next of ["/admin/users", "//evil.test", "/home", "/auth-handoff", "/not-a-page"]) assert.equal(resolveLoginDestination(customer,next), "/customer/dashboard");
  assert.equal(resolveLoginDestination({roles:["facility_manager"]},"/staff/inspections"), "/staff/inspections");
  assert.equal(resolveLoginDestination({roles:["system_administrator"]},"/manager/units"), "/manager/units");
  assert.equal(resolveLoginDestination({roles:["facility_staff"]},"/account/profile"), "/account/profile");
});

test("BOM has its own portal and cannot return into facility or admin portals", () => {
  for (const role of ["business_operations_manager", "BusinessOperationsManager", "operations"]) {
    const user = { roles: [role] };
    assert.equal(getDefaultRouteForUser(user), "/ops/dashboard");
    assert.equal(resolveLoginDestination(user, "/manager/units"), "/ops/dashboard");
    assert.equal(resolveLoginDestination(user, "/admin/users"), "/ops/dashboard");
    assert.equal(resolveLoginDestination(user, "/ops-facilities/7?q=1#tab"), "/ops/facilities/7?q=1#tab");
  }
  assert.equal(resolveLoginDestination({roles:["manager"]}, "/ops/pricing"), "/manager/dashboard");
});
