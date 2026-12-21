import React, { useMemo, useState } from 'react';
import { BookOpen, Calculator, Film } from 'lucide-react';
import { getReleasedVideos, type VideoSubject } from '../data/learningVideos';

import {assignableVideos, videoStatus} from '../services/videoLearning';
import type {CompletedExerciseRecord} from '../types/progress';

export function Lernvideothek({assigned=[],records=[],onAssign}: {assigned?:string[];records?:CompletedExerciseRecord[];onAssign?:(ids:string[])=>void}) {
  const [subject, setSubject] = useState<VideoSubject>('Deutsch');
  const [topic, setTopic] = useState('');
  const released = useMemo(() => getReleasedVideos(), []);
  const subjectVideos = released.filter(video => video.subject === subject);
  const topics = [...new Set(subjectVideos.map(video => video.topic))].sort();
  const videos = subjectVideos.filter(video => !topic || video.topic === topic);
  return (
    <section className="space-y-5">
      <header className="rounded-3xl bg-gradient-to-br from-sky-50 to-emerald-50 border border-sky-200 p-5 sm:p-7">
        <h3 className="text-2xl font-black text-slate-900 flex items-center gap-3"><Film aria-hidden="true" className="text-sky-700 shrink-0" /> Lernvideothek</h3>
        <p className="mt-2 text-slate-700">Lernvideos nach Fach und Thema auswählen. Inhalte werden erst nach fachlicher Prüfung und Rechtefreigabe bereitgestellt.</p>
      </header>
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
        {(['Deutsch', 'Mathematik'] as const).map(item => (
          <button key={item} type="button" aria-pressed={subject === item}
            onClick={() => {setSubject(item);setTopic('');}}
            className={`flex items-center justify-center gap-3 rounded-2xl p-4 border-2 font-bold min-h-14 ${subject === item ? 'bg-sky-100 border-sky-500 text-sky-950' : 'bg-white border-slate-200 text-slate-700'}`}>
            {item === 'Deutsch' ? <BookOpen aria-hidden="true"/> : <Calculator aria-hidden="true"/>}{item}
          </button>
        ))}
      </div>
      {topics.length > 0 && <label className="flex flex-col gap-2 font-bold text-slate-800">Thema
        <select value={topic} onChange={event => setTopic(event.target.value)} className="rounded-xl border border-slate-300 p-3 bg-white">
          <option value="">Alle Themen</option>{topics.map(item => <option key={item}>{item}</option>)}
        </select>
      </label>}
      {videos.length === 0 ? <div className="border border-dashed border-slate-300 rounded-2xl text-center p-8 text-slate-700" role="status">
        <p className="font-bold">Noch keine freigegebenen Lernvideos für {subject}.</p>
        <p className="mt-2">Die vorhandenen Lektionen werden geprüft. Der bisherige Lernplan bleibt unverändert.</p>
      </div> : <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        {videos.map(video => <article key={video.id} className="rounded-2xl border border-slate-200 bg-white overflow-hidden">
          <video controls playsInline preload="none" poster={video.thumbnail} src={video.source} aria-label={video.title} className="w-full aspect-video bg-slate-900"/>
          <div className="p-4 space-y-2">
            <h4 className="text-xl font-black text-slate-900">{video.title}</h4>
            <p className="text-slate-600">{video.topic} · {video.level} · {Math.floor(video.durationSeconds / 60)}:{String(video.durationSeconds % 60).padStart(2, '0')} Min.</p>
            <p className="font-bold text-slate-800">{video.objective}</p>
            <p className="text-slate-700">{video.summary}</p>
            {assignableVideos().some(v=>v.id===video.id)&&onAssign&&<div className="space-y-2">
              <button type="button" className="rounded-xl border border-sky-600 font-bold p-3" onClick={()=>onAssign(assigned.includes(video.id)?assigned.filter(id=>id!==video.id):[...assigned,video.id])}>{assigned.includes(video.id)?'Zuteilung aufheben':'Lernvideo zuteilen'}</button>
              <p>{videoStatus(video,records).watched}% angesehen · {videoStatus(video,records).passed?'Wissenscheck bestanden':'Wissenscheck offen'}</p>
            </div>}
          </div>
        </article>)}
      </div>}
    </section>
  );
}
