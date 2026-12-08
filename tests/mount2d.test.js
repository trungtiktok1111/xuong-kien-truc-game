import test from 'node:test';
import assert from 'node:assert/strict';
import {mountMetrics} from '../src/mount2d.js';

test('mount dimensions require artwork and keep rider and collision within bounds',()=>{
  assert.equal(mountMetrics(null),null);
  assert.equal(mountMetrics({}),null);
  assert.deepEqual(mountMetrics({tile:{sid:3,idx:2},radius:2,seat:-1,scale:0}),{radius:.8,seat:.25,scale:.6});
  assert.equal(mountMetrics({anim:'horse'}).radius,.44);
});

test('a mounted footprint cannot cross a corridor that an unmounted actor fits',async()=>{
  const {mapCollision}=await import('../src/mapCollision.js');
  const loop=[[1,9.6],[19,9.6],[19,10.4],[1,10.4]];
  const map={w:20,h:20,blk:new Array(400).fill(0),cfg:{outline:{loops:[loop],floorCollision:true}}};
  const {floor}=mapCollision(map);
  const mounted=mountMetrics({tile:{sid:1,idx:0}});
  assert.equal(floor.sweep(3,10,17,10,.28),true);
  assert.equal(floor.sweep(3,10,17,10,mounted.radius),false);
});
