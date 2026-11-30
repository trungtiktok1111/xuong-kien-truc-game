import test from 'node:test';
import assert from 'node:assert/strict';
import {rasterWater,waterZonesFromPieces,hillZonesFromPieces,hillRegionsFromPieces,hillContours,drawRaisedHills} from '../src/outlineWater.js';
import {rasterOutline} from '../src/mapCollision.js';

const rect=(a,b,c,d)=>[[a,b],[c,b],[c,d],[a,d]];

test('mặt nước giữ hình học riêng, không biến sàn thành lỗ',()=>{
 const floor=rasterOutline([rect(0,0,8,8)],8,8);
 const pieces=[{operation:'add',loops:[rect(0,0,8,8)]},
  {operation:'water',loops:[rect(2,2,6,6)]}];
 const zones=waterZonesFromPieces(pieces);
 const water=rasterWater(zones,8,8,floor);
 assert.equal(zones.length,1);
 assert.equal(floor[3*8+3],1);
 assert.equal(water[3*8+3],1);
 assert.equal(water[0],0);
});

test('mặt nước đặt được cả ngoài sàn và trong vùng sàn đã khoét',()=>{
 const floor=rasterOutline([rect(0,0,5,5),rect(2,2,4,4)],8,8);
 const water=rasterWater([[rect(1,1,7,7)]],8,8);
 assert.equal(water[1*8+1],1);
 assert.equal(floor[2*8+2],0);
 assert.equal(water[2*8+2],1);
 assert.equal(floor[6*8+6],0);
 assert.equal(water[6*8+6],1);
 assert.equal(water[0],0);
});

test('đồi núi là vùng riêng, đặt được trên lỗ khoét và ngoài sàn',()=>{
 const floor=rasterOutline([rect(0,0,5,5),rect(2,2,4,4)],8,8);
 const pieces=[{operation:'hill',loops:[rect(1,1,7,7)]}];
 const hills=rasterWater(hillZonesFromPieces(pieces),8,8);
 assert.equal(waterZonesFromPieces(pieces).length,0);
 assert.equal(floor[2*8+2],0);
 assert.equal(hills[2*8+2],1);
 assert.equal(floor[6*8+6],0);
 assert.equal(hills[6*8+6],1);
});

test('đồi núi giữ chân hình và lỗ, đỉnh thu vào theo chiều cao riêng',()=>{
 const outer=rect(0,0,10,10),hole=rect(3,3,7,7);
 const [base,middle,top]=hillContours([outer,hole]);
 assert.deepEqual(base,[outer,hole]);
 assert.ok(middle[0][0][0]>outer[0][0]);
 assert.ok(top[0][0][0]>middle[0][0][0]);
 assert.ok(top[1][0][0]<hole[0][0]);
 const regions=hillRegionsFromPieces([{operation:'hill',loops:[outer,hole],height:7}]);
 assert.equal(regions[0].height,7);
 let highest=Infinity;
 const ctx={save(){},restore(){},beginPath(){},moveTo(x,y){highest=Math.min(highest,y);},lineTo(x,y){highest=Math.min(highest,y);},closePath(){},fill(){},stroke(){}};
 drawRaisedHills(ctx,regions,(x,y)=>[x,y],2);
 assert.ok(highest<-8,'chiều cao làm mặt trên nhô lên trên mặt bằng');
});
