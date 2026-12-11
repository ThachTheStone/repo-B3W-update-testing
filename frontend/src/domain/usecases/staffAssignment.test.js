import test from "node:test";
import assert from "node:assert/strict";
import { parseStaffSelection, staffOptionId } from "./staffAssignment.js";

test("#70: staff option id reads employeeId from the facility staff API", () => {
  assert.equal(staffOptionId({ employeeId: 3, fullName: "Le Hoang Staff" }), "3");
  assert.equal(staffOptionId({ userId: 4 }), "4");
  assert.equal(staffOptionId({ id: 5 }), "5");
  assert.equal(staffOptionId({}), "");
});

test("#70: a broken selection never becomes an un-assign", () => {
  assert.deepEqual(parseStaffSelection(""), { ok: true, staffUserId: null });
  assert.deepEqual(parseStaffSelection("3"), { ok: true, staffUserId: 3 });
  assert.equal(parseStaffSelection("undefined").ok, false);
  assert.equal(parseStaffSelection("0").ok, false);
});
