import test from 'node:test';
import assert from 'node:assert/strict';
import {partyMembers,companionTarget,eventLine} from '../src/party2d.js';

test('party includes only authored companions, caps display and spaces followers',()=>{
  const npcs=Array.from({length:9},(_,i)=>({name:String(i),partyMember:i!==0}));
  assert.deepEqual(partyMembers(npcs).map(n=>n.name),['1','2','3','4','5','6']);
  assert.notDeepEqual(companionTarget({x:5,y:6},0),companionTarget({x:5,y:6},1));
  assert.equal(eventLine('kill','Thủ lĩnh'), 'Hạ Thủ lĩnh');
});
