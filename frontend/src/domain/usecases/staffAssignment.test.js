import test from "node:test";
import assert from "node:assert/strict";
import { getStaffOptionId, toStaffUserId } from "./staffAssignment.js";

test("staff option id reads employeeId returned by the facility staff API", () => {
  assert.equal(getStaffOptionId({ employeeId: 3, fullName: "Le Hoang Staff", email: "staff.hcm@example.test" }), "3");
  assert.equal(getStaffOptionId({ userId: 7 }), "7");
  assert.equal(getStaffOptionId({ id: 9 }), "9");
  assert.equal(getStaffOptionId({ employeeId: 3, userId: 7, id: 9 }), "3");
  assert.equal(getStaffOptionId({ fullName: "No id" }), "");
  assert.equal(getStaffOptionId(null), "");
});

test("selected staff value becomes a valid staffUserId and never a silent null", () => {
  assert.deepEqual(toStaffUserId("3"), { ok: true, value: 3 });
  assert.deepEqual(toStaffUserId(""), { ok: true, value: null });
  assert.deepEqual(toStaffUserId(undefined), { ok: true, value: null });
  assert.deepEqual(toStaffUserId("undefined"), { ok: false, value: null });
  assert.deepEqual(toStaffUserId("NaN"), { ok: false, value: null });
  assert.deepEqual(toStaffUserId("0"), { ok: false, value: null });
  assert.deepEqual(toStaffUserId("2.5"), { ok: false, value: null });
});
