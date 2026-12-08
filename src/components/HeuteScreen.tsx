import React from 'react';
import { DayOfWeek, LernwortItem, PausedSessionState } from '../types/lernwoerter';
import { ArrowRight, BookOpen, Calculator, CalendarDays, Trophy, CheckCircle2, ChevronDown } from 'lucide-react';
import { getNextRewardMilestone, formatPoints } from '../data/rewardLadder';
import { DayProgressSummary, NextRecommendedTask, WeeklyOverviewStats } from '../types/progress';
import { MathProgressState } from '../types/math';
import { DayMathSummary } from '../services/mathProgressService';

interface HeuteScreenProps {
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
 currentDay,pointsWeek,cumulativePoints=0,daysProgress,weeklyOverview,nextTask,mathSummary,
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
 return <div className="w-full max-w-5xl mx-auto space-y-5">
 <header className="flex items-end justify-between gap-4 flex-wrap"><div><p className="text-sm font-semibold text-teal-700">Dein Lernplan</p><h2 className="text-3xl sm:text-4xl font-black tracking-tight text-slate-900">Bereit zum Lernen?</h2><p className="text-slate-600 mt-1">{dayName(currentDay)} · Wähle eine Aufgabe und mach Schritt für Schritt weiter.</p></div><button onClick={onOpenMiniExam} className="text-sm font-semibold text-indigo-700 hover:underline">Wissenstest öffnen <span aria-hidden="true">→</span></button></header>
 <section className="rounded-2xl bg-slate-900 text-white p-5 sm:p-6 flex flex-col sm:flex-row sm:items-center justify-between gap-4"><div><p className="text-sm text-teal-300 font-semibold">Dein nächster Schritt</p><h3 className="text-xl sm:text-2xl font-bold mt-1">{pausedSession?'Pausierte Übung fortsetzen':nextTask?.title||'Deutsch üben'}</h3><p className="text-sm text-slate-300 mt-1">{pausedSession?'Deine bisherigen Eingaben sind gespeichert.':nextTask?.prompt||'Starte deine nächste Übung.'}</p></div><button onClick={startRecommended} className="rounded-xl bg-white text-slate-900 px-5 py-3 font-bold flex items-center justify-center gap-2 shrink-0">{pausedSession?'Fortsetzen':'Weiterlernen'}<ArrowRight size={18}/></button></section>
 <section aria-label="Fächer" className="grid sm:grid-cols-2 gap-4">
 {[{title:'Deutsch',desc:'Wortschatz, Grammatik und Satzbau',count:germanDone,max:germanTotal,Icon:BookOpen,action:onStartToday},{title:'Mathematik',desc:'Rechnen und mathematisches Denken',count:mathDone,max:mathTotal,Icon:Calculator,action:onStartMathToday}].map(({title,desc,count,max,Icon,action})=><button key={title} onClick={action} className="text-left rounded-2xl border border-slate-200 bg-white p-5 hover:border-teal-500 transition-colors space-y-3"><div className="flex items-center justify-between"><div className="flex items-center gap-3"><span className="bg-teal-50 text-teal-700 rounded-xl p-3"><Icon size={22}/></span><div><h3 className="text-xl font-bold">{title}</h3><p className="text-sm text-slate-500">{desc}</p></div></div><ArrowRight size={18} className="text-slate-400 shrink-0"/></div><div className="flex justify-between text-sm font-medium"><span>{count===max?'Geschafft!':'Tagesaufgaben'}</span><span>{count} / {max}</span></div>{bar(count,max)}</button>)}
 </section>
 <section className="rounded-2xl border border-slate-200 bg-white p-5 sm:p-6 space-y-4"><div className="flex items-center justify-between gap-3"><h3 className="text-xl font-bold flex gap-2 items-center"><CalendarDays size={21} className="text-teal-700"/>Wochenplan</h3><span className="text-sm font-semibold text-slate-600">{done} / {total} Deutsch-Aufgaben</span></div>{bar(done,total)}<div className="grid grid-cols-3 sm:grid-cols-6 gap-2">{days.map((day,i)=>{const s=daysProgress?.[day];const active=day===currentDay;return <button key={day} aria-expanded={expanded===day} onClick={()=>{onSelectDay(day);setExpanded(v=>v===day?null:day)}} className={'rounded-xl border p-3 text-left transition-colors '+(active?'border-teal-600 bg-teal-50':'border-slate-200 hover:bg-slate-50')}><span className="block text-sm font-bold">{names[i]}</span><span className="flex items-center justify-between mt-1 text-sm text-slate-600">{s?.completedRequired??0}/{s?.totalRequired??5}{s?.isCompleted?<CheckCircle2 size={15} className="text-teal-700"/>:<ChevronDown size={15}/>}</span></button>})}</div>
 {expanded&&daysProgress?.[expanded]&&<div className="border-t border-slate-100 pt-3 space-y-2"><h4 className="font-bold">{dayName(expanded)} · Aufgaben</h4>{daysProgress[expanded].tasks.map(t=><button key={t.id} onClick={()=>{if(onOpenTaskDirectly)onOpenTaskDirectly(expanded,t.id);else onStartToday();}} className="w-full text-left flex justify-between items-center gap-3 p-3 rounded-lg bg-slate-50 hover:bg-teal-50"><span>{t.title}</span><span className="text-sm font-semibold text-teal-700">{t.status==='completed'?'Erledigt':'Öffnen →'}</span></button>)}</div>}
 </section>
 <button onClick={onOpenRewards} className="w-full rounded-2xl border border-slate-200 bg-white p-5 sm:p-6 text-left hover:border-amber-400 transition-colors"><div className="flex items-center justify-between gap-3"><h3 className="text-xl font-bold flex items-center gap-2"><Trophy size={21} className="text-amber-600"/>Dein Fortschritt</h3><ArrowRight size={18} className="text-slate-400"/></div><div className="grid sm:grid-cols-2 gap-5 mt-4"><div><div className="flex justify-between text-sm font-semibold mb-2"><span>Wochenpunkte</span><span>{pointsWeek} / 100</span></div>{bar(pointsWeek,100)}</div><div><div className="flex justify-between text-sm font-semibold mb-2"><span>Gesamtpunkte</span><span>{formatPoints(cumulativePoints)}</span></div><div className="h-2 rounded-full bg-slate-100 overflow-hidden"><div className="h-full rounded-full bg-amber-500" style={{width:Math.max(0,Math.min(100,progressPercent))+'%'}}/></div><p className="text-xs text-slate-500 mt-2">{pointsToNext? 'Noch '+formatPoints(pointsToNext)+' Punkte bis '+nextMilestone.reward:'Belohnung erreicht: '+nextMilestone.reward}</p></div></div></button>
 </div>;
};
