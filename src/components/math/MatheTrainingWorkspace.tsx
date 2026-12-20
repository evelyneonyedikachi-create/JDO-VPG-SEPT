import React, { useState, useMemo, useEffect } from 'react';
import { DayOfWeek } from '../../types/lernwoerter';
import { CompletedMathRecord, MathExercise, MathProgressState } from '../../types/math';
import { generateDailyMathPlan } from '../../services/mathExerciseEngine';
import { DAY_LABELS } from './mathDayLabels';
import {
  calculateDailyMathSummary,
  recordCompletedMathTask,
} from '../../services/mathProgressService';
import { MathExerciseDispatcher } from './MathExerciseDispatcher';
import { playChime } from '../../utils/soundEffects';
import {
  CheckCircle2,
  Trophy,
  Flame,
  ArrowRight,
  ArrowLeft,
  Sparkles,
  HelpCircle,
  ShieldCheck,
  RotateCcw,
  Star,
  ChevronRight,
  ChevronLeft,
  Calendar,
  Layers,
  Sparkle,
} from 'lucide-react';
import confetti from 'canvas-confetti';

interface MatheTrainingWorkspaceProps {
  currentDay: DayOfWeek;
  onSelectDay: (day: DayOfWeek) => void;
  mathProgress: MathProgressState;
  mathCompletedTaskIds: string[];
  mathCompletedRecords: CompletedMathRecord[];
  onRecordCompletedMathTask: (params: {
    taskId: string;
    weekId?: number;
    day: DayOfWeek;
    skillType: string;
    skillName?: string;
    completedAt?: number;
    isCorrect?: boolean;
    pointsEarned?: number;
    inputMethod?: 'keyboard' | 'handwriting';
    wasCorrectFirstTry?: boolean;
    handwrittenStrokes?: any[];
    scratchpadStrokes?: any[];
    exercise?: MathExercise;
  }) => void;
  onUpdateMathProgress?: (newState: MathProgressState) => void;
}



