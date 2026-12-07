const { chromium } = require('playwright');
const assert = require('node:assert/strict');
const base = process.env.TEST_BASE_URL || 'http://localhost:5173';

(async () => {
  const browser = await chromium.launch({ channel: 'msedge', headless: true });
  try {
    const page = await browser.newPage();
    page.setDefaultTimeout(15000);
    const errors = [];
    page.on('pageerror', error => errors.push(error.message));
    const user = { id: 3, fullName: 'Staff fixture', roles: ['Staff'], email: 'staff@example.test' };
    await page.addInitScript(user => {
      sessionStorage.setItem('accessToken', 'fixture');
      sessionStorage.setItem('currentUser', JSON.stringify(user));
      localStorage.setItem('app_language', 'vi');
    }, user);
    await page.route('**/hubs/**', route => route.abort());
    await page.route(/^https?:\/\/[^/]+\/api\//, route => {
      const path = new URL(route.request().url()).pathname;
      const data = path.endsWith('/auth/me') ? user
        : path.endsWith('/my-facility') ? { facilityId: 1, facilityName: 'Test facility' }
        : path.endsWith('/facilities') ? [{ id: 1, name: 'Test facility' }]
        : path.endsWith('/staff/units') ? ['available', 'available', 'occupied', 'reserved', 'cleaning', 'maintenance']
          .map((physicalStatus, index) => ({ id: index + 1, unitCode: `TEST-${index}`, physicalStatus }))
        : [];
      return route.fulfill({ json: { success: true, data } });
    });
    await page.goto(`${base}/staff/dashboard`);
    await page.getByText('17%', { exact: true }).waitFor();
    const counts = page.locator('.grid-cols-5 > div > span:first-child');
    assert.deepEqual((await counts.allTextContents()).map(x => x.trim()), ['2', '1', '1', '1', '1']);
    assert.deepEqual(errors, []);
    console.log('Staff API physicalStatus: KPI 17%, counts 2/1/1/1/1 PASS');
  } finally {
    await browser.close();
  }
})().catch(error => { console.error(error); process.exitCode = 1; });
