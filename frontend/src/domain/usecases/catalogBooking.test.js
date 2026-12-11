import test from 'node:test';
import assert from 'node:assert/strict';
import { groupCatalogOffers, fitsStorage, canLeaveSpaceStep, isUnitTooSmallForVolume } from './catalogBooking.js';
const offer=(facility,id,rate,count=1)=>({type:{id},facility:{id:facility},count,fromRate:rate,units:Array.from({length:count},()=>({}))});
test('catalog combines same type across facilities and uses lowest available price',()=>{
 const result=groupCatalogOffers([offer(1,1,900000,2),offer(2,1,850000),offer(1,2,1400000)]);
 assert.equal(result.length,2); assert.equal(result[0].count,3);assert.equal(result[0].fromRate,850000);assert.equal(result[0].facility.id,2);
 assert.equal(result[0].facilities.length,2);
});
test('unavailable branch does not hide an available type; distinct types remain separate',()=>{
 const rows=groupCatalogOffers([offer(1,1,null,0),offer(2,1,900000),offer(1,2,null,0)]);
 assert.equal(rows[0].count,1);assert.equal(rows[0].fromRate,900000);assert.equal(rows[0].facility.id,2);assert.equal(rows[1].fromRate,null);
});
test('small belongings can use a larger unit, but invalid or overflowing volume cannot proceed',()=>{
 assert.equal(fitsStorage('1',48),true);assert.equal(fitsStorage('48',48),true);
 for(const v of ['',0,-1,'abc',49])assert.equal(fitsStorage(v,48),false);
});
test('size step: blocks units smaller than entered volume while allowing empty volume',()=>{
 assert.equal(canLeaveSpaceStep(15),true);assert.equal(canLeaveSpaceStep(7.5),true);
 assert.equal(canLeaveSpaceStep(10, 12),false);assert.equal(canLeaveSpaceStep(60, 12),true);
 assert.equal(isUnitTooSmallForVolume(10, 12),true);assert.equal(isUnitTooSmallForVolume(10, 10),false);
 assert.equal(canLeaveSpaceStep(undefined),false);assert.equal(canLeaveSpaceStep(0),false);
});

test('available branch determines bookable price even when a full branch is cheaper',()=>{
 for(const rows of [[offer(1,1,100,0),offer(2,1,200,2)],[offer(2,1,200,2),offer(1,1,100,0)]]){
  const [group]=groupCatalogOffers(rows);
  assert.equal(group.fromRate,200); assert.equal(group.facility.id,2); assert.equal(group.count,2);
 }
});
