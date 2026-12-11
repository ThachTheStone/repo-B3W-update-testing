const { chromium } = require('playwright');
const assert = require('node:assert/strict');
const base = process.env.TEST_BASE_URL || 'http://localhost:5173';
const user = { id: 1, roles: ['Customer'], fullName: 'Review fixture', email: 'review@example.test', phoneNumber: '0900000001' };
const facility = { id: 2, name: 'Review facility', openingTime: '08:30:00', closingTime: '20:15:00' };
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
      await page.locator('input[autocomplete="name"]').fill(user.fullName);
      await page.locator('input[type="email"]').fill(user.email);
      await page.locator('input[type="tel"]').fill(user.phoneNumber);
      await page.locator('[role="gridcell"] button:not([disabled])').first().click();
      assert.equal(await page.locator('input[name="time"]').count(), 0);
      await page.getByText('08:30 – 20:15', { exact: false }).waitFor();
      assert.equal(await page.locator('.booking-next').isDisabled(), true, 'Goods still required without appointment slots');
      await page.locator('.goods-trigger').click();
      await page.locator('input[name="goodsCategory"][value="household"]').check();
      await page.locator('.goods-done').click();
      assert.equal(await page.locator('.booking-next').isEnabled(), true, 'Date and goods suffice without a time slot');
      await page.locator('.booking-next').click();
      await page.getByRole('status').filter({ hasText: lang === 'vi' ? 'Đang tải báo giá' : 'Loading quote' }).waitFor();
      assert.equal(await page.locator('.quote-total').count(), 0);
      assert.equal(await page.locator('.booking-next').isDisabled(), true);
      await page.getByRole('alert').filter({ hasText: lang === 'vi' ? 'Không tải được báo giá' : 'Unable to load the quote' }).waitFor();
      assert.equal(await page.locator('.quote-total').count(), 0);
      assert.match(await page.locator('.booking-next').innerText(), /—/);
      quoteMode = 'success';
      await page.getByRole('button', { name: lang === 'vi' ? 'Thử lại' : 'Retry', exact: true }).click();
      await page.locator('.quote-total').first().waitFor();
      assert.equal(await page.locator('.booking-next').isEnabled(), true);
      assert.match(await page.locator('.quote-total').first().innerText(), /1[.,]234[.,]567/);
      assert.equal(await page.getByRole('switch').count(), 0);
      // Invalid promotion must remain editable and recover without losing the draft.
      quoteMode = 'error';
      await page.locator('.quote-promo input').fill('INVALID');
      await page.locator('.quote-promo button').click();
      await page.getByRole('alert').filter({hasText: lang === 'vi' ? 'Không tải được báo giá' : 'Unable to load the quote'}).waitFor();
      assert.equal(await page.locator('.quote-promo input').inputValue(), 'INVALID');
      quoteMode = 'success';
      await page.locator('.quote-promo input').fill('');
      await page.locator('.quote-total').first().waitFor();
      assert.equal(await page.locator('.booking-next').isEnabled(), true);
      // Re-enter the same quote and fail: previously successful prices must disappear.
      await page.locator('.booking-bottom > button').first().click();
      quoteMode = 'error';
      await page.locator('.goods-trigger').click();
      await page.locator('input[name="goodsCategory"][value="household"]').check();
      await page.locator('.goods-done').click();
      await page.locator('.booking-next').click();
      await page.getByRole('alert').filter({ hasText: lang === 'vi' ? 'Không tải được báo giá' : 'Unable to load the quote' }).waitFor();
      assert.equal(await page.locator('.quote-total').count(), 0);
      assert.equal(await page.locator('.booking-next').isDisabled(), true);
      assert.equal(quoteCalls, 5);
      assert.equal(mutations, 0);
      await page.route('**/units/available**', route => route.fulfill({json:{success:true,data:[]}}));
      await page.goto(`${base}/customer/storage-detail`);
      const browse = page.getByRole('link', { name: lang === 'vi' ? 'Xem danh sách kho trống' : 'Browse Available Units', exact: true });
      assert.equal(await browse.getAttribute('href'), '/storage?available=true');
      await browse.click();
      await page.waitForURL('**/storage?available=true');
      await page.reload();
      const pricingLink = page.locator('footer').getByRole('link', {name: lang === 'vi' ? 'Bảng giá' : 'Pricing', exact:true});
      assert.equal(new URL(await pricingLink.getAttribute('href')).pathname, '/storage');
      const availability = page.getByRole('checkbox');
      assert.equal(await availability.isChecked(), true);
      await availability.click();
      await page.waitForURL(url => !url.searchParams.has("available"));
      assert.equal(new URL(page.url()).searchParams.has('available'), false);
      await availability.click();
      await page.waitForURL("**/storage?available=true");
      assert.equal(new URL(page.url()).searchParams.get('available'), 'true');
      await page.goto(`${base}/session-status#12345678-1234-1234-1234-123456789abc`);
      await page.waitForURL('**/customer/dashboard');
      assert.equal(new URL(page.url()).hash, '');
      assert.equal(page.url().includes('Review'), false);
      console.log(`${lang}: quote loading/error/retry/re-entry, catalog link/reload, removed session route PASS`);
      await context.close();
    }
  } finally { await browser.close(); }
})().catch(error => { console.error(error); process.exitCode = 1; });
