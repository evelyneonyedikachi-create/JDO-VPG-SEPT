import {getReleasedVideos, type LearningVideo} from '../data/learningVideos';
import type {CompletedExerciseRecord} from '../types/progress';

export function assignableVideos(entries?: readonly LearningVideo[]) {
  return getReleasedVideos(entries).filter(v => /^[a-zA-Z0-9_-]+$/.test(v.id) &&
    v.questions && v.questions.length >= 2 && v.questions.length <= 5 && v.questions.every(q =>
      !!q.prompt.trim() && !!q.explanation.trim() && q.options.length >= 2 &&
      q.options.every(o=>!!o.trim()) && new Set(q.options).size===q.options.length &&
      Number.isInteger(q.correctIndex) && q.correctIndex>=0 && q.correctIndex<q.options.length));
}
export function assignedVideos(ids: readonly string[] = [], entries?: readonly LearningVideo[]) {
  return assignableVideos(entries).filter(v=>ids.includes(v.id));
}
export const milestones = [25,50,75,90] as const;
export type Milestone= typeof milestones[number];
const prefix=(v:LearningVideo)=>'lp_video_'+v.id+'_';
const quizId=(v:LearningVideo)=>prefix(v)+'quiz';
const watchId=(v:LearningVideo,m:Milestone)=>prefix(v)+'watch_'+m;
const has=(records: readonly CompletedExerciseRecord[], id:string)=>records.some(r=>(r.taskId||r.id)===id);
export function videoStatus(v:LearningVideo, records: readonly CompletedExerciseRecord[]) {
  return {watched:Math.max(0,...milestones.filter(m=>has(records,watchId(v,m)))),passed:has(records,quizId(v))};
}
export function playedPercent(played:TimeRanges,duration:number) {
  if(!Number.isFinite(duration)||duration<=0)return 0;
  let seconds=0;
  for(let i=0;i<played.length;i++) seconds+=Math.max(0,Math.min(duration,played.end(i))-Math.max(0,played.start(i)));
  return Math.min(100,100*seconds/duration);
}
function record(id:string,pointsEarned:number,now:number):CompletedExerciseRecord {
  // Fixed identity across weeks and devices; credit date still uses completedAt.
  return {id,taskId:id,weekId:'week_1',day:'monday',pointsEarned,completedAt:now};
}
export function watchRecords(v:LearningVideo,percent:number,records:readonly CompletedExerciseRecord[],now=Date.now(),entries?:readonly LearningVideo[]) {
  if(!assignableVideos(entries).some(x=>x.id===v.id)||!Number.isFinite(percent))return [];
  return milestones.filter(m=>percent>=m&&!has(records,watchId(v,m))).map(m=>record(watchId(v,m),0,now));
}
export function assessVideo(v:LearningVideo,answers:Record<number,number>,records:readonly CompletedExerciseRecord[],now=Date.now(),entries?:readonly LearningVideo[]) {
  const trusted=assignableVideos(entries).find(x=>x.id===v.id);
  if(!trusted||!trusted.questions||videoStatus(trusted,records).watched<90)return null;
  const questions=trusted.questions;
  if(!questions.every((q,i)=>Number.isInteger(answers[i])&&answers[i]>=0&&answers[i]<q.options.length))return null;
  const correct=questions.map((q,i)=>answers[i]===q.correctIndex);
  return {correct, award:correct.every(Boolean)&&!has(records,quizId(v))?record(quizId(v),2,now):null};
}
