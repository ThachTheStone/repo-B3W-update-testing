// Run from fe: node scripts/check-deploy-config.cjs
const {spawnSync}=require('node:child_process');const assert=require('node:assert/strict');const fs=require('node:fs'),path=require('node:path'),os=require('node:os');
const stage=fs.mkdtempSync(path.join(os.tmpdir(),'gobox-e36-'));
for(const [label,url,pass] of [['missing','',false],['wrong-path','https://example.test',false],['http','http://example.test/api',false],['valid','https://example.test/api',true]]){
 const r=spawnSync(process.execPath,['node_modules/vite/bin/vite.js','build','--outDir',path.join(stage,label)],{encoding:'utf8',env:{...process.env,VERCEL:'1',VERCEL_ENV:'preview',VITE_API_URL:url}});
 assert.equal(r.status===0,pass,label);if(!pass)assert.match(r.stderr,/VITE_API_URL/);console.log(label+': '+(pass?'build passes':'build rejected clearly')+' PASS');
}
