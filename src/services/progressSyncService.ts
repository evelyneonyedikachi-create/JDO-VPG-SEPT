import {planLegacyRecovery} from './legacyRecovery.ts';
import {legacyDifferences, reconcileProgress, sameProgress, type LegacyNormalize} from './progressReconcile.ts';

export interface PersistedUserProgress {
  curriculum?: any; starsCount?: number; streakDays?: number;
  pointsState?: {pointsToday:number;pointsWeek:number;cumulativePoints:number;lastDate:string;rewardAnchor?:number;rewardVersion?:number};
  skippedExercises?: any[]; pausedSession?: any; miniExamHistory?: any[]; mistakes?: any[];
  claimedRewards?: number[]; completedExerciseRecords?: any[]; storyData?: Record<string,string>;
  mathProgress?: any; lastSavedAt?: number; learningAnswers?: Record<string,any>;
}
export type SyncState = 'idle'|'unlinked'|'checking'|'pending'|'syncing'|'synced'|'offline'|'invalid'|'unknown'|'unavailable'|'review'|'conflict'|'error';
export const syncLabels: Record<SyncState,string> = {
 idle:'Verbindung prüfen',unlinked:'Nicht verbunden',checking:'Prüft …',pending:'Ausstehend',syncing:'Sichert …',
 synced:'Gesichert',offline:'Offline',invalid:'Code ungültig',unknown:'Familie unbekannt',unavailable:'Cloud nicht erreichbar',
 review:'Abgleich erforderlich',conflict:'Abgleich erforderlich',error:'Fehler beim Abgleich'
};
const CODE_KEY='jd_cloud_family_code', BASE_KEY='jd_cloud_sync_baseline_v3';
const isOffline=()=>navigator.onLine===false;
const validCode=(code:string)=>/^[a-zA-Z0-9_-]{32,128}$/.test(code);
export function familyCode(){try{return localStorage.getItem(CODE_KEY)||'';}catch{return '';}}
export function generateFamilyCode(){return Array.from(crypto.getRandomValues(new Uint8Array(24)),x=>x.toString(16).padStart(2,'0')).join('');}
const answerKeys=['jd_igel_training_done_v1','jd_igel_training_drafts_v1','jd_igel_presentation_profile','jd_monkey_training_done_v1','jd_story_levels_done_v1','jd_monkey_training_drafts_v1','jd_story_levels_drafts_v1','jd_monkey_presentation_profile','jd_monkey_presentation_steps'];
export function collectLearningAnswers(){const out:Record<string,any>={};for(const k of answerKeys){try{const v=JSON.parse(localStorage.getItem(k)||'null');if(v&&typeof v==='object'&&!Array.isArray(v))for(const [id,value] of Object.entries(v))out[k+'::'+id]=value;}catch{}}return out;}
export function mergeLearningAnswers(values:Record<string,any>){for(const k of answerKeys){try{const old=JSON.parse(localStorage.getItem(k)||'{}');const next={...old};for(const [id,value] of Object.entries(values||{}))if(id.startsWith(k+'::'))next[id.slice(k.length+2)]=value;localStorage.setItem(k,JSON.stringify(next));}catch{}}}

