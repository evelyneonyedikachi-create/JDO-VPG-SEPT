import React, { useMemo, useState } from 'react';
import { Calendar, Sparkles } from 'lucide-react';
import type { DayOfWeek } from '../../types/lernwoerter';
import type { MathProgressState } from '../../types/math';
import { generateWeeklyMathTasks, validateMathWeeklyPlan, getTotalUniqueSafeMathCombinations, getMathExerciseSignature } from '../../services/mathExerciseEngine';
import { runMathStateIsolationQA } from '../../services/deterministicMathEngine';
import { DAY_LABELS } from './mathDayLabels';

// Adult-only inspection. Previewing a week never changes learning records.
export function MathQAInspection({ mathProgress, onSelectWeek, onClose }: {
  mathProgress: MathProgressState; onSelectWeek: (week: number) => void; onClose: () => void;
}) {
  const [inspectedQAWeek, setInspectedQAWeek] = useState(mathProgress.currentWeekNumber || 1);
  const inspectedWeekTasks = useMemo(
    () =>
      generateWeeklyMathTasks({
        weekNumber: inspectedQAWeek,
        strugglingSkills: mathProgress.strugglingSkills,
        history: mathProgress.recentQuestionHistory,
      }),
    [inspectedQAWeek, mathProgress.strugglingSkills, mathProgress.recentQuestionHistory]
  );

  const qaReport = useMemo(
    () =>
      validateMathWeeklyPlan({
        weekNumber: inspectedQAWeek,
        history: mathProgress.recentQuestionHistory,
      }),
    [inspectedQAWeek, mathProgress.recentQuestionHistory]
  );

  const stateIsolationQA = useMemo(() => runMathStateIsolationQA(), []);
  const totalPoolCombinations = useMemo(() => getTotalUniqueSafeMathCombinations(), []);

  return (
        <div className="fixed inset-0 z-[70] bg-slate-900/60 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-white rounded-3xl p-6 sm:p-8 max-w-3xl w-full border-2 border-slate-200 shadow-2xl space-y-5 max-h-[90vh] overflow-y-auto overflow-x-hidden">
            <div className="flex items-center justify-between border-b border-slate-200 pb-4">
              <div className="flex items-center gap-3">
                <div className="w-10 h-10 rounded-xl bg-indigo-100 text-indigo-700 flex items-center justify-center font-black text-xl">
                  🛡️
                </div>
                <div>
                  <h3 className="text-xl font-black text-slate-900">
                    QA-Inspektion: Mathe Testwoche & Anti-Repetition
                  </h3>
                  <p className="text-xs font-semibold text-slate-500">
                    Prüfung der deterministischen Varianz, Aufgaben-Signaturen & 100% Zustandstrennung
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => onClose()}
                className="text-slate-400 hover:text-slate-600 text-2xl font-bold p-1"
              >
                ✕
              </button>
            </div>

            {/* Week Switcher for QA preview */}
            <div className="flex flex-col sm:flex-row gap-3 items-center justify-between bg-slate-100 p-3 rounded-2xl border border-slate-200">
              <div className="flex items-center gap-2">
                <Calendar className="w-4 h-4 text-indigo-600" />
                <span className="text-xs font-black text-slate-800 uppercase">
                  Woche auswählen ({inspectedQAWeek}):
                </span>
              </div>
              <div className="flex items-center gap-1.5 flex-wrap">
                {[1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12].map((w) => (
                  <button
                    key={w}
                    type="button"
                    onClick={() => setInspectedQAWeek(w)}
                    className={`px-2.5 py-1 rounded-lg text-xs font-black transition-all ${
                      inspectedQAWeek === w
                        ? 'bg-indigo-600 text-white shadow-xs'
                        : 'bg-white text-slate-700 hover:bg-slate-200 border border-slate-200'
                    }`}
                  >
                    W{w}
                  </button>
                ))}
              </div>
            </div>

            {/* QA Checklist */}
            <div className="p-4 rounded-2xl bg-indigo-50/60 border border-indigo-200 space-y-2 text-xs sm:text-sm font-semibold text-indigo-950">
              <div className="font-black text-sm uppercase text-indigo-900 flex items-center justify-between">
                <span>Wochenplan Woche {inspectedQAWeek}: {qaReport.isValid ? '✅ BESTANDEN' : '❌ FEHLER'}</span>
                <span className="text-xs bg-indigo-600 text-white px-2 py-0.5 rounded-full font-black">
                  {qaReport.weeksOfVarietyGuaranteed}+ Wochen ohne Dubletten
                </span>
              </div>
              {qaReport.reportLines.map((line, idx) => (
                <div key={idx} className="flex items-center gap-1.5">
                  <span>•</span>
                  <span>{line}</span>
                </div>
              ))}
            </div>

            {/* Variety & Anti-Repetition Guarantee Banner */}
            <div className="p-4 rounded-2xl bg-purple-50/80 border border-purple-200 space-y-2 text-xs text-purple-950">
              <div className="font-black text-sm uppercase text-purple-900 flex items-center justify-between">
                <span className="flex items-center gap-1.5">
                  <Sparkles className="w-4 h-4 text-purple-600" />
                  Anti-Repetitions-Architektur & Pool-Statistik
                </span>
                <span className="text-xs font-mono font-bold text-purple-700">
                  {totalPoolCombinations} sichere Kombinationen
                </span>
              </div>
              <p className="text-purple-800 leading-relaxed">
                Jede Woche generiert neue Operanden und Aufgabeninstanzen aus denselben didaktischen Templates.
                Stabile Signaturen (z. B. <code>multiplication:7x8</code>, <code>subtraction:860-40</code>)
                verhindern Wiederholungen über 8–12+ Wochen hinweg. Bei Fehlern greift die adaptive Remediierung
                mit abgewandelten Zahlen (z. B. 6×8, 8×7 vor erneuter Vorlage).
              </p>
              <div className="grid grid-cols-2 sm:grid-cols-3 gap-2 pt-1 font-mono text-[11px]">
                <div className="bg-white p-2 rounded-lg border border-purple-100">
                  <span className="text-slate-500 block">Multiplikation (1x1):</span>
                  <strong className="text-purple-900">36 Fakten (Di/Mi/Fr)</strong>
                </div>
                <div className="bg-white p-2 rounded-lg border border-purple-100">
                  <span className="text-slate-500 block">Division (Exakt):</span>
                  <strong className="text-purple-900">36 Fakten (Di/Do/Sa)</strong>
                </div>
                <div className="bg-white p-2 rounded-lg border border-purple-100">
                  <span className="text-slate-500 block">Zahlenmauer:</span>
                  <strong className="text-purple-900">24 Pyramiden (Di/Fr)</strong>
                </div>
              </div>
            </div>

            {/* QA State Isolation & Hard Correctness Assertions */}
            <div className="p-4 rounded-2xl bg-emerald-50/80 border border-emerald-200 space-y-2 text-xs sm:text-sm font-semibold text-emerald-950">
              <div className="font-black text-sm uppercase text-emerald-900 flex items-center justify-between">
                <span>Task State Isolation & Hard Tests:</span>
                <span className="text-xs bg-emerald-600 text-white px-2 py-0.5 rounded-full font-black">
                  {stateIsolationQA.allPassed ? '✅ 100% ISOLIERT' : '❌ LEAK ERKANNT'}
                </span>
              </div>
              <div className="space-y-1.5 pt-1">
                {stateIsolationQA.results.map((r, idx) => (
                  <div key={idx} className="flex items-start gap-1.5 text-xs bg-white/70 p-1.5 rounded-lg border border-emerald-100">
                    <span className="shrink-0">{r.passed ? '✅' : '❌'}</span>
                    <span>
                      <strong className="text-emerald-950">{r.testName}:</strong>{' '}
                      <span className="text-emerald-800">{r.message}</span>
                    </span>
                  </div>
                ))}
              </div>
            </div>

            {/* List of Tasks for Inspected Week */}
            <div className="space-y-4 max-h-[300px] overflow-y-auto pr-2">
              <div className="text-xs font-bold text-slate-500 uppercase">
                Aufgaben-Übersicht für Woche {inspectedQAWeek} (Mo–Sa: {Object.values(inspectedWeekTasks).reduce((sum, tasks) => sum + tasks.length, 0)} Aufgaben):
              </div>
              {(Object.keys(inspectedWeekTasks) as DayOfWeek[]).map((d) => (
                <div key={d} className="p-3 bg-slate-50 rounded-2xl border border-slate-200 space-y-1.5">
                  <div className="text-xs font-black text-slate-800 uppercase flex items-center justify-between">
                    <span>{DAY_LABELS[d].name}</span>
                    <span className="text-slate-400 font-normal">{DAY_LABELS[d].theme}</span>
                  </div>
                  <div className="space-y-1">
                    {inspectedWeekTasks[d].map((t, idx) => (
                      <div
                        key={t.id}
                        className="text-xs font-bold text-slate-700 bg-white p-2 rounded-xl border border-slate-200 flex items-center justify-between gap-2"
                      >
                        <span className="truncate">
                          {idx + 1}. {t.title}: <em>{t.subtitle}</em>
                        </span>
                        <div className="flex items-center gap-1.5 shrink-0">
                          <span className="text-[10px] font-mono text-purple-700 bg-purple-50 px-2 py-0.5 rounded border border-purple-100">
                            {t.signature || getMathExerciseSignature(t)}
                          </span>
                          <span className="text-[10px] font-mono text-indigo-600 font-black">
                            {t.skillName}
                          </span>
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              ))}
            </div>

            <div className="flex flex-col sm:flex-row gap-3 items-center justify-between pt-2 border-t border-slate-200">
              <button
                type="button"
                onClick={() => onSelectWeek(inspectedQAWeek)}
                className="px-4 py-2 rounded-xl bg-indigo-50 hover:bg-indigo-100 text-indigo-700 font-black text-xs transition-all border border-indigo-200"
              >
                Diese Woche als aktive Trainingswoche setzen (Woche {inspectedQAWeek})
              </button>
              <button
                type="button"
                onClick={() => onClose()}
                className="px-6 py-2.5 rounded-xl bg-slate-800 hover:bg-slate-900 text-white font-black text-sm transition-all shadow-md"
              >
                Schließen
              </button>
            </div>
          </div>
        </div>
  );
}
