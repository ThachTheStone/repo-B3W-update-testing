import assert from 'node:assert/strict';
import { chromium } from 'playwright';

const site = process.env.TEST_SITE_ORIGIN || 'http://localhost:5175';
const app = process.env.TEST_APP_ORIGIN || 'http://app.localhost:5175';
const browser = await chromium.launch({ headless: true, ...(process.env.TEST_BROWSER_PATH ? { executablePath: process.env.TEST_BROWSER_PATH } : { channel: process.env.TEST_BROWSER || 'msedge' }) });
const context = await browser.newContext();
// Reproduce blocked embedded storage without changing the user's browser settings.
await context.addInitScript(() => {
  if (window !== window.top) {
    for (const key of ["localStorage", "sessionStorage"]) {
      Object.defineProperty(window, key, { get() { throw new DOMException("Embedded storage blocked", "SecurityError"); } });
    }
  }
});
const user = { id: 999, fullName: 'Portal Session Test', email: 'portal@example.test', roles: ['storage_customer'], phoneNumber: '0900000000', identityNumber: '000000000000' };
let expired = false;
await context.route(/\/api\/v1\//, async (route) => {
  const url = route.request().url();
  if (url.endsWith('/auth/me')) {
    return route.fulfill({ status: expired ? 401 : 200, json: expired ? { message: 'Expired test session' } : { success: true, data: user } });
  }
  if (url.endsWith('/auth/login')) return route.fulfill({ json: { success: true, data: { accessToken: 'test-only', user } } });
  return route.fulfill({ json: { success: true, data: [] } });
});
await context.route('**/hubs/**', (route) => route.abort());
await context.route('**/accounts.google.com/**', (route) => route.abort());
const page = await context.newPage();
page.setDefaultTimeout(12000);
try {
  await page.goto(`${app}/login`);
  await page.locator('input[type=email]').fill(user.email);
  await page.locator('input[type=password]').fill('test-only');
  await page.locator('button[type=submit]').first().click();
  await page.waitForURL(`${app}/dashboard`);
  await page.locator(`header a[href="${site}/home"]`).click();
  await page.waitForURL(`${site}/home`);
  const dashboard = page.locator(`header a[href="${app}/login"]`);
  await dashboard.waitFor();
  assert.match(await dashboard.innerText(), /Đặt kho ngay/);
  assert.equal(await page.locator("header").getByText(user.fullName, { exact: true }).count(), 0);
  assert.equal(await page.locator('header').getByText('Đăng nhập', { exact: true }).count(), 0);
  assert.equal(await page.evaluate(() => localStorage.getItem('accessToken')), null);
  assert.equal(page.frames().length, 1);
  // Legacy messages must no longer affect the public account.
  await page.evaluate(() => window.postMessage({ type: 'gobox:session-status', account: { name: 'Spoofed', destination: '/dashboard' } }, location.origin));
  assert.match(await dashboard.innerText(), /Đặt kho ngay/);
  assert.equal(await page.locator("header").getByText(user.fullName, { exact: true }).count(), 0);
  await page.reload();
  await dashboard.waitFor();
  await dashboard.click();
  await page.waitForURL(`${app}/dashboard`);
  assert.equal(await page.evaluate(() => localStorage.getItem('accessToken')), 'test-only');
  await page.goto(`${app}/login`);
  await page.waitForURL(`${app}/dashboard`);
  await page.locator(`header a[href="${site}/home"]`).click();
  await dashboard.waitFor();
  await page.goto(`${site}/home?source=test#sizes`);
  await dashboard.waitFor();
  await page.waitForURL(`${site}/home?source=test#sizes`);
  expired = true;
  await page.reload();
  await page.locator(`header a[href="${app}/login"]`).waitFor();
  await page.waitForFunction(() => !document.querySelector('header a[href$="/dashboard"]'));
  await dashboard.click();
  await page.waitForURL(`${app}/login`);
  await page.locator("input[type=email]").waitFor();
  console.log('PASS: dashboard → home → dashboard, booking CTA without account name, reload, existing login, blocked embedded storage, origin isolation, query/hash restoration and expired session.');
} finally {
  await browser.close();
}
