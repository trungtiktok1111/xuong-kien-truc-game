import test from 'node:test';
import assert from 'node:assert/strict';
import {hillHeightAtPoint, elevationAt, piecesOnRegion, hillRegionsFromPieces, autoHillRoute, waterZonesFromPieces, drawRaisedHills, drawOutlineWater, collisionOverlayMask} from '../src/outlineWater.js';

const square={loops:[[[0,0],[10,0],[10,10],[0,10]]],height:4}; // height=4 -> peak=0, contour factors [1,.88,.72]

test('hillHeightAtPoint is full height at the centroid',()=>{
 assert.equal(hillHeightAtPoint(square,[5,5]),4);
});
test('hillHeightAtPoint is zero at the base boundary',()=>{
 assert.ok(Math.abs(hillHeightAtPoint(square,[5,0])-0)<1e-6);
});
test('hillHeightAtPoint is full height at the inner (peak) contour boundary',()=>{
 // peak ring sits at radius 0.72 * (distance from centroid to base along this ray = 5)
 assert.ok(Math.abs(hillHeightAtPoint(square,[5,5-5*.72])-4)<1e-6);
});
test('hillHeightAtPoint is half of the mid-tier height partway between the mid and base rings',()=>{
 // mid ring at radius .88*5=4.4 (height .48*4=1.92), base ring at radius 5 (height 0)
 // ratio .94 is halfway between .88 and 1 -> height = .5 * 1.92
 assert.ok(Math.abs(hillHeightAtPoint(square,[5,5-5*.94])-.96)<1e-6);
});
test('hillHeightAtPoint stays within [0,height] and finite for a point inside a ring-shaped (holed) hill',()=>{
 const ring={loops:[[[0,0],[10,0],[10,10],[0,10]],[[3,3],[7,3],[7,7],[3,7]]],height:4};
 for(const point of [[1.5,5],[5,1.5],[8.5,5],[5,8.5]]){
  const h=hillHeightAtPoint(ring,point);
  assert.ok(Number.isFinite(h)&&h>=0&&h<=4,`height ${h} out of range at ${point}`);
 }
});

test('elevationAt follows the hill slope under a stair instead of a flat linear ramp',()=>{
 const hill={loops:square.loops,height:4};
 const stair={operation:'stair',route:[[5,0],[5,5]],elevation:4,loops:[[[4.5,0],[5.5,0],[5.5,5],[4.5,5]]]};
 // Stair runs from the base edge (5,0) to the centroid (5,5). Its own linear-in-t guess
 // would give height=2 at the midpoint (5,2.5); the real hill slope there is much higher
 // because most of the "height gain" on a hill happens near the peak, not spread evenly.
 const flatGuess=2.5/5*4; // what the OLD linear formula gives at t=.5
 const real=elevationAt([stair],5,2.5,[hill]);
 assert.ok(Math.abs(real-flatGuess)>0.3);
});
test('elevationAt falls back to the old linear guess when the stair\'s target hill is missing',()=>{
 const stair={operation:'stair',route:[[5,0],[5,5]],elevation:4,loops:[[[4.5,0],[5.5,0],[5.5,5],[4.5,5]]]};
 const flatGuess=2.5/5*4;
 assert.ok(Math.abs(elevationAt([stair],5,2.5,[])-flatGuess)<1e-6);
});

test('piecesOnRegion finds only stairs/trails landing inside this region',()=>{
 const hillA={loops:[[[0,0],[10,0],[10,10],[0,10]]],height:4};
 const hillB={loops:[[[20,0],[30,0],[30,10],[20,10]]],height:4};
 const stairA={operation:'stair',route:[[5,0],[5,5]]};
 const stairB={operation:'trail',route:[[25,0],[25,5]]};
 const addPiece={operation:'add',route:null};
 assert.deepEqual(piecesOnRegion(hillA,[stairA,stairB,addPiece]),[stairA]);
 assert.deepEqual(piecesOnRegion(hillB,[stairA,stairB,addPiece]),[stairB]);
});

test('hillRegionsFromPieces carries material through from the hill piece (name only — never a resolved module/image)',()=>{
 const pieces=[{id:'h1',operation:'hill',loops:square.loops,height:4,material:'Đá xám'}];
 const [region]=hillRegionsFromPieces(pieces);
 assert.equal(region.material,'Đá xám');
 assert.equal(region.modules,undefined);
});
test('hillRegionsFromPieces leaves material undefined when the piece has none (back-compat)',()=>{
 const pieces=[{id:'h1',operation:'hill',loops:square.loops,height:4}];
 const [region]=hillRegionsFromPieces(pieces);
 assert.equal(region.material,undefined);
});

