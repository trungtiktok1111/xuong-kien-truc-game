import test from 'node:test';
import assert from 'node:assert/strict';
import {skillEntries,initialSkills,canTrain,trainedDamage} from '../src/skillProgression2d.js';

test('authored skill needs level, prerequisite and points before upgrade',()=>{
  const entries=skillEntries(['atk','atk2','idle'],[{state:'atk',name:'Kiếm cơ bản',initialRank:1,maxRank:3},{state:'atk2',requiredLevel:20,prerequisite:'atk',maxRank:2,damagePerRank:4}]);
  const ranks=initialSkills(entries);
  assert.equal(ranks.atk,1);assert.equal(ranks.atk2,0);
  assert.equal(canTrain(entries[1],19,2,ranks),'Chưa đủ cấp 20');
  assert.equal(canTrain(entries[1],20,2,ranks),null);
  assert.equal(canTrain(entries[1],20,0,ranks),'Không còn điểm kỹ năng');
  assert.equal(canTrain(entries[1],20,2,{atk:0}),'Cần học atk');
  assert.equal(trainedDamage(5,entries[1],2),13);
  assert.equal(canTrain(entries[2],20,2,ranks),'Kỹ năng chưa được thiết lập để nâng cấp');
});

test('broken skill dependencies and removed animation clips are detected',async()=>{
  const {skillProblems}=await import('../src/skillProgression2d.js');
  const issues=skillProblems(['atk','atk2'],[{state:'atk',prerequisite:'atk2'},{state:'atk2',prerequisite:'atk'},{state:'old'}]);
  assert.ok(issues.some(x=>x.includes('Vòng tiên quyết')));
  assert.ok(issues.some(x=>x.includes('không có clip')));
});
