import type {CompletedExerciseRecord} from '../types/progress';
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
