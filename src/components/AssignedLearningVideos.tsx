import React,{useState} from 'react';
import {assignedVideos,assessVideo,playedPercent,videoStatus,watchRecords} from '../services/videoLearning';
import type {LearningVideo} from '../data/learningVideos';
import type {CompletedExerciseRecord} from '../types/progress';

type Props={ids:string[];records:CompletedExerciseRecord[];onRecord:(r:CompletedExerciseRecord)=>void};
export function AssignedLearningVideos({ids,records,onRecord}:Props){
  const videos=assignedVideos(ids);
  return <section className="space-y-5"><h2 className="text-3xl font-black text-slate-900">Meine Lernvideos</h2>
    <p className="text-slate-700">Freiwillig lernen, dann dein Wissen prüfen. Dein Tagestraining bleibt unverändert.</p>
    {videos.map(v=><div key={v.id}><Lesson v={v} records={records} onRecord={onRecord}/></div>)}
    {!videos.length&&<p>Noch keine Lernvideos zugeteilt.</p>}
  </section>;
}
function Lesson({v,records,onRecord}:{v:LearningVideo;records:CompletedExerciseRecord[];onRecord:Props['onRecord']}){
  const [answers,setAnswers]=useState<Record<number,number>>({});
  const [feedback,setFeedback]=useState<boolean[]|null>(null);
  const status=videoStatus(v,records);
  const update=(el:HTMLVideoElement)=>watchRecords(v,playedPercent(el.played,el.duration),records).forEach(onRecord);
  return <article className="rounded-3xl border border-sky-200 bg-white p-4 sm:p-6 space-y-4">
    <h3 className="text-2xl font-black">{v.title}</h3><p>{v.subject} · {v.topic} · {v.level}</p>
    <video controls playsInline preload="none" src={v.source} poster={v.thumbnail} aria-label={v.title}
      onTimeUpdate={e=>update(e.currentTarget)} onEnded={e=>update(e.currentTarget)}
      className="w-full max-w-3xl mx-auto aspect-video bg-slate-900 rounded-xl"/>
    <p role="status">{status.passed?'Geschafft!':status.watched>=90?'Video angesehen – jetzt bist du dran!':`Angesehen: ${status.watched}% (Etappen)`}</p>
    <p>{v.objective}</p>
    {status.watched>=90&&<div className="space-y-4"><h4 className="text-xl font-black">Was hast du gelernt?</h4>
      {v.questions?.map((q,i)=><fieldset key={i} className="rounded-xl border p-3 space-y-2"><legend className="font-bold">{q.prompt}</legend>
        {q.options.map((o,j)=><label key={j} className="flex items-center gap-3 p-2"><input type="radio" name={v.id+'_'+i} checked={answers[i]===j} onChange={()=>{setAnswers(a=>({...a,[i]:j}));setFeedback(null)}}/>{o}</label>)}
        {feedback&&<p className={feedback[i]?'text-green-800':'text-amber-900'}>{feedback[i]?'Richtig!':q.explanation}</p>}
      </fieldset>)}
      <button type="button" disabled={!v.questions?.every((_,i)=>answers[i]!==undefined)} onClick={()=>{
        const result=assessVideo(v,answers,records); if(!result)return;setFeedback(result.correct);if(result.award)onRecord(result.award);
      }} className="rounded-xl bg-violet-700 text-white p-3 font-bold disabled:opacity-50">Antworten prüfen</button>
      {feedback?.every(Boolean)&&<p role="status">Sehr gut! Das Lernziel ist erreicht.</p>}
    </div>}
  </article>;
}