test('a new stair piece defaults its material to the target hill\'s material when one exists',()=>{
 const hill={id:'h1',operation:'hill',loops:square.loops,height:4,material:'Đá xám'};
 const route=autoHillRoute(hillRegionsFromPieces([hill]),[5,2],3,[40,40]);
 assert.ok(route);
 // the editor's stair-creation code path (src/outlineEditor.js) is expected to read
 // route.region.material when stamping a new stair piece's own `material` field.
 assert.equal(route.region.material,'Đá xám');
});

test('waterZonesFromPieces carries material alongside loops',()=>{
 const pieces=[{operation:'water',loops:square.loops,material:'Đá xanh'}];
 const [zone]=waterZonesFromPieces(pieces);
 assert.deepEqual(zone.loops,square.loops);
 assert.equal(zone.material,'Đá xanh');
});
test('waterZonesFromPieces leaves material undefined when the piece has none',()=>{
 const pieces=[{operation:'water',loops:square.loops}];
 const [zone]=waterZonesFromPieces(pieces);
 assert.equal(zone.material,undefined);
});

test('drawRaisedHills does not crash when a hill piece\'s stored module (as the editor writes it, with no sheetData) is rendered — reproduces the editor\'s wallModules shape',()=>{
 // A hill only ever stores a material NAME (map.cfg.outline.wallModules entries never carry
 // sheetData themselves — that is resolved fresh at draw time from `sheets`, the same way
 // outlineWallImage() does it for walls). Pass a realistic wallModules catalog entry (no
 // sheetData) as the 7th argument to prove drawRaisedHills resolves it itself, not from the
 // piece/region.
 const region={loops:square.loops,height:4,material:'Đá xám'};
 const wallModules=[{bodyHeight:1,aspect:.5,bounds:[0,0,1,1],sheet:'Đá xám',label:'Đá xám'}];
 const calls=[];
 const project=(x,y)=>[x*10,y*10];
 const ctx={save(){},restore(){},beginPath(){},moveTo(){},lineTo(){},closePath(){},fill(){},stroke(){},clip(){},translate(){},drawImage(...args){calls.push(args);},set fillStyle(v){},set strokeStyle(v){},set lineWidth(v){}};
 assert.doesNotThrow(()=>drawRaisedHills(ctx,[region],project,1,[],[{name:'Đá xám',img:{},tw:64}],wallModules));
 assert.ok(calls.length>0,'expected the resolved module to actually draw');
});
test('drawRaisedHills does not crash and draws nothing extra when the material name matches no sheet',()=>{
 const region={loops:square.loops,height:4,material:'Không tồn tại'};
 const project=(x,y)=>[x*10,y*10];
 const ctx={save(){},restore(){},beginPath(){},moveTo(){},lineTo(){},closePath(){},fill(){},stroke(){},clip(){},drawImage(){throw Error('should not draw');},set fillStyle(v){},set strokeStyle(v){},set lineWidth(v){}};
 assert.doesNotThrow(()=>drawRaisedHills(ctx,[region],project,1,[],[],[{sheet:'Đá xám',bodyHeight:1,aspect:1,bounds:[0,0,1,1]}]));
});

test('hillHeightAtPoint picks the boundary crossing beyond the point, not just the nearest one, on a concave (L-shaped) hill',()=>{
 // L-shape: a 10x10 square with its top-right 5x5 corner removed.
 const lshape={loops:[[[0,0],[10,0],[10,5],[5,5],[5,10],[0,10]]],height:4};
 const h=hillHeightAtPoint(lshape,[1.5,1.5]);
 assert.ok(h>0,`expected a positive height near the middle of the L, got ${h}`);
});

test('elevationAt caps a stair at its OWN configured elevation, even when the target hill is taller',()=>{
 const tallHill={loops:square.loops,height:8};
 const stair={operation:'stair',route:[[5,0],[5,5]],elevation:4,loops:[[[4.5,0],[5.5,0],[5.5,5],[4.5,5]]]};
 const nearTop=elevationAt([stair],5,4.9,[tallHill]); // just inside the stair's own footprint, near its landing
 assert.ok(Math.abs(nearTop-4)<.2,`stair capped near its own elevation (4), got ${nearTop}`);
});

test('drawOutlineWater does not crash on an old-format waterZones array (bare loops, no {loops,material} wrapper)',()=>{
 const oldZones = [square.loops]; // pre-material-feature shape: Array<loops>, not Array<{loops,material}>
 const project=(x,y)=>[x*10,y*10];
 const ctx={save(){},restore(){},beginPath(){},moveTo(){},lineTo(){},closePath(){},fill(){},stroke(){},clip(){},set fillStyle(v){},set strokeStyle(v){},set lineWidth(v){}};
 assert.doesNotThrow(()=>drawOutlineWater(ctx,oldZones,project));
});
test('collisionOverlayMask does not crash on an old-format waterZones array',()=>{
 assert.doesNotThrow(()=>collisionOverlayMask({waterZones:[square.loops]},8,8));
});
