import { test } from "node:test";
import assert from "node:assert/strict";
import { loginReturnPath } from "./loginDestination.js";
test("landing-page login uses role dashboard, including single-origin local", () => {
  for (const path of ["/home", "/home#about", "/login", "/", "/contact"]) assert.equal(loginReturnPath(path), "");
});
test("booking deep links survive login while external redirects are rejected", () => {
  assert.equal(loginReturnPath("/customer/booking?step=details&unitTypeId=1"), "/customer/booking?step=details&unitTypeId=1");
  for (const path of ["https://other.test", "//other.test", "/\\other.test", "/auth-handoff"]) assert.equal(loginReturnPath(path), "");
});
