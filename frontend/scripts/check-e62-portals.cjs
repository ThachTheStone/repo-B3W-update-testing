// Run from fe: node scripts/check-e62-portals.cjs
// Builds real production assets; auth/API responses are fixtures, no DB writes.
const http=require('node:http'),fs=require('node:fs'),path=require('node:path'),assert=require('node:assert/strict');
const {chromium}=require(process.cwd()+'/node_modules/playwright');
const mime={'.html':'text/html','.js':'text/javascript','.css':'text/css','.png':'image/png','.jpg':'image/jpeg','.svg':'image/svg+xml','.woff2':'font/woff2'};
function serve(port,folder){return new Promise((resolve,reject)=>{const server=http.createServer((req,res)=>{const pathname=decodeURIComponent(new URL(req.url,'http://localhost').pathname);let file=path.resolve(folder,'.'+pathname);if(!file.startsWith(path.resolve(folder)+path.sep)||!fs.existsSync(file)||fs.statSync(file).isDirectory())file=path.join(folder,'index.html');res.setHeader('Content-Type',mime[path.extname(file)]||'application/octet-stream');res.end(fs.readFileSync(file));});server.once("error",reject);server.listen(port,()=>resolve(server));});}
(async()=>{
const stage=fs.mkdtempSync(path.join(require('node:os').tmpdir(),'gobox-e62-'));
for(const [name,site,app] of [['shared','http://localhost:5188','http://localhost:5188'],['split','http://localhost:5189','http://app.localhost:5189']]) {
 const result=require('node:child_process').spawnSync(process.execPath,['node_modules/vite/bin/vite.js','build','--outDir',path.join(stage,name)],{encoding:'utf8',env:{...process.env,VITE_SITE_ORIGIN:site,VITE_APP_ORIGIN:app,VITE_API_URL:app+'/api'}});
 assert.equal(result.status,0,result.stderr || result.stdout);
}
const servers=[];let browser;let count=0;try{
servers.push(await serve(5188,path.join(stage,'shared')),await serve(5189,path.join(stage,'split')));
browser=await chromium.launch({channel:'msedge',headless:true});
for(const split of [false,true]){
 const site='http://localhost:'+(split?5189:5188),app=split?'http://app.localhost:5189':site;
 for(const [role,group] of [[null,null],['Customer','customer'],['Staff','staff'],['Manager','manager'],['business_operations_manager','manager'],['Admin','admin']]){
 const ctx=await browser.newContext();
 if(role)await ctx.addInitScript(({app,role})=>{if(location.origin===app && !sessionStorage.getItem('e62-seeded')){sessionStorage.setItem('accessToken','e62-fixture');sessionStorage.setItem('currentUser',JSON.stringify({id:1,fullName:'E62',roles:[role]}));sessionStorage.setItem('e62-seeded','yes');}},{app,role});
 await ctx.route('**/api/v1/**',route=>route.fulfill({json:{success:true,data:route.request().url().includes('/auth/me')?{id:1,fullName:'E62',roles:role?[role]:[]}:[]}}));
 const page=await ctx.newPage();
 const cases=[[app+'/',role?app+'/'+group+'/dashboard':site+'/home'],[app+'/not-a-real-url',role?app+'/'+group+'/dashboard':site+'/home']];
 if(split)cases.push([site+'/',site+'/home'],[site+'/not-a-real-url',role?app+'/'+group+'/dashboard':site+'/home']);
 if(role)cases.push([app+'/'+group+'/dashboard',app+'/'+group+'/dashboard']);
 else cases.push([app+'/customer/my-units',site+'/home?auth=login&next=%2Fcustomer%2Fmy-units']);
 for(const [start,end] of cases){
  const response=await page.goto(start,{waitUntil:'domcontentloaded'});assert.equal(response.status(),200);
  await page.waitForURL(end,{waitUntil:'domcontentloaded',timeout:10000});
  await page.reload({waitUntil:'domcontentloaded'});await page.waitForURL(end,{waitUntil:'domcontentloaded',timeout:10000});
  if(!role&&start.endsWith('/customer/my-units'))await page.getByRole('dialog').waitFor();
  count++;
 }
 console.log((split?'split':'shared')+' '+(role||'Guest')+' root/unknown/direct/reload PASS');await ctx.close();
 }
}
console.log('PASS '+count+' navigation cases, each repeated by reload (production assets + SPA rewrite; mocked auth/API).');
}finally{if(browser)await browser.close();for(const s of servers)await new Promise(r=>s.close(r));}})().catch(e=>{console.error(e);process.exitCode=1;});
