import test from 'node:test';
import assert from 'node:assert/strict';
import {checkManifest} from '../src/pack.js';

const base=()=>({format:'xuong-pack-1',projection:{tile:[256,128],canvas:[256,512],anchor:[128,384]},
 assets:{tree:{png:'tree.png',role:'cay',footprint:[-.25,-.2,.25,.2],col:[{k:'circle',x:0,y:0,r:.2}]}}});

test('pack importer accepts a usable projected footprint and collision shape',()=>{
 assert.equal(checkManifest(base(),{'tree.png':new Uint8Array([1])}).ok,true);
});

test('pack importer rejects geometry that would corrupt placement or collision',()=>{
 const m=base();m.projection.anchor=[999,384];m.assets.tree.footprint=[.25,0,-.25,.2];
 m.assets.tree.col=[{k:'poly',pts:[[0,0],[1,0]]}];
 const report=checkManifest(m,{'tree.png':new Uint8Array([1])});
 assert.equal(report.ok,false);
 assert.match(report.errors.join(' '),/anchor/);
 assert.match(report.errors.join(' '),/footprint/);
 assert.match(report.errors.join(' '),/col/);
});
