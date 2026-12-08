import test from 'node:test';
import assert from 'node:assert/strict';
import {check2D} from '../src/check.js';
import {rasterOutline} from '../src/mapCollision.js';

const rect=(x0,y0,x1,y1)=>[[x0,y0],[x1,y0],[x1,y1],[x0,y1]];
function map(withCut){
 const w=20,h=20,loops=[rect(1,1,19,19)];
 if(withCut)loops.push(rect(10.482,1,10.49,19));
 return {w,h,blk:Array.from(rasterOutline(loops,w,h),v=>Number(!v)),
  cfg:{win:'explore',outline:{loops,floorCollision:true}},
  ents:[{t:'start',x:4,y:10},{t:'goal',x:15,y:10}]};
}

test('scene check cannot report a route through a thin outline cut',()=>{
 assert.equal(check2D(map(false)).find(r=>r.id==='F4').st,'pass');
 const report=check2D(map(true)).find(r=>r.id==='F4');
 assert.equal(report.st,'broken');
});

test('scene check uses mounted radius on a narrow route',()=>{
 const w=20,h=20,loops=[rect(1,10.1,19,10.9)];
 const base={w,h,blk:Array.from(rasterOutline(loops,w,h),v=>Number(!v)),
  cfg:{win:'explore',outline:{loops,floorCollision:true}},
  ents:[{t:'start',x:4,y:10},{t:'goal',x:15,y:10}]};
 assert.equal(check2D(base).find(r=>r.id==='F4').st,'pass');
 const mounted={...base,cfg:{...base.cfg,mount:{tile:{sid:2,idx:0},radius:.44}}};
 assert.equal(check2D(mounted).find(r=>r.id==='F2').st,'broken');
});
