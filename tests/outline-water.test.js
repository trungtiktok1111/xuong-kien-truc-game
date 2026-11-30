import test from 'node:test';
import assert from 'node:assert/strict';
import {rasterWater,waterZonesFromPieces,hillZonesFromPieces,hillRegionsFromPieces,hillContours,drawRaisedHills,hillCoversWall,hillHeight,roundedHillLoop} from '../src/outlineWater.js';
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

test('đỉnh cao nhất thu thành mũi nhọn, chiều cao vượt thang cũ',()=>{
 const shape=[rect(0,0,12,12)];
 const top=hillContours(shape,48)[2][0];
 assert.equal(hillHeight(100),48);
 assert.ok(Math.hypot(top[0][0]-top[1][0],top[0][1]-top[1][1])<.15);
 assert.deepEqual(hillContours(shape,48)[0],shape);
});

test('đoạn tường nằm trong vùng núi bị ẩn, ngoài vùng vẫn giữ',()=>{
 const zones=[[rect(0,0,5,5)]];
 assert.equal(hillCoversWall({a:[2,0],b:[3,0],inward:[0,1]},zones),true);
 assert.equal(hillCoversWall({a:[7,0],b:[8,0],inward:[0,1]},zones),false);
 assert.equal(hillCoversWall({a:[-1,2],b:[2,2],inward:[0,1]},zones),true,'tường cắt chân núi vẫn bị che');
});

test('chân núi phủ kín mặt nước và các tầng dùng đường biên bo tròn',()=>{
 const original=rect(0,0,8,8),smooth=roundedHillLoop(original);
 assert.equal(smooth.length,original.length*4);
 assert.ok(smooth[1][0]>smooth[0][0]);
 const fills=[];
 const ctx={save(){},restore(){},beginPath(){},moveTo(){},lineTo(){},closePath(){},fill(rule){fills.push({rule,color:this.fillStyle});},stroke(){}};
 drawRaisedHills(ctx,[{loops:[original],height:12}],(x,y)=>[x,y],1);
 assert.deepEqual(fills[0],{rule:'evenodd',color:'#4d563c'});
});
