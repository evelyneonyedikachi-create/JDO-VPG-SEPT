import {neon} from '@neondatabase/serverless';
import {createHash} from 'node:crypto';
type CompletedExerciseRecord=any;
// Exact reward ledger rules from src/services/rewardPointsService.ts. Kept in this
// standalone Vercel function because its ESM runtime does not resolve source-only imports.
export const MIGRATION_CUTOFF=Date.parse('2026-12-06T18:10:00+01:00');
const BASE=1092;
const fmt=new Intl.DateTimeFormat('sv-SE',{timeZone:'Europe/Vienna',year:'numeric',month:'2-digit',day:'2-digit'});
const dateKey=(t:number)=>fmt.format(new Date(t));
function weekKey(t:number){const d=new Date(dateKey(t)+'T12:00:00Z');d.setUTCDate(d.getUTCDate()-((d.getUTCDay()+6)%7));return d.toISOString().slice(0,10);}
function identity(r:CompletedExerciseRecord){const id=r.taskId||r.id;const week=String(r.weekId||'week_1').toLowerCase();return /^(story_level_|school_)/.test(id)?id:id+'|'+r.day+'|'+(week.match(/\d+/)?.[0]||week);}
type State={pointsToday:number;pointsWeek:number;cumulativePoints:number;lastDate:string;rewardAnchor?:number;rewardVersion?:number};
export function computeRewardPoints(records:CompletedExerciseRecord[], prior:State|null, now:number):State {
 const unique=new Map<string,CompletedExerciseRecord>();
 for(const r of records){if(!Number.isFinite(r.completedAt)||r.completedAt<=0||r.isVoluntaryRepeat)continue;const k=identity(r),old=unique.get(k);if(!old||r.completedAt<old.completedAt)unique.set(k,r);}
 const sorted=[...unique.values()].sort((a,b)=>a.completedAt-b.completedAt||identity(a).localeCompare(identity(b)));
 const weekly=new Map<string,number>(),school=new Map<string,number>();let today=0,fresh=0,legacyFresh=0;
 const todayDate=dateKey(now),week=weekKey(now);
 for(const r of sorted){const w=weekKey(r.completedAt),id=r.taskId||r.id;const raw=Math.max(0,Math.min(10,Number(r.pointsEarned??4)||0));const isSchool=id.startsWith('school_');const allowed=isSchool?Math.min(raw,Math.max(0,10-(school.get(w)||0))):raw;
 if(isSchool)school.set(w,(school.get(w)||0)+allowed);
 const credit=Math.min(allowed,Math.max(0,100-(weekly.get(w)||0)));weekly.set(w,(weekly.get(w)||0)+credit);
 if(dateKey(r.completedAt)===todayDate)today+=credit;
 if(r.completedAt>MIGRATION_CUTOFF)fresh+=credit;
 else if(r.completedAt>Date.parse('2026-12-06T16:00:00+01:00'))legacyFresh+=raw;
 }
 // Preserve the highest pre-migration amount without adding historical records twice.
 const anchor=prior?.rewardVersion===2?Math.max(BASE,prior.rewardAnchor||BASE):Math.max(BASE,prior?.cumulativePoints||0,988+legacyFresh);
 return {pointsToday:today,pointsWeek:weekly.get(week)||0,cumulativePoints:anchor+fresh,lastDate:todayDate,rewardAnchor:anchor,rewardVersion:2};
}


