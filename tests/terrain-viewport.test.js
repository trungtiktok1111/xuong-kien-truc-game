import test from 'node:test';
import assert from 'node:assert/strict';
import {drawVisibleTerrain} from '../src/surfaceContours.js';

test('bản đồ lớn chỉ lấy phần ảnh nền trong khung nhìn isometric',()=>{
 const calls=[],ctx={canvas:{width:1600,height:900},getTransform:()=>({a:2,b:0,c:0,d:2}),save(){},restore(){},transform(){},drawImage(...args){calls.push(args);}};
 const bitmap={width:4096,height:4096};
 drawVisibleTerrain(ctx,bitmap,256,256,(x,y)=>[800+(x-y)*24,450+(x+y-256)*12]);
 assert.equal(calls.length,1);
 const [,sx,sy,sw,sh,dx,dy,dw,dh]=calls[0];
 assert.ok(sw<bitmap.width/2&&sh<bitmap.height/2,'không đưa cả ảnh 4096 × 4096 qua mỗi khung hình');
 assert.equal(sx,dx*16);assert.equal(sy,dy*16);
 assert.equal(sw,dw*16);assert.equal(sh,dh*16);
 assert.ok(dx<=128&&dx+dw>=128&&dy<=128&&dy+dh>=128,'giữ vùng quanh nhân vật ở giữa màn hình');
});