/** Capture meaningful existing local fields BEFORE the App creates default records. */
export function existingLocalFields(){
 const fields:string[]=[];
 const mapping:Record<string,string>={jd_curriculum_v2:'curriculum',jd_total_stars:'starsCount',jd_streak_days:'streakDays',
 jd_points_state:'pointsState',jd_claimed_rewards:'claimedRewards',jd_completed_records:'completedExerciseRecords',
 jd_skipped_queue:'skippedExercises',jd_paused_session:'pausedSession',jd_mini_exam_results:'miniExamHistory',jd_mistakes_v2:'mistakes'};
 for(const [key,field] of Object.entries(mapping)) {
  try {
   const raw=localStorage.getItem(key);if(!raw)continue;const value=JSON.parse(raw);
   if(value===null||Array.isArray(value)&&value.length===0)continue;
   if(field==='pointsState'&&Number(value.cumulativePoints)<=1092&&Number(value.rewardAnchor||1092)<=1092&&!value.pointsToday&&!value.pointsWeek)continue;
   if(field==='starsCount'&&value===12||field==='streakDays'&&value===4)continue;
   fields.push(field);
  }catch{fields.push(field);}
 }
 if(Object.keys(collectLearningAnswers()).length)fields.push('learningAnswers');
 // The app writes a calendar marker on first render, even on an empty device.
 // Only meaningful persisted maths content may participate in first-link protection.
 try {
  const keys=['jd_math_progress_v1','jd_math_completed_task_ids','jd_math_completed_records_v1','jd_math_question_history_v1'];
  const hasMath=keys.some(k=>{
   const raw=localStorage.getItem(k);if(!raw)return false;
   const v=JSON.parse(raw);
   if(Array.isArray(v))return v.length>0;
   if(!v||typeof v!=='object')return false;
   return Object.entries(v).some(([field,val])=>{
    if(field==='lastActiveDate')return false;
    if(field==='currentWeekNumber'||field==='streakDays')return Number(val)>1;
    if(Array.isArray(val))return val.length>0;
    if(val&&typeof val==='object')return Object.keys(val).length>0;
    return !!val;
   });
  });
  if(hasMath)fields.push('mathProgress');
 }catch{fields.push('mathProgress');}
 return [...new Set(fields)];
}
function unreadableLocalFields():string[]{
 const fields:Record<string,string>={jd_curriculum_v2:'curriculum',jd_total_stars:'starsCount',jd_streak_days:'streakDays',jd_points_state:'pointsState',jd_claimed_rewards:'claimedRewards',jd_completed_records:'completedExerciseRecords',jd_skipped_queue:'skippedExercises',jd_paused_session:'pausedSession',jd_mini_exam_results:'miniExamHistory',jd_mistakes_v2:'mistakes',jd_math_progress_v1:'mathProgress',jd_math_completed_task_ids:'mathProgress',jd_math_completed_records_v1:'mathProgress',jd_math_question_history_v1:'mathProgress',...Object.fromEntries(answerKeys.map(k=>[k,'learningAnswers']))};
 const bad:string[]=[];
 for(const [key,field] of Object.entries(fields)){try{const raw=localStorage.getItem(key);if(raw!==null)JSON.parse(raw);}catch{bad.push(field);}}
 return [...new Set(bad)];
}
type Snapshot = PersistedUserProgress & Record<string,any>;
type Baseline={tag:string;revision:string;local:Snapshot;remote:Snapshot};
type Reply={success:boolean;data:Snapshot|null;revision:string;notModified?:boolean;code?:string};
export type SyncDiagnostic={
 stage:'not-started'|'credential'|'network'|'authenticated'|'initial-review'|'reconciliation-review'|'synced'|'storage';
 code:string; authenticated:boolean; checkedAt:string; cloudRevision?:string; differences:string[];
 local?:{german:number;math:number;rewards:number;answers:number;points:number};
 cloud?:{german:number;math:number;rewards:number;answers:number;points:number};
};
const safeFields=new Set(['curriculum','starsCount','streakDays','pointsState','skippedExercises','pausedSession','miniExamHistory','mistakes','claimedRewards','completedExerciseRecords','mathProgress','learningAnswers','storyData']);
const safeDifferences=(fields:string[])=>[...new Set(fields.map(f=>f.split('.')[0]).map(f=>safeFields.has(f)?f:'other'))];
const count=(v:any)=>Array.isArray(v)?v.length:0;
const summary=(s:Snapshot)=>({german:count(s.completedExerciseRecords),math:count(s.mathProgress?.completedRecords),rewards:count(s.claimedRewards),answers:Object.keys(s.learningAnswers||{}).length,points:Math.max(0,Number(s.pointsState?.cumulativePoints)||0)});
type Options={read:()=>Snapshot;apply:(data:Snapshot)=>void;status:(s:SyncState)=>void;legacyFields:string[];identityChanged:(code:string)=>void;normalizeLegacy?:LegacyNormalize;diagnostic?:(d:SyncDiagnostic)=>void};
class RequestError extends Error {state:SyncState;code:string;constructor(state:SyncState,code=''){super(code||state);this.state=state;this.code=code;}}
const tagFor=async(code:string)=>Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',new TextEncoder().encode(code))),b=>b.toString(16).padStart(2,'0')).join('');
async function request(code:string,revision?:string,body?:Record<string,any>):Promise<Reply>{
 if(!validCode(code))throw new RequestError('invalid');
 if(isOffline())throw new RequestError('offline');
 const controller=new AbortController(),timer=setTimeout(()=>controller.abort(),12000);
 try{
  const res=await fetch('/api/progress/jedidiah'+(revision&&!body?'?revision='+encodeURIComponent(revision):''),{
   method:body?'POST':'GET',signal:controller.signal,cache:'no-store',
   headers:{Authorization:'Bearer '+code,...(body?{'Content-Type':'application/json'}:{})},...(body?{body:JSON.stringify(body)}:{})
  });
  const reply=await res.json().catch(()=>({}));
  if(res.status===401||res.status===403)throw new RequestError('invalid',reply.code);
  if(res.status===404&&reply.code==='FAMILY_NOT_FOUND')throw new RequestError('unknown',reply.code);
  if(res.status===409)throw new RequestError('conflict',reply.code);
  if(res.status>=500)throw new RequestError('unavailable',reply.code);
  if(!res.ok||reply.success!==true||typeof reply.revision!=='string')throw new RequestError('error',reply.code);
  return reply;
 }catch(e){if(e instanceof RequestError)throw e;throw new RequestError(isOffline()?'offline':'unavailable',controller.signal.aborted?'TIMEOUT':'NETWORK_ERROR');}
 finally{clearTimeout(timer);}
}

