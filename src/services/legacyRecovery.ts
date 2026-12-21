import {recordIdentity,sameProgress,type LegacyNormalize} from './progressReconcile.ts';
import {computeRewardPoints} from './rewardPointsService.ts';
type Data=Record<string,any>;
const obj=(x:any):Data=>x&&typeof x==='object'&&!Array.isArray(x)?x:{};
const arr=(x:any):any[]=>Array.isArray(x)?x:[];
const number=(x:any)=>Number.isFinite(Number(x))?Number(x):0;
const unique=(a:any,b:any)=>[...arr(a),...arr(b).filter(x=>!arr(a).some(y=>sameProgress(x,y)))];
const canonicalRecord=(x:any)=>{const {completedAt,...rest}=x;return {...rest,taskId:x.taskId||x.id,weekId:String(x.weekId||'week_1').replace(/^week_/,'')};};
const dateFormat=new Intl.DateTimeFormat('sv-SE',{timeZone:'Europe/Vienna',year:'numeric',month:'2-digit',day:'2-digit'});
const dateKey=(t:number)=>dateFormat.format(new Date(t));
const weekKey=(t:number)=>{const d=new Date(dateKey(t)+'T12:00:00Z');d.setUTCDate(d.getUTCDate()-((d.getUTCDay()+6)%7));return d.toISOString().slice(0,10);};
/** No common baseline: reconcile only compatible, verifiably additive evidence.
 * Any ambiguous overlapping editable value refuses the entire write.
 * Called only with an already-linked, authenticated family after explicit confirmation.
 */
export function planLegacyRecovery(local:Data,cloud:Data,normalize:LegacyNormalize=(_,v)=>v,now=Date.now()){
 const conflicts:string[]=[];
 const fail=(field:string)=>{conflicts.push(field);};
 function ledger(a:any,b:any,field:string){
  const output=new Map<string,any>();
  for(const rec of [...arr(a),...arr(b)]){
   if(!rec||typeof rec!=='object'||!(rec.taskId||rec.id)||!Number.isFinite(rec.completedAt)||rec.completedAt<=0){fail(field);continue;}
   const key=recordIdentity(rec),prev=output.get(key);
   if(prev&&!sameProgress(canonicalRecord(prev),canonicalRecord(rec))){fail(field);continue;}
   if(!prev||rec.completedAt<prev.completedAt)output.set(key,rec);
  }
  return [...output.values()];
 }
 const data:Data={...cloud};
 const fields=new Set([...Object.keys(local),...Object.keys(cloud)]);
 const handled=new Set(['starsCount','streakDays','pointsState','completedExerciseRecords','mathProgress','learningAnswers','claimedRewards','miniExamHistory','lastSavedAt']);
 for(const k of fields){
  if(handled.has(k))continue;
  const l=local[k],r=cloud[k];
  if(l===undefined)continue;
  if(r===undefined||sameProgress(normalize(k,l),normalize(k,r))){data[k]=r===undefined?l:r;continue;}
  // Distinct missed work and mistakes are not safe to silently discard or resurrect.
  fail(k);
 }
 for(const k of ['starsCount','streakDays'])data[k]=Math.max(number(local[k]),number(cloud[k]));
 data.completedExerciseRecords=ledger(cloud.completedExerciseRecords,local.completedExerciseRecords,'completedExerciseRecords');
 data.claimedRewards=unique(cloud.claimedRewards,local.claimedRewards);
 data.miniExamHistory=unique(cloud.miniExamHistory,local.miniExamHistory);
 data.learningAnswers={...obj(cloud.learningAnswers)};
 for(const [k,v] of Object.entries(obj(local.learningAnswers))){
  if(k in data.learningAnswers&&!sameProgress(data.learningAnswers[k],v)){fail('learningAnswers');continue;}
  data.learningAnswers[k]=v;
 }
 const ap=obj(cloud.pointsState),bp=obj(local.pointsState);
 const anchor=Math.max(1092,number(ap.rewardVersion===2?ap.rewardAnchor:ap.cumulativePoints),number(bp.rewardVersion===2?bp.rewardAnchor:bp.cumulativePoints));
 data.pointsState=computeRewardPoints(data.completedExerciseRecords,{...ap,...bp,rewardVersion:2,rewardAnchor:anchor},now);
 if(data.pointsState.cumulativePoints<Math.max(number(ap.cumulativePoints),number(bp.cumulativePoints)))fail('pointsState');
 const a=obj(cloud.mathProgress),b=obj(local.mathProgress),math:Data={...a,...b};
 math.completedRecords=ledger(a.completedRecords,b.completedRecords,'mathProgress');
 math.completedTaskIds=unique(a.completedTaskIds,b.completedTaskIds);
 math.recentQuestionHistory=unique(a.recentQuestionHistory,b.recentQuestionHistory);
 math.questionHistoryEntries=unique(a.questionHistoryEntries,b.questionHistoryEntries).sort((x,y)=>number(x.completedAt)-number(y.completedAt));
 math.currentWeekNumber=Math.max(1,number(a.currentWeekNumber),number(b.currentWeekNumber));
 math.streakDays=Math.max(1,number(a.streakDays),number(b.streakDays));
 math.lastActiveDate=[a.lastActiveDate,b.lastActiveDate].filter(x=>typeof x==='string').sort().at(-1)||dateKey(now);
 const aIds=new Set(arr(a.completedRecords).map(recordIdentity)),bIds=new Set(arr(b.completedRecords).map(recordIdentity));
 const aCoversB=[...bIds].every(x=>aIds.has(x)),bCoversA=[...aIds].every(x=>bIds.has(x));
 math.skillsMastery={...obj(a.skillsMastery)};
 for(const [k,v] of Object.entries(obj(b.skillsMastery))){
  const prior=math.skillsMastery[k];
  if(prior===undefined||sameProgress(prior,v)){math.skillsMastery[k]=v;continue;}
  // Only coherent extension of a shared ledger is provably newer.
  if(bCoversA&&number(v.lastAttemptAt)>=number(prior.lastAttemptAt)&&number(v.totalAttempts)>=number(prior.totalAttempts))math.skillsMastery[k]=v;
  else if(!(aCoversB&&number(prior.lastAttemptAt)>=number(v.lastAttemptAt)&&number(prior.totalAttempts)>=number(v.totalAttempts)))fail('mathProgress');
 }
 math.strugglingSkills=Object.values(obj(math.skillsMastery)).filter((v:any)=>!v.mastered&&v.consecutiveCorrect===0&&v.totalAttempts>0).map((v:any)=>v.skillName);
 // Counters refer to the current date/week, not the lifetime sum.
 math.pointsToday=math.completedRecords.filter((r:any)=>dateKey(r.completedAt)===dateKey(now)).reduce((s:number,r:any)=>s+number(r.pointsEarned),0);
 math.pointsWeek=math.completedRecords.filter((r:any)=>weekKey(r.completedAt)===weekKey(now)).reduce((s:number,r:any)=>s+number(r.pointsEarned),0);
 // Unknown future math fields must not be overwritten when both sides differ.
 const known=new Set(['completedRecords','completedTaskIds','recentQuestionHistory','questionHistoryEntries','currentWeekNumber','streakDays','lastActiveDate','skillsMastery','strugglingSkills','pointsToday','pointsWeek']);
 for(const k of Object.keys(b))if(!known.has(k)&&a[k]!==undefined&&!sameProgress(a[k],b[k]))fail('mathProgress');
 data.mathProgress=math;
 return {data,conflicts:[...new Set(conflicts)]};
}
