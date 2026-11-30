import test from 'node:test';
import assert from 'node:assert/strict';
import {fullTunnelHall} from '../src/outlineLevels.js';
import {inOutline} from '../src/outline3d.js';

test('grand hall fills the whole map without a hole or a forced start or goal',()=>{
 for(const [w,h] of [[56,38],[80,64],[140,100]]){
  const hall=fullTunnelHall(w,h);
  assert.equal(hall.w,w);assert.equal(hall.h,h);
  assert.equal(hall.loops.length,1);
  assert.deepEqual(hall.loops[0],[[0,0],[w,0],[w,h],[0,h]]);
  assert.equal(inOutline(hall.loops,w-.01,h-.01),true);
  assert.equal(hall.start,undefined);assert.equal(hall.goal,undefined);
 }
});
