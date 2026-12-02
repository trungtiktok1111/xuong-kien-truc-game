import test from 'node:test';
import assert from 'node:assert/strict';
import {stretchOutline,unstretchPoint,ellipseLoop} from '../src/outlineShapes.js';
import {placeOutlineTiles} from '../src/outlineMaterials.js';

const bounds=shape=>{
 const p=shape.flat();return [Math.min(...p.map(v=>v[0])),Math.min(...p.map(v=>v[1])),
  Math.max(...p.map(v=>v[0])),Math.max(...p.map(v=>v[1]))];
};

test('kéo một trục rồi trục vuông góc giữ điểm đặt và mép đối diện',()=>{
 const shape=[[[8,8],[12,8],[12,12],[8,12]],[[9,9],[11,9],[11,11],[9,11]]];
 const long=stretchOutline(shape,[10,10],[4,0],30,30);
 assert.deepEqual(bounds(long),[8,8,16,12]);
 const wide=stretchOutline(shape,[10,10],[4,-3],30,30);
 assert.deepEqual(bounds(wide),[8,5,16,12]);
 assert.deepEqual(wide[0][3],[8,12]);
 assert.equal(wide.length,2,'lỗ trong hình cũng biến dạng cùng khung ngoài');
 const q=unstretchPoint([14,7],shape,wide,[10,10]);
 assert.ok(Math.abs(q[0]-11.333333333333334)<1e-8&&Math.abs(q[1]-8.8)<1e-8);
});

test('hình tròn kéo ngang thành elip và kéo tới mép bản đồ sẽ dừng đúng mép',()=>{
 const shape=[ellipseLoop(10,10,2,2)];
 const stretched=stretchOutline(shape,[10,10],[100,0],18,20);
 assert.deepEqual(bounds(stretched).map(v=>Math.round(v)),[8,8,18,12]);
 assert.equal(stretched.length,1);
});

test('bản vẽ có ô vật liệu kéo giãn vẫn phủ kín vùng mới',()=>{
 const original=[[[8,8],[12,8],[12,12],[8,12]]],anchor=[10,10];
 const stretched=stretchOutline(original,anchor,[4,0],25,25);
 const cells=new Map();for(let y=8;y<12;y++)for(let x=8;x<12;x++)cells.set(y*1024+x,[7]);
 const stamp=placeOutlineTiles(cells,stretched,{x:0,y:0,dx:0,dy:0,c:1,s:0,
  inverse:(x,y)=>unstretchPoint([x,y],original,stretched,anchor)},25,25,v=>v);
 assert.ok(stamp.some(cell=>cell.x===15&&cell.y===10&&cell.tiles[0]===7));
 assert.ok(stamp.some(cell=>cell.x===8&&cell.y===10&&cell.tiles[0]===7));
});
