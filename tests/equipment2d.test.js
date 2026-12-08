import test from 'node:test';
import assert from 'node:assert/strict';
import {equipmentStats} from '../src/equipment2d.js';

test('equipment bonuses apply once per named slot and reject invalid values',()=>{
  const stats=equipmentStats({weapon:{name:'Kiếm',damage:4,tile:{sid:1,idx:2}},body:{name:'Giáp',hp:12,damage:-5},unknown:{hp:999}});
  assert.equal(stats.hp,12);assert.equal(stats.damage,4);
  assert.equal(stats.equipped.length,5);
  assert.deepEqual(stats.equipped[0].item.tile,{sid:1,idx:2});
  assert.equal(equipmentStats(null).hp,0);
});
