import {neon} from '@neondatabase/serverless';
import {createHash,timingSafeEqual} from 'node:crypto';
const hash=(s:string)=>createHash('sha256').update(s).digest('hex');
export default async function handler(req:any,res:any){
 res.setHeader('Cache-Control','no-store');
 const url=process.env.DATABASE_URL;
 if(!url)return res.status(503).json({success:false,error:'Database not configured'});
 const sql=neon(url);
 try{
 await sql`CREATE TABLE IF NOT EXISTS jd_family_progress (family text PRIMARY KEY, payload jsonb NOT NULL DEFAULT '{}'::jsonb, updated_at timestamptz NOT NULL DEFAULT now())`;
 if(req.method==='GET' && req.query?.health==='1'){await sql`SELECT 1`;return res.json({success:true,database:'connected'});}
 const token=String(req.headers.authorization||'').replace(/^Bearer /,'');
 if(!/^[a-zA-Z0-9_-]{32,128}$/.test(token))return res.status(401).json({success:false,error:'Family access code required'});
 const family=hash(token);
 if(req.method==='GET'){
 const rows=await sql`SELECT payload FROM jd_family_progress WHERE family=${family}`;
 return res.json({success:true,data:rows[0]?.payload||null});
 }
 if(req.method!=='POST')return res.status(405).json({success:false});
 const incoming=req.body;
 if(!incoming||typeof incoming!=='object'||Array.isArray(incoming)||JSON.stringify(incoming).length>3500000)return res.status(400).json({success:false});
 // Atomic merge: completion ledgers and keyed submitted answers are append-only.
 // Other fields are snapshots; retain the larger recorded balance.
 const rows=await sql`INSERT INTO jd_family_progress(family,payload) VALUES(${family},${JSON.stringify(incoming)}::jsonb)
 ON CONFLICT(family) DO UPDATE SET payload =
 jd_family_progress.payload || EXCLUDED.payload ||
 jsonb_build_object(
 'completedExerciseRecords', (SELECT COALESCE(jsonb_agg(v),'[]'::jsonb) FROM (SELECT DISTINCT ON (COALESCE(x->>'taskId',x->>'id'),COALESCE(x->>'day',''),COALESCE(x->>'weekId','week_1')) x AS v FROM jsonb_array_elements(COALESCE(jd_family_progress.payload->'completedExerciseRecords','[]'::jsonb)||COALESCE(EXCLUDED.payload->'completedExerciseRecords','[]'::jsonb)) x ORDER BY COALESCE(x->>'taskId',x->>'id'),COALESCE(x->>'day',''),COALESCE(x->>'weekId','week_1'),COALESCE((x->>'completedAt')::numeric,0) ASC) a),
 'claimedRewards',(SELECT COALESCE(jsonb_agg(DISTINCT x),'[]'::jsonb) FROM jsonb_array_elements(COALESCE(jd_family_progress.payload->'claimedRewards','[]'::jsonb)||COALESCE(EXCLUDED.payload->'claimedRewards','[]'::jsonb)) x),
 'pointsState',COALESCE(EXCLUDED.payload->'pointsState','{}'::jsonb)||jsonb_build_object('cumulativePoints',GREATEST(1092,COALESCE((jd_family_progress.payload->'pointsState'->>'cumulativePoints')::numeric,0),COALESCE((EXCLUDED.payload->'pointsState'->>'cumulativePoints')::numeric,0))),
 'mathProgress',COALESCE(jd_family_progress.payload->'mathProgress','{}'::jsonb)||COALESCE(EXCLUDED.payload->'mathProgress','{}'::jsonb)||jsonb_build_object('completedTaskIds',(SELECT COALESCE(jsonb_agg(DISTINCT x),'[]'::jsonb) FROM jsonb_array_elements(COALESCE(jd_family_progress.payload->'mathProgress'->'completedTaskIds','[]'::jsonb)||COALESCE(EXCLUDED.payload->'mathProgress'->'completedTaskIds','[]'::jsonb)) x),'completedRecords',(SELECT COALESCE(jsonb_agg(v),'[]'::jsonb) FROM (SELECT DISTINCT ON(COALESCE(x->>'taskId',x->>'id'),COALESCE(x->>'weekId','1')) x AS v FROM jsonb_array_elements(COALESCE(jd_family_progress.payload->'mathProgress'->'completedRecords','[]'::jsonb)||COALESCE(EXCLUDED.payload->'mathProgress'->'completedRecords','[]'::jsonb)) x ORDER BY COALESCE(x->>'taskId',x->>'id'),COALESCE(x->>'weekId','1')) a)),
 'learningAnswers',COALESCE(jd_family_progress.payload->'learningAnswers','{}'::jsonb)||COALESCE(EXCLUDED.payload->'learningAnswers','{}'::jsonb')
 ),updated_at=now() RETURNING payload`;
 return res.json({success:true,data:rows[0].payload});
 }catch(e){console.error('Progress database operation failed',e instanceof Error?e.name:'unknown');return res.status(503).json({success:false,error:'Database temporarily unavailable'});}
}
