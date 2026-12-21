import {test} from 'node:test';
import assert from 'node:assert/strict';
import {createProgressSynchronizer,existingLocalFields,type SyncDiagnostic,type SyncState} from '../src/services/progressSyncService.ts';
import {legacyDifferences} from '../src/services/progressReconcile.ts';
const code='a'.repeat(48), other='b'.repeat(48), revision='2026-12-19 18:15:29.170+00';
class StorageMock {
 data=new Map<string,string>();
 getItem(k:string){return this.data.get(k)??null;}
 setItem(k:string,v:string){this.data.set(k,v);}
 removeItem(k:string){this.data.delete(k);}
 clear(){this.data.clear();}
}
const setGlobal=(k:string,v:any)=>Object.defineProperty(globalThis,k,{value:v,configurable:true,writable:true});
const task=(id:string)=>({id,taskId:id,completedAt:1,day:'monday',weekId:'week_1',pointsEarned:4});
const freshMath={completedTaskIds:[],completedRecords:[],skillsMastery:{},strugglingSkills:[],recentQuestionHistory:[],questionHistoryEntries:[],currentWeekNumber:1,pointsToday:0,pointsWeek:0,streakDays:1,lastActiveDate:'2026-12-21'};
const cloud={curriculum:{id:'week_1',words:['original']},completedExerciseRecords:[task('done')],pointsState:{cumulativePoints:1200,rewardAnchor:1092,rewardVersion:2},mathProgress:{...freshMath,completedTaskIds:['m1'],completedRecords:[task('m1')],currentWeekNumber:2,lastActiveDate:'2026-12-19'},learningAnswers:{},claimedRewards:[]};
function setup(local:any={},remote:any=cloud,storedCode='',httpStatus=200){
 const storage=new StorageMock();setGlobal('localStorage',storage);setGlobal('navigator',{onLine:true});
 if(storedCode)storage.setItem('jd_cloud_family_code',storedCode);
 let state:SyncState='idle',diagnostic:SyncDiagnostic|undefined,applies=0,posts=0,gets=0,current=structuredClone(local);
 setGlobal('fetch',async (_url:string,options:any)=>{
  assert.equal(options.headers.Authorization,'Bearer '+(storedCode||code));
  if(options.method==='POST')posts++;else gets++;
  const unchanged=options.method==='GET'&&_url.includes('?revision=');
  return new Response(JSON.stringify(httpStatus===200?{success:true,data:unchanged?null:remote,revision,notModified:unchanged}:{success:false,code:httpStatus===404?'FAMILY_NOT_FOUND':'INVALID_CODE'}),{status:httpStatus});
 });
 const manager=createProgressSynchronizer({read:()=>current,apply:d=>{applies++;current=structuredClone(d)},status:s=>state=s,legacyFields:existingLocalFields(),identityChanged:()=>{},diagnostic:d=>diagnostic=d,normalizeLegacy:(k,v)=>k==='curriculum'&&v?{...v,words:[...new Set([...(v.words||[]),'default'])]}:v});
 return {storage,manager,get state(){return state},get diagnostic(){return diagnostic},get applies(){return applies},get posts(){return posts},get gets(){return gets},get current(){return current}};
}
test('first device render creates a calendar marker, but this is not local progress',()=>{
 const s=setup();s.storage.setItem('jd_math_calendar_week_key_v1','2026-12-21');
 assert.deepEqual(existingLocalFields(),[]);
 s.storage.setItem('jd_math_progress_v1',JSON.stringify(freshMath));
 assert.deepEqual(existingLocalFields(),[]);
 s.storage.setItem('jd_math_completed_task_ids',JSON.stringify(['offline-task']));
 assert.deepEqual(existingLocalFields(),['mathProgress']);
});
test('fresh device with runtime calendar marker can authenticate and adopt existing cloud, GET only',async()=>{
 const s=setup({mathProgress:freshMath});s.storage.setItem('jd_math_calendar_week_key_v1','2026-12-21');
 assert.equal(await s.manager.link(code),true);assert.equal(s.state,'synced');assert.equal(s.applies,1);assert.equal(s.posts,0);
 assert.equal(s.storage.getItem('jd_cloud_family_code'),code);assert.equal(s.current.completedExerciseRecords.length,1);
});
test('covered local curriculum migration and calendar date do not falsely block re-binding',async()=>{
 const local={...structuredClone(cloud),curriculum:{id:'week_1',words:['original','default']},mathProgress:{...structuredClone(cloud.mathProgress),lastActiveDate:'2026-12-21',pointsToday:0}};
 const s=setup(local);s.storage.setItem('jd_curriculum_v2',JSON.stringify(local.curriculum));s.storage.setItem('jd_math_progress_v1',JSON.stringify(local.mathProgress));
 assert.equal(await s.manager.link(code),true);assert.equal(s.posts,0);
});
test('genuinely missing local work stays intact; valid credential is distinguished from refusal',async()=>{
 const local={...structuredClone(cloud),completedExerciseRecords:[...cloud.completedExerciseRecords,task('offline')]},s=setup(local);
 s.storage.setItem('jd_completed_records',JSON.stringify(local.completedExerciseRecords));
 assert.equal(await s.manager.link(code),false);assert.equal(s.state,'review');assert.equal(s.diagnostic?.authenticated,true);
 assert.deepEqual(s.diagnostic?.differences,['completedExerciseRecords']);assert.equal(s.applies,0);assert.equal(s.posts,0);assert.deepEqual(s.current,local);
 assert.equal(s.storage.getItem('jd_cloud_family_code'),null);
});
test('read-only diagnostics use a checked credential but never save code, adopt, or POST',async()=>{
 const s=setup({mathProgress:freshMath});await s.manager.inspect(code);
 assert.equal(s.diagnostic?.code,'READ_ONLY_OK');assert.equal(s.diagnostic?.authenticated,true);assert.equal(s.gets,1);
 assert.equal(s.applies,0);assert.equal(s.posts,0);assert.equal(s.storage.getItem('jd_cloud_family_code'),null);
 assert.ok(!JSON.stringify(s.diagnostic).includes(code));
});
test('unknown code yields specific safe diagnostic and no record creation',async()=>{
 const s=setup({},null,'',404);assert.equal(await s.manager.link(code),false);assert.equal(s.state,'unknown');assert.equal(s.diagnostic?.code,'FAMILY_NOT_FOUND');assert.equal(s.posts,0);assert.equal(s.applies,0);
});
test('legacy point anchor without migrated rewardAnchor is covered, but missing points are not',()=>{
 assert.deepEqual(legacyDifferences(['pointsState'],{pointsState:{cumulativePoints:1100,rewardAnchor:1092}},{pointsState:{cumulativePoints:1200}}),[]);
 assert.deepEqual(legacyDifferences(['pointsState'],{pointsState:{cumulativePoints:1300,rewardAnchor:1092}},{pointsState:{cumulativePoints:1200}}),['pointsState']);
});
test('math history, mastery, configured week and unique records are not ignored',()=>{
 for(const mathProgress of [{...freshMath,recentQuestionHistory:['private']},{...freshMath,skillsMastery:{skill:1}},{...freshMath,currentWeekNumber:3},{...freshMath,completedRecords:[task('local-only')]}]){
  assert.deepEqual(legacyDifferences(['mathProgress'],{mathProgress},cloud),['mathProgress']);
 }
});
test('legacy completion record without taskId is covered without dropping answer metadata',()=>{
 const a={id:'done',day:'monday',weekId:'week_1',completedAt:1,pointsEarned:4};
 assert.deepEqual(legacyDifferences(['completedExerciseRecords'],{completedExerciseRecords:[a]},cloud),[]);
 assert.deepEqual(legacyDifferences(['completedExerciseRecords'],{completedExerciseRecords:[{...a,confirmedText:'local answer'}]},cloud),['completedExerciseRecords']);
});
test('same saved code resumes the normal baseline route, rather than re-running legacy onboarding',async()=>{
 const s=setup(structuredClone(cloud),cloud,code);
 assert.equal(await s.manager.link(code),true);assert.equal(s.posts,0);assert.equal(s.state,'synced');
 assert.equal(await s.manager.link(code),true);assert.equal(s.posts,0);assert.equal(s.applies,1);
});
test('unreadable local records are held for review, not replaced by a cloud copy',async()=>{
 const s=setup({completedExerciseRecords:[]});s.storage.setItem('jd_completed_records','broken-json');
 assert.equal(await s.manager.link(code),false);assert.equal(s.state,'review');
 assert.equal(s.applies,0);assert.equal(s.posts,0);assert.equal(s.storage.getItem('jd_completed_records'),'broken-json');
});
test('same-period math points discrepancy is held; only a demonstrably later period can cover stale counters',()=>{
 const math={...cloud.mathProgress,pointsToday:10,pointsWeek:10};
 assert.deepEqual(legacyDifferences(['mathProgress'],{mathProgress:math},{mathProgress:{...math,pointsToday:0,pointsWeek:0}}),['mathProgress']);
 assert.deepEqual(legacyDifferences(['mathProgress'],{mathProgress:math},{mathProgress:{...math,pointsToday:0,pointsWeek:0,lastActiveDate:'2026-12-21'}}),[]);
});
