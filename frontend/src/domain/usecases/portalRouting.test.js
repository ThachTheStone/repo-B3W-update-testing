import { test } from "node:test";
import assert from "node:assert/strict";
import { getPortalOrigins, getPortalRedirect } from "../../config/portalOrigins.js";
import { getDefaultRouteForUser } from "../../constants/roles.js";

test("local and production portals have separate origins", () => {
  assert.deepEqual(getPortalOrigins("http://localhost:5175"), { site: "http://localhost:5175", app: "http://app.localhost:5175" });
  assert.deepEqual(getPortalOrigins("https://app.gobox.com"), { site: "https://gobox.com", app: "https://app.gobox.com" });
  assert.deepEqual(getPortalOrigins("https://preview.example", { VITE_SITE_ORIGIN: "https://site.example", VITE_APP_ORIGIN: "https://app.example" }), { site: "https://site.example", app: "https://app.example" });
});
test("deep links cross hosts with query and hash preserved and do not loop", () => {
  const portals = getPortalOrigins("https://gobox.com");
  const url = new URL("https://gobox.com/storage-detail?id=42#booking");
  assert.equal(getPortalRedirect(url, portals), "https://app.gobox.com/storage-detail?id=42#booking");
  assert.equal(getPortalRedirect(new URL("https://app.gobox.com/dashboard"), portals), null);
  assert.equal(getPortalRedirect(new URL("https://app.gobox.com/"), portals), null);
  assert.equal(getPortalRedirect(new URL("https://app.gobox.com/home#sizes"), portals), "https://gobox.com/home#sizes");
  assert.equal(getPortalRedirect(new URL("https://gobox.com/"), portals), null);
  assert.equal(getPortalRedirect(new URL("https://gobox.com/contact"), portals), null);
  assert.equal(getPortalRedirect(new URL("https://app.gobox.com/contact"), portals), "https://gobox.com/contact");
});
test("customer login opens the customer home page and all 5 role destinations are separated", () => {
  assert.equal(getDefaultRouteForUser({ roles: ["storage_customer"] }), "/dashboard");
  assert.equal(getDefaultRouteForUser({ roles: ["facility_staff"] }), "/staff-dashboard");
  assert.equal(getDefaultRouteForUser({ roles: ["facility_manager"] }), "/manager-dashboard");
  assert.equal(getDefaultRouteForUser({ roles: ["business_operations_manager"] }), "/ops-overview");
  assert.equal(getDefaultRouteForUser({ roles: ["system_administrator"] }), "/admin-users");
});
