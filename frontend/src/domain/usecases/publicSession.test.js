import { test } from "node:test";
import assert from "node:assert/strict";
import { readSessionResult, SESSION_RESULT_PREFIX } from "../../config/publicSession.js";
const pending = { nonce: "expected" };
const encode = (value) => SESSION_RESULT_PREFIX + encodeURIComponent(JSON.stringify(value));
test("only matching callbacks and known dashboard paths update display state", () => {
  assert.deepEqual(readSessionResult(encode({ nonce: "expected", account: { name: "Minh Anh", destination: "/dashboard", token: "must-not-be-copied" } }), pending), { name: "Minh Anh", destination: "/dashboard" });
  assert.equal(readSessionResult(encode({ nonce: "expected", account: null }), pending), null);
  assert.equal(readSessionResult(encode({ nonce: "wrong", account: null }), pending), undefined);
  assert.equal(readSessionResult(encode({ nonce: "expected", account: { name: "Fake", destination: "https://example.com" } }), pending), undefined);
  assert.equal(readSessionResult("#gobox-session=%broken", pending), undefined);
  assert.equal(readSessionResult(encode({ nonce: "expected", account: null }), null), undefined);
});
