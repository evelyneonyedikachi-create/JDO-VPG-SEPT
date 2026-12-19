import {test} from 'node:test';
import assert from 'node:assert/strict';
import {legacyCovered,reconcileProgress,mergeCompletedRecords,sameProgress} from '../src/services/progressReconcile.ts';

const record=(id:string,t:number)=>({taskId:id,id,day:'monday',weekId:'week_1',completedAt:t,pointsEarned:4});
const initial=()=>({completedExerciseRecords:[record('a',1)],claimedRewards:[1],starsCount:12,streakDays:4,pointsState:{cumulativePoints:1096,rewardAnchor:1092,rewardVersion:2},curriculum:{id:'week_1',words:[{id:'one'}]},learningAnswers:{'draft::1':'first'},mathProgress:{completedTaskIds:['m1'],completedRecords:[record('m1',1)],currentWeekNumber:1},legacyUnknown:{keep:true}});
test('two devices: independent completion records, rewards, math and answers are retained',()=>{
 const base=initial(), deviceA=structuredClone(base), deviceB=structuredClone(base);
 deviceA.completedExerciseRecords.push(record('A',2));deviceA.claimedRewards.push(2);deviceA.mathProgress.completedTaskIds.push('mA');deviceA.mathProgress.completedRecords.push(record('mA',3));
 deviceB.completedExerciseRecords.push(record('B',3));deviceB.claimedRewards.push(3);deviceB.mathProgress.completedTaskIds.push('mB');deviceB.mathProgress.completedRecords.push(record('mB',4));(deviceB.learningAnswers as any)['draft::2']='second';
 const first=reconcileProgress(base,deviceA,base,base);assert.deepEqual(first.conflicts,[]);
 const second=reconcileProgress(base,deviceB,base,first.data);assert.deepEqual(second.conflicts,[]);
 assert.deepEqual(second.data.completedExerciseRecords.map((r:any)=>r.id),['a','A','B']);
 assert.deepEqual(second.data.claimedRewards,[1,2,3]);assert.deepEqual(second.data.mathProgress.completedTaskIds,['m1','mA','mB']);
 assert.equal(second.data.learningAnswers['draft::2'],'second');assert.deepEqual(second.data.legacyUnknown,{keep:true});
 const refreshed=reconcileProgress(deviceA,deviceA,first.data,second.data);assert.ok(sameProgress(refreshed.data,second.data));
});
test('stale device cannot regress curriculum, paused session, or draft',()=>{
 const base={...initial(),pausedSession:{step:1}};
 const remote={...base,curriculum:{id:'week_2',words:[{id:'two'}]},pausedSession:{step:2},learningAnswers:{'draft::1':'newer'}};
 const local={...base,completedExerciseRecords:[...base.completedExerciseRecords,record('x',10)]};
 const out=reconcileProgress(base,local,base,remote);assert.deepEqual(out.conflicts,[]);
 assert.deepEqual(out.data.curriculum,remote.curriculum);assert.deepEqual(out.data.pausedSession,remote.pausedSession);assert.equal(out.data.learningAnswers['draft::1'],'newer');
});
test('same-field incompatible edits do not commit a guessed winner',()=>{
 const base=initial(), local={...base,learningAnswers:{'draft::1':'local edit'}},remote={...base,learningAnswers:{'draft::1':'remote edit'}};
 const out=reconcileProgress(base,local,base,remote);assert.deepEqual(out.conflicts,['learningAnswers.draft::1']);
 assert.equal(local.learningAnswers['draft::1'],'local edit');assert.equal(remote.learningAnswers['draft::1'],'remote edit');
});
test('first connection refuses unmatched legacy data and permits already covered data',()=>{
 const base=initial(), extra={...base,completedExerciseRecords:[...base.completedExerciseRecords,record('offline',99)]};
 assert.equal(legacyCovered(['completedExerciseRecords'],extra,base),false);
 assert.equal(legacyCovered(['completedExerciseRecords'],base,extra),true);
 assert.equal(legacyCovered(['learningAnswers'],{learningAnswers:{'draft::1':'different'}},base),false);
});
test('duplicate task across devices preserves one award and earlier completion',()=>{
 const result=mergeCompletedRecords([record('same',10)],[record('same',20)]);
 assert.equal(result.length,1);assert.equal(result[0].completedAt,10);
});
test('missing client fields cannot silently remove server-only history',()=>{
 const base=initial(), local={...base,starsCount:13};delete (local as any).legacyUnknown;
 const localBase={...base};delete (localBase as any).legacyUnknown;
 const out=reconcileProgress(localBase,local,base,base);assert.deepEqual(out.data.legacyUnknown,{keep:true});
});
test('different reward anchor and points must not regress',()=>{
 const base=initial(), local={...base,pointsState:{...base.pointsState,cumulativePoints:1100,rewardAnchor:1092}},
 remote={...base,pointsState:{...base.pointsState,cumulativePoints:1200,rewardAnchor:1192}};
 const out=reconcileProgress(base,local,base,remote);assert.equal(out.data.pointsState.rewardAnchor,1192);assert.equal(out.data.pointsState.cumulativePoints,1200);
});