export const MatheTrainingWorkspace: React.FC<MatheTrainingWorkspaceProps> = ({
  currentDay,
  onSelectDay,
  mathProgress,
  mathCompletedTaskIds,
  mathCompletedRecords,
  onRecordCompletedMathTask,
  onUpdateMathProgress,
}) => {
  const [activeWeekNumber, setActiveWeekNumber] = useState<number>(
    mathProgress.currentWeekNumber || 1
  );
  const [selectedTaskIndex, setSelectedTaskIndex] = useState(0);
  useEffect(() => {
    setActiveWeekNumber(mathProgress.currentWeekNumber || 1);
    setSelectedTaskIndex(0);
  }, [mathProgress.currentWeekNumber]);

  const dailyPlan = useMemo(
    () =>
      generateDailyMathPlan({
        day: currentDay,
        weekNumber: activeWeekNumber,
        strugglingSkills: mathProgress.strugglingSkills,
        history: mathProgress.recentQuestionHistory,
      }),
    [currentDay, activeWeekNumber, mathProgress.strugglingSkills, mathProgress.recentQuestionHistory]
  );

  const dailySummary = useMemo(
    () =>
      calculateDailyMathSummary(
        currentDay,
        mathCompletedRecords,
        activeWeekNumber,
        mathCompletedTaskIds
      ),
    [currentDay, mathCompletedRecords, activeWeekNumber, mathCompletedTaskIds]
  );

  // Active task safely indexed
  const activeTask = dailyPlan.tasks[selectedTaskIndex] || dailyPlan.tasks[0];
  const isCurrentTaskCompleted =
    Boolean(activeTask && mathCompletedTaskIds.includes(activeTask.id));

  const handleTaskSolved = (isCorrect: boolean, solvedExercise?: MathExercise) => {
    if (!isCorrect) return;
    const targetExercise = solvedExercise || activeTask;
    if (!targetExercise) return;

    const alreadyDone = mathCompletedTaskIds.includes(targetExercise.id);

    onRecordCompletedMathTask({
      taskId: targetExercise.id,
      weekId: activeWeekNumber,
      day: targetExercise.day,
      skillType: targetExercise.type,
      skillName: targetExercise.skillName,
      completedAt: Date.now(),
      isCorrect: true,
      pointsEarned: targetExercise.points || 4,
      inputMethod: 'keyboard',
      wasCorrectFirstTry: true,
      exercise: targetExercise,
    });

    if (!alreadyDone) {
      confetti({
        particleCount: 45,
        spread: 60,
        origin: { y: 0.75 },
      });
    }

    // Auto-advance to next unsolved task if available
    const nextUnsolved = dailyPlan.tasks.findIndex(
      (t, idx) => idx > selectedTaskIndex && !mathCompletedTaskIds.includes(t.id) && t.id !== targetExercise.id
    );
    if (nextUnsolved !== -1) {
      setTimeout(() => {
        setSelectedTaskIndex(nextUnsolved);
      }, 1200);
    }
  };

  const handleSwitchWeek = (newWeek: number) => {
    if (newWeek < 1) return;
    playChime('click');
    setActiveWeekNumber(newWeek);
    setSelectedTaskIndex(0);
    onUpdateMathProgress?.({
      ...mathProgress,
      currentWeekNumber: newWeek,
    });
  };


  return (
    <div className="w-full max-w-5xl mx-auto space-y-6">
      {/* Header Bar */}
      <div className="bg-white rounded-3xl p-5 sm:p-7 border-2 border-slate-200 shadow-sm flex flex-col md:flex-row items-center justify-between gap-4">
        <div className="flex items-center gap-3.5 text-center sm:text-left">
          <div className="w-14 h-14 rounded-2xl bg-gradient-to-br from-indigo-500 to-purple-600 text-white flex items-center justify-center text-2xl shadow-md shrink-0">
            ➕
          </div>
          <div>
            <div className="flex items-center gap-2 flex-wrap justify-center sm:justify-start">
              <span className="text-xs font-black uppercase text-indigo-600 tracking-wider">
                Mathe-Training • 3. / 4. Klasse
              </span>
              <span className="text-[11px] font-bold text-slate-500 bg-slate-100 px-2 py-0.5 rounded-full">
                Zahlenraum bis 1000
              </span>
              {/* Week Switcher Badge */}
              <div className="flex items-center bg-indigo-50 border border-indigo-200 rounded-full px-2 py-0.5 text-[11px] font-black text-indigo-700">
                <button
                  type="button"
                  onClick={() => handleSwitchWeek(Math.max(1, activeWeekNumber - 1))}
                  disabled={activeWeekNumber <= 1}
                  className="hover:text-indigo-900 disabled:opacity-30 px-1"
                  title="Vorherige Woche"
                >
                  ◀
                </button>
                <span className="px-1.5">Woche {activeWeekNumber}</span>
                <button
                  type="button"
                  onClick={() => handleSwitchWeek(activeWeekNumber + 1)}
                  className="hover:text-indigo-900 px-1"
                  title="Nächste Woche"
                >
                  ▶
                </button>
              </div>
            </div>
            <h2 className="text-2xl sm:text-3xl font-black text-slate-900">
              {DAY_LABELS[currentDay].name} – {DAY_LABELS[currentDay].theme}
            </h2>
            <p className="text-xs sm:text-sm font-semibold text-slate-500">
              Dauer: ca. {dailyPlan.estimatedMinutes} Minuten • {dailyPlan.tasks.length} frische Aufgaben für heute
            </p>
          </div>
        </div>

        {/* Training stats */}
        <div className="flex items-center gap-2.5 flex-wrap justify-center">
          <div className="flex items-center gap-2 px-3.5 py-2 rounded-2xl bg-amber-50 border border-amber-200 text-amber-950 text-sm font-black shadow-2xs">
            <Trophy className="w-4 h-4 text-amber-600" />
            <span>{mathProgress.pointsToday} Pkt</span>
          </div>

          <div
            className={`flex items-center gap-2 px-3.5 py-2 rounded-2xl border text-sm font-black shadow-2xs transition-all ${
              dailySummary.isCompleted
                ? 'bg-emerald-100 border-emerald-300 text-emerald-950 font-black scale-102 ring-2 ring-emerald-300/60'
                : 'bg-emerald-50 border-emerald-200 text-emerald-950'
            }`}
          >
            <CheckCircle2 className={`w-4 h-4 ${dailySummary.isCompleted ? 'text-emerald-700' : 'text-emerald-600'}`} />
            <span>
              {dailySummary.isCompleted
                ? `🎉 ${dailySummary.completedRequired} / ${dailySummary.totalRequired} geschafft`
                : `${dailySummary.completedRequired} / ${dailySummary.totalRequired} geschafft`}
            </span>
          </div>

        </div>
      </div>

      {/* Day Selector Strip */}
      <div className="flex items-center gap-1.5 overflow-x-auto pb-1">
        {(Object.keys(DAY_LABELS) as DayOfWeek[]).map((day) => {
          const isSelected = currentDay === day;
          const sum = calculateDailyMathSummary(
            day,
            mathCompletedRecords,
            activeWeekNumber,
            mathCompletedTaskIds
          );

          return (
            <button
              key={day}
              type="button"
              onClick={() => {
                playChime('click');
                onSelectDay(day);
                setSelectedTaskIndex(0);
              }}
              className={`flex-1 min-w-[120px] p-3 rounded-2xl border-2 transition-all text-left flex flex-col justify-between ${
                isSelected
                  ? 'bg-indigo-600 border-indigo-700 text-white shadow-md'
                  : 'bg-white hover:bg-slate-50 border-slate-200 text-slate-800'
              }`}
            >
              <div className="flex items-center justify-between">
                <span className="text-xs font-black uppercase tracking-wider">
                  {DAY_LABELS[day].short}
                </span>
                {sum.isCompleted ? (
                  <span
                    className={`inline-flex items-center gap-1 text-[11px] font-black px-1.5 py-0.5 rounded-md ${
                      isSelected
                        ? 'bg-white/25 text-white'
                        : 'bg-emerald-100 text-emerald-800 border border-emerald-300'
                    }`}
                  >
                    <CheckCircle2
                      className={`w-3.5 h-3.5 ${isSelected ? 'text-emerald-200' : 'text-emerald-600'}`}
                    />
                    <span>Geschafft</span>
                  </span>
                ) : (
                  <span
                    className={`text-[11px] font-black ${
                      isSelected ? 'text-indigo-200' : 'text-slate-400'
                    }`}
                  >
                    {sum.completedRequired}/{sum.totalRequired}
                  </span>
                )}
              </div>
              <div className="text-[11px] font-bold truncate mt-1 opacity-90">
                {DAY_LABELS[day].name}
              </div>
            </button>
          );
        })}
      </div>

      {/* Task Navigator (Task 1, 2, 3) */}
      <div className="bg-slate-50 rounded-2xl p-2.5 border border-slate-200 flex items-center justify-between gap-2">
        <div className="flex items-center gap-2 overflow-x-auto">
          {dailyPlan.tasks.map((task, idx) => {
            const isSelected = selectedTaskIndex === idx;
            const isCompleted = mathCompletedTaskIds.includes(task.id);

            return (
              <button
                key={task.id}
                type="button"
                onClick={() => {
                  playChime('click');
                  setSelectedTaskIndex(idx);
                }}
                className={`px-4 py-2 rounded-xl text-xs font-black transition-all flex items-center gap-2 shrink-0 border ${
                  isSelected
                    ? 'bg-indigo-600 text-white border-indigo-700 shadow-sm'
                    : isCompleted
                    ? 'bg-emerald-50 text-emerald-800 border-emerald-200 hover:bg-emerald-100'
                    : 'bg-white text-slate-700 border-slate-200 hover:bg-slate-100'
                }`}
              >
                {isCompleted ? (
                  <CheckCircle2 className="w-3.5 h-3.5 text-emerald-500" />
                ) : (
                  <span className="w-3.5 h-3.5 rounded-full border-2 border-current inline-block" />
                )}
                <span>
                  Aufgabe {idx + 1}: {task.skillName}
                </span>
                <span className="text-[10px] opacity-75 font-mono">+{task.points}P</span>
              </button>
            );
          })}
        </div>

        <div className="flex items-center gap-1 shrink-0">
          <button
            type="button"
            disabled={selectedTaskIndex === 0}
            onClick={() => setSelectedTaskIndex((i) => Math.max(0, i - 1))}
            className="p-2 rounded-xl bg-white border border-slate-200 text-slate-600 hover:bg-slate-100 disabled:opacity-30 transition-all"
            title="Vorherige Aufgabe"
          >
            <ArrowLeft className="w-4 h-4" />
          </button>
          <button
            type="button"
            disabled={selectedTaskIndex >= dailyPlan.tasks.length - 1}
            onClick={() => setSelectedTaskIndex((i) => Math.min(dailyPlan.tasks.length - 1, i + 1))}
            className="p-2 rounded-xl bg-white border border-slate-200 text-slate-600 hover:bg-slate-100 disabled:opacity-30 transition-all"
            title="Nächste Aufgabe"
          >
            <ArrowRight className="w-4 h-4" />
          </button>
        </div>
      </div>

      {/* Interactive Exercise Dispatcher Area */}
      {activeTask && (
        <div className="bg-white rounded-3xl p-6 sm:p-8 border-2 border-slate-200 shadow-sm relative">
          {/* Task Header Bar for JD (Clean, child-friendly: no debug signatures or IDs) */}
          <div className="flex items-center justify-between mb-4 border-b border-slate-100 pb-3">
            <div className="flex items-center gap-2">
              <span className="text-xs font-black uppercase text-indigo-700 bg-indigo-50 px-2.5 py-1 rounded-lg border border-indigo-100">
                Woche {activeWeekNumber} • {DAY_LABELS[currentDay].name} • Aufgabe {selectedTaskIndex + 1}
              </span>
            </div>
            {isCurrentTaskCompleted && (
              <div className="flex items-center gap-1.5 text-xs font-black text-emerald-700 bg-emerald-50 px-3 py-1 rounded-full border border-emerald-200">
                <CheckCircle2 className="w-4 h-4 text-emerald-600" />
                <span>Bereits gelöst (+{activeTask.points} Pkt)</span>
              </div>
            )}
          </div>

          <MathExerciseDispatcher
            key={activeTask.id}
            exercise={activeTask}
            onSolve={handleTaskSolved}
            onComplete={handleTaskSolved}
          />
        </div>
      )}

    </div>
  );
};

