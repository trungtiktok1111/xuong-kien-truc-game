import {surfaceContours} from '../src/surfaceContours.js';
import {mapCollision} from '../src/mapCollision.js';
import {surfaceLevels,surfacePieces,surfaceLevelById} from '../src/surfaceLibrary.js';
import {placedPropFrame} from '../src/proj.js';
import {decoZones,zonesHit} from '../src/zones.js';
import test from 'node:test';
import assert from 'node:assert/strict';
import {diamondOutline,newSurface,planSurface,surfaceKinds as K,surfaceFromLevel,surfaceProfiles,surfaceReachable,surfaceTypes} from '../src/surfaceTerrain.js';
import {rasterOutline} from '../src/mapCollision.js';

test('the exterior ground fills every cell and each standard setting connects spawn to goal',()=>{
 for(const [w,h] of [[24,20],[48,36],[64,60],[128,96]]){
  assert.ok(rasterOutline(diamondOutline(w,h),w,h).every(Boolean));
  for(const name of Object.keys(surfaceProfiles))for(const seed of [1,4,7]){
   const plan=planSurface(w,h,{...newSurface(name),seed});
   assert.ok(plan.tiles.every(kind=>kind<surfaceTypes.length));
   const route=surfaceReachable(w,h,plan.blocked,plan.start);
   assert.ok(route.some(p=>p.x===plan.goal[0]&&p.y===plan.goal[1]),[w,h,name,seed].join(' '));
   if(name==='blank'){assert.ok(plan.blocked.every(n=>!n));continue;}
   assert.ok(plan.tiles.some((tile,i)=>tile===K.bridge&&!plan.blocked[i]),name);
   assert.ok(plan.tiles.some((tile,i)=>tile>=K.sea&&tile<=K.pond&&plan.blocked[i]),name);
  }
 }
});
test('independent surface patches can add new water and reopen a crossing',()=>{
 const w=24,h=20,base={...newSurface(),roads:false,land:false,water:[]};
 const canal={kind:'canal',bounds:[9,0,12,h]};
 const bridge={kind:'bridge',bounds:[8,8,13,11]};
 const water=planSurface(w,h,{...base,patches:[canal]});
 assert.equal(water.tiles[10*w+10],K.canal);
 assert.equal(water.blocked[10*w+10],1);
 assert.equal(water.tiles[2],K.plain);
 const crossed=planSurface(w,h,{...base,patches:[canal,bridge]});
 assert.equal(crossed.tiles[10*w+10],K.bridge);
 assert.equal(crossed.blocked[10*w+10],0);
 assert.ok(surfaceReachable(w,h,crossed.blocked,crossed.start).some(p=>p.x>12));
 const open=planSurface(w,h,base);
 assert.ok(open.blocked.every(n=>!n));
});

test('new diamond starts as walkable road and a shaped lake only blocks its own area',()=>{
 const base=newSurface('blank'),w=80,h=64;
 assert.equal(base.baseKind,'main');assert.equal(base.smoothWater,true);
 const road=planSurface(w,h,base);
 assert.ok(road.tiles.every(tile=>tile===K.main));
 assert.ok(road.blocked.every(value=>value===0));
 const lake=planSurface(w,h,{...base,patches:[{bounds:[20,12,50,45],shapes:[{kind:'lake',oval:[50,50,50,50]}]}]});
 assert.equal(lake.tiles[28*w+35],K.lake);
 assert.equal(lake.blocked[28*w+35],1);
 assert.equal(lake.tiles[28*w+10],K.main);
 assert.equal(lake.blocked[28*w+10],0);
});

test('every named surface layout has unique repeatable terrain and no authored start or goal',()=>{
 const signatures=new Set();
 for(const level of surfaceLevels.filter(level=>level.group!=='Đường hầm')){
  const {w,h}=level,spec=surfaceFromLevel(level);
  const plan=planSurface(w,h,spec);
  assert.equal(level.start,undefined,level.name);
  assert.equal(level.goal,undefined,level.name);
  assert.ok(level.shapes.every(shape=>shape.kind===level.terrain),level.name);
  assert.deepEqual(plan,planSurface(w,h,spec),level.name);
  const signature=Array.from(planSurface(46,29,spec).tiles).join(',');
  assert.ok(!signatures.has(signature),level.name);
  signatures.add(signature);
 }
 assert.equal(signatures.size,15);
 assert.equal(new Set(surfacePieces.map(item=>item.id)).size,surfacePieces.length);
 assert.equal(surfacePieces.filter(piece=>piece.group!=='Đường hầm').length,27);
 assert.ok(surfacePieces.filter(piece=>!piece.geometry).every(piece=>piece.shapes.every(shape=>shape.kind===piece.terrain)));
});

