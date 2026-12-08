import React from 'react';
import { DayOfWeek, LernwortItem, PausedSessionState } from '../types/lernwoerter';
import { ArrowRight, BookOpen, Calculator, CalendarDays, Trophy, CheckCircle2, ChevronDown, Rocket, Star, Flame, Gift, ChartNoAxesColumnIncreasing, Printer, Crown } from 'lucide-react';
import { getNextRewardMilestone, formatPoints } from '../data/rewardLadder';
import { DayProgressSummary, NextRecommendedTask, WeeklyOverviewStats } from '../types/progress';
import { MathProgressState } from '../types/math';
import { DayMathSummary } from '../services/mathProgressService';

import profileAvatar from '../assets/images/avatar_ben_1787571021073.jpg';

interface HeuteScreenProps {
  learnerName?: string;
  currentDay: DayOfWeek;
  words: LernwortItem[];
  starsCount: number;
  streakDays: number;
  pointsToday: number;
  pointsWeek: number;
  cumulativePoints?: number;
  pausedSession?: PausedSessionState | null;
  onResumePaused?: () => void;
  skippedCount?: number;
  weakWords?: string[];
  daysProgress?: Record<DayOfWeek, DayProgressSummary>;
  weeklyOverview?: WeeklyOverviewStats;
  nextTask?: NextRecommendedTask;
  mathSummary?: DayMathSummary;
  mathProgress?: MathProgressState;
  onSelectDay: (day: DayOfWeek) => void;
  onStartToday: () => void;
  onStartMathToday?: () => void;
  onGoToWords: () => void;
  onGoToBildgeschichte: () => void;
  onOpenWorksheet: () => void;
  onOpenRewards: () => void;
  onOpenMiniExam: () => void;
  onOpenTaskDirectly?: (day: DayOfWeek, taskId: string) => void;
}

