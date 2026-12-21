/** Pure, transport-independent reconciliation for an already verified family.
 * Never resolves conflicting user edits by guessing which is newer.
 */
type Data = Record<string, any>;
const obj = (x: any): Data => x && typeof x === 'object' && !Array.isArray(x) ? x : {};
const isObj = (x: any) => x !== null && typeof x === 'object' && !Array.isArray(x);
const arr = (x: any): any[] => Array.isArray(x) ? x : [];
const n = (x: any) => Number.isFinite(Number(x)) ? Number(x) : 0;
const canonical = (x: any): any => Array.isArray(x) ? x.map(canonical) : isObj(x)
 ? Object.fromEntries(Object.keys(x).sort().filter(k => x[k] !== undefined).map(k => [k, canonical(x[k])])) : x;
export const sameProgress = (a: any, b: any) => JSON.stringify(canonical(a)) === JSON.stringify(canonical(b));
const contains = (list: any[], value: any) => list.some(x => sameProgress(x, value));
const appendOnly = (base: any, next: any) => arr(base).every(x => contains(arr(next), x));

export function recordIdentity(r: any): string {
 const id = String(r.taskId || r.id || '');
 const w = String(r.weekId || 'week_1').toLowerCase();
 return /^(story_level_|school_)/.test(id) ? id : id + '|' + (r.day || '') + '|' + (w.match(/\d+/)?.[0] || w);
}
export function mergeCompletedRecords(a: any, b: any): any[] {
 const m = new Map<string,any>();
 for (const r of [...arr(a), ...arr(b)]) {
  if (!r || typeof r !== 'object' || !(r.taskId || r.id)) continue;
  const k = recordIdentity(r), old = m.get(k);
  if (!old || (n(r.completedAt) > 0 && (!n(old.completedAt) || n(r.completedAt) < n(old.completedAt)))) m.set(k,r);
 }
 return [...m.values()];
}
const appendPaths = new Set(['completedExerciseRecords','claimedRewards','miniExamHistory','mathProgress.completedTaskIds','mathProgress.completedRecords','mathProgress.recentQuestionHistory']);
const completions = new Set(['completedExerciseRecords','mathProgress.completedRecords']);
export function reconcileProgress(localBase: Data, local: Data, remoteBase: Data, remote: Data): {data: Data; conflicts: string[]} {
 const conflicts: string[] = [];
 function merge(lb: any, l: any, rb: any, r: any, path: string): any {
  if (sameProgress(l, lb)) return r;
  if (sameProgress(l, r)) return r;
  if (appendPaths.has(path) && Array.isArray(l) && Array.isArray(r) && appendOnly(lb,l) && appendOnly(rb,r)) {
   const additions=l.filter(x=>!contains(arr(lb),x));
   return completions.has(path) ? mergeCompletedRecords(r,additions) : [...r,...additions.filter(x=>!contains(r,x))];
  }
  if (path === 'pointsState') {
   // Daily/week totals are derived from the merged completion ledger by the existing reward rule.
   // Legacy reward anchors must not decrease.
   const a=obj(r), b=obj(l);
   return {...a,...b,cumulativePoints:Math.max(n(a.cumulativePoints),n(b.cumulativePoints)),
    rewardAnchor:Math.max(n(a.rewardAnchor),n(b.rewardAnchor)),rewardVersion:Math.max(n(a.rewardVersion),n(b.rewardVersion))};
  }
  if (['starsCount','streakDays','mathProgress.currentWeekNumber'].includes(path)) return Math.max(n(l),n(r));
  if (isObj(l) && isObj(r) && (isObj(lb) || isObj(rb))) {
   const out:Data={};
   for (const k of new Set([...Object.keys(obj(lb)),...Object.keys(l),...Object.keys(obj(rb)),...Object.keys(r)])) {
    const child=merge(obj(lb)[k],l[k],obj(rb)[k],r[k],path?path+'.'+k:k);
    if(child!==undefined)out[k]=child;
   }
   return out;
  }
  if (sameProgress(r, rb)) return l;
  conflicts.push(path || 'progress');
  return r; // The caller MUST NOT save or apply this result when a conflict exists.
 }
 return {data:merge(localBase,local,remoteBase,remote,''),conflicts};
}

