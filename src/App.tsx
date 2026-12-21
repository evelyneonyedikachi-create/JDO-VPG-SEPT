import {planWeek,viennaWeek,viennaDate,viennaTrainingDay,mastery,dueIds,matchesTask} from './services/vocabularySchedule';
import React, { useState, useEffect, useMemo } from 'react';
import {flushSync} from 'react-dom';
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
import { playChime } from './utils/soundEffects';
import {
  Rocket,
  UserRound,
  Calculator,
  GraduationCap,
  House,
  BookOpen,
  Calendar,
  Trophy,
  Star,
  Settings,
  Printer,
  Flame,
  Cloud,
  Check,
} from 'lucide-react';
import {
  createProgressSynchronizer, existingLocalFields, syncLabels,
  SyncState, type SyncDiagnostic, familyCode, mergeLearningAnswers, collectLearningAnswers, PersistedUserProgress,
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
  calculateDailyMathSummary,
  recordCompletedMathTask,
  MATH_COMPLETED_TASK_IDS_KEY,
  MATH_COMPLETED_RECORDS_KEY,
} from './services/mathProgressService';
import { sanitizeCurriculumWords } from './services/vocabularyLinguisticService';
import { AssignedLearningVideos } from './components/AssignedLearningVideos';
import { assignedVideos } from './services/videoLearning';
import { SchoolHub } from './components/SchoolHub';
import { computeRewardPoints } from './services/rewardPointsService';
import {mergeCompletedRecords} from './services/progressReconcile';

type MainView = 'heute' | 'woerter' | 'mathe' | 'schule' | 'ueben' | 'bildgeschichte' | 'sterne' | 'videos';

function getTodayDayOfWeek(): DayOfWeek { return viennaTrainingDay(); }

function normalizeSyncCurriculum(value:any) {
  if(!value||typeof value!=='object'||Array.isArray(value))return value;
  const cur={...value};
  if(Array.isArray(cur.scenes))cur.scenes=cur.scenes.map((scene:any)=>({...scene,imageSrc:getSceneImage(scene.id)}));
  if(Array.isArray(cur.words))cur.words=sanitizeCurriculumWords(cur.words);
  const existing=new Set((cur.words||[]).map((w:any)=>(w.cleanWord||w.word||'').toLowerCase()));
  cur.words=[...(cur.words||[]),...DEFAULT_WEEK_1_WORDS.filter(dw=>!existing.has(dw.cleanWord.toLowerCase())&&!existing.has(dw.word.toLowerCase()))];
  return cur;
}
const diagnosticFields:Record<string,string>={curriculum:'Lehrplan / Lernwörter',starsCount:'Sterne',streakDays:'Lernserie',pointsState:'Punktestand',skippedExercises:'Offene Aufgaben',pausedSession:'Unterbrochene Übung',miniExamHistory:'Prüfungen',mistakes:'Korrekturen',claimedRewards:'Belohnungen',completedExerciseRecords:'Deutsch-Abschlüsse',mathProgress:'Mathematik-Lernstand',learningAnswers:'Antworten und Entwürfe',storyData:'Geschichten',other:'Sonstige Lernfelder'};
const diagnosticReasons:Record<string,string>={NO_CODE:'Kein gespeicherter Familien-Code.',INVALID_CODE:'Der Code hat ein ungültiges Format oder wurde abgelehnt.',FAMILY_NOT_FOUND:'Kein Cloud-Lernstand zu diesem Code gefunden.',READ_ONLY_OK:'Familie gefunden. Der Test hat nichts gespeichert oder geändert.',SYNC_OK:'Cloud-Lernstand erfolgreich abgeglichen.',RECOVERY_CONFLICT:'Einige Lernfelder sind tatsächlich unterschiedlich bearbeitet. Es wurde nichts überschrieben. Bitte die angegebenen Felder prüfen.',RECOVERY_BACKUP_FAILED:'Die private Sicherung konnte nicht gespeichert werden. Kein Abgleich durchgeführt.',BASELINE_PRESENT:'Eine frühere Synchronisierung ist vorhanden. Bitte die normale Synchronisierung nutzen.',LOCAL_EVIDENCE_DIFFERS:'Lokale Lernnachweise sind nicht vollständig durch die Cloud abgedeckt. Beide Stände bleiben unverändert.',LOCAL_CHANGED_DURING_CHECK:'Während der Prüfung wurde weitergearbeitet. Bitte erneut prüfen.',CONCURRENT_EDIT:'Beide Geräte haben dasselbe Lernfeld unterschiedlich geändert. Kein automatischer Abgleich.',DIFFERENT_LINKED_FAMILY:'Dieses Gerät gehört bereits zu einer anderen verknüpften Familie. Keine automatische Übertragung.',IDENTITY_CHANGED:'Die Geräteverknüpfung hat sich geändert. Bitte neu laden.',TIMEOUT:'Die Cloud-Anfrage hat zu lange gedauert.',NETWORK_ERROR:'Die Cloud-Anfrage konnte nicht abgeschlossen werden.',DATABASE_UNAVAILABLE:'Die Datenbank war vorübergehend nicht erreichbar.',OFFLINE:'Keine Netzwerkverbindung.',UPGRADE_REQUIRED:'Bitte die Anwendung aktualisieren.',CLIENT_ERROR:'Die Geräteprüfung konnte nicht abgeschlossen werden.'};

