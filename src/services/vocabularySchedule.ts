import type { DayOfWeek,LernwortItem,PracticeMistake,WeeklyCurriculum,PausedSessionState } from '../types/lernwoerter';
import type { CompletedExerciseRecord } from '../types/progress';
import type { GeneratedExercise } from './exerciseEngine';
import { isGenericSentence } from './vocabularyLinguisticService';
export const START_WEEK='2026-12-28';
export const DAYS:DayOfWeek[]=['monday','tuesday','wednesday','thursday','friday','saturday'];
const fmt=new Intl.DateTimeFormat('sv-SE',{timeZone:'Europe/Vienna',year:'numeric',month:'2-digit',day:'2-digit'});
export const viennaDate=(t=Date.now())=>fmt.format(new Date(t));
const shift=(d:string,n:number)=>new Date(Date.parse(d+'T12:00:00Z')+n*86400000).toISOString().slice(0,10);
export function viennaWeek(t=Date.now()){let d=viennaDate(t);return shift(d,-((new Date(d+'T12:00:00Z').getUTCDay()+6)%7));}
export const viennaTrainingDay=(t=Date.now()):DayOfWeek=>DAYS[(new Date(viennaDate(t)+'T12:00:00Z').getUTCDay()+6)%7]||'monday';
export const nextWeek=(t=Date.now())=>shift(viennaWeek(t),7);
export interface Selection {week:string;group:number}
export type Kind='spelling'|'application';
export interface WordPractice {wordId:string;wordClean:string;kind:Kind;outcome:'independent'|'assisted'}
export interface Slot {word:LernwortItem;kind:Kind;active:boolean}
export interface Plan {week:string;group:number;active:LernwortItem[];slots:Record<DayOfWeek,Slot[]>}
const norm=(s:string)=>String(s||'').normalize('NFC').trim().replace(/^(der|die|das)\s+/i,'').toLowerCase();
export function eligible(words:readonly LernwortItem[]){return [...new Map(words.filter(w=>Number.isInteger(w.group)&&w.group>0&&w.validationStatus!=='rejected'&&w.validationStatus!=='needs_review'&&!isGenericSentence(w.exampleSentence||'',w.cleanWord)).map(w=>[w.id,w])).values()].sort((a,b)=>a.group-b.group||a.id.localeCompare(b.id,'en'));}
export function groups(words:readonly LernwortItem[]){return [...new Set(eligible(words).map(w=>w.group))];}
export function planWeek(words:readonly LernwortItem[],week:string,selections:Selection[]=[]):Plan|null{
 if(week<START_WEEK||!/^\d{4}-\d{2}-\d{2}$/.test(week)||new Date(week+'T12:00:00Z').getUTCDay()!==1)return null;
 const safe=eligible(words),gs=groups(words),selected=selections.filter(s=>s.week<=week&&gs.includes(s.group)).sort((a,b)=>a.week.localeCompare(b.week)).at(-1);
 const group=selected?.group??(gs.includes(9)?9:gs.at(-1));if(!group)return null;
 const elapsed=Math.round((Date.parse(week)-Date.parse(START_WEEK))/604800000),all=safe.filter(w=>w.group===group),start=(elapsed%Math.ceil(all.length/7))*7,active=all.slice(start,start+7);
 const other=safe.filter(w=>!active.some(a=>a.id===w.id)),offset=other.length?(elapsed*10)%other.length:0,rev=[...other.slice(offset),...other.slice(0,offset)];
 const slots=Object.fromEntries(DAYS.map(d=>[d,[]])) as Plan['slots'];
 active.forEach((word,i)=>{slots[i<4?'monday':'friday'].push({word,kind:'spelling',active:true});slots[i<4?'wednesday':'tuesday'].push({word,kind:'application',active:true});});
 let i=0;for(const day of DAYS){const pool=rev.length?rev:active;while(slots[day].length<4){const w=pool.slice(i%pool.length).concat(pool.slice(0,i%pool.length)).find(x=>!slots[day].some(s=>s.word.id===x.id));if(!w)break;i+=((pool.indexOf(w)-i%pool.length+pool.length)%pool.length)+1;slots[day].push({word:w,kind:day==='monday'||day==='friday'||day==='saturday'&&slots[day].length%2===0?'spelling':'application',active:false});}}
 return {week,group,active,slots};
}
export function selectNext(c:WeeklyCurriculum,group:number,t=Date.now()):WeeklyCurriculum{if(!groups(c.words).includes(group))throw Error('Keine freigegebene Lerngruppe');const week=nextWeek(t);return {...c,vocabularySelections:[...(c.vocabularySelections||[]).filter(s=>s.week!==week),{week,group}]};}
export const taskId=(p:Plan,d:DayOfWeek,s:Slot)=>'lp_vocab_'+p.week+'_'+d+'_'+s.kind+'_'+s.word.id;
const scoped=(id:string)=>/^lp_(vocab|revision)_\d{4}-\d{2}-\d{2}_/.test(id)||/__lp_\d{4}-\d{2}-\d{2}$/.test(id);
export function matchesTask(r:CompletedExerciseRecord,id:string){
 const actual=r.taskId||r.id;
 if(actual===id||r.id===id)return true;
 // Legacy IDs were recycled weekly. Only a completion made during the target
 // Vienna calendar week can cover the temporary date-scoped legacy exercise.
 const week=id.match(/__lp_(\d{4}-\d{2}-\d{2})$/)?.[1];
 if(week&&week<START_WEEK&&!scoped(actual)&&Number.isFinite(r.completedAt)&&r.completedAt>0&&viennaWeek(r.completedAt)===week){
  const legacy=id.slice(0,-('__lp_'+week).length);
  return actual===legacy||r.id===legacy||actual.startsWith(legacy+'_');
 }
 return !scoped(actual)&&!scoped(id)&&(actual===id||actual.startsWith(id+'_'));
}
export const practiceKind=(type:string):Kind=>['picture_match','spelling_choice','missing_letters','type_word'].includes(type)?'spelling':'application';
const legacyTypes=['picture_match','spelling_choice','missing_letters','type_word','wortart_choice','article_choice','infinitive_choice','verb_conjugation','plural_choice','adjective_form','sentence_builder','sentence_expand','sentence_linking'];
export function mastery(words:readonly LernwortItem[],records:readonly CompletedExerciseRecord[],mistakes:readonly PracticeMistake[],now=Date.now()){
 return words.map(word=>{
 const dayMap=new Map<string,{time:number;kinds:Set<Kind>;assisted:boolean}>(),seen=new Set<string>();let last=0,count=0;
 for(const r of records){if(!Number.isFinite(r.completedAt)||r.completedAt<=0||r.completedAt>now)continue;const p=r.wordPractice,id=r.taskId||r.id,base=r.day.slice(0,3)+'_',clean=norm(word.cleanWord);
 const current=p?.wordId===word.id&&norm(p.wordClean)===clean;const legacy=!p&&legacyTypes.some(t=>id===base+t+'_'+clean||(t==='verb_conjugation'&&['du','er','ich','wir','ihr','sie'].some(v=>id===base+t+'_'+clean+'_'+v)));
 if(!current&&!legacy||seen.has(id))continue;seen.add(id);count++;last=Math.max(last,r.completedAt);if(!current)continue;
 const date=viennaDate(r.completedAt),e=dayMap.get(date)||{time:0,kinds:new Set<Kind>(),assisted:false};e.time=Math.max(e.time,r.completedAt);if(p!.outcome==='independent'&&r.evaluationStatus!=='needs_correction'&&r.evaluationStatus!=='incorrect')e.kinds.add(p!.kind);else e.assisted=true;dayMap.set(date,e);}
 const mistake=mistakes.filter(m=>norm(m.word)===norm(word.cleanWord)&&m.timestamp<=now).reduce((a,m)=>Math.max(a,m.timestamp),0);
 let independent=0;const kinds=new Set<Kind>();for(const [,e] of [...dayMap].sort((a,b)=>a[0].localeCompare(b[0]))){if(e.assisted||e.time<=mistake){independent=0;kinds.clear()}else if(e.kinds.size){independent++;e.kinds.forEach(k=>kinds.add(k));}}
 const recentMistake=mistake>0&&mistake>=last,secure=independent>=3&&kinds.size===2&&!recentMistake;
 const lastPractised=last?viennaDate(last):null,revisionDue=lastPractised?shift(lastPractised,recentMistake?0:secure?independent>=5?30:14:independent>=2?7:independent===1?3:1):null;
 return {word,count,independent,status:!count?'not_practised':secure?'secure':independent?'building':'practised',lastPractised,revisionDue,due:!revisionDue||recentMistake||revisionDue<=viennaDate(now),recentMistake};
 });
}
export function dueIds(m:ReturnType<typeof mastery>,p:Plan|null){return m.filter(x=>x.due&&eligible([x.word]).length&&!p?.active.some(w=>w.id===x.word.id)).sort((a,b)=>Number(b.recentMistake)-Number(a.recentMistake)||(a.revisionDue||'0000').localeCompare(b.revisionDue||'0000')).slice(0,7).map(x=>x.word.id);}
export function resolvePausedQueue(p:PausedSessionState,candidates:GeneratedExercise[]){if(!Array.isArray(p.exerciseQueueIds)||!Number.isInteger(p.exerciseIndex)||p.exerciseIndex<0||p.exerciseIndex>=p.exerciseQueueIds.length)return null;const snap=p.exerciseQueueSnapshot;if(snap?.length===p.exerciseQueueIds.length&&snap.every((e,i)=>e.id===p.exerciseQueueIds[i]&&e.day===p.day&&e.level===p.level))return snap;const result=p.exerciseQueueIds.map(id=>candidates.find(e=>e.id===id&&e.day===p.day&&e.level===p.level));return result.every(Boolean)?result as GeneratedExercise[]:null;}

