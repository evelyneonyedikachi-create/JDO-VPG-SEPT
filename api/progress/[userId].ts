import {neon} from '@neondatabase/serverless';
import {createHash} from 'node:crypto';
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
 const url=process.env.DATABASE_URL;if(!url)return res.status(503).json({success:false,error:'Database not configured'});
 const sql=neon(url);
 try{
 await sql`CREATE TABLE IF NOT EXISTS jd_family_progress (family text PRIMARY KEY, payload jsonb NOT NULL DEFAULT '{}'::jsonb, updated_at timestamptz NOT NULL DEFAULT now())`;
 if(req.method==='GET'&&req.query?.health==='1'){await sql`SELECT 1`;return res.json({success:true,database:'connected',syncVersion:2});}
 const token=String(req.headers.authorization||'').replace(/^Bearer /,'');
 if(!/^[a-zA-Z0-9_-]{32,128}$/.test(token))return res.status(401).json({success:false,error:'Family access code required'});
 const family=hash(token);
 if(req.method==='GET'){const rows=await sql`SELECT payload FROM jd_family_progress WHERE family=${family}`;return res.json({success:true,data:rows[0]?.payload||null});}
 if(req.method!=='POST')return res.status(405).json({success:false});
 let incoming=req.body;if(typeof incoming==='string'){try{incoming=JSON.parse(incoming)}catch{return res.status(400).json({success:false,error:'Invalid JSON'});}}
 if(!incoming||typeof incoming!=='object'||Array.isArray(incoming)||JSON.stringify(incoming).length>3500000)return res.status(400).json({success:false,error:'Invalid progress payload'});
 // Compare-and-swap on the exact stored timestamp, avoiding lost updates from concurrent devices.
 for(let i=0;i<5;i++){
 const rows=await sql`SELECT payload,updated_at::text AS revision FROM jd_family_progress WHERE family=${family}`;
 const old=rows[0];const payload=JSON.stringify(merge(old?.payload,incoming));
 if(!old){const inserted=await sql`INSERT INTO jd_family_progress(family,payload) VALUES(${family},${payload}::jsonb) ON CONFLICT(family) DO NOTHING RETURNING payload`;if(inserted.length)return res.json({success:true,data:inserted[0].payload});}
 else{const updated=await sql`UPDATE jd_family_progress SET payload=${payload}::jsonb,updated_at=clock_timestamp() WHERE family=${family} AND updated_at=${old.revision}::timestamptz RETURNING payload`;if(updated.length)return res.json({success:true,data:updated[0].payload});}
 }
 return res.status(409).json({success:false,error:'Concurrent update; retry'});
 }catch(e:any){console.error('Progress database operation failed',e?.name||'unknown',e?.code||'no_code');return res.status(503).json({success:false,error:'Database temporarily unavailable'});}
}