/** First connection on a legacy device may only auto-load a cloud copy that
 * already contains every locally persisted learning field. Otherwise review,
 * not a blind upload or a destructive cloud restore.
 */
/** Missing legacy evidence, not merely differences in calendar-derived counters. */
function recordCovered(local:any,remote:any):boolean {
 const normalized=(r:any)=>isObj(r)&&r.id&&!r.taskId?{...r,taskId:r.id}:r;
 return arr(local).every(l=>arr(remote).some(r=>sameProgress(normalized(l),normalized(r))));
}
function mathCovered(l:any,r:any):boolean {
 const a=obj(l),b=obj(r);
 if(!arr(a.completedTaskIds).every(x=>contains(arr(b.completedTaskIds),x))||
 !recordCovered(a.completedRecords,b.completedRecords)||
 !arr(a.recentQuestionHistory).every(x=>contains(arr(b.recentQuestionHistory),x))||
 !arr(a.questionHistoryEntries).every(x=>contains(arr(b.questionHistoryEntries),x))||
 n(b.currentWeekNumber||1)<n(a.currentWeekNumber||1)||
 n(b.streakDays||1)<n(a.streakDays||1))return false;
 // Day/week counters and the calendar date are derived, not additional permanent
 // records. Never discard legacy points without a corresponding completion ledger.
 const aDate=typeof a.lastActiveDate==='string'?a.lastActiveDate:'',bDate=typeof b.lastActiveDate==='string'?b.lastActiveDate:'';
 const monday=(d:string)=>{if(!/^\d{4}-\d{2}-\d{2}$/.test(d))return '';const x=new Date(d+'T12:00:00Z');if(!Number.isFinite(x.getTime()))return '';x.setUTCDate(x.getUTCDate()-((x.getUTCDay()+6)%7));return x.toISOString().slice(0,10);};
 // Only permit lower counters when demonstrably from a later calendar period
 // with every underlying record present. A same-period point discrepancy stays held.
 const coveredLedger=arr(a.completedRecords).length>0;
 if(n(a.pointsToday)>n(b.pointsToday)&&!(coveredLedger&&aDate&&bDate&&bDate>aDate))return false;
 if(n(a.pointsWeek)>n(b.pointsWeek)&&!(coveredLedger&&monday(aDate)&&monday(bDate)>monday(aDate)))return false;
 const known=new Set(['completedTaskIds','completedRecords','currentWeekNumber','recentQuestionHistory','questionHistoryEntries','pointsToday','pointsWeek','lastActiveDate','streakDays']);
 return Object.keys(a).filter(k=>!known.has(k)).every(k=>sameProgress(a[k],b[k])||
  (b[k]===undefined&&(sameProgress(a[k],{})||sameProgress(a[k],[]))));
}
export type LegacyNormalize=(field:string,value:any)=>any;
export function legacyDifferences(fields:string[], local:Data, remote:Data, normalize:LegacyNormalize=(_,value)=>value):string[] {
 return fields.filter(k=>{
  const l=local[k],r=remote[k];
  if(l===undefined||l===null)return false;
  if(k==='pointsState')return n(r?.cumulativePoints)<n(l?.cumulativePoints)||n(r?.rewardAnchor??r?.cumulativePoints)<n(l?.rewardAnchor);
  if(k==='starsCount'||k==='streakDays')return n(r)<n(l);
  if(k==='completedExerciseRecords')return !recordCovered(l,r);
  if(k==='learningAnswers')return !Object.entries(obj(l)).every(([id,val])=>sameProgress(obj(r)[id],val));
  if(k==='mathProgress')return !mathCovered(l,r);
  if(Array.isArray(l))return !l.every(x=>contains(arr(r),x));
  return !sameProgress(normalize(k,l),normalize(k,r));
 });
}
export function legacyCovered(fields:string[],local:Data,remote:Data,normalize?:LegacyNormalize):boolean {
 return legacyDifferences(fields,local,remote,normalize).length===0;
}
