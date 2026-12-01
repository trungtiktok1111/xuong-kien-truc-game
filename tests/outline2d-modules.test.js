import test from 'node:test';
import assert from 'node:assert/strict';
import {computeModulePlacements} from '../src/outline2d.js';

test('computeModulePlacements places blocks only within [phase, phase+length)',()=>{
 const seg={a:[0,0],b:[4,0],phase:0,thickness:.3,inward:[0,-1],heightUnits:1};
 const modules=[{bodyHeight:1,aspect:1,bounds:[0,0,1,1],sheetData:{img:{},tw:64,margin:0,cols:1}}];
 const placements=computeModulePlacements(seg,modules);
 assert.ok(placements.length>0);
 for(const p of placements){
  assert.ok(p.point[0]>=0-0.01&&p.point[0]<=4.01);
  assert.equal(p.moduleIndex,0);
  assert.ok(p.widthUnits>0&&p.heightUnits>0);
 }
});

test('computeModulePlacements returns nothing for a zero-length segment',()=>{
 const seg={a:[2,2],b:[2,2],phase:0,thickness:.3,inward:[0,-1],heightUnits:1};
 const modules=[{bodyHeight:1,aspect:1,bounds:[0,0,1,1],sheetData:{img:{},tw:64,margin:0,cols:1}}];
 assert.deepEqual(computeModulePlacements(seg,modules),[]);
});

test('computeModulePlacements returns nothing when modules is empty',()=>{
 const seg={a:[0,0],b:[4,0],phase:0,thickness:.3,inward:[0,-1],heightUnits:1};
 assert.deepEqual(computeModulePlacements(seg,[]),[]);
});
