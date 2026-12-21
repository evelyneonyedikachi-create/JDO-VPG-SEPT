import {test} from 'node:test';
import assert from 'node:assert/strict';
import {planLegacyRecovery} from '../src/services/legacyRecovery';
import {createProgressSynchronizer} from '../src/services/progressSyncService';
import {computeRewardPoints} from '../src/services/rewardPointsService';
import {calculateAllDaysProgress,determineNextRecommendedTask} from '../src/services/progressService';
import {generateDailyExercisePlan} from '../src/services/exerciseEngine';
import {DEFAULT_WEEK_1_WORDS} from '../src/data/defaultWeeklyCurriculum';
import {sanitizeCurriculumWords} from '../src/services/vocabularyLinguisticService';
import {DAYS,viennaWeek,viennaTrainingDay,planWeek} from '../src/services/vocabularySchedule';

const now=Date.parse('2026-12-21T12:00:00Z'),old=Date.parse('2026-12-19T12:00:00Z');
const words=sanitizeCurriculumWords(DEFAULT_WEEK_1_WORDS);
const rec=(id:string,t:number,day:any='monday')=>({id,taskId:id,completedAt:t,day,weekId:'week_1',pointsEarned:4});
test('Dec 21 calendar rollover clears old weekly completion, not the history',()=>{
 const records=DAYS.flatMap(day=>generateDailyExercisePlan({day,words,level:'profi'}).heuteEmpfohlen.map(t=>rec(t.id,old,day)));
 const overview=calculateAllDaysProgress({words,completedRecords:records,pausedSession:null,skippedExercises:[],calendarWeek:'2026-12-21',vocabularyPlan:null});
 assert.ok(DAYS.every(d=>overview[d].completedRequired===0&&!overview[d].isCompleted));
 assert.equal(records.length,30);
 assert.equal(computeRewardPoints(records,null,now).pointsWeek,0);
 const newId=overview.monday.tasks[0].id;
 assert.ok(newId.endsWith('__lp_2026-12-21'));
 const next=determineNextRecommendedTask({currentDay:'monday',words,daysProgress:overview,pausedSession:null,skippedExercises:[],weakWords:[],completedRecords:records,calendarWeek:'2026-12-21'});
 assert.equal(next.exerciseId,newId);
 const legacyToday=rec(newId.replace('__lp_2026-12-21',''),now);
 const nextOverview=calculateAllDaysProgress({words,completedRecords:[...records,legacyToday],pausedSession:null,skippedExercises:[],calendarWeek:'2026-12-21'});
 assert.equal(nextOverview.monday.completedRequired,1);
 const withScoped=calculateAllDaysProgress({words,completedRecords:[...records,rec(newId,now)],pausedSession:null,skippedExercises:[],calendarWeek:'2026-12-21'});
 assert.equal(withScoped.monday.completedRequired,1);
 assert.equal(planWeek(words,'2026-12-21'),null);
 assert.ok(planWeek(words,'2026-12-28'));
 assert.equal(viennaWeek(Date.parse('2026-12-20T23:01Z')),'2026-12-21');
 assert.equal(viennaTrainingDay(Date.parse('2026-12-20T23:01Z')),'monday');
});
const base={completedExerciseRecords:Array.from({length:107},(_,i)=>rec('e'+i,Date.parse('2026-12-01T12:00Z')+i*1000)),learningAnswers:Object.fromEntries(Array.from({length:34},(_,i)=>['a'+i,{answer:i}])),starsCount:12,streakDays:4,claimedRewards:[],mathProgress:{completedRecords:Array.from({length:36},(_,i)=>rec('m'+i,old)),completedTaskIds:Array.from({length:36},(_,i)=>'m'+i),skillsMastery:{},recentQuestionHistory:[],questionHistoryEntries:[],currentWeekNumber:2,pointsToday:0,pointsWeek:0}};
const local={...structuredClone(base),completedExerciseRecords:[...base.completedExerciseRecords,...Array.from({length:8},(_,i)=>rec('offline'+i,now))],starsCount:14,learningAnswers:{...base.learningAnswers,a34:{answer:34},a35:{answer:35}},mathProgress:{...base.mathProgress,completedRecords:[...base.mathProgress.completedRecords,...Array.from({length:3},(_,i)=>rec('offlineMath'+i,now))],completedTaskIds:[...base.mathProgress.completedTaskIds,'offlineMath0','offlineMath1','offlineMath2'],currentWeekNumber:3}};
test('reported count pattern: 115 vs 107, 39 vs 36, 36 vs 34 merges without loss or duplicate rewards',()=>{
 const cloud={...base,pointsState:computeRewardPoints(base.completedExerciseRecords,null,now)};
 const device={...local,pointsState:computeRewardPoints(local.completedExerciseRecords,null,now)};
 const result=planLegacyRecovery(device,cloud,undefined,now);
 assert.deepEqual(result.conflicts,[]);
 assert.equal(result.data.completedExerciseRecords.length,115);
 assert.equal(result.data.mathProgress.completedRecords.length,39);
 assert.equal(Object.keys(result.data.learningAnswers).length,36);
 assert.equal(result.data.pointsState.cumulativePoints,device.pointsState.cumulativePoints);
 assert.equal(result.data.mathProgress.pointsWeek,12);
 const again=planLegacyRecovery(result.data,cloud,undefined,now);
 assert.deepEqual(again.conflicts,[]);assert.equal(again.data.pointsState.cumulativePoints,result.data.pointsState.cumulativePoints);
});
test('independent extra answers, completions on both sides are retained, conflicting overlapping answers stop save',()=>{
 const cloud={...base,learningAnswers:{...base.learningAnswers,remoteOnly:'cloud'}},device={...local,learningAnswers:{...local.learningAnswers,localOnly:'local'}};
 const safe=planLegacyRecovery(device,cloud,undefined,now);
 assert.deepEqual(safe.conflicts,[]);assert.equal(safe.data.learningAnswers.remoteOnly,'cloud');assert.equal(safe.data.learningAnswers.localOnly,'local');
 const bad=planLegacyRecovery({...device,learningAnswers:{...device.learningAnswers,a0:'different'}},cloud,undefined,now);
 assert.ok(bad.conflicts.includes('learningAnswers'));
 const edited=structuredClone(device);edited.completedExerciseRecords[0].pointsEarned=7;
 assert.ok(planLegacyRecovery(edited,cloud,undefined,now).conflicts.includes('completedExerciseRecords'));
});
test('recovery requires explicit confirmation, writes one revisioned save, backups both snapshots, and adopts merged response',async()=>{
 const code='c'.repeat(48),rev='2026-12-19 18:15:29+00',map=new Map([['jd_cloud_family_code',code]]);
 const set=(k:string,v:any)=>Object.defineProperty(globalThis,k,{value:v,configurable:true,writable:true});
 set('localStorage',{getItem:(k:string)=>map.get(k)??null,setItem:(k:string,v:string)=>map.set(k,v)});
 set('navigator',{onLine:true});
 let current:any=structuredClone(local),remote:any=structuredClone(base),posts=0,status='';
 set('fetch',async (_url:string,opts:any)=>{
  assert.equal(opts.headers.Authorization,'Bearer '+code);
  if(opts.method==='POST'){posts++;const body=JSON.parse(opts.body);assert.equal(body.revision,rev);assert.ok(map.has('jd_cloud_recovery_backup_v1'));remote=body.data;}
  return new Response(JSON.stringify({success:true,data:remote,revision:rev}));
 });
 const m=createProgressSynchronizer({read:()=>current,apply:d=>current=d,status:s=>status=s,legacyFields:['completedExerciseRecords'],identityChanged:()=>{}});
 assert.equal(await m.recover(()=>false),false);assert.equal(posts,0);
 assert.equal(await m.recover(()=>true),true);assert.equal(posts,1);assert.equal(status,'synced');
 assert.equal(current.completedExerciseRecords.length,115);assert.equal(current.mathProgress.completedRecords.length,39);
 const backup=JSON.parse(map.get('jd_cloud_recovery_backup_v1')!);assert.equal(backup.cloud.completedExerciseRecords.length,107);assert.equal(backup.local.completedExerciseRecords.length,115);assert.ok(!JSON.stringify(backup).includes(code));
});
