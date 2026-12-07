// Local API smoke + QR UI fixtures. Login writes audit entries; no orders, payments or email are created.
// Requires dev FE :5174, API :51283 and the BOM role migration. Run from frontend.
const assert=require('node:assert/strict');
const {chromium,request}=require('playwright');
(async()=>{
const api=await request.newContext({baseURL:'http://localhost:51283'}),browser=await chromium.launch({channel:'msedge',headless:true});
try{
for(const [email,portal,role] of [['customer.one','customer','Customer'],['staff.hcm','staff','Staff'],['manager.hcm','manager','Manager'],['operations','ops','BusinessOperationsManager'],['administrator','admin','Admin']]){
 if(process.env.QR_ONLY) continue;
 const res=await api.post('/api/v1/auth/login',{data:{email:email+'@example.test',password:process.env.GOBOX_TEST_PASSWORD||'1'}});assert.equal(res.status(),200);const {data:auth}=await res.json();assert.ok(auth.user.roles.includes(role));
 const ctx=await browser.newContext();await ctx.addInitScript(auth=>{sessionStorage.setItem('accessToken',auth.accessToken);sessionStorage.setItem('currentUser',JSON.stringify(auth.user));},auth);
 const page=await ctx.newPage(),errors=[];page.on('pageerror',e=>errors.push(e.message));
 await page.goto('http://localhost:5174/'+portal+'/dashboard');
 await page.waitForFunction(async()=>{const {default:s}=await import('/src/services/signalrService.js');return s.connection?.state==='Connected';},{},{timeout:20000});
 await page.goto('http://localhost:5174/customer/my-units');await page.waitForURL('**/'+(portal==='customer'?'customer/my-units':portal+'/dashboard'));
 if(portal==='ops'){
  for(const p of ['/admin/users','/manager/units','/staff/dashboard']){await page.goto('http://localhost:5174'+p);await page.waitForURL('**/ops/dashboard');}
  await page.goto('http://localhost:5174/ops-revenue?period=month#chart');await page.waitForURL('**/ops/revenue?period=month#chart');
  await page.goto('http://localhost:5174/ops/pricing');await page.getByText('Chế độ chỉ xem biểu giá',{exact:true}).waitFor({state:'hidden'});
  await page.goto('http://localhost:5174/account/profile');await page.getByText('Quản lý vận hành kinh doanh (BOM)',{exact:true}).waitFor();
 }
 for(const [path,allowed] of [['/api/admin/dashboard/overview',['ops','admin']],['/api/admin/users',['admin']]]){const r=await api.get(path,{headers:{Authorization:'Bearer '+auth.accessToken}});assert.equal(r.status(),allowed.includes(portal)?200:403,path+' '+portal);}
 assert.deepEqual(errors,[]);console.log('PASS live login, SignalR connection, customer guard, BE permissions: '+role);await ctx.close();
}
const ctx=await browser.newContext();let status='pending',calls=0;
await ctx.addInitScript(()=>{sessionStorage.setItem('accessToken','fixture');sessionStorage.setItem('currentUser',JSON.stringify({id:1,roles:['Customer']}));sessionStorage.setItem('gobox:qr-payment-order',JSON.stringify({isLiveOrder:true,paymentId:987654,reservationId:876543,invoiceId:765432,code:'FIXTURE',amount:100000,expiresAt:Date.now()+600000}));});
await ctx.route(url=>url.pathname.startsWith('/api/'),route=>{const u=route.request().url();if(u.includes('/payments/987654/status')){calls++;return route.fulfill({json:{success:true,data:{status,checkInQrToken:status==='paid'?'fixture-checkin':''}}});}return route.fulfill({json:{success:true,data:u.includes('/auth/me')?{id:1,roles:['Customer']}:[]}});});
const page=await ctx.newPage();await page.goto('http://localhost:5174/customer/qr-payment');await page.waitForFunction(async()=>{const {default:s}=await import('/src/services/signalrService.js');return s.listeners.get('PaymentConfirmed')?.size>0;});
const emit=data=>page.evaluate(async data=>{const {default:s}=await import('/src/services/signalrService.js');s.listeners.get('PaymentSucceeded')?.forEach(f=>f(data));},data);
const before=calls;await emit({paymentId:123});await page.waitForTimeout(150);assert.equal(calls,before);
await emit({paymentId:987654});await page.waitForTimeout(150);assert.ok(calls>before);assert.equal(await page.getByRole('heading',{name:'Đã ghi nhận thanh toán'}).count(),0);
status='paid';await emit({paymentId:987654});await page.getByRole('heading',{name:'Đã ghi nhận thanh toán'}).waitFor({timeout:2000});await page.getByAltText('Check-in QR').waitFor();
console.log('PASS QR fixtures: foreign event ignored; pending API authoritative; paid refresh/check-in QR.');await ctx.close();
}finally{await browser.close();await api.dispose();}
})().catch(e=>{console.error(e);process.exitCode=1;});
