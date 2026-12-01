import test from 'node:test';
import assert from 'node:assert/strict';
import {computeTilePlacements} from '../src/outlineTile.js';

test('computeTilePlacements fills a simple square',()=>{
 const loops=[[[0,0],[4,0],[4,4],[0,4]]];
 const placements=computeTilePlacements(loops,1);
 assert.equal(placements.length,16);
 assert.ok(placements.every(p=>p.cx>=0&&p.cx<=4&&p.cy>=0&&p.cy<=4));
});

test('computeTilePlacements excludes a hole loop',()=>{
 const loops=[[[0,0],[4,0],[4,4],[0,4]],[[1,1],[3,1],[3,3],[1,3]]];
 const placements=computeTilePlacements(loops,1);
 assert.ok(placements.length<16);
 assert.ok(!placements.some(p=>p.cx>1.4&&p.cx<2.6&&p.cy>1.4&&p.cy<2.6));
});

test('computeTilePlacements returns empty for a degenerate (zero-area) polygon',()=>{
 assert.deepEqual(computeTilePlacements([[[2,2],[2,2],[2,2]]],1),[]);
});
