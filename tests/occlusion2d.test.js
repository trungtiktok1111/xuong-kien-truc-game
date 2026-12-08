import test from 'node:test';
import assert from 'node:assert/strict';
import {sortSceneDepth} from '../src/occlusion2d.js';

test('a roof hides an actor behind it while an actor at the front stays visible',()=>{
 const entries=[{id:'front',x:9,y:9,k:18},{id:'roof',x:5,y:5,k:12},
  {id:'back',x:4,y:4,k:8}];
 assert.deepEqual(sortSceneDepth(entries,true).map(e=>e.id),['back','roof','front']);
});

test('a raised layer stays above the ground before depth is compared',()=>{
 const entries=[{id:'upper',x:1,y:1,k:2,sceneLayer:2},
  {id:'lower',x:10,y:10,k:20,sceneLayer:1}];
 assert.deepEqual(sortSceneDepth(entries,true,true).map(e=>e.id),['lower','upper']);
});
