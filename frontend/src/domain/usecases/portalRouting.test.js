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
test("customer login opens the customer home page and staff role destinations are preserved", () => {
  assert.equal(getDefaultRouteForUser({ roles: ["storage_customer"] }), "/customer/dashboard");
  assert.equal(getDefaultRouteForUser({ roles: ["facility_staff"] }), "/staff/dashboard");
  assert.equal(getDefaultRouteForUser({ roles: ["facility_manager"] }), "/manager/dashboard");
  assert.equal(getDefaultRouteForUser({ roles: ["system_administrator"] }), "/admin/dashboard");
});

test("shared origin never redirects between portals for root, unknown or deep links", () => {
  const origins = getPortalOrigins("https://shared.example", { VITE_SITE_ORIGIN: "https://shared.example", VITE_APP_ORIGIN: "https://shared.example" });
  for (const path of ["/", "/missing", "/home", "/customer/my-units?x=1#details"]) assert.equal(getPortalRedirect(new URL(`https://shared.example${path}`), origins), null);
});
test("HTTPS local origins preserve default port rather than forcing HTTP port 80", () => {
  assert.deepEqual(getPortalOrigins("https://localhost"), {site:"https://localhost",app:"https://app.localhost"});
  assert.deepEqual(getPortalOrigins("http://localhost"), {site:"http://localhost",app:"http://app.localhost"});
});

test("public prices work on both hosts and locations keep query and hash", () => {
  const origins = getPortalOrigins("https://gobox.com");
  for (const host of [origins.site, origins.app]) {
    for (const path of ["/storage", "/storage/9?facilityId=2#details"]) {
      assert.equal(getPortalRedirect(new URL(host + path), origins), null);
    }
  }
  assert.equal(getPortalRedirect(new URL("https://app.gobox.com/locations?city=HN#locations"), origins), "https://gobox.com/locations?city=HN#locations");
});
