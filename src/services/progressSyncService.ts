import {legacyCovered, reconcileProgress, sameProgress} from './progressReconcile.ts';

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
 try {if(Object.keys(localStorage).some(k=>/^jd_.*math|^math_/.test(k)&&localStorage.getItem(k)))fields.push('mathProgress');}catch{}
 return [...new Set(fields)];
}
type Snapshot = PersistedUserProgress & Record<string,any>;
type Baseline={tag:string;revision:string;local:Snapshot;remote:Snapshot};
type Reply={success:boolean;data:Snapshot|null;revision:string;notModified?:boolean;code?:string};
type Options={read:()=>Snapshot;apply:(data:Snapshot)=>void;status:(s:SyncState)=>void;legacyFields:string[];identityChanged:(code:string)=>void};
class RequestError extends Error {state:SyncState;code:string;constructor(state:SyncState,code=''){super(code||state);this.state=state;this.code=code;}}
const tagFor=async(code:string)=>Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',new TextEncoder().encode(code))),b=>b.toString(16).padStart(2,'0')).join('');
async function request(code:string,revision?:string,body?:Record<string,any>):Promise<Reply>{
 if(!validCode(code))throw new RequestError('invalid');
 if(navigator.onLine===false)throw new RequestError('offline');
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
 }catch(e){if(e instanceof RequestError)throw e;throw new RequestError(!navigator.onLine?'offline':'unavailable');}
 finally{clearTimeout(timer);}
}

/** One in-flight operation; all writes require the exact last observed revision.
 * Failed/ambiguous saves leave the device's original progress intact.
 */
export function createProgressSynchronizer(options:Options){
 let baseline:Baseline|null=null,code=familyCode(),tag='',busy=false,disposed=false,queued=false;
 let timer:ReturnType<typeof setTimeout>|undefined,interval:ReturnType<typeof setInterval>|undefined;
 let state:SyncState='idle';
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
  baseline={tag,revision:reply.revision,remote:reply.data,local:read()};saveBaseline();setStatus('synced');
 };
 const error=(e:any)=>setStatus(e instanceof RequestError?e.state:'error');
 const run=async()=>{
  if(disposed||busy)return;
  if(!code){setStatus('unlinked');return;}
  if(familyCode()!==code){setStatus('review');return;}
  if(!validCode(code)){setStatus('invalid');return;}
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
     if(!legacyCovered([...new Set([...options.legacyFields,...existingLocalFields()])],current,remoteData)||!sameProgress(before,current)){setStatus('review');return;}
     adopt({...remote,data:remoteData});return;
    }
    const result=reconcileProgress(baseline.local,current,baseline.remote,remoteData);
    if(result.conflicts.length){setStatus('conflict');return;}
    if(sameProgress(result.data,remoteData)){
     if(!remote.notModified||!sameProgress(current,baseline.local))adopt({...remote,data:remoteData});
     else setStatus('synced');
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
  const candidate=input.trim();if(!validCode(candidate)){setStatus('invalid');return false;}
  busy=true;setStatus('checking');
  try{
   const before=read(),reply=await request(candidate);
   if(disposed||!reply.data)return false;
   // Validate the credential first; switching family with existing history is never implicit.
   if(candidate!==code&&code&&baseline){setStatus('review');return false;}
   if(!legacyCovered([...new Set([...options.legacyFields,...existingLocalFields()])],read(),reply.data)||!sameProgress(before,read())){setStatus('review');return false;}
   localStorage.setItem(CODE_KEY,candidate);code=candidate;tag=await tagFor(code);baseline=null;
   options.identityChanged(code);adopt(reply);return true;
  }catch(e){error(e);return false;}finally{busy=false;}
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
 return {start,stop,notify,refresh,link,create};
}
