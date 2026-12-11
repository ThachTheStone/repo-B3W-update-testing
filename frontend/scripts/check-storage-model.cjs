const {chromium}=require('playwright');
const assert=require('node:assert/strict');
const base='http://localhost:5173';
(async()=>{
 const browser=await chromium.launch({headless:true,channel:'msedge'});
 try {
  const context=await browser.newContext({viewport:{width:1440,height:1100}});
  await context.addInitScript(()=>{
   sessionStorage.setItem('accessToken','fixture');
   sessionStorage.setItem('currentUser',JSON.stringify({id:1,roles:['Customer'],fullName:'Local UI test',email:'test@example.test',phoneNumber:'0900000001'}));
   localStorage.setItem('app_language','vi');
  });
  const page=await context.newPage();
  await page.route('**/api/v1/auth/me',route=>route.fulfill({json:{success:true,data:{id:1,roles:['Customer'],fullName:'Local UI test'}}}));
  const types=(await (await page.request.get(base+'/api/v1/unit-types')).json()).data;
  assert.equal(types.length,6);
  const expected={'STD-S':100000,'STD-M':1000000,'STD-L':10000000,'FRZ-S':200000,'FRZ-M':2000000,'FRZ-L':20000000};
  for(const facilityId of [1,2]){
   for(const type of types){
    const startDate=new Date(Date.now()+86400000*10).toISOString().slice(0,10);
    const response=await page.request.post(base+'/api/v1/pricing/quote',{data:{facilityId,unitTypeId:type.id,startDate,durationMonths:1}});
    assert.equal(response.status(),200);
    assert.equal((await response.json()).data.baseMonthlyRate,expected[type.code]);
   }
  }
  // A tab with the legacy catalogue must recover without retaining a false capacity warning.
  await page.route('**/api/v1/unit-types',route=>route.fulfill({json:{success:true,data:[{...types.find(t=>t.code==='STD-S'),code:'S-DRY'}]}}));
  await page.goto(`${base}/customer/booking?step=details&facilityId=1&unitTypeId=${types.find(t=>t.code==='STD-S').id}`);
  await page.waitForURL('**/customer/booking?step=space');
  await page.locator('.booking-space-controls input').fill('2');
  assert.equal(await page.getByText('Thể tích vượt sức chứa của kho lớn nhất.',{exact:false}).count(),0);
  await page.unroute('**/api/v1/unit-types');
  await page.getByRole('button',{name:'Thử lại',exact:true}).click();
  await page.locator('.booking-size-grid > button').first().waitFor();
  assert.equal(await page.locator('.booking-size-grid > button').count(),3);
  await page.goto(base+'/storage');
  await page.getByText('6 lựa chọn',{exact:false}).waitFor();
  assert.equal(await page.getByText('Máy lạnh',{exact:true}).count(),0);
  for(const type of types){
   await page.goto(`${base}/customer/booking?step=details&facilityId=1&unitTypeId=${type.id}`);
   await page.locator('input[autocomplete="name"]').fill('Local UI test');
   await page.locator('input[type="email"]').fill('test@example.test');
   await page.locator('input[type="tel"]').fill('0900000001');
   await page.locator('[role="gridcell"] button:not([disabled])').first().click();
   assert.equal(await page.locator('input[name="time"]').count(), 0);
   await page.locator('.goods-trigger').click();
   await page.locator('input[value="household"]').check();
   await page.locator('.goods-done').click();
   await page.locator('.booking-next').click();
   await page.locator('.quote-total').first().waitFor();
   assert.equal(await page.getByRole('switch').count(),0);
   assert.equal(await page.locator('.booking-next').isEnabled(),true);
   assert.match(await page.locator('.quote-storage').innerText(),type.storageMode==='frozen'?/Kho đông lạnh/:/Kho thường/);
   assert.match(await page.locator('.quote-price-main').first().innerText(),new RegExp(new Intl.NumberFormat('vi-VN').format(expected[type.code]).replaceAll('.','\\.')));
   assert.equal(await page.locator('.quote-card .goods-summary-embedded').count(),1);
   if(type.code==='STD-S') await page.locator('.booking-quote-layout').screenshot({path:require('node:path').join(require('node:os').tmpdir(),'gobox-quote-layout.png')});
   await page.locator('.goods-summary-embedded button').click();
   await page.waitForURL('**/customer/booking?step=details');
   await page.locator('.booking-bottom > button').first().click();
   await page.waitForURL('**/customer/booking?step=space');
   await page.locator('.booking-size-grid').waitFor();
   assert.equal(await page.locator('.booking-size-grid > button').count(),3);
   assert.equal(await page.locator('.booking-snowfall').count(),type.storageMode==='frozen'?1:0);
   if(type.storageMode==='frozen') {
    assert.equal(await page.locator('.booking-snowfall').evaluate(el=>getComputedStyle(el).pointerEvents),'none');
    await page.emulateMedia({reducedMotion:'reduce'});
    assert.equal(await page.locator('.booking-snowfall').isVisible(),false);
    await page.emulateMedia({reducedMotion:'no-preference'});
   }
   const beforeMode = await page.locator('.booking-mode').boundingBox();
   const beforeGrid = await page.locator('.booking-size-grid').evaluate(el=>el.getBoundingClientRect().top + window.scrollY);
   await page.locator('.booking-mode button').filter({hasText:type.storageMode==='frozen'?'Kho thường':'Kho đông lạnh'}).click();
   const afterMode = await page.locator('.booking-mode').boundingBox();
   const afterGrid = await page.locator('.booking-size-grid').evaluate(el=>el.getBoundingClientRect().top + window.scrollY);
   assert.ok(Math.abs(beforeMode.x-afterMode.x)<1,'Mode buttons must not shift horizontally');
   assert.ok(Math.abs(beforeGrid-afterGrid)<1,'Size cards must not shift vertically');
   assert.equal(await page.locator('.booking-next').isDisabled(),true);
  }
  await page.screenshot({path:require('node:path').join(require('node:os').tmpdir(),'gobox-model-v2.png'),fullPage:true});
  await page.setViewportSize({width:390,height:844});
  await page.getByRole('button',{name:'ENG',exact:true}).click();
  await page.getByText('Storage mode',{exact:true}).waitFor();
  assert.equal(await page.locator('.booking-size-grid > button').count(),3);
  assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth>window.innerWidth),false);
  await page.screenshot({path:require('node:path').join(require('node:os').tmpdir(),'gobox-model-v2-mobile.png'),fullPage:true});
  console.log('PASS: 6 types, 12 live quotes, catalogue, all 6 booking quotes, mode reset, no AC toggle');
 }finally{await browser.close();}
})().catch(e=>{console.error(e);process.exitCode=1;});
