import test from 'node:test';
import assert from 'node:assert/strict';
import {rasterWater,waterZonesFromPieces} from '../src/outlineWater.js';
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

test('mặt nước chỉ nằm trên sàn và lỗ trong hình vẫn khô',()=>{
 const floor=rasterOutline([rect(0,0,5,5)],8,8);
 const water=rasterWater([[rect(1,1,7,7),rect(2,2,4,4)]],8,8,floor);
 assert.equal(water[1*8+1],1);
 assert.equal(water[2*8+2],0);
 assert.equal(water[6*8+6],0);
});