/** One in-flight operation; all writes require the exact last observed revision.
 * Failed/ambiguous saves leave the device's original progress intact.
 */
export function createProgressSynchronizer(options:Options){
 let baseline:Baseline|null=null,code=familyCode(),tag='',busy=false,disposed=false,queued=false;
 let timer:ReturnType<typeof setTimeout>|undefined,interval:ReturnType<typeof setInterval>|undefined;
 let state:SyncState='idle';
 const report=(stage:SyncDiagnostic['stage'],reason:string,local?:Snapshot,remote?:Snapshot,revision?:string,differences:string[]=[])=>{
  const publicReason=/^[A-Z_]{1,60}$/.test(reason)?reason:'OTHER';
  options.diagnostic?.({stage,code:publicReason,authenticated:!!remote,checkedAt:new Date().toISOString(),
   cloudRevision:revision&&/^\d{4}-\d{2}-\d{2}[ T][0-9:.+Z-]+$/.test(revision)?revision:undefined,
   differences:safeDifferences(differences),...(local?{local:summary(local)}:{}),...(remote?{cloud:summary(remote)}:{})});
 };
 const initial=readInitial();
 function readInitial():Snapshot{return {...options.read(),learningAnswers:collectLearningAnswers()};}
 const differences=(local:Snapshot,remote:Snapshot)=>{
  const changed=Object.keys(local).filter(k=>!sameProgress(initial[k],local[k]));
  return [...new Set([...unreadableLocalFields(),...legacyDifferences([...new Set([...options.legacyFields,...existingLocalFields(),...changed])],local,remote,options.normalizeLegacy)])];
 };
 const setStatus=(s:SyncState)=>{state=s;if(!disposed)options.status(s);};
 const read=()=>({...options.read(),learningAnswers:collectLearningAnswers()});
 const saveBaseline=()=>{try{if(baseline)localStorage.setItem(BASE_KEY,JSON.stringify(baseline));}catch{/* In-memory baseline remains; restart requires safe review. */}};
 const loadBaseline=async()=>{
  tag=await tagFor(code);
  try{const b=JSON.parse(localStorage.getItem(BASE_KEY)||'null');baseline=b?.tag===tag&&typeof b.revision==='string'&&b.local&&b.remote?b:null;}catch{baseline=null;}
 };
 // React integration applies a reconciled snapshot synchronously and persists it.
 const adopt=(reply:Reply)=>{
  if(disposed||!reply.data)return;
  options.apply(reply.data);
  baseline={tag,revision:reply.revision,remote:reply.data,local:read()};saveBaseline();setStatus('synced');report('synced','SYNC_OK',baseline.local,baseline.remote,reply.revision);
 };
 const error=(e:any)=>{
  const status=e instanceof RequestError?e.state:'error';setStatus(status);
  const reason=e instanceof RequestError?e.code||status.toUpperCase():'CLIENT_ERROR';
  report(status==='invalid'||status==='unknown'?'credential':'network',reason,read());
 };
 const run=async()=>{
  if(disposed||busy)return;
  if(!code){setStatus('unlinked');report('credential','NO_CODE',read());return;}
  if(familyCode()!==code){setStatus('review');report('storage','IDENTITY_CHANGED',read());return;}
  if(!validCode(code)){setStatus('invalid');report('credential','INVALID_CODE',read());return;}
  busy=true;
  try{
   if(!tag)await loadBaseline();
   for(let attempt=0;attempt<3&&!disposed;attempt++){
    const before=read();
    const dirty=!!baseline&&!sameProgress(before,baseline.local);
    setStatus(dirty?'syncing':'checking');
    const remote=await request(code,baseline?.revision);
    if(disposed||familyCode()!==code){setStatus('review');return;}
    const current=read();
    const remoteData=remote.notModified?baseline?.remote:remote.data;
    if(!remoteData)throw new RequestError('error');
    if(!baseline){
     // No trusted common ancestor exists. A device with unsaved history
     // may not overwrite or be overwritten by an existing family.
     const unmatched=differences(current,remoteData);
     if(unmatched.length||!sameProgress(before,current)){setStatus('review');report('initial-review',unmatched.length?'LOCAL_EVIDENCE_DIFFERS':'LOCAL_CHANGED_DURING_CHECK',current,remoteData,remote.revision,unmatched);return;}
     adopt({...remote,data:remoteData});return;
    }
    const result=reconcileProgress(baseline.local,current,baseline.remote,remoteData);
    if(result.conflicts.length){setStatus('conflict');report('reconciliation-review','CONCURRENT_EDIT',current,remoteData,remote.revision,result.conflicts);return;}
    if(sameProgress(result.data,remoteData)){
     if(!remote.notModified||!sameProgress(current,baseline.local))adopt({...remote,data:remoteData});
     else {setStatus('synced');report('synced','SYNC_OK',current,remoteData,remote.revision);}
     return;
    }
    try{
     const saved=await request(code,undefined,{protocol:3,action:'save',revision:remote.revision,data:result.data});
     if(disposed||familyCode()!==code){setStatus('review');return;}
     // A learner may have typed or finished another task during the request.
     // Do not replace those changes; retry with a new read rather than applying a stale response.
     if(!sameProgress(current,read())){baseline={tag,revision:saved.revision,local:current,remote:saved.data!};saveBaseline();queued=true;continue;}
     adopt(saved);return;
    }catch(e){
     if(e instanceof RequestError&&e.code==='REVISION_CONFLICT')continue;
     throw e;
    }
   }
   setStatus('pending');
  }catch(e){error(e);}
  finally{busy=false;if(queued&&!disposed){queued=false;schedule();}}
 };
 function schedule(){
  if(disposed||!code)return;
  if(busy){queued=true;return;}
  if(timer)clearTimeout(timer);
  timer=setTimeout(()=>{timer=undefined;void run();},1200);
 }
 const refresh=()=>{if(timer){clearTimeout(timer);timer=undefined;}if(busy){queued=true;return;}void run();};
 const notify=()=>{
  if(!code||disposed)return;
  if(!baseline||sameProgress(read(),baseline.local))return;
  if(state==='review'||state==='conflict'||state==='unknown'||state==='invalid')return;
  setStatus('pending');schedule();
 };
 const link=async(input:string)=>{
  if(busy||disposed)return false;
  const candidate=input.trim();if(!validCode(candidate)){setStatus('invalid');report('credential','INVALID_CODE',read());return false;}
  // Re-entering the already-linked code must use its trusted baseline, not
  // restart legacy onboarding and reject valid unsynced work.
  if(candidate===code){await run();return state==='synced';}
  const stateBeforeLink=state;busy=true;setStatus('checking');
  try{
   const before=read(),reply=await request(candidate);
   if(disposed||!reply.data)return false;
   // Validate the credential first; switching family with existing history is never implicit.
   if(candidate!==code&&code&&(baseline||stateBeforeLink!=='unknown'&&stateBeforeLink!=='invalid')){setStatus('review');report('initial-review','DIFFERENT_LINKED_FAMILY',read(),reply.data,reply.revision);return false;}
   const current=read(),unmatched=differences(current,reply.data);
   if(unmatched.length||!sameProgress(before,current)){setStatus('review');report('initial-review',unmatched.length?'LOCAL_EVIDENCE_DIFFERS':'LOCAL_CHANGED_DURING_CHECK',current,reply.data,reply.revision,unmatched);return false;}
   localStorage.setItem(CODE_KEY,candidate);code=candidate;tag=await tagFor(code);baseline=null;
   options.identityChanged(code);adopt(reply);return true;
  }catch(e){error(e);return false;}finally{busy=false;}
 };
 // Read-only parent diagnostic: validate the supplied existing code without
 // saving it, adopting cloud progress, or posting anything.
 const inspect=async(input?:string)=>{
  if(busy||disposed)return;
  const candidate=(input||code).trim();
  if(!validCode(candidate)){report('credential',candidate?'INVALID_CODE':'NO_CODE',read());return;}
  busy=true;
  try{
   const reply=await request(candidate),current=read();
   if(disposed||!reply.data)return;
   const same=candidate===code,unmatched=same&&baseline
     ?reconcileProgress(baseline.local,current,baseline.remote,reply.data).conflicts
     :differences(current,reply.data);
   report(unmatched.length?(same&&baseline?'reconciliation-review':'initial-review'):'authenticated',
     unmatched.length?'LOCAL_EVIDENCE_DIFFERS':'READ_ONLY_OK',current,reply.data,reply.revision,unmatched);
  }catch(e){if(!disposed){const status=e instanceof RequestError?e.state:'error';report(status==='invalid'||status==='unknown'?'credential':'network',e instanceof RequestError?e.code||status.toUpperCase():'CLIENT_ERROR',read());}}
  finally{busy=false;if(queued&&!disposed){queued=false;schedule();}}
 };
 // Explicit, same-family repair only. No replacement family or destructive restore.
 const recover=async(confirm:(message:string)=>boolean)=>{
  if(busy||disposed||!code||familyCode()!==code||!validCode(code))return false;
  busy=true;setStatus('checking');
  try{
   if(!tag)await loadBaseline();
   if(baseline){setStatus('review');report('reconciliation-review','BASELINE_PRESENT',read());return false;}
   const before=read(), reply=await request(code);
   if(disposed||familyCode()!==code||!reply.data)return false;
   const current=read(),bad=unreadableLocalFields();
   if(bad.length||!sameProgress(before,current)){setStatus('review');report('storage','LOCAL_CHANGED_DURING_CHECK',current,reply.data,reply.revision,bad);return false;}
   const plan=planLegacyRecovery(current,reply.data,options.normalizeLegacy);
   if(plan.conflicts.length){setStatus('review');report('initial-review','RECOVERY_CONFLICT',current,reply.data,reply.revision,plan.conflicts);return false;}
   const merged=summary(plan.data);
   if(!confirm('Beide Lernstände werden zusammengeführt. Deutsch: '+merged.german+' · Mathematik: '+merged.math+' · Punkte: '+merged.points+'. Keine Aufgabe wird doppelt gewertet. Eine private Sicherung beider Stände bleibt auf diesem Gerät. Fortfahren?')){setStatus('review');return false;}
   if(!sameProgress(current,read())||familyCode()!==code){setStatus('review');report('initial-review','LOCAL_CHANGED_DURING_CHECK',read(),reply.data,reply.revision);return false;}
   // A storage failure must prevent the save; preserve both exact pre-merge copies.
   const backup=JSON.stringify({createdAt:new Date().toISOString(),revision:reply.revision,local:current,cloud:reply.data});
   try{
    const key='jd_cloud_recovery_backup_v1';
    if(localStorage.getItem(key)===null)localStorage.setItem(key,backup);
    else if(localStorage.getItem(key)!==backup){const nextKey=key+'_'+Date.now();localStorage.setItem(nextKey,backup);if(localStorage.getItem(nextKey)!==backup)throw Error('backup');}
    if(!localStorage.getItem(key))throw Error('backup');
   }catch{setStatus('review');report('storage','RECOVERY_BACKUP_FAILED',current,reply.data,reply.revision);return false;}
   setStatus('syncing');
   const saved=await request(code,undefined,{protocol:3,action:'save',revision:reply.revision,data:plan.data});
   if(disposed||familyCode()!==code||!saved.data)return false;
   if(!sameProgress(current,read())){baseline={tag,revision:saved.revision,local:current,remote:saved.data};saveBaseline();queued=true;setStatus('pending');return false;}
   adopt(saved);return true;
  }catch(e){error(e);return false;}
  finally{busy=false;if(queued&&!disposed){queued=false;schedule();}}
 };
 const create=async()=>{
  if(busy||disposed||code)return false;
  busy=true;setStatus('syncing');
  const candidate=generateFamilyCode();
  try{
   const data=read(),reply=await request(candidate,undefined,{protocol:3,action:'create',data});
   if(disposed)return false;
   // Save the generated credential even if a local update happened during POST.
   localStorage.setItem(CODE_KEY,candidate);code=candidate;tag=await tagFor(code);options.identityChanged(code);
   if(!sameProgress(data,read())){
    baseline={tag,revision:reply.revision,local:data,remote:reply.data!};saveBaseline();setStatus('pending');queued=true;
   }else adopt(reply);
   return true;
  }catch(e){error(e);return false;}finally{busy=false;if(queued&&!disposed){queued=false;schedule();}}
 };
 const onOffline=()=>setStatus('offline');
 const onFocus=()=>{if(document.visibilityState==='visible')refresh();};
 const onStorage=(e:StorageEvent)=>{if(e.key===CODE_KEY&&familyCode()!==code){setStatus('review');return;}if(e.key!==BASE_KEY)notify();};
 const start=()=>{
  refresh();window.addEventListener('focus',onFocus);window.addEventListener('online',refresh);
  window.addEventListener('offline',onOffline);window.addEventListener('storage',onStorage);
  document.addEventListener('visibilitychange',onFocus);
  interval=setInterval(()=>{if(code&&document.visibilityState==='visible')refresh();},60000);
 };
 const stop=()=>{disposed=true;if(timer)clearTimeout(timer);if(interval)clearInterval(interval);window.removeEventListener('focus',onFocus);window.removeEventListener('online',refresh);window.removeEventListener('offline',onOffline);window.removeEventListener('storage',onStorage);document.removeEventListener('visibilitychange',onFocus);};
 return {start,stop,notify,refresh,link,create,inspect,recover};
}