test('tunnel paths remain reusable over a full diamond and the outside of dungeon samples is black and blocked',()=>{
 const tunnel=surfaceLevels.find(level=>level.group==='Đường hầm');
 const path=surfacePieces.find(piece=>piece.group==='Đường hầm');
 assert.ok(tunnel&&path);
 const plan=planSurface(tunnel.w,tunnel.h,surfaceFromLevel(tunnel));
 assert.ok(plan.tiles.includes(K.void));
 assert.ok(plan.tiles.includes(K.dungeon));
 assert.ok(plan.blocked.some(Boolean));
 for(const base of ['forest','mountain','sea','plain']){
  const terrain=surfaceLevelById.get('terrain-'+base+'-full');
  const combined=planSurface(terrain.w,terrain.h,{...surfaceFromLevel(terrain),patches:[{piece:path.id,bounds:[0,0,terrain.w,terrain.h]}]});
  assert.ok(combined.tiles.includes(K.trail),base);
  assert.ok(Array.from(combined.tiles).some((kind,i)=>kind===K.trail&&!combined.blocked[i]),base);
 }
});

test('a quarter turn rotates a shaped stamp and the sea requires a dedicated bridge',()=>{
 const base=newSurface('blank'),bounds=[0,0,20,20];
 const stamp=(piece,turn=0)=>({piece,bounds,turn});
 const at=(patches,x,y)=>planSurface(20,20,{...base,patches}).tiles[y*20+x];
 assert.equal(at([stamp('river-bend')],10,1),K.river);
 assert.equal(at([stamp('river-bend')],1,9),K.main);
 assert.equal(at([stamp('river-bend',1)],18,10),K.river);
 assert.equal(at([stamp('island')],10,10),K.plain);
 assert.equal(at([stamp('island')],4,10),K.lake);
 assert.equal(at([stamp('river'),stamp('bridge')],10,10),K.bridge);
 assert.equal(at([stamp('coast'),stamp('main')],17,10),K.sea);
 assert.equal(at([stamp('coast'),stamp('bridge')],17,10),K.bridge);
});

test('saved surface tree art and its collision use the same projected ground contact',()=>{
 const e={t:'deco',id:'surface-tree-3-6',surfaceGenerated:true,x:2.5,y:5.5,sc:3.4,oy:.1905,col:[{k:'circle',x:0,y:0,r:.2}]};
 const [zone]=decoZones([e]);
 const project=(x,y)=>[(x-y)*75,(x+y)*37.5];
 const frame=placedPropFrame(e,project,100,'iso');
 const [x,y]=project(zone.x+zone.w/2,zone.y+zone.h/2);
 assert.ok(Math.abs(frame.x+frame.size*171/336-x)<1e-8);
 assert.ok(Math.abs(frame.y+frame.size*209/336-y)<1e-8);
 assert.equal(zone.k,'rect');
 assert.ok(Math.abs(zone.w*150-frame.size*80/336)<1e-8);
 assert.ok(zonesHit([zone],e.x+1,e.y+1,0));
 assert.ok(!zonesHit([zone],e.x+1,e.y+1+.45,0));
});

test('surface sketch and textured terrain share the curved geometry and bridge collision',()=>{
 const level=surfaceLevelById.get('tran-hai-cau'),{w,h}=level;
 const spec=surfaceFromLevel(level),raw=planSurface(w,h,{...spec,finish:false},{geometry:true});
 const finished=planSurface(w,h,{...spec,finish:true},{geometry:true});
 assert.deepEqual(raw.detail,finished.detail);
 assert.ok(raw.detail.scale>1);
 const loops=surfaceContours(raw.detail.tiles,raw.detail.w,raw.detail.h);
 assert.ok(loops[K.river].some(loop=>loop.length>20));
 const map={w,h,blk:raw.blocked,cfg:{outline:{surface:spec,loops:diamondOutline(w,h)}}};
 const walk=mapCollision(map);
 const bridge=raw.tiles.indexOf(K.bridge),water=raw.tiles.findIndex((kind,i)=>kind===K.river&&i>w&&i<w*(h-1));
 assert.ok(walk.free(bridge%w+.5,Math.floor(bridge/w)+.5,.1));
 assert.ok(!walk.free(water%w+.5,Math.floor(water/w)+.5,.1));
});