const hash=(s:string)=>createHash('sha256').update(s).digest('hex');
const obj=(x:any)=>x&&typeof x==='object'&&!Array.isArray(x)?x:{};
const arr=(x:any)=>Array.isArray(x)?x:[];
const n=(x:any)=>Number.isFinite(Number(x))?Number(x):0;
function mergeRecords(a:any,b:any){
 const m=new Map<string,any>();
 for(const r of [...arr(a),...arr(b)]){
 if(!r||typeof r!=='object'||!(r.taskId||r.id))continue;
 const id=String(r.taskId||r.id),w=String(r.weekId||'week_1').toLowerCase();
 const k=/^(story_level_|school_)/.test(id)?id:id+'|'+(r.day||'')+'|'+(w.match(/\d+/)?.[0]||w);
 const old=m.get(k);
 if(!old||n(r.completedAt)<n(old.completedAt))m.set(k,r);
 }
 return [...m.values()];
}
function merge(a:any,b:any){
 a=obj(a);b=obj(b);const ap=obj(a.pointsState),bp=obj(b.pointsState);
 const am=obj(a.mathProgress),bm=obj(b.mathProgress);
 const points={...ap,...bp,cumulativePoints:Math.max(1092,n(ap.cumulativePoints),n(bp.cumulativePoints)),rewardAnchor:Math.max(1092,n(ap.rewardAnchor),n(bp.rewardAnchor)),rewardVersion:Math.max(n(ap.rewardVersion),n(bp.rewardVersion))};
 if(points.rewardVersion===2){if(ap.rewardVersion!==2)points.rewardAnchor=Math.max(points.rewardAnchor,n(ap.cumulativePoints));if(bp.rewardVersion!==2)points.rewardAnchor=Math.max(points.rewardAnchor,n(bp.cumulativePoints));}
 const learning={...obj(a.learningAnswers),...obj(b.learningAnswers)};
 for(const [k,v] of Object.entries(obj(a.learningAnswers)))if(k.includes('_done_v1::'))learning[k]=v;
 return {...a,...b,pointsState:points,starsCount:Math.max(n(a.starsCount),n(b.starsCount)),streakDays:Math.max(n(a.streakDays),n(b.streakDays)),claimedRewards:[...new Set([...arr(a.claimedRewards),...arr(b.claimedRewards)])],completedExerciseRecords:mergeRecords(a.completedExerciseRecords,b.completedExerciseRecords),learningAnswers:learning,mathProgress:{...am,...bm,currentWeekNumber:Math.max(1,n(am.currentWeekNumber),n(bm.currentWeekNumber)),completedTaskIds:[...new Set([...arr(am.completedTaskIds),...arr(bm.completedTaskIds)])],completedRecords:mergeRecords(am.completedRecords,bm.completedRecords),recentQuestionHistory:[...new Set([...arr(am.recentQuestionHistory),...arr(bm.recentQuestionHistory)])]}};
}
export default async function handler(req:any,res:any){
 res.setHeader('Cache-Control','no-store');
 const url=process.env.DATABASE_URL;if(!url)return res.status(503).json({success:false,error:'Database not configured',code:'DATABASE_UNAVAILABLE'});
 const sql=neon(url);
 try{
 if(req.method==='GET'&&req.query?.health==='1'){await sql`SELECT 1 FROM jd_family_progress LIMIT 1`;return res.json({success:true,database:'connected',syncVersion:3});}
 const token=String(req.headers.authorization||'').replace(/^Bearer /,'');
 if(!/^[a-zA-Z0-9_-]{32,128}$/.test(token))return res.status(401).json({success:false,error:'Family access code required',code:'INVALID_CODE'});
 const family=hash(token);
 if(req.method==='GET'){
  const known=typeof req.query?.revision==='string'?req.query.revision:'';
  const rows=await sql`SELECT updated_at::text AS revision, CASE WHEN updated_at::text=${known} THEN NULL ELSE payload END AS payload FROM jd_family_progress WHERE family=${family}`;
  if(!rows.length)return res.status(404).json({success:false,code:'FAMILY_NOT_FOUND',error:'Family not found'});
  const row=rows[0];return res.json({success:true,revision:row.revision,data:row.payload,notModified:row.revision===known});
 }
 if(req.method!=='POST')return res.status(405).json({success:false});
 let incoming=req.body;if(typeof incoming==='string'){try{incoming=JSON.parse(incoming)}catch{return res.status(400).json({success:false,error:'Invalid JSON'});}}
 if(!incoming||typeof incoming!=='object'||Array.isArray(incoming)||JSON.stringify(incoming).length>3500000)return res.status(400).json({success:false,error:'Invalid progress payload'});
 if(incoming.protocol!==3)return res.status(409).json({success:false,code:'UPGRADE_REQUIRED',error:'Refresh the application before saving'});
 const {action,revision,data}=incoming;
 if(!data||typeof data!=='object'||Array.isArray(data)||!['create','save'].includes(action))return res.status(400).json({success:false,code:'INVALID_PAYLOAD'});
 if(action==='create'){
  // Creation is explicit; a typo or stale save cannot silently create another family.
  const created=merge({},data);created.pointsState=computeRewardPoints(created.completedExerciseRecords,created.pointsState,Date.now());
  const inserted=await sql`INSERT INTO jd_family_progress(family,payload) VALUES(${family},${JSON.stringify(created)}::jsonb) ON CONFLICT(family) DO NOTHING RETURNING payload,updated_at::text AS revision`;
  if(!inserted.length)return res.status(409).json({success:false,code:'FAMILY_EXISTS'});
  return res.json({success:true,data:inserted[0].payload,revision:inserted[0].revision});
 }
 if(typeof revision!=='string'||!revision||revision.length>100)return res.status(409).json({success:false,code:'REVISION_REQUIRED'});
 const rows=await sql`SELECT payload,updated_at::text AS revision FROM jd_family_progress WHERE family=${family}`;
 if(!rows.length)return res.status(404).json({success:false,code:'FAMILY_NOT_FOUND'});
 const old=rows[0];
 if(old.revision!==revision)return res.status(409).json({success:false,code:'REVISION_CONFLICT'});
 const merged=merge(old.payload,data);
 merged.pointsState=computeRewardPoints(merged.completedExerciseRecords,merged.pointsState,Date.now());
 const updated=await sql`UPDATE jd_family_progress SET payload=${JSON.stringify(merged)}::jsonb,updated_at=clock_timestamp() WHERE family=${family} AND updated_at::text=${revision} RETURNING payload,updated_at::text AS revision`;
 if(!updated.length)return res.status(409).json({success:false,code:'REVISION_CONFLICT'});
 return res.json({success:true,data:updated[0].payload,revision:updated[0].revision});
 }catch(e:any){console.error('Progress database operation failed',e?.name||'unknown',e?.code||'no_code');return res.status(503).json({success:false,error:'Database temporarily unavailable',code:'DATABASE_UNAVAILABLE'});}
}

