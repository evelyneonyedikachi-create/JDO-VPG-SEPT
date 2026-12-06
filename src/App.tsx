import React, { useState, useEffect, useMemo } from 'react';
import {
  DayOfWeek,
  DifficultyLevel,
  LernwortItem,
  MiniExamResult,
  PausedSessionState,
  PracticeMistake,
  SkippedExerciseItem,
  WeeklyCurriculum,
} from './types/lernwoerter';
import { INITIAL_CURRICULUM, DEFAULT_WEEK_1_WORDS, DEFAULT_BILDGESCHICHTE_SCENES } from './data/defaultWeeklyCurriculum';
import { HeuteScreen } from './components/HeuteScreen';

export function normalizeWeekId(weekId?: string | number | null): string {
  if (!weekId) return 'week_1';
  const str = String(weekId).toLowerCase().trim();
  const match = str.match(/\d+/);
  return match ? `week_${match[0]}` : str;
}
import { LernwoerterWordExplorer } from './components/LernwoerterWordExplorer';
import { DailyPracticeWorkspace } from './components/DailyPracticeWorkspace';
import { BildgeschichteWorkshop } from './components/BildgeschichteWorkshop';
import { SterneRewardsScreen } from './components/SterneRewardsScreen';
import { ParentLernwoerterBackend } from './components/ParentLernwoerterBackend';
import { PrintWorksheetModal } from './components/PrintWorksheetModal';
import { MiniExamModal } from './components/MiniExamModal';
import { VoiceGamesHub } from './components/VoiceGames/VoiceGamesHub';
import { PLAYMATES } from './data/characters';
import { playChime } from './utils/soundEffects';
import {
  Sparkles,
  BookOpen,
  Calendar,
  Trophy,
  Star,
  Settings,
  Printer,
  Flame,
  Gamepad2,
  Cloud,
  Check,
} from 'lucide-react';
import {
  fetchRemoteProgress,
  queueProgressSync,
  subscribeSyncStatus,
  SyncState, familyCode, setFamilyCode, generateFamilyCode, mergeLearningAnswers,
} from './services/progressSyncService';
import { CompletedExerciseRecord } from './types/progress';
import { getSceneImage } from './data/sceneIllustrations';
import {
  calculateAllDaysProgress,
  calculateWeeklyOverview,
  determineNextRecommendedTask,
} from './services/progressService';
import { MatheTrainingWorkspace } from './components/math/MatheTrainingWorkspace';
import { CompletedMathRecord, MathExercise, MathProgressState } from './types/math';
import {
  loadMathProgressFromStorage,
  saveMathProgressToStorage,
  loadStoredQuestionSignatures,
  calculateDailyMathSummary,
  recordCompletedMathTask,
  MATH_COMPLETED_TASK_IDS_KEY,
  MATH_COMPLETED_RECORDS_KEY,
} from './services/mathProgressService';
import { sanitizeCurriculumWords } from './services/vocabularyLinguisticService';
import { SchoolHub } from './components/SchoolHub';

type MainView = 'heute' | 'woerter' | 'mathe' | 'schule' | 'ueben' | 'bildgeschichte' | 'sterne' | 'games';

function getTodayDayOfWeek(): DayOfWeek {
  const day = new Date().getDay(); // 0 is Sunday, 1 is Monday ...
  switch (day) {
    case 1:
      return 'monday';
    case 2:
      return 'tuesday';
    case 3:
      return 'wednesday';
    case 4:
      return 'thursday';
    case 5:
      return 'friday';
    case 6:
      return 'saturday';
    default:
      return 'monday'; // default Sunday to Monday
  }
}