export const HeuteScreen: React.FC<HeuteScreenProps> = ({
 currentDay,learnerName='Lernprofi',pointsWeek,cumulativePoints=0,daysProgress,weeklyOverview,nextTask,mathSummary,streakDays,starsCount,pointsToday,onOpenWorksheet,
 onSelectDay,onStartToday,onStartMathToday,onOpenRewards,onOpenMiniExam,onOpenTaskDirectly,onResumePaused,pausedSession
}) => {
 const [expanded,setExpanded]=React.useState<DayOfWeek|null>(null);
 const days:DayOfWeek[]=['monday','tuesday','wednesday','thursday','friday','saturday'];
 const names=['Montag','Dienstag','Mittwoch','Donnerstag','Freitag','Samstag'];
 const dayName=(d:DayOfWeek)=>names[days.indexOf(d)]||'Heute';
 const selected=daysProgress?.[currentDay];
 const germanDone=selected?.completedRequired??0,germanTotal=selected?.totalRequired??5;
 const mathDone=mathSummary?.completedRequired??0,mathTotal=mathSummary?.totalRequired??(currentDay==='saturday'?5:3);
 const total=weeklyOverview?.totalRequiredWeekly??30,done=weeklyOverview?.totalCompletedWeekly??0;
 const {nextMilestone,pointsToNext,progressPercent}=getNextRewardMilestone(cumulativePoints);
 const startRecommended=()=>{if(pausedSession&&onResumePaused){onResumePaused();return;}if(nextTask){onSelectDay(nextTask.day);if(nextTask.exerciseId&&onOpenTaskDirectly){onOpenTaskDirectly(nextTask.day,nextTask.exerciseId);return;}}onStartToday();};
 const bar=(n:number,d:number)=> <div className="h-2 rounded-full bg-slate-100 overflow-hidden" role="progressbar" aria-valuenow={n} aria-valuemax={d}><div className="h-full bg-teal-600 rounded-full" style={{width:Math.min(100,100*n/Math.max(1,d))+'%'}}/></div>;
 const weekPercent=Math.min(100,Math.max(0,100*done/Math.max(1,total)));
 const todayRemaining=Math.max(0,germanTotal-germanDone)+Math.max(0,mathTotal-mathDone);
 const dayTopics:Record<DayOfWeek,string>={monday:'Wörter entdecken',tuesday:'Wortformen & Grammatik',wednesday:'Sätze bauen',thursday:'Eigene Sätze schreiben',friday:'Bildgeschichten',saturday:'Wochen-Challenge'};
 return <div className="w-full max-w-7xl mx-auto space-y-5 sm:space-y-6">
 <section className="relative overflow-hidden rounded-[30px] bg-gradient-to-br from-purple-700 via-indigo-600 to-sky-500 shadow-lg text-white p-6 sm:p-9 lg:p-12">
 <div aria-hidden="true" className="absolute -bottom-28 right-0 w-96 h-64 bg-white/15 rounded-[50%] blur-2xl pointer-events-none"/>
 <div aria-hidden="true" className="absolute top-12 right-[36%] text-yellow-300 hidden lg:block"><Star size={35} fill="currentColor"/></div>
 <div aria-hidden="true" className="absolute bottom-8 right-[31%] hidden lg:flex text-white/90 rotate-[-12deg]"><Rocket size={96} strokeWidth={1.3}/></div>
 <div className="relative grid md:grid-cols-[minmax(0,1.8fr)_minmax(0,1fr)] items-center gap-8">
 <div className="space-y-5"><p className="inline-flex items-center gap-2 rounded-full bg-white/15 border border-white/30 px-4 py-2 text-sm sm:text-base font-bold">👋 Hallo {learnerName}! Schön, dass du wieder da bist!</p>
 <h2 className="text-4xl sm:text-5xl lg:text-6xl font-black tracking-tight leading-[1.08]">Bereit für neue<br className="hidden sm:block"/> Lern-Abenteuer?</h2>
 <p className="text-base sm:text-lg font-semibold text-indigo-50 max-w-xl">Übe heute in Deutsch und Mathe, sammle Punkte und komm deinem nächsten Ziel näher!</p>
 <div className="flex flex-wrap gap-2"><span className="inline-flex items-center gap-2 bg-yellow-300 text-slate-950 px-3 py-2 rounded-xl font-black"><Trophy size={20}/>{formatPoints(cumulativePoints)} Punkte</span><span className="inline-flex items-center gap-2 bg-white/15 border border-white/30 px-3 py-2 rounded-xl font-bold"><Flame size={20} className="text-orange-300"/>{streakDays} Tage Lernserie</span><span className="inline-flex items-center gap-2 bg-white/15 border border-white/30 px-3 py-2 rounded-xl font-bold"><Star size={20} className="text-yellow-300" fill="currentColor"/>{starsCount} Sterne</span></div>
 <div className="flex flex-wrap gap-3 items-center"><button onClick={startRecommended} className="bg-gradient-to-b from-yellow-300 to-amber-400 hover:from-yellow-200 hover:to-amber-300 text-slate-950 font-black text-lg sm:text-xl rounded-2xl px-6 py-3.5 shadow-lg flex gap-3 items-center"><Rocket size={23}/>{pausedSession?'Jetzt fortsetzen':'Jetzt weiterlernen'}<ArrowRight size={23}/></button><button onClick={onOpenWorksheet} className="flex gap-2 items-center text-sm font-bold rounded-xl px-3 py-2 bg-white/10 hover:bg-white/20"><Printer size={17}/>Arbeitsblatt</button></div>
 <p className="text-sm text-indigo-100"><span className="font-bold">Nächster Schritt:</span> {pausedSession?'Pausierte Übung fortsetzen':nextTask?.title||dayTopics[currentDay]}</p>
 </div>
 <div className="relative mx-auto w-full max-w-[270px] md:max-w-[300px]"><div className="absolute -top-5 -right-3 z-10 text-yellow-300 rotate-12 drop-shadow-lg" aria-hidden="true"><Crown size={52} fill="currentColor" stroke="white" strokeWidth={1.2}/></div><div className="bg-white rounded-[28px] p-2 pb-4 shadow-xl rotate-[-2deg]"><img src={profileAvatar} alt="Gewählter Lernavatar" className="w-full aspect-[5/4] object-cover object-top rounded-[21px]"/><div className="text-center text-slate-900 pt-3"><h3 className="text-2xl font-black">{learnerName}</h3><p className="text-indigo-700 text-sm font-semibold">Lernprofil · Avatar</p></div></div></div>
 </div></section>
 <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
 <section className="rounded-[26px] border border-indigo-100 bg-white p-5 space-y-4 shadow-sm"><header className="flex gap-3 items-center"><span className="rounded-2xl p-3 bg-violet-100 text-violet-700"><CalendarDays size={25}/></span><div><h3 className="text-xl font-black">Heute auf dem Plan</h3><p className="text-sm text-slate-600">{dayName(currentDay)} · Deine Aufgaben</p></div></header>
 {[{title:'Deutsch',desc:dayTopics[currentDay],count:germanDone,max:germanTotal,Icon:BookOpen,action:onStartToday},{title:'Mathe',desc:mathSummary?.tasks.map(t=>t.title).slice(0,2).join(' · ')||'Rechnen und Denken',count:mathDone,max:mathTotal,Icon:Calculator,action:onStartMathToday}].map(({title,desc,count,max,Icon,action})=><button key={title} onClick={action} className="w-full text-left rounded-2xl border border-slate-200 bg-slate-50 hover:bg-violet-50 p-3 space-y-2"><div className="flex items-center gap-3"><Icon className="text-violet-600 shrink-0" size={23}/><div className="min-w-0 flex-1"><div className="font-black">{title}</div><div className="text-xs text-slate-600 truncate">{desc}</div></div><span className="text-xs font-bold">{count}/{max}</span><ArrowRight size={16} className="text-violet-700 shrink-0"/></div>{bar(count,max)}</button>)}
 <div className="rounded-xl bg-violet-50 text-violet-800 text-sm font-bold px-3 py-2">{todayRemaining===0?'Alles geschafft!':todayRemaining+' Aufgaben noch offen'}</div><button onClick={onOpenMiniExam} className="text-sm text-indigo-700 font-semibold hover:underline">Wissenstest öffnen →</button></section>
 <section className="rounded-[26px] bg-gradient-to-b from-white to-sky-50 border border-sky-100 p-5 space-y-4 shadow-sm"><header className="flex gap-3 items-center"><span className="rounded-2xl p-3 bg-sky-100 text-sky-700"><ChartNoAxesColumnIncreasing size={25}/></span><div><h3 className="text-xl font-black">Dein Wochenfortschritt</h3><p className="text-sm text-slate-600">Deutsch · Wochenplan</p></div></header>
 <div className="flex justify-center"><div className="relative w-36 h-36 rounded-full flex items-center justify-center" style={{background:'conic-gradient(#22c55e '+weekPercent+'%, #dbeafe 0)'}}><div className="w-[116px] h-[116px] bg-white rounded-full flex flex-col items-center justify-center"><CheckCircle2 size={22} className="text-green-600"/><strong className="text-2xl">{done} / {total}</strong><span className="text-xs text-slate-600">Aufgaben erledigt</span></div></div></div>
 <div className="grid grid-cols-3 gap-2">{days.map((day,i)=>{const s=daysProgress?.[day];return <button key={day} aria-expanded={expanded===day} onClick={()=>{onSelectDay(day);setExpanded(v=>v===day?null:day)}} className={'rounded-xl border p-2 text-sm font-bold '+(day===currentDay?'bg-sky-100 border-sky-500':'bg-white border-sky-100')}>{names[i].slice(0,2)} <span className="block text-xs font-medium text-slate-600">{s?.completedRequired??0}/{s?.totalRequired??5}</span></button>})}</div>
 {expanded&&daysProgress?.[expanded]&&<div className="space-y-2 border-t border-sky-100 pt-2"><h4 className="font-bold">{dayName(expanded)} · Aufgaben</h4>{daysProgress[expanded].tasks.map(t=><button key={t.id} onClick={()=>{if(onOpenTaskDirectly)onOpenTaskDirectly(expanded,t.id);else onStartToday();}} className="w-full rounded-lg bg-white p-2 text-left text-sm flex justify-between gap-2"><span>{t.title}</span><span className="text-teal-700 font-bold">{t.status==='completed'?'✓':'→'}</span></button>)}</div>}
 </section>
 <section className="rounded-[26px] border border-amber-100 bg-gradient-to-b from-white to-amber-50 p-5 space-y-4 shadow-sm"><header className="flex gap-3 items-center"><span className="rounded-2xl p-3 bg-amber-100 text-amber-700"><Gift size={25}/></span><div><h3 className="text-xl font-black">Deine Belohnungen</h3><p className="text-sm text-slate-600">Sammle Punkte für dein nächstes Ziel.</p></div></header>
 <div className="flex items-center justify-between gap-2 py-4"><div><p className="text-sm font-bold text-amber-800">Gesamtpunkte</p><p className="text-4xl font-black">{formatPoints(cumulativePoints)}</p><p className="text-sm text-slate-600">{pointsToday} heute · {pointsWeek}/100 diese Woche</p></div><span aria-hidden="true" className="text-6xl drop-shadow-md">🎁</span></div>
 <div className="h-3 rounded-full bg-amber-100 overflow-hidden"><div className="h-full rounded-full bg-gradient-to-r from-violet-600 to-purple-500" style={{width:Math.max(0,Math.min(100,progressPercent))+'%'}}/></div><p className="text-sm text-slate-700 font-semibold">{pointsToNext?'Noch '+formatPoints(pointsToNext)+' Punkte bis '+nextMilestone.reward:'Belohnung erreicht: '+nextMilestone.reward}</p><button onClick={onOpenRewards} className="w-full bg-white border border-amber-200 rounded-xl px-3 py-2 text-sm font-bold flex items-center justify-between">Belohnungen ansehen <ArrowRight size={17}/></button>
 </section></div></div>;
};
