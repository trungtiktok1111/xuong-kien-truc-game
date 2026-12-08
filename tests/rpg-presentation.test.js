import test from 'node:test';
import assert from 'node:assert/strict';
import {rpgStatus,rpgNameplate} from '../src/rpgPresentation.js';

test('RPG status uses the actual health and available combat clips',()=>{
 const model=rpgStatus(7,20,['atk','atk2'],1);
 assert.equal(model.percent,35);
 assert.deepEqual(model.slots.map(s=>[s.state,s.selected]),[['atk',false],['atk2',true]]);
 assert.equal(rpgStatus(-5,20,[],0).hp,0);
 assert.equal(rpgStatus(99,20,[],0).hp,20);
});

test('nameplates display authored actor names and omit nameless actors',()=>{
 assert.deepEqual(rpgNameplate({name:'Người bán thuốc'},'npc'),{name:'Người bán thuốc',color:'#b4f0c0'});
 assert.equal(rpgNameplate({name:'  '},'enemy'),null);
});
