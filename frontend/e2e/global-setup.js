import { API_URL } from "./fixtures/env.js";
import { CUSTOMER, TEST_PASSWORD } from "./fixtures/accounts.js";

// Fail fast with a clear message when the backend or the seeded test accounts are missing,
// instead of 30 s timeouts in every test.
export default async function globalSetup() {
  let res;
  try {
    res = await fetch(`${API_URL}/v1/auth/login`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ email: CUSTOMER.email, password: TEST_PASSWORD }),
    });
  } catch (err) {
    throw new Error(`E2E: backend không chạy ở ${API_URL} (${err.cause?.code || err.message}). Chạy API trước, xem e2e/README.md.`);
  }
  if (!res.ok) throw new Error(`E2E: không đăng nhập được ${CUSTOMER.email} qua API (HTTP ${res.status}). Đã chạy database/Local_Test_Accounts.sql chưa?`);
}
