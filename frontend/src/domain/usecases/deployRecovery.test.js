import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import vm from "node:vm";
const read = (path) => readFileSync(new URL(path, import.meta.url), "utf8");
function serviceHarness() {
  const timers = new Map(); let id = 0;
  const sandbox = { console: { log() {}, warn() {} }, signalR: {HubConnectionState:{Connected:"Connected",Connecting:"Connecting"}},
    setTimeout(fn, ms) {timers.set(++id,{fn,ms});return id;}, clearTimeout(key){timers.delete(key);} };
  const source = read("../../services/signalrService.js").replace(/^import .*;$/gm, "").replace(/export const signalRService = new SignalRService\(\);[\s\S]*$/, "globalThis.service = new SignalRService();");
  vm.runInNewContext(source,sandbox);
  return {service:sandbox.service,timers,async tick(){const [key,timer]=timers.entries().next().value;timers.delete(key);timer.fn();await new Promise(r=>setImmediate(r));}};
}
test("SignalR initial failures back off, avoid duplicate retries, recover and notify",async()=>{
 const h=serviceHarness();let calls=0;const states=[];
 const conn={state:"Disconnected",async start(){calls++;if(calls<=4)throw Error("offline");this.state="Connected";},async stop(){}};
 h.service.getConnection=()=>conn;h.service.onConnectionChange(v=>states.push(v));
 await h.service.start();
 for(const ms of [2000,5000,10000,30000]){assert.equal([...h.timers.values()][0].ms,ms);h.service.scheduleRetry();assert.equal(h.timers.size,1);await h.tick();}
 assert.equal(calls,5);assert.equal(h.timers.size,0);assert.equal(h.service.retryAttempt,0);assert.deepEqual(states,[true]);
});
test("SignalR logout clears retry and stale failed start cannot restart it",async()=>{
 const h=serviceHarness();let reject;
 h.service.getConnection=()=>({state:"Disconnected",start:()=>new Promise((_,r)=>{reject=r;})});
 const pending=h.service.start();await h.service.stop();reject(Error("late failure"));await pending;assert.equal(h.timers.size,0);
 h.service.scheduleRetry();assert.equal(h.timers.size,1);await h.service.stop();assert.equal(h.timers.size,0);
});
test("preload recovery reloads once per cooldown, and missing assets bypass SPA rewrite",()=>{
 const source=read("../../main.jsx");const handler=source.slice(source.indexOf("window.addEventListener"),source.indexOf("createRoot(document"));
 const store=new Map();let now=100000,reloads=0,listener,prevented=0;
 vm.runInNewContext(handler,{window:{addEventListener(_,fn){listener=fn;},location:{reload(){reloads++;}}},sessionStorage:{getItem:k=>store.get(k),setItem:(k,v)=>store.set(k,v)},Date:{now:()=>now}});
 listener({preventDefault(){prevented++;}});listener({preventDefault(){prevented++;}});assert.equal(reloads,1);now+=10001;listener({preventDefault(){prevented++;}});assert.equal(reloads,2);assert.equal(prevented,3);
 const {rewrites}=JSON.parse(read("../../../vercel.json"));const pattern=new RegExp('^'+rewrites[0].source+'$');
 assert.equal(pattern.test('/assets/missing.js'),false);assert.equal(pattern.test('/customer/my-units'),true);
});