export default function App() {
  const [currentView, setCurrentView] = useState<MainView>('heute');
  const [activeDay, setActiveDay] = useState<DayOfWeek>(() => getTodayDayOfWeek());

  // Curriculum state
  const [curriculum, setCurriculum] = useState<WeeklyCurriculum>(() => {
    try {
      const saved = localStorage.getItem('jd_curriculum_v2');
      if (saved) {
        const parsed = JSON.parse(saved);
        if (parsed.scenes && Array.isArray(parsed.scenes)) {
          parsed.scenes = parsed.scenes.map((s: any) => ({
            ...s,
            imageSrc: getSceneImage(s.id),
          }));
        }
        if (parsed.words && Array.isArray(parsed.words)) {
          parsed.words = sanitizeCurriculumWords(parsed.words);
        }
        // Ensure all DEFAULT_WEEK_1_WORDS (including the 7 new Lernwörter 3) are present
        const existingWords = new Set(
          (parsed.words || []).map((w: any) => (w.cleanWord || w.word || '').toLowerCase())
        );
        const missingDefaults = DEFAULT_WEEK_1_WORDS.filter(
          (dw) => !existingWords.has(dw.cleanWord.toLowerCase()) && !existingWords.has(dw.word.toLowerCase())
        );
        if (missingDefaults.length > 0) {
          parsed.words = [...(parsed.words || []), ...missingDefaults];
          try {
            localStorage.setItem('jd_curriculum_v2', JSON.stringify(parsed));
          } catch {}
        }
        return parsed;
      }
      return INITIAL_CURRICULUM;
    } catch {
      return INITIAL_CURRICULUM;
    }
  });

  // Stars count
  const [starsCount, setStarsCount] = useState<number>(() => {
    try {
      const saved = localStorage.getItem('jd_total_stars');
      return saved ? parseInt(saved, 10) : 12;
    } catch {
      return 12;
    }
  });

  // Streak days
  const [streakDays, setStreakDays] = useState<number>(() => {
    try {
      const saved = localStorage.getItem('jd_streak_days');
      return saved ? parseInt(saved, 10) : 4;
    } catch {
      return 4;
    }
  });

  // Points tracking (per day, capped per week at 100 max, and cumulative for long-term reward ladder)
  const todayKey = new Date().toISOString().slice(0, 10);
  const currentWeekId = curriculum.id || 'week_1';

  // Persisted points state baseline (survives refresh even before/between exercise syncs)
  const [persistedPointsState, setPersistedPointsState] = useState<{
    pointsToday: number;
    pointsWeek: number;
    cumulativePoints: number;
    lastDate: string;
  } | null>(() => {
    try {
      const saved = localStorage.getItem('jd_points_state');
      return saved ? JSON.parse(saved) : null;
    } catch {
      return null;
    }
  });

  // Claimed / received rewards tracker (level numbers, e.g. [1, 2])
  // Claiming a reward NEVER deducts points. Points accumulate permanently as lifetime points.
  const [claimedRewards, setClaimedRewards] = useState<number[]>(() => {
    try {
      const saved = localStorage.getItem('jd_claimed_rewards');
      return saved ? JSON.parse(saved) : [];
    } catch {
      return [];
    }
  });

  const handleToggleClaimReward = (level: number) => {
    setClaimedRewards((prev) => {
      const exists = prev.includes(level);
      const updated = exists ? prev.filter((l) => l !== level) : [...prev, level];
      try {
        localStorage.setItem('jd_claimed_rewards', JSON.stringify(updated));
      } catch {}
      return updated;
    });
  };

  // Completed exercise records (id, taskId, day, weekId, pointsEarned, completedAt)
  // CRITICAL REQUIREMENT 3: Single Source of Truth for score and progress!
  const [completedRecords, setCompletedRecords] = useState<CompletedExerciseRecord[]>(() => {
    try {
      const saved = localStorage.getItem('jd_completed_records');
      return saved ? JSON.parse(saved) : [];
    } catch {
      return [];
    }
  });

  // Dynamically derived score from persisted completed task records (NEVER resets after refresh!)
  const pointsState = useMemo(() => {
    const curNorm = normalizeWeekId(currentWeekId);
    const weekRecords = completedRecords.filter(
      (r) => !r.weekId || normalizeWeekId(r.weekId) === curNorm
    );
    const calculatedPointsWeek = Math.min(100, weekRecords.reduce((sum, r) => sum + (r.pointsEarned ?? 4), 0));

    const todayRecords = completedRecords.filter((r) => r.day === activeDay);
    const calculatedPointsToday = todayRecords.reduce((sum, r) => sum + (r.pointsEarned ?? 4), 0);

    // Parent-confirmed reconciliation: 988 points as of 6 December 2026.
    // Earlier completion records remain intact but are already included in that balance.
    const reconciliationAt = Date.parse('2026-12-06T16:00:00+01:00');
    const fresh = new Map<string, CompletedExerciseRecord>();
    for (const r of completedRecords) {
      if (!r.completedAt || r.completedAt <= reconciliationAt) continue;
      const key = (r.taskId || r.id) + ':' + r.day + ':' + normalizeWeekId(r.weekId);
      if (!fresh.has(key)) fresh.set(key,r);
    }
    const cumulativePoints = Math.max(1092, 988 + Array.from(fresh.values()).reduce((sum,r)=>sum+Math.max(0,r.pointsEarned??4),0), persistedPointsState?.cumulativePoints || 0);
    const pointsWeek = Math.min(100, calculatedPointsWeek);
    const pointsToday = todayRecords.filter(r=>r.completedAt && new Date(r.completedAt).toISOString().slice(0,10)===todayKey).reduce((sum,r)=>sum+(r.pointsEarned??4),0);

    const computed = {
      pointsToday,
      pointsWeek,
      cumulativePoints,
      lastDate: todayKey,
    };

    try {
      localStorage.setItem('jd_points_state', JSON.stringify(computed));
    } catch {}

    return computed;
  }, [completedRecords, currentWeekId, activeDay, todayKey, persistedPointsState]);

  const handleRecordCompletedExercise = (record: CompletedExerciseRecord) => {
    const canonicalRecord: CompletedExerciseRecord = {
      ...record,
      taskId: record.taskId || record.id,
      weekId: record.weekId || currentWeekId,
      pointsEarned: record.pointsEarned ?? 4,
      completedAt: record.completedAt || Date.now(),
    };

    setCompletedRecords((prev) => {
      const exists = prev.some(
        (r) => (r.id === canonicalRecord.id || r.taskId === canonicalRecord.taskId) && r.day === canonicalRecord.day && normalizeWeekId(r.weekId) === normalizeWeekId(canonicalRecord.weekId)
      );
      if (exists) return prev;
      const updated = [...prev, canonicalRecord];
      try {
        localStorage.setItem('jd_completed_records', JSON.stringify(updated));
      } catch {}
      return updated;
    });
  };

  const handleAwardPoints = (points: number, _reason: string) => {
    const bonusRecord: CompletedExerciseRecord = {
      id: `bonus_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
      taskId: `bonus_${Date.now()}`,
      day: activeDay,
      weekId: currentWeekId,
      pointsEarned: points,
      completedAt: Date.now(),
    };
    handleRecordCompletedExercise(bonusRecord);
  };

  // Skipped exercises weekly queue
  const [skippedExercises, setSkippedExercises] = useState<SkippedExerciseItem[]>(() => {
    try {
      const saved = localStorage.getItem('jd_skipped_queue');
      return saved ? JSON.parse(saved) : [];
    } catch {
      return [];
    }
  });

  const handleSkipExercise = (item: SkippedExerciseItem) => {
    setSkippedExercises((prev) => {
      const updated = [...prev.filter((i) => i.exerciseId !== item.exerciseId), item];
      try {
        localStorage.setItem('jd_skipped_queue', JSON.stringify(updated));
      } catch {}
      return updated;
    });
  };

  const handleCompleteSkipped = (skippedId: string) => {
    setSkippedExercises((prev) => {
      const updated = prev.filter((i) => i.id !== skippedId);
      try {
        localStorage.setItem('jd_skipped_queue', JSON.stringify(updated));
      } catch {}
      return updated;
    });
  };

  // Paused session state (for returning later)
  const [pausedSession, setPausedSession] = useState<PausedSessionState | null>(() => {
    try {
      const saved = localStorage.getItem('jd_paused_session');
      return saved ? JSON.parse(saved) : null;
    } catch {
      return null;
    }
  });

  // Math progress state (Requirement 21: separate from German 100-point reward ladder)
  const [mathProgress, setMathProgress] = useState<MathProgressState>(() =>
    loadMathProgressFromStorage()
  );

  // CRITICAL REQUIREMENT 1: Persistent Maths Completion (Source of Truth matching Deutsch)
  const [mathCompletedTaskIds, setMathCompletedTaskIds] = useState<string[]>(() => {
    try {
      const saved = localStorage.getItem(MATH_COMPLETED_TASK_IDS_KEY);
      if (saved) {
        const parsed = JSON.parse(saved);
        if (Array.isArray(parsed)) return parsed;
      }
    } catch {}
    return [];
  });

  const [mathCompletedRecords, setMathCompletedRecords] = useState<CompletedMathRecord[]>(() => {
    try {
      const saved = localStorage.getItem(MATH_COMPLETED_RECORDS_KEY);
      if (saved) {
        const parsed = JSON.parse(saved);
        if (Array.isArray(parsed)) return parsed;
      }
    } catch {}
    return [];
  });

  const handleRecordCompletedMathTask = (params: {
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
  }) => {
    const activeWeek = params.weekId || params.exercise?.weekNumber || mathProgress.currentWeekNumber || 1;
    const canonicalRecord: CompletedMathRecord = {
      id: params.taskId,
      taskId: params.taskId,
      weekId: activeWeek,
      day: params.day,
      skillType: params.skillType,
      skillName: params.skillName || params.exercise?.skillName || params.skillType,
      pointsEarned: params.pointsEarned ?? (params.exercise?.points || 4),
      completedAt: params.completedAt || Date.now(),
      isCorrect: true,
      inputMethod: params.inputMethod || 'keyboard',
      wasCorrectFirstTry: params.wasCorrectFirstTry ?? true,
      attemptCount: (params.wasCorrectFirstTry ?? true) ? 1 : 2,
      handwrittenStrokes: params.handwrittenStrokes,
      scratchpadStrokes: params.scratchpadStrokes,
    };

    // 1. Immediately persist mathCompletedTaskIds (source of truth)
    setMathCompletedTaskIds((prev) => {
      if (prev.includes(canonicalRecord.taskId)) return prev;
      const updated = [...prev, canonicalRecord.taskId];
      try {
        localStorage.setItem(MATH_COMPLETED_TASK_IDS_KEY, JSON.stringify(updated));
      } catch {}
      return updated;
    });

    // 2. Immediately persist mathCompletedRecords (source of truth)
    setMathCompletedRecords((prev) => {
      const exists = prev.some(
        (r) =>
          (r.taskId === canonicalRecord.taskId || r.id === canonicalRecord.taskId) &&
          r.day === canonicalRecord.day &&
          (r.weekId || 1) === activeWeek
      );
      if (exists) return prev;
      const updated = [...prev, canonicalRecord];
      try {
        localStorage.setItem(MATH_COMPLETED_RECORDS_KEY, JSON.stringify(updated));
      } catch {}
      return updated;
    });

    // Also record into completedExerciseRecords so math tasks immediately count towards weekly points
    handleRecordCompletedExercise({
      id: canonicalRecord.taskId,
      taskId: canonicalRecord.taskId,
      day: params.day,
      weekId: currentWeekId,
      pointsEarned: canonicalRecord.pointsEarned,
      completedAt: canonicalRecord.completedAt,
    });

    // 3. Update full math progress (skills mastery, points, question history)
    setMathProgress((prev) => {
      if (params.exercise) {
        return recordCompletedMathTask({
          exercise: params.exercise,
          inputMethod: params.inputMethod || 'keyboard',
          wasCorrectFirstTry: params.wasCorrectFirstTry ?? true,
          currentState: prev,
          handwrittenStrokes: params.handwrittenStrokes,
          scratchpadStrokes: params.scratchpadStrokes,
        });
      } else {
        const alreadyDone = prev.completedTaskIds.includes(canonicalRecord.taskId);
        const updatedTaskIds = alreadyDone ? prev.completedTaskIds : [...prev.completedTaskIds, canonicalRecord.taskId];
        const updatedRecords = alreadyDone ? prev.completedRecords : [...prev.completedRecords, canonicalRecord];
        const updatedState = {
          ...prev,
          completedTaskIds: updatedTaskIds,
          completedRecords: updatedRecords,
        };
        saveMathProgressToStorage(updatedState);
        return updatedState;
      }
    });
  };

  const handleSavePauseSession = (state: PausedSessionState | null) => {
    setPausedSession(state);
    try {
      if (state) {
        localStorage.setItem('jd_paused_session', JSON.stringify(state));
      } else {
        localStorage.removeItem('jd_paused_session');
      }
    } catch {}
  };

  // Direct target task jump (from clicking outstanding tasks on day cards)
  const [directTargetTask, setDirectTargetTask] = useState<{
    day: DayOfWeek;
    taskId: string;
  } | null>(null);

  const handleOpenTaskDirectly = (day: DayOfWeek, taskId: string) => {
    setActiveDay(day);
    setDirectTargetTask({ day, taskId });
    setCurrentView('ueben');
  };

  // 4-Week Cycle Mini Exam
  const [showMiniExam, setShowMiniExam] = useState<boolean>(false);
  const [miniExamHistory, setMiniExamHistory] = useState<MiniExamResult[]>(() => {
    try {
      const saved = localStorage.getItem('jd_mini_exam_results');
      return saved ? JSON.parse(saved) : [];
    } catch {
      return [];
    }
  });

  const handleFinishExam = (result: MiniExamResult) => {
    setMiniExamHistory((prev) => {
      const updated = [result, ...prev];
      try {
        localStorage.setItem('jd_mini_exam_results', JSON.stringify(updated));
      } catch {}
      return updated;
    });
    handleAwardPoints(20, '4-Wochen Mini-Prüfung abgeschlossen!');
    handleRewardStars(10, 'Mini-Prüfung Urkunde!');
  };

  // Mistakes for spaced repetition ("Noch üben")
  const [mistakes, setMistakes] = useState<PracticeMistake[]>(() => {
    try {
      const saved = localStorage.getItem('jd_mistakes_v2');
      return saved
        ? JSON.parse(saved)
        : [
            {
              id: 'm1',
              word: 'kennen',
              category: 'Grammatik',
              wrongAnswer: 'du kennst nicht',
              correctAnswer: 'du kennst',
              timestamp: Date.now() - 86400000,
              resolved: false,
            },
            {
              id: 'm2',
              word: 'das Schloss',
              category: 'Artikel',
              wrongAnswer: 'der Schloss',
              correctAnswer: 'das Schloss',
              timestamp: Date.now() - 43200000,
              resolved: false,
            },
            {
              id: 'm3',
              word: 'rennen',
              category: 'Grammatik',
              wrongAnswer: 'er renntet',
              correctAnswer: 'er rennt',
              timestamp: Date.now() - 20000000,
              resolved: false,
            },
          ];
    } catch {
      return [];
    }
  });

  // Calculate weak words from mistakes
  const mistakeCounts = mistakes.reduce((acc, m) => {
    const clean = m.word.replace(/^(der|die|das)\s+/i, '').trim();
    acc[clean] = (acc[clean] || 0) + 1;
    return acc;
  }, {} as Record<string, number>);
  const calculatedWeakWords = Object.keys(mistakeCounts);
  const activeWeakWords = calculatedWeakWords.length > 0 ? calculatedWeakWords : ['schwimmen', 'Zimmer'];

  // Backend persistence & cross-device sync
  const [cloudCode,setCloudCode]=useState(familyCode);
  const [cloudOpen,setCloudOpen]=useState(false);
  const [cloudInput,setCloudInput]=useState('');
  const [syncReady,setSyncReady]=useState(false);
  const [syncStatus, setSyncStatus] = useState<SyncState>('idle');
  const isInitialRemoteLoadDone = React.useRef(false);

  useEffect(() => {
    const unsubscribe = subscribeSyncStatus(setSyncStatus);

    fetchRemoteProgress('jedidiah').then((remote) => {
      if (remote) {
        if(remote.learningAnswers)mergeLearningAnswers(remote.learningAnswers);
        if (remote.curriculum) {
          const cur = remote.curriculum;
          if (cur.scenes && Array.isArray(cur.scenes)) {
            cur.scenes = cur.scenes.map((s: any) => ({
              ...s,
              imageSrc: getSceneImage(s.id),
            }));
          }
          if (cur.words && Array.isArray(cur.words)) {
            cur.words = sanitizeCurriculumWords(cur.words);
          }
          // Ensure missing defaults (including new Lernwörter 3) are merged in
          const existingWords = new Set(
            (cur.words || []).map((w: any) => (w.cleanWord || w.word || '').toLowerCase())
          );
          const missingDefaults = DEFAULT_WEEK_1_WORDS.filter(
            (dw) => !existingWords.has(dw.cleanWord.toLowerCase()) && !existingWords.has(dw.word.toLowerCase())
          );
          if (missingDefaults.length > 0) {
            cur.words = [...(cur.words || []), ...missingDefaults];
          }
          setCurriculum(cur);
        }
        if (typeof remote.starsCount === 'number') setStarsCount(remote.starsCount);
        if (typeof remote.streakDays === 'number') setStreakDays(remote.streakDays);
        if (Array.isArray(remote.skippedExercises)) setSkippedExercises(remote.skippedExercises);
        if (remote.pausedSession !== undefined) setPausedSession(remote.pausedSession);
        if (Array.isArray(remote.miniExamHistory)) setMiniExamHistory(remote.miniExamHistory);
        if (Array.isArray(remote.mistakes)) setMistakes(remote.mistakes);
        if (Array.isArray(remote.claimedRewards)) setClaimedRewards(remote.claimedRewards);
        if (remote.pointsState && typeof remote.pointsState === 'object') {
          setPersistedPointsState((prev) => {
            const merged = {
              pointsToday: Math.max(prev?.pointsToday || 0, remote.pointsState.pointsToday || 0),
              pointsWeek: Math.max(prev?.pointsWeek || 0, remote.pointsState.pointsWeek || 0),
              cumulativePoints: Math.max(1092, prev?.cumulativePoints || 0, remote.pointsState.cumulativePoints || 0),
              lastDate: remote.pointsState.lastDate || todayKey,
            };
            try {
              localStorage.setItem('jd_points_state', JSON.stringify(merged));
            } catch {}
            return merged;
          });
        }
        if (Array.isArray(remote.completedExerciseRecords)) {
          setCompletedRecords((prev) => {
            const map = new Map<string, CompletedExerciseRecord>();
            [...prev, ...remote.completedExerciseRecords].forEach((r) => {
              const key = `${r.taskId || r.id}_${r.day}_${normalizeWeekId(r.weekId)}`;
              map.set(key, { ...r, taskId: r.taskId || r.id, weekId: r.weekId || currentWeekId });
            });
            const merged = Array.from(map.values());
            try {
              localStorage.setItem('jd_completed_records', JSON.stringify(merged));
            } catch {}
            return merged;
          });
        }
        if (remote.mathProgress && typeof remote.mathProgress === 'object') {
          const remoteTaskIds = Array.isArray(remote.mathProgress.completedTaskIds)
            ? remote.mathProgress.completedTaskIds
            : [];
          const remoteRecords: CompletedMathRecord[] = Array.isArray(remote.mathProgress.completedRecords)
            ? remote.mathProgress.completedRecords
            : [];

          setMathCompletedTaskIds((prev) => {
            const merged = Array.from(new Set([...prev, ...remoteTaskIds]));
            try {
              localStorage.setItem(MATH_COMPLETED_TASK_IDS_KEY, JSON.stringify(merged));
            } catch {}
            return merged;
          });

          setMathCompletedRecords((prev) => {
            const map = new Map<string, CompletedMathRecord>();
            [...prev, ...remoteRecords].forEach((r) => {
              const key = `${r.taskId || r.id}_${r.day}_${r.weekId || 1}`;
              map.set(key, { ...r, taskId: r.taskId || r.id, isCorrect: r.isCorrect !== false });
            });
            const merged = Array.from(map.values());
            try {
              localStorage.setItem(MATH_COMPLETED_RECORDS_KEY, JSON.stringify(merged));
            } catch {}
            return merged;
          });

          const localSignatures = loadStoredQuestionSignatures();
          const remoteHistory = Array.isArray(remote.mathProgress.recentQuestionHistory)
            ? remote.mathProgress.recentQuestionHistory
            : [];
          const mergedSignatures = Array.from(new Set([...remoteHistory, ...localSignatures]));
          setMathProgress((prev) => {
            const recordMap = new Map<string, CompletedMathRecord>();
            [...prev.completedRecords, ...remoteRecords].forEach((r) => {
              const key = `${r.taskId || r.id}_${r.day}_${r.weekId || 1}`;
              recordMap.set(key, { ...r, taskId: r.taskId || r.id, isCorrect: r.isCorrect !== false });
            });
            const deduplicatedMathRecords = Array.from(recordMap.values());

            return {
              ...prev,
              ...remote.mathProgress,
              completedTaskIds: Array.from(new Set([...prev.completedTaskIds, ...remoteTaskIds])),
              completedRecords: deduplicatedMathRecords,
              recentQuestionHistory: mergedSignatures,
              currentWeekNumber: Math.max(
                prev.currentWeekNumber || 1,
                typeof remote.mathProgress.currentWeekNumber === 'number'
                  ? remote.mathProgress.currentWeekNumber
                  : 1
              ),
            };
          });
        }
      }
      isInitialRemoteLoadDone.current = true; setSyncReady(true);
    });

    return () => unsubscribe();
  }, []);

  // Queue backend sync whenever progress state updates
  useEffect(() => {
    if (!syncReady || !isInitialRemoteLoadDone.current) return;
    queueProgressSync(
      {
        curriculum,
        starsCount,
        streakDays,
        pointsState,
        skippedExercises,
        pausedSession,
        miniExamHistory,
        mistakes,
        claimedRewards,
        completedExerciseRecords: completedRecords,
        mathProgress,
      },
      'jedidiah'
    );
  }, [
    syncReady,
    curriculum,
    starsCount,
    streakDays,
    pointsState,
    skippedExercises,
    pausedSession,
    miniExamHistory,
    mistakes,
    claimedRewards,
    completedRecords,
    mathProgress,
  ]);

  // Modals
  const [showParentBackend, setShowParentBackend] = useState<boolean>(false);
  const [showPrintModal, setShowPrintModal] = useState<boolean>(false);
  const [printModalDay, setPrintModalDay] = useState<DayOfWeek>('monday');

  // Reward handler
  const handleRewardStars = (count: number, reason: string) => {
    const updated = starsCount + count;
    setStarsCount(updated);
    try {
      localStorage.setItem('jd_total_stars', updated.toString());
    } catch {}
  };

  // Record mistake for "Noch üben"
  const handleRecordMistake = (
    mistakeData: Omit<PracticeMistake, 'id' | 'timestamp' | 'resolved'>
  ) => {
    const newMistake: PracticeMistake = {
      ...mistakeData,
      id: `mistake_${Date.now()}_${Math.random().toString(36).substr(2, 4)}`,
      timestamp: Date.now(),
      resolved: false,
    };
    const updated = [newMistake, ...mistakes.slice(0, 19)];
    setMistakes(updated);
    try {
      localStorage.setItem('jd_mistakes_v2', JSON.stringify(updated));
    } catch {}
  };

  const handleClearResolvedMistakes = () => {
    setMistakes([]);
    try {
      localStorage.removeItem('jd_mistakes_v2');
    } catch {}
  };

  const handleSaveCurriculum = (newCurriculum: WeeklyCurriculum) => {
    const sanitized = {
      ...newCurriculum,
      words: sanitizeCurriculumWords(newCurriculum.words),
    };
    setCurriculum(sanitized);
    try {
      localStorage.setItem('jd_curriculum_v2', JSON.stringify(sanitized));
    } catch {}
  };

  const openPrintForDay = (day: DayOfWeek = activeDay) => {
    setPrintModalDay(day);
    setShowPrintModal(true);
  };

  return (
    <div className="min-h-screen bg-slate-100 text-slate-900 flex flex-col justify-between font-sans selection:bg-indigo-500 selection:text-white">
      {/* Top Header */}
      <header className="w-full bg-white/95 backdrop-blur-md border-b border-slate-200 sticky top-0 z-40 shadow-xs print:hidden">
        <div className="max-w-7xl mx-auto px-4 py-2.5 flex items-center justify-between gap-2">
          {/* Logo & Platform Name */}
          {/* Brand Logo / Home */}
          <div
            onClick={() => {
              playChime('click');
              setCurrentView('heute');
            }}
            className="flex items-center gap-3 cursor-pointer group shrink-0"
          >
            <div className="w-11 h-11 sm:w-12 sm:h-12 rounded-2xl bg-gradient-to-tr from-indigo-600 via-indigo-500 to-amber-400 flex items-center justify-center text-white shadow-md group-hover:scale-105 transition-transform">
              <Sparkles className="w-6 h-6 text-amber-200 fill-amber-300" />
            </div>
            <div>
              <h1 className="text-lg sm:text-xl font-black tracking-tight text-slate-900 flex items-center gap-2">
                <span>JD LernPlayground</span>
                <span className="text-xs uppercase font-black tracking-wider px-2.5 py-1 rounded-full bg-indigo-50 text-indigo-700 border border-indigo-200 hidden sm:inline">
                  Deutsch 3. Klasse
                </span>
              </h1>
            </div>
          </div>

          {/* Child Primary Navigation Tabs */}
          <nav className="hidden md:flex items-center gap-1.5 lg:gap-2">
            <button
              onClick={() => {
                playChime('click');
                setCurrentView('heute');
              }}
              className={`px-3.5 lg:px-4 py-2 lg:py-2.5 rounded-2xl text-sm sm:text-base font-black transition-all ${
                currentView === 'heute'
                  ? 'bg-indigo-600 text-white shadow-sm'
                  : 'text-slate-600 hover:text-slate-900 hover:bg-slate-100'
              }`}
            >
              🏠 Heute
            </button>

            <button
              onClick={() => {
                playChime('click');
                setCurrentView('woerter');
              }}
              className={`px-3.5 lg:px-4 py-2 lg:py-2.5 rounded-2xl text-sm sm:text-base font-black transition-all ${
                currentView === 'woerter'
                  ? 'bg-indigo-600 text-white shadow-sm'
                  : 'text-slate-600 hover:text-slate-900 hover:bg-slate-100'
              }`}
            >
              📚 Lernwörter
            </button>

            <button
              onClick={() => {
                playChime('click');
                setCurrentView('mathe');
              }}
              className={`px-3.5 lg:px-4 py-2 lg:py-2.5 rounded-2xl text-sm sm:text-base font-black transition-all ${
                currentView === 'mathe'
                  ? 'bg-purple-600 text-white shadow-sm'
                  : 'text-slate-600 hover:text-slate-900 hover:bg-slate-100'
              }`}
            >
              ➕ Mathe
            </button>

            <button
              onClick={() => {
                playChime('click');
                setCurrentView('schule');
              }}
              className={`px-3.5 lg:px-4 py-2 lg:py-2.5 rounded-2xl text-sm sm:text-base font-black transition-all ${
                currentView === 'schule'
                  ? 'bg-emerald-600 text-white shadow-sm'
                  : 'text-slate-600 hover:text-slate-900 hover:bg-slate-100'
              }`}
            >
              🐒 Schule
            </button>

            <button
              onClick={() => {
                playChime('click');
                setCurrentView('ueben');
              }}
              className={`px-3.5 lg:px-4 py-2 lg:py-2.5 rounded-2xl text-sm sm:text-base font-black transition-all ${
                currentView === 'ueben'
                  ? 'bg-indigo-600 text-white shadow-sm'
                  : 'text-slate-600 hover:text-slate-900 hover:bg-slate-100'
              }`}
            >
              ✏️ Tages-Übungen
            </button>

            <button
              onClick={() => {
                playChime('click');
                setCurrentView('bildgeschichte');
              }}
              className={`px-3.5 lg:px-4 py-2 lg:py-2.5 rounded-2xl text-sm sm:text-base font-black transition-all ${
                currentView === 'bildgeschichte'
                  ? 'bg-indigo-600 text-white shadow-sm'
                  : 'text-slate-600 hover:text-slate-900 hover:bg-slate-100'
              }`}
            >
              📖 Bild-Geschichte
            </button>

            <button
              onClick={() => {
                playChime('click');
                setCurrentView('sterne');
              }}
              className={`px-3.5 lg:px-4 py-2 lg:py-2.5 rounded-2xl text-sm sm:text-base font-black transition-all ${
                currentView === 'sterne'
                  ? 'bg-indigo-600 text-white shadow-sm'
                  : 'text-slate-600 hover:text-slate-900 hover:bg-slate-100'
              }`}
            >
              ⭐ Belohnungen
            </button>
          </nav>

          {/* Right Controls: Unified Points & Stars Counter, Print & Parent Backend */}
          <div className="flex items-center gap-2 sm:gap-3 shrink-0">
            {/* Unified Points & Stars Counter */}
            <button
              onClick={() => {
                playChime('click');
                setCurrentView('sterne');
              }}
              className="flex items-center gap-2 px-3.5 py-2 rounded-2xl bg-gradient-to-r from-amber-50 to-orange-50 hover:from-amber-100 hover:to-orange-100 border-2 border-amber-200 shadow-2xs text-sm sm:text-base font-black text-amber-950 transition-all active:scale-95"
              title="Punkte & Sterne ansehen"
            >
              <Trophy className="w-5 h-5 text-amber-600" />
              <span>{pointsState.pointsToday} Pkt</span>
              <span className="text-amber-300">|</span>
              <Star className="w-4 h-4 text-amber-500 fill-amber-400" />
              <span>{starsCount} ⭐</span>
            </button>

            {/* Print Worksheet Shortcut */}
            <button
              onClick={() => openPrintForDay(activeDay)}
              className="px-3.5 py-2 rounded-2xl bg-slate-50 hover:bg-slate-100 active:scale-95 text-sm sm:text-base font-bold text-slate-800 border-2 border-slate-200 shadow-2xs flex items-center gap-2 transition-all"
              title="Arbeitsblatt drucken"
            >
              <Printer className="w-4 h-4 text-indigo-600" />
              <span className="hidden sm:inline">Drucken</span>
            </button>

            {/* Cloud Sync Status */}
            <div
              className={`hidden lg:flex items-center gap-1.5 px-2.5 py-2 rounded-2xl border text-xs font-bold transition-all ${
                syncStatus === 'syncing'
                  ? 'bg-amber-50 border-amber-200 text-amber-800 animate-pulse'
                  : syncStatus === 'offline'
                  ? 'bg-slate-100 border-slate-200 text-slate-500'
                  : 'bg-emerald-50 border-emerald-200 text-emerald-800'
              }`}
              title={
                syncStatus === 'syncing'
                  ? 'Synchronisiere mit der Datenbank...'
                  : syncStatus === 'offline'
                  ? 'Offline-Modus: Daten sicher im Browser gespeichert'
                  : 'Fortschritt sicher mit Datenbank & allen Geräten synchronisiert'
              }
            >
              <Cloud className="w-4 h-4 shrink-0" />
              <span>
                {syncStatus === 'syncing'
                  ? 'Sichert...'
                  : syncStatus === 'offline'
                  ? 'Lokal'
                  : 'Gesichert'}
              </span>
              {syncStatus === 'synced' && <Check className="w-3.5 h-3.5 text-emerald-600 shrink-0" />}
            </div>

            {/* Parent Area (PIN 1234) */}
            <button
              id="btn-parent-dashboard"
              onClick={() => {
                playChime('click');
                setShowParentBackend(true);
              }}
              className="p-2.5 rounded-2xl bg-slate-50 hover:bg-slate-100 active:scale-95 text-slate-600 hover:text-slate-900 border-2 border-slate-200 shadow-2xs transition-all"
              title="Eltern-Bereich (PIN 1234)"
            >
              <Settings className="w-5 h-5" />
            </button>
          </div>
        </div>

        {/* Mobile secondary tab strip */}
        <div className="flex md:hidden overflow-x-auto px-4 py-2 border-t border-slate-100 gap-1.5 text-xs font-bold bg-slate-50">
          <button
            onClick={() => setCurrentView('heute')}
            className={`px-3 py-1 rounded-lg shrink-0 ${currentView === 'heute' ? 'bg-indigo-600 text-white' : 'text-slate-700'}`}
          >
            🏠 Heute
          </button>
          <button
            onClick={() => setCurrentView('woerter')}
            className={`px-3 py-1 rounded-lg shrink-0 ${currentView === 'woerter' ? 'bg-indigo-600 text-white' : 'text-slate-700'}`}
          >
            📚 Wörter
          </button>
          <button
            onClick={() => setCurrentView('mathe')}
            className={`px-3 py-1 rounded-lg shrink-0 ${currentView === 'mathe' ? 'bg-purple-600 text-white' : 'text-slate-700'}`}
          >
            ➕ Mathe
          </button>
          <button
            onClick={() => setCurrentView('schule')}
            className={`px-3 py-1 rounded-lg shrink-0 ${currentView === 'schule' ? 'bg-emerald-600 text-white' : 'text-slate-700'}`}
          >
            🐒 Schule
          </button>
          <button
            onClick={() => setCurrentView('ueben')}
            className={`px-3 py-1 rounded-lg shrink-0 ${currentView === 'ueben' ? 'bg-indigo-600 text-white' : 'text-slate-700'}`}
          >
            ✏️ Üben
          </button>
          <button
            onClick={() => setCurrentView('bildgeschichte')}
            className={`px-3 py-1 rounded-lg shrink-0 ${currentView === 'bildgeschichte' ? 'bg-indigo-600 text-white' : 'text-slate-700'}`}
          >
            📖 Bildgeschichte
          </button>
          <button
            onClick={() => setCurrentView('sterne')}
            className={`px-3 py-1 rounded-lg shrink-0 ${currentView === 'sterne' ? 'bg-indigo-600 text-white' : 'text-slate-700'}`}
          >
            ⭐ Sterne
          </button>
        </div>
      </header>

      <div className="max-w-7xl mx-auto w-full px-4 py-2 print:hidden"><button onClick={()=>setCloudOpen(v=>!v)} className="rounded-xl border bg-white px-4 py-2 font-bold text-indigo-800">☁ Cloud-Synchronisierung {cloudCode?'· '+syncStatus:'einrichten'}</button>
      {cloudOpen&&<div className="bg-white border rounded-2xl p-4 mt-2 space-y-3"><p className="font-bold">Privater Familien-Zugang. Auf dem Haupt-Laptop einen Code erstellen, auf dem zweiten denselben Code eingeben. Nicht öffentlich teilen.</p>
      {cloudCode?<><p>Familien-Code (geheim): <input readOnly value={cloudCode} className="border rounded p-2 w-full" /></p><button className="border rounded p-2" onClick={()=>navigator.clipboard.writeText(cloudCode)}>Code kopieren</button><button className="border rounded p-2 ml-2" onClick={()=>location.reload()}>Jetzt synchronisieren</button></>:<><button className="bg-indigo-600 text-white rounded p-3 font-bold" onClick={()=>{const code=generateFamilyCode();setFamilyCode(code);location.reload()}}>Familien-Code erstellen</button><div><input value={cloudInput} onChange={e=>setCloudInput(e.target.value)} placeholder="Familien-Code vom Haupt-Laptop" className="border rounded p-3 w-full"/><button disabled={!/^[a-zA-Z0-9_-]{32,128}$/.test(cloudInput.trim())} onClick={()=>{setFamilyCode(cloudInput);location.reload()}} className="bg-emerald-700 text-white rounded p-3 mt-2 disabled:opacity-40">Verbinden</button></div></>}</div>}</div>
      {/* Main Dynamic Workspace */}
      <main className="flex-1 flex flex-col items-center justify-start p-3 sm:p-6 w-full">
        {/* VIEW 1: HEUTE (Today's Mission) */}
        {(() => {
          const daysProgress = calculateAllDaysProgress({
            words: curriculum.words,
            completedRecords,
            pausedSession,
            skippedExercises,
          });

          const weeklyOverview = calculateWeeklyOverview({
            daysProgress,
            pointsWeek: pointsState.pointsWeek,
            skippedExercises,
            pausedSession,
          });

          const nextTask = determineNextRecommendedTask({
            currentDay: activeDay,
            words: curriculum.words,
            daysProgress,
            pausedSession,
            skippedExercises,
            weakWords: activeWeakWords,
            completedRecords,
          });

          return (
            <>
              {currentView === 'heute' && (
                <HeuteScreen
                  currentDay={activeDay}
                  words={curriculum.words}
                  starsCount={starsCount}
                  streakDays={streakDays}
                  pointsToday={pointsState.pointsToday}
                  pointsWeek={pointsState.pointsWeek}
                  cumulativePoints={pointsState.cumulativePoints}
                  pausedSession={pausedSession}
                  onResumePaused={() => {
                    if (pausedSession) {
                      setActiveDay(pausedSession.day);
                      setCurrentView('ueben');
                    }
                  }}
                  skippedCount={skippedExercises.length}
                  weakWords={activeWeakWords}
                  daysProgress={daysProgress}
                  weeklyOverview={weeklyOverview}
                  nextTask={nextTask}
                  mathSummary={calculateDailyMathSummary(
                    activeDay,
                    mathCompletedRecords,
                    mathProgress.currentWeekNumber || 1,
                    mathCompletedTaskIds
                  )}
                  mathProgress={mathProgress}
                  onSelectDay={(day) => setActiveDay(day)}
                  onStartToday={() => setCurrentView('ueben')}
                  onStartMathToday={() => setCurrentView('mathe')}
                  onGoToWords={() => setCurrentView('woerter')}
                  onGoToBildgeschichte={() => setCurrentView('bildgeschichte')}
                  onOpenWorksheet={() => openPrintForDay(activeDay)}
                  onOpenRewards={() => setCurrentView('sterne')}
                  onOpenMiniExam={() => setShowMiniExam(true)}
                  onOpenTaskDirectly={handleOpenTaskDirectly}
                />
              )}

              {/* VIEW: MATHE (Daily Maths Practice 3. / 4. Klasse) */}
              {currentView === 'mathe' && (
                <MatheTrainingWorkspace
                  currentDay={activeDay}
                  onSelectDay={(day) => setActiveDay(day)}
                  mathProgress={mathProgress}
                  mathCompletedTaskIds={mathCompletedTaskIds}
                  mathCompletedRecords={mathCompletedRecords}
                  onRecordCompletedMathTask={handleRecordCompletedMathTask}
                  onUpdateMathProgress={(updated) => setMathProgress(updated)}
                />
              )}

              {/* VIEW: SCHULE & TIER-PRÄSENTATION (3. Klasse) */}
              {currentView === 'schule' && <SchoolHub earnedWeeks={[0,1,2].filter(w=>completedRecords.some(r=>r.id==='school_monkey_week_'+w))} onWeeklyReward={w=>{if(!Number.isInteger(w)||w<0||w>2||completedRecords.some(r=>r.id==='school_monkey_week_'+w))return;handleRecordCompletedExercise({id:'school_monkey_week_'+w,taskId:'school_monkey_week_'+w,weekId:currentWeekId,day:'saturday',pointsEarned:10,completedAt:Date.now()});}} />}

              {/* VIEW 2: MEINE LERNWÖRTER (Word Explorer, Lernwörter 1 & 2, Flashcards, Pronoun Sentence Tables) */}
              {currentView === 'woerter' && (
                <LernwoerterWordExplorer
                  words={curriculum.words}
                  onOpenWorksheet={() => openPrintForDay('monday')}
                />
              )}

              {/* VIEW 3: ÜBEN (Monday to Saturday Daily Interactive Exercise Engine) */}
              {currentView === 'ueben' && (
                <DailyPracticeWorkspace
                  currentDay={activeDay}
                  onSelectDay={(day) => setActiveDay(day)}
                  words={curriculum.words}
                  pointsToday={pointsState.pointsToday}
                  pointsWeek={pointsState.pointsWeek}
                  cumulativePoints={pointsState.cumulativePoints}
                  onRewardStars={handleRewardStars}
                  onAwardPoints={() => { /* daily task rewards are recorded once by onRecordCompletedExercise */ }}
                  onRecordMistake={handleRecordMistake}
                  onOpenWorksheet={openPrintForDay}
                  onGoToBildgeschichte={() => setCurrentView('bildgeschichte')}
                  skippedExercises={skippedExercises}
                  onSkipExercise={handleSkipExercise}
                  onCompleteSkipped={handleCompleteSkipped}
                  pausedSession={pausedSession}
                  onSavePauseSession={handleSavePauseSession}
                  weakWords={activeWeakWords}
                  completedRecords={completedRecords}
                  onRecordCompletedExercise={handleRecordCompletedExercise}
                  daysProgress={daysProgress}
                  initialExerciseId={directTargetTask?.day === activeDay ? directTargetTask.taskId : undefined}
                  onClearInitialExerciseId={() => setDirectTargetTask(null)}
                />
              )}
            </>
          );
        })()}

        {/* VIEW 4: BILDGESCHICHTE (Freitag 9 Szenen & Samstag Wochen-Challenge) */}
        {currentView === 'bildgeschichte' && (
          <BildgeschichteWorkshop
            scenes={DEFAULT_BILDGESCHICHTE_SCENES}
            words={curriculum.words}
            pointsToday={pointsState.pointsToday}
            pointsWeek={pointsState.pointsWeek}
            onRewardStars={handleRewardStars}
            onAwardPoints={handleAwardPoints}
            onOpenWorksheet={() => openPrintForDay('friday')}
            onRecordCompletedExercise={handleRecordCompletedExercise}
          />
        )}

        {/* VIEW 5: MEINE STERNE & ERFOLGE */}
        {currentView === 'sterne' && (
          <SterneRewardsScreen
            starsCount={starsCount}
            streakDays={streakDays}
            pointsToday={pointsState.pointsToday}
            pointsWeek={pointsState.pointsWeek}
            cumulativePoints={pointsState.cumulativePoints}
            claimedRewards={claimedRewards}
            onToggleClaimReward={handleToggleClaimReward}
            onBackToHome={() => setCurrentView('heute')}
          />
        )}

        {/* VIEW 6: BONUS GAMES HUB */}
        {currentView === 'games' && (
          <div className="w-full max-w-5xl mx-auto space-y-6">
            <div className="bg-white rounded-3xl p-6 shadow-md border border-slate-200">
              <h2 className="text-2xl font-black text-slate-900 mb-2">🎮 Bonus-Spiele</h2>
              <p className="text-slate-600 text-sm font-medium mb-6">
                Belohne dich nach deinen Lernwörtern mit lustigen interaktiven Spielen!
              </p>
              <VoiceGamesHub
                language="de"
                playmate={PLAYMATES[1]} // Ben
                voiceEngineRef={{ current: null }}
                onBack={() => setCurrentView('heute')}
                onRewardStars={(count, reason) => handleRewardStars(count, reason)}
              />
            </div>
          </div>
        )}
      </main>

      {/* FOOTER */}
      <footer className="w-full bg-white border-t border-slate-200 py-3 text-center text-xs text-slate-500 font-bold print:hidden">
        JD LernPlayground • Spielerisches Lernen mit Mia, Ben, Leo und Sophie ⭐
      </footer>

      {/* MODAL 1: PARENT BACKEND (PIN 1234) */}
      {showParentBackend && (() => {
        const daysProgress = calculateAllDaysProgress({
          words: curriculum.words,
          completedRecords,
          pausedSession,
          skippedExercises,
        });

        const weeklyOverview = calculateWeeklyOverview({
          daysProgress,
          pointsWeek: pointsState.pointsWeek,
          skippedExercises,
          pausedSession,
        });

        return (
          <ParentLernwoerterBackend
            curriculum={curriculum}
            onSaveCurriculum={handleSaveCurriculum}
            mistakes={mistakes}
            onClearResolvedMistakes={handleClearResolvedMistakes}
            onClose={() => setShowParentBackend(false)}
            pointsWeek={pointsState.pointsWeek}
            cumulativePoints={pointsState.cumulativePoints}
            claimedRewards={claimedRewards}
            onToggleClaimReward={handleToggleClaimReward}
            skippedCount={skippedExercises.length}
            weakWords={activeWeakWords}
            strongWords={['Zimmer', 'Messer', 'Kuss', 'Schloss', 'passen', 'dünn']}
            miniExamHistory={miniExamHistory}
            daysProgress={daysProgress}
            weeklyOverview={weeklyOverview}
            completedRecords={completedRecords}
            mathProgress={mathProgress}
          />
        );
      })()}

      {/* MODAL 2: PRINTABLE WORKSHEET MODAL */}
      {showPrintModal && (
        <PrintWorksheetModal
          day={printModalDay}
          words={curriculum.words}
          scenes={curriculum.scenes}
          onClose={() => setShowPrintModal(false)}
        />
      )}

      {/* MODAL 3: 4-WEEK CYCLE MINI EXAM MODAL */}
      {showMiniExam && (
        <MiniExamModal
          words={curriculum.words}
          onClose={() => setShowMiniExam(false)}
          onFinishExam={handleFinishExam}
        />
      )}
    </div>
  );
}
