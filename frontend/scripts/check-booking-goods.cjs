const { chromium } = require('playwright');
const assert = require('node:assert/strict');
const base = process.env.TEST_BASE_URL || 'http://localhost:5173';
const user = { id: 1, roles: ['Customer'], fullName: 'Review fixture', email: 'review@example.test', phoneNumber: '0900000001' };
const facility = { id: 2, name: 'Review facility' };
const type = { id: 1, code: 'STD-S', storageMode: 'standard', sizeCode: 'small', name: 'Storage S', areaM2: 4, widthM: 2, lengthM: 2, heightM: 2.5, volumeM3: 10 };
const quote = { rentSubtotal: 1234567, durationMonths: 1, totalTaxAmount: 0, depositAmount: 0, discountAmount: 0, bookingFee: 0, firstPaymentAmount: 1234567, totalContractAmount: 1234567 };
(async () => {
  const browser = await chromium.launch({ headless: true, channel: 'msedge' });
  try {
    for (const lang of ['vi', 'en']) {
      const context = await browser.newContext();
      const page = await context.newPage();
      page.setDefaultTimeout(12000);
      await page.addInitScript(({ user, lang }) => {
        if (!sessionStorage.getItem('fixtureReady')) {
          sessionStorage.setItem('accessToken', 'fixture');
          sessionStorage.setItem('currentUser', JSON.stringify(user));
          sessionStorage.setItem('fixtureReady', 'true');
        }
        localStorage.setItem('app_language', lang);
      }, { user, lang });
      let quoteMode = 'error', quoteCalls = 0, mutations = 0;
      await page.route('**/api/v1/**', async route => {
        const path = new URL(route.request().url()).pathname;
        if (path.endsWith('/pricing/quote')) {
          quoteCalls++;
          await new Promise(resolve => setTimeout(resolve, 400));
          return route.fulfill(quoteMode === 'error'
            ? { status: 503, json: { message: 'Quote fixture unavailable' } }
            : { json: { success: true, data: quote } });
        }
        if (route.request().method() !== 'GET') mutations++;
        const data = path.endsWith('/auth/me') ? user : path.endsWith('/facilities') ? [facility] : path.endsWith('/unit-types') ? [type] : path.endsWith('/facilities/2') ? { ...facility, unitTypes: [{unitTypeId:1,totalUnitCount:2,availableUnitCount:2,monthlyRate:100000}] } : path.endsWith('/units/available') ? [{id:1,unitTypeId:1,monthlyRate:100000}] : [];
        return route.fulfill({ json: { success: true, data } });
      });
      await page.goto(`${base}/customer/booking?step=details&facilityId=2&unitTypeId=1`);

      const panel = page.locator('.booking-goods');
      assert.equal(await panel.locator('input[type="checkbox"]').count(), 0);
      await panel.locator('.goods-trigger').click();
      const search = panel.locator('input[type="search"]');
      await search.fill('quan ao');
      assert.equal(await panel.locator('input[type="checkbox"]').count(), 1);
      await panel.locator('.goods-options label span').click();
      assert.equal(await panel.locator('input[value="clothing"]').isChecked(), true);
      assert.equal(await panel.locator('.goods-dropdown').isVisible(), true);
      await search.fill('');
      await panel.locator('.goods-options label').filter({has: page.locator('input[value="other"]')}).locator('span').click();
      assert.equal(await panel.locator('.goods-dropdown').isVisible(), true);
      assert.equal(await panel.locator('textarea').getAttribute('required'), '');
      const searchBox = await search.boundingBox();
      const optionsBox = await panel.locator('.goods-options').boundingBox();
      assert.ok(searchBox.y < optionsBox.y);
      assert.ok(await panel.locator('.goods-options').evaluate(el => el.scrollHeight > el.clientHeight));
      const list = panel.locator('.goods-options');
      await list.evaluate(el => { el.scrollTop = 0; });
      await search.hover();
      await page.waitForTimeout(300);
      const pageY = await page.evaluate(() => window.scrollY);
      await page.mouse.wheel(0, 90);
      await page.waitForTimeout(200);
      assert.ok(await list.evaluate(el => el.scrollTop > 0), 'wheel over search scrolls list');
      await list.hover();
      await page.mouse.wheel(0, 2000);
      await page.waitForTimeout(200);
      await page.mouse.wheel(0, 2000);
      await page.waitForTimeout(200);
      assert.ok(Math.abs(await page.evaluate(() => window.scrollY) - pageY) < 2, 'page stays still at bottom');
      await page.mouse.wheel(0, -2000);
      await page.waitForTimeout(200);
      await page.mouse.wheel(0, -2000);
      await page.waitForTimeout(200);
      assert.equal(await list.evaluate(el => el.scrollTop), 0);
      assert.ok(Math.abs(await page.evaluate(() => window.scrollY) - pageY) < 2, 'page stays still at top');
      await panel.locator('.goods-done').click();
      await page.locator('input[autocomplete="name"]').fill(user.fullName);
      await page.locator('input[type="email"]').fill(user.email);
      await page.locator('input[type="tel"]').fill(user.phoneNumber);
      await page.locator('[role="gridcell"] button:not([disabled])').first().click();
      assert.equal(await page.locator('input[name="time"]').count(), 0);
      for (const text of ['Ma túy', 'Ma tuý', 'ma tuy', 'MA   TUY', 'ma-tuý', 'ma tu\u0301y']) {
        await panel.locator('textarea').fill(text);
        assert.equal(await page.locator('.booking-next').isDisabled(), true, text);
        assert.equal(await panel.locator('textarea').getAttribute('aria-invalid'), 'true');
        assert.equal(quoteCalls, 0);
      }
      for (const text of ['Burgundy sofa', 'Drugstore', 'Drugstore display shelf']) {
        await panel.locator('textarea').fill(text);
        assert.equal(await page.locator('.booking-next').isEnabled(), true, text);
      }
      await panel.locator('textarea').fill('Burgundy sofa');
      assert.equal(await panel.locator('.goods-selected > span').count(), 2);
      await panel.locator('.goods-trigger').click();
      assert.equal(await panel.locator('input[value="clothing"]').isChecked(), true);
      await search.press('Escape');
      assert.equal(await panel.locator('.goods-dropdown').count(), 0);
      await page.setViewportSize({width:390,height:844});
      await panel.locator('.goods-trigger').click();
      await panel.locator('.goods-dropdown').scrollIntoViewIfNeeded();
      const box = await panel.locator('.goods-dropdown').boundingBox();
      assert.ok(box.x >= 0 && box.x + box.width <= 390);
      await panel.screenshot({path: require('node:path').join(require('node:os').tmpdir(), `gobox-goods-${lang}.png`)});
      await panel.locator('.goods-done').click();
      await panel.locator('.goods-selected button').last().click();
      assert.equal(await panel.locator('textarea').count(), 0);
      console.log(`${lang}: collapsed, search, multi-select, scroll, Other, Escape, mobile PASS`);
      await context.close();
    }
  } finally { await browser.close(); }
})().catch(error => { console.error(error); process.exitCode = 1; });
