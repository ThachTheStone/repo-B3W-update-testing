// API fixtures only: no real payout, upload, email or database writes. Requires FE :5173.
const {chromium}=require('playwright');
const assert=require('node:assert/strict');
(async()=>{
const browser=await chromium.launch({channel:'msedge',headless:true});
try { for(const mode of ['missing','direct-upload-failure','modal-upload-failure','valid']) {
 const ctx=await browser.newContext(),user={id:10,roles:['Manager'],fullName:'Manager fixture'};
 await ctx.addInitScript(user=>{sessionStorage.setItem('accessToken','fixture');sessionStorage.setItem('currentUser',JSON.stringify(user));localStorage.setItem('refund_bank_info_1',JSON.stringify({bankName:'FAKE',accountNumber:'0987654321',accountHolder:'FAKE'}));},user);
 let payouts=0,uploads=0;
 const refund={refundId:99,agreementId:1,agreementNo:'AGR-FIXTURE',customerName:'CUSTOMER FIXTURE',amount:100000,originalDeposit:100000,status:'pending',reason:'Refund requested',...(mode==='missing'?{}:{bankName:'Vietcombank',bankAccountNumber:'0123456789',bankAccountHolder:'CUSTOMER TEST'})};
 await ctx.route(url=>url.pathname.startsWith('/api/'),async route=>{
 const path=new URL(route.request().url()).pathname;
 if(path.includes('process-payout') || path.endsWith('/payout')){payouts++;const payload=route.request().postDataJSON();assert.equal(payload.transactionReference,'REAL-TX-123');assert.equal(payload.accountNumber,'0123456789');return route.fulfill({json:{success:true,data:{status:'completed'}}});}
 if(path.includes('/media/')){uploads++;return route.fulfill({status:500,json:{success:false,message:'Upload failed fixture'}});}
 const data=path.endsWith('/auth/me')?user:path.endsWith('/my-facilities')?[{id:1,name:'Fixture facility'}]:path.endsWith('/refund-approvals')?[refund]:[];
 return route.fulfill({json:{success:true,data}});
 });
 const page=await ctx.newPage();await page.goto('http://127.0.0.1:5173/manager/refund-approvals');
 const confirm=page.getByRole('button',{name:'Xác nhận chuyển tiền',exact:true});await confirm.waitFor({timeout:15000}).catch(async e=>{console.log((await page.locator('body').innerText()).slice(0,5000));throw e;});
 assert.equal(await confirm.isDisabled(),true);assert.equal(await page.getByText('0987654321',{exact:true}).count(),0);
 if(mode==='missing'){assert.ok(await page.getByText('Khách chưa cung cấp tài khoản',{exact:true}).count());assert.equal(await page.getByRole('button',{name:'Mã VietQR',exact:true}).isDisabled(),true);}
 else {
 await page.getByPlaceholder('VD: FT2411030912...').fill('REAL-TX-123');
 if(mode==='modal-upload-failure'){
 await page.getByRole('button',{name:'Mã VietQR',exact:true}).click();const form=page.locator('form');await form.locator('input[type=file]').setInputFiles({name:'proof.png',mimeType:'image/png',buffer:Buffer.from('fixture')});await form.getByRole('button',{name:'Hoàn tất hoàn cọc',exact:true}).click();await page.getByText('Upload failed fixture',{exact:true}).waitFor();
 }else if(mode==='direct-upload-failure'){
 await page.locator('input[type=file]').first().setInputFiles({name:'proof.png',mimeType:'image/png',buffer:Buffer.from('fixture')});await confirm.click();await page.getByText('Upload failed fixture',{exact:true}).waitFor();
 }else{await confirm.click();for(let i=0;i<100&&payouts<1;i++)await page.waitForTimeout(100);assert.equal(await page.evaluate(()=>Object.keys(localStorage).filter(k=>k.startsWith('refund_payout_completed')).length),0);}
 }
 assert.equal(payouts,mode==='valid'?1:0);if(mode.includes('upload-failure'))assert.equal(uploads,1);console.log('PASS refund payout browser fixture: '+mode);await ctx.close();
 }}finally{await browser.close();}
})().catch(e=>{console.error(e);process.exitCode=1;});
