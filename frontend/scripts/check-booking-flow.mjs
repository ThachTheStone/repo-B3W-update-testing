import { chromium } from 'playwright';
import assert from 'node:assert/strict';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
const browser = await chromium.launch({channel:'msedge',headless:true});
const page=await browser.newPage({viewport:{width:1440,height:1000}});
const user={id:999,fullName:'Booking Test',email:'booking@example.test',phoneNumber:'0900000000',roles:['storage_customer']};
await page.addInitScript(user=>{if(location.hostname==='app.localhost'){localStorage.setItem('accessToken','test-only');localStorage.setItem('currentUser',JSON.stringify(user));}},user);
await page.route(/\/api\/v1\//,r=>{const u=r.request().url();const data=u.endsWith('/auth/me')?user:u.includes('/unit-types')?[['MINI-DRY',1,1,1.2],['S-DRY',1.5,2,2.5],['M-DRY',2,3,2.5],['L-WARM',2.5,4,2.8],['XL-CLIMATE',4,4,3]].map(([code,widthM,lengthM,heightM])=>({code,widthM,lengthM,heightM,areaM2:widthM*lengthM,volumeM3:widthM*lengthM*heightM})):u.includes('/facilities')?[{id:1,name:'Cau Giay Self Storage',address:'10 Tran Thai Tong',city:'Ha Noi',code:'HN-CG',openingTime:'07:00:00',closingTime:'21:00:00',availableUnitCount:2,minMonthlyRate:850000},{id:2,name:'Thu Duc Self Storage',address:'01 Vo Van Ngan',city:'Ho Chi Minh City'}]:[];return r.fulfill({json:{success:true,data}});});
await page.route('**/hubs/**',r=>r.abort());
const errors=[];page.on('pageerror',e=>errors.push(e.message));
try{
await page.goto('http://app.localhost:5175/dashboard');
await page.getByRole('button',{name:/Giao tại kho/}).click();
await page.getByRole('heading',{name:'Bạn muốn gặp chúng tôi ở đâu?'}).waitFor();
await page.getByText('07:00 – 21:00',{exact:true}).waitFor();
await page.getByText('Còn 2 ô trống',{exact:true}).waitFor();
await page.getByText('850.000 đ/tháng',{exact:true}).waitFor();
assert.equal(new URL(page.url()).searchParams.get('step'),null);
assert.equal(await page.getByRole('button',{name:'Tiếp tục →',exact:true}).isDisabled(),true);
// Switching repeatedly must settle on the latest service without clipping its content.
for (const name of [/Lấy hàng tận nhà/, /Giao tại kho/, /Lấy hàng tận nhà/, /Giao tại kho/]) {
  await page.getByRole('button',{name}).click();
}
await page.waitForFunction(() => {
  const reveal = document.querySelector('.booking-service-reveal');
  return reveal && Math.abs(reveal.getBoundingClientRect().height - reveal.firstElementChild.getBoundingClientRect().height) < 1;
});
await page.emulateMedia({reducedMotion:'reduce'});
await page.getByRole('button',{name:/Lấy hàng tận nhà/}).click();
await page.getByRole('heading',{name:'Lưu trữ không lo lắng'}).waitFor();
await page.waitForFunction(() => getComputedStyle(document.querySelector('.booking-service-details')).transform === 'none');
await page.getByRole('button',{name:/Giao tại kho/}).click();
await page.emulateMedia({reducedMotion:'no-preference'});
await page.waitForFunction(() => {
  const top = document.querySelector('.booking-service-details').getBoundingClientRect().top;
  return window.scrollY > 0 && top >= 0 && top < innerHeight / 2;
});
await page.getByRole('button',{name:/Cau Giay Self Storage/}).click();
await page.getByRole('button',{name:'Tiếp tục →',exact:true}).click();
await page.getByRole('button',{name:'← Quay lại'}).click();
assert.equal(await page.getByRole('button',{name:/Cau Giay Self Storage/}).getAttribute('aria-pressed'),'true');
await page.getByRole('button',{name:/Giao tại kho/}).click();
assert.equal(await page.getByRole('button',{name:/Cau Giay Self Storage/}).getAttribute('aria-pressed'),'true');
await page.getByRole('button',{name:'Tiếp tục →',exact:true}).click();
await page.getByRole('button',{name:/Kho S/}).click();
assert.equal(await page.getByLabel('Thể tích lưu trữ (m³)').inputValue(),'7.5');
await page.getByRole('button',{name:'Tiếp tục →',exact:true}).click();
await page.locator('.rdp-day_button:not([disabled])').last().click();
if (await page.locator('input[name="time"]').count()) throw new Error('Appointment slots must not be shown');
await page.screenshot({path:join(tmpdir(),'gobox-booking-details-desktop.png'),fullPage:true});
await page.getByRole('button',{name:'Xem báo giá →'}).click();
await page.getByRole('heading',{name:'Xem báo giá của bạn',exact:true}).waitFor();
assert.equal(await page.getByLabel('Địa chỉ lấy hàng *').count(),0);
await page.getByRole('button',{name:'Thanh toán 1.768.000 đ →'}).waitFor();
await page.getByLabel('Mã khuyến mại',{exact:true}).fill('invalid');
await page.getByRole('button',{name:'Áp dụng',exact:true}).click();
await page.getByText('Mã không hợp lệ trong bản xem thử.').waitFor();
await page.getByLabel('Mã khuyến mại',{exact:true}).fill('GOBOX100');
await page.getByRole('button',{name:'Áp dụng',exact:true}).click();
await page.getByRole('button',{name:'Thanh toán 1.668.000 đ →'}).waitFor();
await page.getByRole('radio',{name:/Thanh toán sau/}).check();
await page.getByText('Đã chọn COD:',{exact:true}).waitFor();
assert.equal(await page.getByRole('radio',{name:/Thẻ tín dụng/}).count(),0);
await page.getByRole('radio',{name:/Thanh toán ngay/}).check();
await page.getByRole('radio',{name:/Thẻ tín dụng/}).check();
await page.getByRole('radio',{name:/Thanh toán QR/}).check();
await page.screenshot({path:join(tmpdir(),'gobox-quote-desktop.png'),fullPage:true});
await page.getByRole('button',{name:'Thanh toán 1.668.000 đ →'}).click();
await page.getByRole('heading',{name:'Cảm ơn bạn đã đặt chỗ!',exact:true}).waitFor();
assert.equal(await page.locator('.booking-bottom').count(),0);
await page.goBack();
await page.getByRole('heading',{name:'Xem báo giá của bạn',exact:true}).waitFor();
await page.getByRole('button',{name:'← Quay lại'}).click();
assert.equal(await page.getByLabel('Họ và tên *').inputValue(),'Booking Test');
await page.setViewportSize({width:390,height:844});
await page.screenshot({path:join(tmpdir(),'gobox-booking-details-mobile.png'),fullPage:true});
assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));
await page.goto('http://app.localhost:5175/dashboard');
await page.getByRole('button',{name:/Lấy hàng tận nhà/}).click();
await page.getByRole('heading',{name:'Lưu trữ không lo lắng'}).waitFor();
await page.getByRole('button',{name:'Tiếp tục →',exact:true}).click();
await page.getByLabel('Thể tích lưu trữ (m³)').fill('0');
assert.equal(await page.getByRole('button',{name:'Tiếp tục →',exact:true}).isDisabled(),true);
await page.getByLabel('Thể tích lưu trữ (m³)').fill('12');
assert.equal(await page.getByText('Kích thước khác',{exact:true}).count(),0);
await page.getByRole('button',{name:/Kho M/}).getByText('Đề xuất chọn',{exact:true}).waitFor();
assert.equal(await page.getByRole('button',{name:'Tiếp tục →',exact:true}).isDisabled(),true);
// Mock catalog follows the existing database dimensions.
for (const [volume, expected] of [
  ['0.1','Tủ cá nhân'], ['1.1','Tủ cá nhân'], ['1.2','Tủ cá nhân'], ['1.3','Kho S'],
  ['7.4','Kho S'], ['7.5','Kho S'], ['7.6','Kho M'],
  ['14.9','Kho M'], ['15','Kho M'], ['15.1','Kho L'],
  ['27.9','Kho L'], ['28','Kho L'], ['28.1','Kho XL'],
  ['47.9','Kho XL'], ['48','Kho XL'], ['48.1',null], ['0',null], ['-1',null], ['',null],
]) {
  await page.getByLabel('Thể tích lưu trữ (m³)').fill(volume);
  if (expected) {
    await page.getByRole('button',{name:new RegExp(expected)}).getByText('Đề xuất chọn',{exact:true}).waitFor();
    assert.equal(await page.locator('.booking-recommendation').count(),1);
  } else {
    assert.equal(await page.locator('.booking-recommendation').count(),0);
  }
}
await page.getByLabel('Thể tích lưu trữ (m³)').fill('7.50');
await page.getByRole('button',{name:/Kho S/}).getByText('Đề xuất chọn',{exact:true}).waitFor();
assert.equal(await page.getByRole('button',{name:'Tiếp tục →',exact:true}).isDisabled(),true);
await page.getByRole('button',{name:/Kho S/}).click();
await page.getByRole('button',{name:'Có',exact:true}).click();
await page.getByRole('button',{name:'Tiếp tục →',exact:true}).click();
await page.getByRole('heading',{name:'Sắp xong rồi!'}).waitFor();
await page.locator('.rdp-day_button:not([disabled])').last().click();
await page.getByLabel('Ca 2:').check();
await page.getByRole('button',{name:'Xem báo giá →'}).click();
await page.getByRole('heading',{name:'Nhập địa chỉ lấy hàng',exact:true}).waitFor();
assert.equal(await page.getByRole('button',{name:/Thanh toán Chờ ước tính/}).isDisabled(),true);
await page.getByLabel('Địa chỉ lấy hàng *').fill('123');
assert.equal(await page.getByRole('button',{name:/Thanh toán Chờ ước tính/}).isDisabled(),true);
await page.getByLabel('Địa chỉ lấy hàng *').fill('10 Trần Thái Tông, Cầu Giấy, Hà Nội');
await page.getByText('Đang ước tính phí lấy hàng…').waitFor();
await page.getByRole('button',{name:'Thanh toán 2.038.000 đ →'}).waitFor();
await page.getByLabel('Địa chỉ lấy hàng *').fill('20 Võ Văn Ngân, Thủ Đức, TP Hồ Chí Minh');
assert.equal(await page.getByRole('button',{name:/Thanh toán Chờ ước tính/}).isDisabled(),true);
await page.getByRole('button',{name:'Thanh toán 2.038.000 đ →'}).waitFor();
await page.getByRole('radio',{name:/Thanh toán sau/}).check();
await page.getByText('Đã chọn COD:',{exact:true}).waitFor();
await page.screenshot({path:join(tmpdir(),'gobox-quote-mobile.png'),fullPage:true});
assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));
await page.getByRole('button',{name:'Xác nhận đặt chỗ →'}).click();
await page.getByRole('heading',{name:'Cảm ơn bạn đã đặt chỗ!',exact:true}).waitFor();
await page.screenshot({path:join(tmpdir(),'gobox-complete-mobile.png'),fullPage:true});
assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));
assert.deepEqual(errors,[]);
console.log('PASS: both services, facilities, size volume, volume range boundaries and selection validation, calendar, details, quote, promo, card/QR/COD, shipping invalidation and completion, back retention, mobile overflow, no runtime errors.');
}finally{await browser.close();}