export default function App() {
  const [legacySyncFields] = useState(existingLocalFields);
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
  const [todayKey,setTodayKey]=useState(()=>viennaDate());
  const calendarWeek=viennaWeek(Date.parse(todayKey+'T12:00:00Z'));
  useEffect(()=>{
    const update=()=>{const next=viennaDate();if(next!==todayKey){setTodayKey(next);setActiveDay(viennaTrainingDay());setDirectTargetTask(null);}};
    const timer=setInterval(update,15000);
    window.addEventListener('focus',update);document.addEventListener('visibilitychange',update);
    return()=>{clearInterval(timer);window.removeEventListener('focus',update);document.removeEventListener('visibilitychange',update);};
  },[todayKey]);
  const currentWeekId = curriculum.id || 'week_1';

  // Persisted points state baseline (survives refresh even before/between exercise syncs)
  const [persistedPointsState, setPersistedPointsState] = useState<{
    pointsToday: number;
    pointsWeek: number;
    cumulativePoints: number;
    lastDate: string;
    rewardAnchor?:number;
    rewardVersion?:number;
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

  // A fixed migration cutoff separates the existing balance from new awards.
  // Calendar days/weeks are Vienna-local, independent of the curriculum tab.
  const pointsState = useMemo(() => {
    return computeRewardPoints(completedRecords, persistedPointsState, Date.now());
  }, [completedRecords, persistedPointsState, todayKey]);
  useEffect(()=>{try{localStorage.setItem('jd_points_state',JSON.stringify(pointsState));}catch{}},[pointsState]);

  const handleRecordCompletedExercise = (record: CompletedExerciseRecord) => {
    const canonicalRecord: CompletedExerciseRecord = {
      ...record,
      taskId: record.taskId || record.id,
      weekId: record.weekId || currentWeekId,
      pointsEarned: record.isVoluntaryRepeat ? 0 : Math.max(0, Math.min(10, Number(record.pointsEarned ?? 4) || 0)),
      completedAt: record.completedAt || Date.now(),
    };

    setCompletedRecords((prev) => {
      const exists = prev.some(
        (r) => r.day === canonicalRecord.day && normalizeWeekId(r.weekId) === normalizeWeekId(canonicalRecord.weekId) && (r.taskId===canonicalRecord.taskId || r.id===canonicalRecord.id || /__lp_\d{4}-\d{2}-\d{2}$/.test(canonicalRecord.taskId!)&&matchesTask(r,canonicalRecord.taskId!))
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

  // Backend persistence & cross-device sync. Only a verified family with a
  // common revision can receive writes; divergent legacy devices are held for review.
  const [cloudCode,setCloudCode]=useState(familyCode);
  const [cloudOpen,setCloudOpen]=useState(false);
  const [cloudInput,setCloudInput]=useState('');
  const [syncStatus,setSyncStatus]=useState<SyncState>('idle');
  const [syncDiagnostic,setSyncDiagnostic]=useState<SyncDiagnostic|null>(null);
  const [diagnosticBusy,setDiagnosticBusy]=useState(false);
  const syncManager=React.useRef<ReturnType<typeof createProgressSynchronizer>|null>(null);
  const vocabularyPlan=useMemo(()=>planWeek(curriculum.words,calendarWeek,curriculum.vocabularySelections),[curriculum,todayKey]);
  const revisionIds=useMemo(()=>dueIds(mastery(curriculum.words,completedRecords,mistakes),vocabularyPlan),[curriculum,completedRecords,mistakes,vocabularyPlan,todayKey]);
  const syncSnapshot=React.useRef<PersistedUserProgress>({});
  syncSnapshot.current={curriculum,starsCount,streakDays,pointsState,skippedExercises,pausedSession,
    miniExamHistory,mistakes,claimedRewards,completedExerciseRecords:completedRecords,
    mathProgress:{...mathProgress,completedTaskIds:[...new Set([...mathProgress.completedTaskIds,...mathCompletedTaskIds])],
      completedRecords:mergeCompletedRecords(mathProgress.completedRecords,mathCompletedRecords)}};
  useEffect(()=>{
    const persist=(key:string,value:any)=>{try{localStorage.setItem(key,JSON.stringify(value));}catch{}};
    const apply=(remote:PersistedUserProgress)=>flushSync(()=>{
      if(remote.learningAnswers)mergeLearningAnswers(remote.learningAnswers);
      if(remote.curriculum){
        const cur=normalizeSyncCurriculum(remote.curriculum);
        setCurriculum(cur);persist('jd_curriculum_v2',cur);
      }
      if(typeof remote.starsCount==='number'){setStarsCount(remote.starsCount);persist('jd_total_stars',remote.starsCount);}
      if(typeof remote.streakDays==='number'){setStreakDays(remote.streakDays);persist('jd_streak_days',remote.streakDays);}
      if(Array.isArray(remote.skippedExercises)){setSkippedExercises(remote.skippedExercises);persist('jd_skipped_queue',remote.skippedExercises);}
      if(remote.pausedSession!==undefined){setPausedSession(remote.pausedSession);persist('jd_paused_session',remote.pausedSession);}
      if(Array.isArray(remote.miniExamHistory)){setMiniExamHistory(remote.miniExamHistory);persist('jd_mini_exam_results',remote.miniExamHistory);}
      if(Array.isArray(remote.mistakes)){setMistakes(remote.mistakes);persist('jd_mistakes_v2',remote.mistakes);}
      if(Array.isArray(remote.claimedRewards)){setClaimedRewards(remote.claimedRewards);persist('jd_claimed_rewards',remote.claimedRewards);}
      if(remote.pointsState){setPersistedPointsState(remote.pointsState);persist('jd_points_state',remote.pointsState);}
      if(Array.isArray(remote.completedExerciseRecords)){
        const records=remote.completedExerciseRecords.map(r=>({...r,taskId:r.taskId||r.id}));
        setCompletedRecords(records);persist('jd_completed_records',records);
      }
      if(remote.mathProgress&&typeof remote.mathProgress==='object'){
        const ids=Array.isArray(remote.mathProgress.completedTaskIds)?remote.mathProgress.completedTaskIds:[];
        const records=Array.isArray(remote.mathProgress.completedRecords)?remote.mathProgress.completedRecords:[];
        setMathCompletedTaskIds(ids);persist(MATH_COMPLETED_TASK_IDS_KEY,ids);
        setMathCompletedRecords(records);persist(MATH_COMPLETED_RECORDS_KEY,records);
        setMathProgress(prev=>{const next={...prev,...remote.mathProgress,completedTaskIds:ids,completedRecords:records};saveMathProgressToStorage(next);return next;});
      }
    });
    const manager=createProgressSynchronizer({read:()=>syncSnapshot.current,apply,status:setSyncStatus,legacyFields:legacySyncFields,identityChanged:setCloudCode,normalizeLegacy:(field,value)=>field==='curriculum'?normalizeSyncCurriculum(value):value,diagnostic:setSyncDiagnostic});
    syncManager.current=manager;manager.start();
    return ()=>{manager.stop();syncManager.current=null;};
  },[]);
  useEffect(()=>{syncManager.current?.notify();},[curriculum,starsCount,streakDays,pointsState,skippedExercises,pausedSession,miniExamHistory,mistakes,claimedRewards,completedRecords,mathProgress,mathCompletedRecords,mathCompletedTaskIds]);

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
      <header className="sticky top-0 z-40 bg-white border-b border-slate-200 print:hidden">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 py-3 flex items-center justify-between gap-3">
          <button onClick={()=>setCurrentView('heute')} className="flex items-center gap-2.5 shrink-0" aria-label="LernPilot Startseite">
            <span className="w-11 h-11 rounded-2xl bg-gradient-to-br from-indigo-600 to-purple-600 text-white flex items-center justify-center shadow-sm"><Rocket size={25}/></span>
            <span className="text-xl font-black tracking-tight">LernPilot</span>
          </button>
          <nav aria-label="Hauptnavigation" className="hidden lg:flex items-center gap-1">
            {([{id:'heute',label:'Start'},{id:'ueben',label:'Deutsch'},{id:'mathe',label:'Mathe'},{id:'schule',label:'Schulaufgaben'},{id:'sterne',label:'Belohnungen'},...(assignedVideos(curriculum.videoAssignments).length?[{id:'videos',label:'Lernvideos'}]:[])] as {id:MainView,label:string}[]).map(item=>{const active=item.id==='ueben'?['ueben','woerter','bildgeschichte'].includes(currentView):currentView===item.id;return <button key={item.id} aria-current={active?'page':undefined} onClick={()=>setCurrentView(item.id)} className={'px-3 py-2 rounded-lg text-sm font-bold whitespace-nowrap '+(active?'bg-violet-600 text-white':'text-slate-600 hover:bg-slate-100')}>{item.label}</button>})}
          </nav>
          <div className="flex items-center gap-2 shrink-0">
            <button onClick={()=>setCloudOpen(v=>!v)} className={'flex items-center gap-1.5 rounded-lg border px-2.5 py-2 text-xs font-semibold '+(syncStatus==='synced'?'bg-emerald-50 text-emerald-800 border-emerald-200':'bg-slate-50 text-slate-600 border-slate-200')} title="Geräte und Synchronisierung" aria-label={'Geräte und Synchronisierung: '+syncLabels[syncStatus]}><Cloud size={16}/><span className="hidden sm:inline">{syncLabels[syncStatus]}</span></button>
            <button onClick={()=>openPrintForDay(activeDay)} className="rounded-lg p-2 text-slate-600 hover:bg-slate-100" title="Arbeitsblatt drucken" aria-label="Arbeitsblatt drucken"><Printer size={19}/></button>
            <button id="btn-parent-dashboard" onClick={()=>setShowParentBackend(true)} className="rounded-lg p-2 text-slate-600 hover:bg-slate-100" aria-label="Elternbereich" title="Elternbereich"><UserRound size={20}/><span className="sr-only">Profil</span></button>
          </div>
        </div>
        <nav aria-label="Mobile Hauptnavigation" className="lg:hidden flex flex-wrap justify-center gap-1 px-3 pb-2">
          {([{id:'heute',label:'Start'},{id:'ueben',label:'Deutsch'},{id:'mathe',label:'Mathe'},{id:'schule',label:'Schulaufgaben'},{id:'sterne',label:'Belohnungen'},...(assignedVideos(curriculum.videoAssignments).length?[{id:'videos',label:'Lernvideos'}]:[])] as {id:MainView,label:string}[]).map(item=>{const active=item.id==='ueben'?['ueben','woerter','bildgeschichte'].includes(currentView):currentView===item.id;return <button key={item.id} aria-current={active?'page':undefined} onClick={()=>setCurrentView(item.id)} className={'px-3 py-2 rounded-lg text-sm font-bold whitespace-nowrap '+(active?'bg-violet-600 text-white':'text-slate-600')}>{item.label}</button>})}
        </nav>
        {['ueben','woerter','bildgeschichte'].includes(currentView)&&<nav aria-label="Deutsch Lernbereiche" className="border-t border-slate-100"><div className="max-w-7xl mx-auto px-4 sm:px-6 flex flex-wrap justify-center sm:justify-start gap-2">{([{id:'ueben',label:'Tagestraining'},{id:'woerter',label:'Wortschatz'},{id:'bildgeschichte',label:'Schreibwerkstatt'}] as {id:MainView,label:string}[]).map(item=><button key={item.id} onClick={()=>setCurrentView(item.id)} aria-current={currentView===item.id?'page':undefined} className={'whitespace-nowrap px-3 py-2.5 text-sm font-semibold border-b-2 '+(currentView===item.id?'border-violet-600 text-violet-800':'border-transparent text-slate-600')}>{item.label}</button>)}</div></nav>}
      </header>
      {cloudOpen&&<div className="max-w-5xl mx-auto w-full px-4 pt-3 print:hidden"><section className="bg-white border border-slate-200 rounded-xl p-4 space-y-3"><div className="flex items-center justify-between gap-2"><h2 className="font-bold">Geräte verbinden</h2><button onClick={()=>setCloudOpen(false)} className="text-sm text-slate-600">Schließen</button></div>
        <p role="status" className={'font-semibold '+(syncStatus==='synced'?'text-emerald-800':'text-slate-700')}>{syncLabels[syncStatus]}</p>
        <p className="text-sm text-slate-600">{syncStatus==='unlinked'?'Auf diesem Gerät ist kein Familien-Code gespeichert. Verwende den privaten Code des Hauptgeräts.':syncStatus==='unknown'?'Zu diesem Code wurde kein Cloud-Lernstand gefunden. Prüfe den Code am Hauptgerät.':syncStatus==='invalid'?'Dieser Familien-Code ist ungültig. Bitte prüfe ihn.':syncStatus==='review'||syncStatus==='conflict'?'Lokaler und Cloud-Lernstand unterscheiden sich. Beide bleiben unverändert. Bitte den Lernstand mit einem Elternteil prüfen.':syncStatus==='unavailable'||syncStatus==='offline'?'Dein Lernstand bleibt auf diesem Gerät gespeichert. Sobald die Verbindung zurück ist, wird der Abgleich erneut versucht.':syncStatus==='pending'?'Änderungen sind lokal gespeichert und warten auf den Cloud-Abgleich.':'Verwende denselben privaten Familien-Code auf beiden Geräten. Teile ihn nicht öffentlich.'}</p>
        {cloudCode&&<><label className="block text-sm font-semibold">Familien-Code<input type="password" readOnly value={cloudCode} className="block border rounded-lg p-2 w-full mt-1" /></label><div className="flex flex-wrap gap-2"><button className="border rounded-lg px-3 py-2 text-sm" onClick={()=>navigator.clipboard.writeText(cloudCode)}>Code kopieren</button><button className="bg-teal-700 text-white rounded-lg px-3 py-2 text-sm" onClick={()=>syncManager.current?.refresh()}>Jetzt synchronisieren</button></div></>}
        {(!cloudCode||syncStatus==='invalid'||syncStatus==='unknown')&&<div><label className="block font-semibold">Familien-Code vom Hauptgerät<input type="password" value={cloudInput} onChange={e=>setCloudInput(e.target.value)} autoComplete="off" className="border rounded-lg p-3 w-full"/></label><button disabled={!/^[a-zA-Z0-9_-]{32,128}$/.test(cloudInput.trim())} onClick={async()=>{if(await syncManager.current?.link(cloudInput))setCloudInput('');}} className="bg-teal-700 text-white rounded-lg p-3 mt-2 disabled:opacity-40">Verbinden</button></div>}
        {(syncStatus==='review'||syncStatus==='conflict')&&<button className="border rounded-lg px-3 py-2 font-semibold" onClick={()=>{const payload={...syncSnapshot.current,learningAnswers:collectLearningAnswers()};const url=URL.createObjectURL(new Blob([JSON.stringify(payload,null,2)],{type:'application/json'}));const a=document.createElement('a');a.href=url;a.download='LernPilot-lokaler-Lernstand.json';a.click();setTimeout(()=>URL.revokeObjectURL(url),1000);}}>Lokalen Lernstand sichern</button>}
        <details className="rounded-xl border border-slate-200 p-4 space-y-3">
          <summary className="font-bold cursor-pointer">Für Eltern: Synchronisierungsdiagnose</summary>
          <p>Prüft die vorhandene Verbindung ausschließlich lesend. Es werden keine Lernstände geändert und keine neue Familie angelegt.</p>
          <button type="button" disabled={diagnosticBusy||syncStatus==='checking'||syncStatus==='syncing'} className="rounded-lg border border-teal-700 text-teal-900 p-3 font-semibold disabled:opacity-50" onClick={async()=>{setDiagnosticBusy(true);try{await syncManager.current?.inspect(cloudInput.trim()||undefined);}finally{setDiagnosticBusy(false);}}}>{diagnosticBusy?'Prüft …':'Verbindung prüfen (ohne Änderungen)'}</button>
          {syncDiagnostic&&<div className="space-y-3" role="status">
            <p className="font-bold">{syncDiagnostic.authenticated?'Familien-Code bestätigt':'Familien-Code nicht bestätigt'}</p>
            <p>{diagnosticReasons[syncDiagnostic.code]||'Die Prüfung konnte nicht abgeschlossen werden. Bitte erneut versuchen.'}</p>
            <p>Diagnose: {syncDiagnostic.code} · {new Date(syncDiagnostic.checkedAt).toLocaleString('de-AT')}</p>
            {syncDiagnostic.cloudRevision&&<p>Letzter Cloud-Stand: {syncDiagnostic.cloudRevision}</p>}
            {syncDiagnostic.differences.length>0&&<p className="font-semibold text-amber-900">Zu prüfen: {syncDiagnostic.differences.map(x=>diagnosticFields[x]||'Sonstige Lernfelder').join(', ')}</p>}
            {syncDiagnostic.local&&syncDiagnostic.cloud&&<div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              {([['Dieses Gerät',syncDiagnostic.local],['Cloud',syncDiagnostic.cloud]] as const).map(([label,data])=><div key={label} className="rounded-xl bg-slate-50 border p-3"><strong>{label}</strong><p>Deutsch: {data.german} · Mathematik: {data.math}</p><p>Punkte: {data.points} · Belohnungen: {data.rewards}</p><p>Antworten/Entwürfe: {data.answers}</p></div>)}
            </div>}
            {cloudCode&&syncStatus==='review'&&syncDiagnostic.code==='LOCAL_EVIDENCE_DIFFERS'&&<div className="rounded-xl border border-teal-200 bg-teal-50 p-3 space-y-2"><p className="font-semibold">Vorhandene Lernstände sicher zusammenführen</p><p>Nur vereinbare Lernnachweise werden zusammengeführt. Bei echten Konflikten bleibt alles unverändert. Vor dem Speichern wird eine private Sicherung erstellt.</p><button type="button" className="bg-teal-700 text-white rounded-lg px-3 py-2 font-semibold" onClick={()=>void syncManager.current?.recover(message=>window.confirm(message))}>Lernstände prüfen und zusammenführen</button></div>}
            <button type="button" className="border rounded-lg px-3 py-2 font-semibold" onClick={()=>{const payload={...syncDiagnostic,origin:window.location.origin};const url=URL.createObjectURL(new Blob([JSON.stringify(payload,null,2)],{type:'application/json'}));const a=document.createElement('a');a.href=url;a.download='LernPilot-Diagnose-ohne-Code.json';a.click();setTimeout(()=>URL.revokeObjectURL(url),1000);}}>Diagnose ohne Familien-Code speichern</button>
          </div>}
          <button type="button" className="border rounded-lg px-3 py-2 font-semibold" onClick={()=>{const payload={...syncSnapshot.current,learningAnswers:collectLearningAnswers()};const url=URL.createObjectURL(new Blob([JSON.stringify(payload,null,2)],{type:'application/json'}));const a=document.createElement('a');a.href=url;a.download='LernPilot-lokaler-Lernstand.json';a.click();setTimeout(()=>URL.revokeObjectURL(url),1000);}}>Lokalen Lernstand privat sichern</button>
        </details>
        {!cloudCode&&syncStatus==='unlinked'&&!cloudInput.trim()&&<details className="border rounded-lg p-3"><summary>Nur für eine völlig neue Familie</summary><button className="border rounded-lg px-3 py-2 font-semibold mt-3" onClick={()=>{if(window.confirm('Nur einen neuen Familien-Code erstellen, wenn deine Familie noch keinen Code besitzt. Der lokale Lernstand wird unter einem neuen Code gesichert. Fortfahren?'))void syncManager.current?.create();}}>Neuen Familien-Code erstellen</button></details>}
      </section></div>}
      {/* Main Dynamic Workspace */}
      <main className="flex-1 flex flex-col items-center justify-start p-3 sm:p-6 w-full">
        {(currentView==='heute'||currentView==='ueben'||currentView==='mathe')&&<p className="text-sm text-slate-600 font-semibold mb-3">Lernwoche ab {new Date(calendarWeek+'T12:00:00Z').toLocaleDateString('de-AT',{timeZone:'Europe/Vienna',day:'2-digit',month:'2-digit',year:'numeric'})}</p>}
        {/* VIEW 1: HEUTE (Today's Mission) */}
        {(() => {
          const daysProgress = calculateAllDaysProgress({
            words: curriculum.words,
            completedRecords,
            pausedSession,
            skippedExercises,
            vocabularyPlan,
            calendarWeek,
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
            vocabularyPlan,
            calendarWeek,
          });

          return (
            <>
              {currentView === 'heute' && (
                <HeuteScreen
                  currentDay={activeDay}
                  learnerName={cloudCode ? (localStorage.getItem('lp_learner_display_name') || 'Jedidiah') : 'Lernprofi'}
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
              {currentView === 'videos' && <AssignedLearningVideos ids={curriculum.videoAssignments||[]} records={completedRecords} onRecord={handleRecordCompletedExercise}/> }
              {currentView === 'schule' && <SchoolHub earnedWeeks={[0,1,2].filter(w=>completedRecords.some(r=>r.id==='school_igel_week_'+w))} onWeeklyReward={w=>{if(!Number.isInteger(w)||w<0||w>2||completedRecords.some(r=>r.id==='school_igel_week_'+w))return;handleRecordCompletedExercise({id:'school_igel_week_'+w,taskId:'school_igel_week_'+w,weekId:currentWeekId,day:'saturday',pointsEarned:10,completedAt:Date.now()});}} />}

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
                  vocabularyPlan={vocabularyPlan}
                  calendarWeek={calendarWeek}
                  revisionIds={revisionIds}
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

      </main>

      {/* FOOTER */}
      <footer className="w-full bg-white border-t border-slate-200 py-3 text-center text-xs text-slate-500 font-bold print:hidden">
        LernPilot · Schritt für Schritt zum Lernerfolg
      </footer>

      {/* MODAL 1: PARENT BACKEND (PIN 1234) */}
      {showParentBackend && (() => {
        const daysProgress = calculateAllDaysProgress({
          words: curriculum.words,
          completedRecords,
          pausedSession,
          skippedExercises,
          vocabularyPlan,
          calendarWeek,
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
            onSelectMathWeek={(week) => setMathProgress(prev => ({ ...prev, currentWeekNumber: week }))}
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




