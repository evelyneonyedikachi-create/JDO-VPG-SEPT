import {neon} from '@neondatabase/serverless';
import {createHash} from 'node:crypto';
import {computeRewardPoints} from '../../src/services/rewardPointsService';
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

