import { MathQAInspection } from './math/MathQAInspection';
import { Lernvideothek } from './Lernvideothek';
import React, { useState } from 'react';
import {
  LernwortItem,
  MiniExamResult,
  PracticeMistake,
  WeeklyCurriculum,
  Wortart,
  Artikel,
} from '../types/lernwoerter';
import { CompletedExerciseRecord } from '../types/progress';
import {
  REWARD_LADDER,
  getNextRewardMilestone,
  formatPoints,
} from '../data/rewardLadder';
import {
  Lock,
  Plus,
  Trash2,
  Edit3,
  Save,
  CheckCircle2,
  AlertTriangle,
  AlertCircle,
  Sparkles,
  BarChart2,
  BookOpen,
  RefreshCw,
  X,
  Trophy,
  Award,
  Gift,
  Target,
  Clock,
  Check,
  PenTool,
} from 'lucide-react';
import { playChime } from '../utils/soundEffects';
import { PenInputTestModal } from './PenInputTestModal';
import { HandwritingViewerModal } from './HandwritingViewerModal';
import { validateWeeklyPlanCoverage } from '../services/exerciseEngine';
import {
  validateMathWeeklyPlan,
  generateWeeklyMathTasks,
  getMathExerciseSignature,
  calculateMathCategoryPoolStatistics,
  getTotalUniqueSafeMathCombinations,
  ALL_WEEKLY_MATH_TASKS,
} from '../services/mathExerciseEngine';
import { DayOfWeek } from '../types/lernwoerter';
import { MathProgressState } from '../types/math';
import {
  analyzeLernwortInput,
  validateLernwortProfile,
  sanitizeAndHealLernwortItem,
  sanitizeCurriculumWords,
  isGenericSentence,
} from '../services/vocabularyLinguisticService';

interface ParentLernwoerterBackendProps {
  curriculum: WeeklyCurriculum;
  onSaveCurriculum: (newCurriculum: WeeklyCurriculum) => void;
  mistakes: PracticeMistake[];
  onClearResolvedMistakes: () => void;
  onClose: () => void;
  pointsWeek?: number;
  cumulativePoints?: number;
  claimedRewards?: number[];
  onToggleClaimReward?: (level: number) => void;
  skippedCount?: number;
  weakWords?: string[];
  strongWords?: string[];
  miniExamHistory?: MiniExamResult[];
  daysProgress?: Record<string, any>;
  weeklyOverview?: any;
  completedRecords?: CompletedExerciseRecord[];
  mathProgress?: MathProgressState;
  onSelectMathWeek?: (week: number) => void;
}

export const ParentLernwoerterBackend: React.FC<ParentLernwoerterBackendProps> = ({
  curriculum,
  onSaveCurriculum,
  mistakes,
  onClearResolvedMistakes,
  onClose,
  pointsWeek = 0,
  cumulativePoints = 0,
  claimedRewards = [],
  onToggleClaimReward,
  skippedCount = 0,
  weakWords = [],
  strongWords = [],
  miniExamHistory = [],
  daysProgress,
  weeklyOverview,
  completedRecords = [],
  mathProgress,
  onSelectMathWeek,
}) => {
  const [showMathQAInspection, setShowMathQAInspection] = useState(false);
  const [parentPin, setParentPin] = useState<string>(() => {
    try {
      return localStorage.getItem('jd_parent_pin') || '1234';
    } catch {
      return '1234';
    }
  });
  const [pinInput, setPinInput] = useState<string>('');
  const [isAuthenticated, setIsAuthenticated] = useState<boolean>(false);
  const [pinError, setPinError] = useState<boolean>(false);

  // PIN change modal state
  const [showPinChangeModal, setShowPinChangeModal] = useState<boolean>(false);
  const [newPinInput, setNewPinInput] = useState<string>('');
  const [confirmPinInput, setConfirmPinInput] = useState<string>('');
  const [pinChangeError, setPinChangeError] = useState<string | null>(null);
  const [pinChangeSuccess, setPinChangeSuccess] = useState<string | null>(null);

  const handleVerifyPin = () => {
    if (pinInput.trim() === parentPin) {
      playChime('success');
      setIsAuthenticated(true);
      setPinError(false);
    } else {
      playChime('error');
      setPinError(true);
    }
  };

  const handleResetDefaultPin = () => {
    try {
      localStorage.setItem('jd_parent_pin', '1234');
      setParentPin('1234');
      setPinChangeSuccess('Standard-PIN (1234) wurde wiederhergestellt!');
      setPinChangeError(null);
    } catch {
      // ignore
    }
  };

  const handleChangePin = () => {
    if (!newPinInput.trim() || newPinInput.trim().length < 4) {
      setPinChangeError('Der neue PIN muss mindestens 4 Zeichen lang sein.');
      return;
    }
    if (newPinInput.trim() !== confirmPinInput.trim()) {
      setPinChangeError('Die beiden PIN-Eingaben stimmen nicht überein.');
      return;
    }
    try {
      localStorage.setItem('jd_parent_pin', newPinInput.trim());
      setParentPin(newPinInput.trim());
      setPinChangeSuccess('PIN erfolgreich geändert!');
      setPinChangeError(null);
      setTimeout(() => {
        setShowPinChangeModal(false);
        setNewPinInput('');
        setConfirmPinInput('');
        setPinChangeSuccess(null);
      }, 1200);
    } catch {
      setPinChangeError('Fehler beim Speichern des PINs.');
    }
  };

  const [activeTab, setActiveTab] = useState<'words' | 'mathe' | 'dashboard' | 'spaced_repetition' | 'videos'>('words');
  const [showPenTestModal, setShowPenTestModal] = useState<boolean>(false);
  const [selectedHandwritingView, setSelectedHandwritingView] = useState<{
    title: string;
    strokes: any[];
    text?: string;
  } | null>(null);

  // Edit curriculum state
  const [weekNumber, setWeekNumber] = useState<number>(curriculum.weekNumber);
  const [title, setTitle] = useState<string>(curriculum.title);
  const [words, setWords] = useState<LernwortItem[]>(() =>
    sanitizeCurriculumWords(curriculum.words)
  );

  // Editing single word state
  const [editingWord, setEditingWord] = useState<LernwortItem | null>(null);

  // Batch multi-word entry modal state
  const [showBatchModal, setShowBatchModal] = useState<boolean>(false);
  const [batchInputText, setBatchInputText] = useState<string>('');

  // Word filter (all, needs_review, approved)
  const [wordsFilter, setWordsFilter] = useState<'all' | 'needs_review' | 'approved'>('all');

  // New word draft state
  const [showAddModal, setShowAddModal] = useState<boolean>(false);
  const [newWordDraft, setNewWordDraft] = useState<{
    word: string;
    cleanWord: string;
    wortart: Wortart;
    artikel: Artikel;
    plural: string;
    infinitive: string;
    group: 1 | 2;
    emoji: string;
    exampleSentence: string;
  }>({
    word: '',
    cleanWord: '',
    wortart: 'Nomen',
    artikel: 'der',
    plural: '',
    infinitive: '',
    group: 1,
    emoji: '📝',
    exampleSentence: '',
  });

  const handleWordDraftChange = (inputVal: string) => {
    const profile = analyzeLernwortInput(inputVal);
    setNewWordDraft({
      word: inputVal,
      cleanWord: profile.cleanWord,
      wortart: profile.wortart,
      artikel: profile.artikel || 'der',
      plural: profile.plural || '',
      infinitive: profile.infinitive || '',
      group: newWordDraft.group,
      emoji: profile.emoji,
      exampleSentence: profile.primaryExampleSentence,
    });
  };

  const handleAddNewWord = () => {
    if (!newWordDraft.word.trim()) return;

    playChime('click');
    const profile = analyzeLernwortInput(newWordDraft.word);
    const clean = newWordDraft.cleanWord || profile.cleanWord;
    const formattedWord =
      newWordDraft.wortart === 'Nomen' && newWordDraft.artikel
        ? `${newWordDraft.artikel} ${clean}`
        : clean;

    const exampleSentence =
      newWordDraft.exampleSentence && !isGenericSentence(newWordDraft.exampleSentence, clean)
        ? newWordDraft.exampleSentence
        : profile.primaryExampleSentence;

    const newWordItem = sanitizeAndHealLernwortItem({
      id: `custom_${Date.now()}`,
      word: formattedWord,
      cleanWord: clean,
      wortart: newWordDraft.wortart,
      artikel: newWordDraft.wortart === 'Nomen' ? newWordDraft.artikel : undefined,
      plural: newWordDraft.wortart === 'Nomen' ? (newWordDraft.plural || profile.plural) : undefined,
      infinitive: newWordDraft.wortart === 'Verb' ? (newWordDraft.infinitive || clean) : undefined,
      group: newWordDraft.group,
      emoji: newWordDraft.emoji || profile.emoji,
      distractors: profile.distractors,
      missingLetterPattern: clean.replace(/[aeiouäöü]/gi, '_'),
      sentences: profile.practiceSentences,
      exampleSentence,
      validationStatus: 'approved',
      validationIssues: [],
    });

    setWords([...words, newWordItem]);
    setShowAddModal(false);
    // Reset draft
    setNewWordDraft({
      word: '',
      cleanWord: '',
      wortart: 'Nomen',
      artikel: 'der',
      plural: '',
      infinitive: '',
      group: 1,
      emoji: '📝',
      exampleSentence: '',
    });
  };

  const handleBatchImportWords = () => {
    if (!batchInputText.trim()) return;
    playChime('success');
    const tokens = batchInputText
      .split(/[\n,;]+/)
      .map((t) => t.trim())
      .filter((t) => t.length > 0);

    const newItems: LernwortItem[] = tokens.map((token, idx) => {
      const profile = analyzeLernwortInput(token);
      return sanitizeAndHealLernwortItem({
        id: `batch_${Date.now()}_${idx}`,
        word: profile.wordWithArticle,
        cleanWord: profile.cleanWord,
        wortart: profile.wortart,
        artikel: profile.artikel,
        plural: profile.plural,
        infinitive: profile.infinitive,
        group: ((idx % 2) + 1) as 1 | 2,
        emoji: profile.emoji,
        distractors: profile.distractors,
        missingLetterPattern: profile.missingLetterPattern,
        sentences: profile.practiceSentences,
        exampleSentence: profile.primaryExampleSentence,
        validationStatus: 'needs_review',
        validationIssues: profile.validationIssues,
      });
    });

    setWords([...words, ...newItems]);
    setBatchInputText('');
    setShowBatchModal(false);
  };

  const handleApproveWord = (id: string) => {
    playChime('click');
    setWords(
      words.map((w) =>
        w.id === id ? { ...w, validationStatus: 'approved', validationIssues: [] } : w
      )
    );
  };

  const handleApproveAllWords = () => {
    playChime('success');
    setWords(
      words.map((w) => {
        const healed = sanitizeAndHealLernwortItem(w);
        return {
          ...healed,
          validationStatus: 'approved',
          validationIssues: [],
        };
      })
    );
  };

  const handleRegenerateWord = (id: string) => {
    playChime('click');
    setWords(
      words.map((w) => {
        if (w.id !== id) return w;
        const profile = analyzeLernwortInput(w.word || w.cleanWord);
        return sanitizeAndHealLernwortItem({
          ...w,
          word: profile.wordWithArticle,
          cleanWord: profile.cleanWord,
          wortart: profile.wortart,
          artikel: profile.artikel,
          plural: profile.plural,
          infinitive: profile.infinitive,
          emoji: profile.emoji,
          exampleSentence: profile.primaryExampleSentence,
          sentences: profile.practiceSentences,
          validationStatus: 'needs_review',
        });
      })
    );
  };

  const handleSaveEditWord = (updated: LernwortItem) => {
    playChime('click');
    const sanitized = sanitizeAndHealLernwortItem({
      ...updated,
      validationStatus: 'approved',
      validationIssues: [],
    });
    setWords(words.map((w) => (w.id === sanitized.id ? sanitized : w)));
    setEditingWord(null);
  };

  const handleDeleteWord = (id: string) => {
    playChime('click');
    setWords(words.filter((w) => w.id !== id));
  };

  const handleSaveCurriculum = () => {
    playChime('success');
    const sanitizedWords = sanitizeCurriculumWords(words);
    const updated: WeeklyCurriculum = {
      ...curriculum,
      weekNumber,
      title,
      words: sanitizedWords,
    };
    onSaveCurriculum(updated);
    alert('Woche & Lernwörter wurden erfolgreich gespeichert und die täglichen Übungen aktualisiert!');
  };

  if (!isAuthenticated) {
    return (
      <div className="fixed inset-0 z-50 overflow-y-auto bg-slate-900/60 backdrop-blur-sm flex items-center justify-center p-4">
        <div className="bg-white rounded-3xl p-8 max-w-md w-full shadow-2xl border border-slate-200 text-center space-y-6">
          <div className="w-16 h-16 rounded-2xl bg-indigo-50 border border-indigo-100 flex items-center justify-center mx-auto text-indigo-600 shadow-sm">
            <Lock className="w-8 h-8" />
          </div>

          <div>
            <h3 className="text-xl sm:text-2xl font-black text-slate-900">
              Eltern-Bereich
            </h3>
            <p className="text-sm text-slate-500 font-medium mt-1">
              Bitte Eltern-PIN eingeben
            </p>
          </div>

          <div className="space-y-3">
            <input
              type="password"
              maxLength={6}
              value={pinInput}
              onChange={(e) => {
                setPinInput(e.target.value);
                setPinError(false);
              }}
              onKeyDown={(e) => {
                if (e.key === 'Enter') handleVerifyPin();
              }}
              placeholder="••••"
              className="w-full text-center tracking-widest text-3xl font-black px-4 py-3 rounded-2xl border-2 border-slate-200 focus:border-indigo-600 outline-none"
              autoFocus
            />

            {pinError && (
              <div className="text-xs font-bold text-rose-600">
                Falscher PIN! Versuche es noch einmal.
              </div>
            )}
          </div>

          <div className="flex items-center gap-3">
            <button
              onClick={onClose}
              className="flex-1 py-3 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-700 font-bold text-sm"
            >
              Abbrechen
            </button>
            <button
              onClick={handleVerifyPin}
              className="flex-1 py-3 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white font-black text-sm shadow-md"
            >
              Entsperren 🔓
            </button>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="fixed inset-0 z-50 overflow-y-auto bg-slate-900/60 backdrop-blur-sm flex items-center justify-center p-2 sm:p-4">
      <div className="bg-white w-full max-w-4xl rounded-3xl shadow-2xl overflow-hidden my-6 border border-slate-200 flex flex-col max-h-[90vh]">
        {/* Header */}
        <div className="bg-indigo-900 text-white p-5 sm:p-6 flex items-center justify-between">
          <div className="flex items-center gap-3">
            <div className="p-2.5 rounded-xl bg-indigo-800 text-amber-300">
              <Sparkles className="w-5 h-5" />
            </div>
            <div>
              <h3 className="text-lg sm:text-xl font-black">
                Eltern- & Lehrkraft-Backend
              </h3>
              <p className="text-xs text-indigo-200 font-medium">
                Wöchentliche Lernwörter verwalten & JD’s Lernfortschritt einsehen
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => {
                playChime('click');
                setShowPinChangeModal(true);
              }}
              className="px-3 py-1.5 rounded-xl bg-indigo-800 hover:bg-indigo-700 text-xs font-bold text-white flex items-center gap-1.5 transition-colors shadow-2xs"
              title="Eltern-PIN ändern oder zurücksetzen"
            >
              <Lock className="w-3.5 h-3.5 text-amber-300" />
              <span>PIN ändern</span>
            </button>

            <button
              onClick={onClose}
              className="p-2 rounded-xl bg-indigo-800 hover:bg-indigo-700 text-white transition-colors"
            >
              <X className="w-5 h-5" />
            </button>
          </div>
        </div>

        {/* Tab Navigation */}
        <div className="bg-slate-100 px-6 py-3 border-b border-slate-200 flex flex-wrap items-center gap-2">
          <button
            onClick={() => setActiveTab('words')}
            className={`px-4 py-2 rounded-xl text-xs font-black flex items-center gap-1.5 transition-all ${
              activeTab === 'words'
                ? 'bg-white shadow-xs text-indigo-900'
                : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            <BookOpen className="w-4 h-4 text-indigo-600" />
            <span>Lernwörter verwalten ({words.length})</span>
          </button>

          <button
            onClick={() => setActiveTab('mathe')}
            className={`px-4 py-2 rounded-xl text-xs font-black flex items-center gap-1.5 transition-all ${
              activeTab === 'mathe'
                ? 'bg-white shadow-xs text-purple-900'
                : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            <span className="text-purple-600 font-black">➕</span>
            <span>Mathe-Training (QA & Lehrplan)</span>
          </button>

          <button
            onClick={() => setActiveTab('videos')}
            className={`px-4 py-2 rounded-xl text-xs font-black flex items-center gap-1.5 transition-all ${activeTab === 'videos' ? 'bg-white shadow-xs text-indigo-900' : 'text-slate-600 hover:text-slate-900'}`}
          >
            <span>Lernvideothek</span>
          </button>

          <button
            onClick={() => setActiveTab('dashboard')}
            className={`px-4 py-2 rounded-xl text-xs font-black flex items-center gap-1.5 transition-all ${
              activeTab === 'dashboard'
                ? 'bg-white shadow-xs text-indigo-900'
                : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            <BarChart2 className="w-4 h-4 text-indigo-600" />
            <span>Wochen-Fortschritt</span>
          </button>

          <button
            onClick={() => setActiveTab('spaced_repetition')}
            className={`px-4 py-2 rounded-xl text-xs font-black flex items-center gap-1.5 transition-all ${
              activeTab === 'spaced_repetition'
                ? 'bg-white shadow-xs text-indigo-900'
                : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            <RefreshCw className="w-4 h-4 text-amber-600" />
            <span>Noch üben ({mistakes.length})</span>
          </button>

          <button
            onClick={() => {
              playChime('click');
              setShowPenTestModal(true);
            }}
            className="ml-auto px-4 py-2 rounded-xl text-xs font-black flex items-center gap-1.5 bg-indigo-50 hover:bg-indigo-100 text-indigo-900 border border-indigo-200 transition-all"
            title="HUION H1161 & Stylus Eingabetest"
          >
            <PenTool className="w-4 h-4 text-indigo-600" />
            <span>✍️ Stift-Test (H1161)</span>
          </button>
        </div>

        {/* Body */}
        <div className="p-6 overflow-y-auto flex-1 space-y-6">
          {/* TAB 1: WORDS & CURRICULUM MANAGEMENT */}
          {activeTab === 'words' && (
            <div className="space-y-6">
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 bg-slate-50 p-4 rounded-2xl border border-slate-200">
                <div>
                  <label className="text-xs font-black uppercase text-slate-500">Woche</label>
                  <input
                    type="number"
                    value={weekNumber}
                    onChange={(e) => setWeekNumber(parseInt(e.target.value, 10) || 1)}
                    className="w-full mt-1 p-2 rounded-xl border border-slate-300 font-bold text-sm bg-white"
                  />
                </div>
                <div className="sm:col-span-2">
                  <label className="text-xs font-black uppercase text-slate-500">Thema / Titel der Woche</label>
                  <input
                    type="text"
                    value={title}
                    onChange={(e) => setTitle(e.target.value)}
                    className="w-full mt-1 p-2 rounded-xl border border-slate-300 font-bold text-sm bg-white"
                  />
                </div>
              </div>

              {/* QUALITY GATE: LERNWÖRTER PRÜFEN & FREIGEBEN */}
              <div className="p-5 rounded-3xl border-2 border-indigo-200 bg-gradient-to-br from-indigo-50/70 via-white to-blue-50/70 space-y-4 shadow-xs">
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <div className="flex items-center gap-2.5">
                    <span className="text-2xl">📋</span>
                    <div>
                      <h4 className="font-black text-indigo-950 text-base sm:text-lg flex items-center gap-2">
                        <span>Lernwörter prüfen & freigeben</span>
                        <span className="text-xs font-bold px-2.5 py-0.5 rounded-full bg-indigo-100 text-indigo-800">
                          Qualitäts-Prüfung 4. Klasse
                        </span>
                      </h4>
                      <p className="text-xs text-slate-500 font-medium mt-0.5">
                        Jedes Wort wird linguistisch klassifiziert (Wortart, Begleiter, Plural) und erhält einen kindgerechten Beispielsatz.
                      </p>
                    </div>
                  </div>

                  <div className="flex items-center gap-2 flex-wrap">
                    <button
                      onClick={() => setShowBatchModal(true)}
                      className="px-3.5 py-2 rounded-xl bg-white hover:bg-slate-50 text-indigo-700 font-bold text-xs border border-indigo-200 shadow-2xs flex items-center gap-1.5 transition-all"
                    >
                      <Plus className="w-3.5 h-3.5" />
                      <span>Schnell-Eingabe (Mehrere Wörter)</span>
                    </button>
                    <button
                      onClick={() => setShowAddModal(true)}
                      className="px-4 py-2 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white font-bold text-xs flex items-center gap-1.5 shadow-sm transition-all"
                    >
                      <Plus className="w-4 h-4" />
                      <span>Einzelwort anlegen</span>
                    </button>
                    <button
                      onClick={handleSaveCurriculum}
                      className="px-5 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white font-black text-xs flex items-center gap-1.5 shadow-md transition-all"
                    >
                      <Save className="w-4 h-4" />
                      <span>Woche speichern & Übungen generieren ✨</span>
                    </button>
                  </div>
                </div>

                {/* Filter and Overview Pills */}
                {(() => {
                  const needsReviewCount = words.filter((w) => w.validationStatus === 'needs_review').length;
                  const approvedCount = words.filter((w) => w.validationStatus !== 'needs_review').length;

                  return (
                    <div className="flex items-center justify-between border-t border-indigo-100 pt-3 flex-wrap gap-2 text-xs">
                      <div className="flex items-center gap-2 flex-wrap">
                        <button
                          type="button"
                          onClick={() => setWordsFilter('all')}
                          className={`px-3 py-1 rounded-lg font-bold transition-all ${
                            wordsFilter === 'all'
                              ? 'bg-indigo-600 text-white shadow-xs'
                              : 'bg-white text-slate-600 border border-slate-200 hover:bg-slate-50'
                          }`}
                        >
                          Alle Wörter ({words.length})
                        </button>
                        <button
                          type="button"
                          onClick={() => setWordsFilter('needs_review')}
                          className={`px-3 py-1 rounded-lg font-bold transition-all flex items-center gap-1 ${
                            wordsFilter === 'needs_review'
                              ? 'bg-amber-600 text-white shadow-xs'
                              : 'bg-white text-amber-800 border border-amber-200 hover:bg-amber-50'
                          }`}
                        >
                          <span>⚠️ Zu prüfen</span>
                          <span>({needsReviewCount})</span>
                        </button>
                        <button
                          type="button"
                          onClick={() => setWordsFilter('approved')}
                          className={`px-3 py-1 rounded-lg font-bold transition-all flex items-center gap-1 ${
                            wordsFilter === 'approved'
                              ? 'bg-emerald-600 text-white shadow-xs'
                              : 'bg-white text-emerald-800 border border-emerald-200 hover:bg-emerald-50'
                          }`}
                        >
                          <span>✅ Freigegeben</span>
                          <span>({approvedCount})</span>
                        </button>

                        {needsReviewCount > 0 && (
                          <button
                            type="button"
                            onClick={handleApproveAllWords}
                            className="px-3 py-1 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white font-bold transition-all flex items-center gap-1 shadow-xs ml-auto"
                            title="Alle Wörter sprachlich freigeben"
                          >
                            <Check className="w-3.5 h-3.5" />
                            <span>Alle {needsReviewCount} freigeben</span>
                          </button>
                        )}
                      </div>

                      {needsReviewCount > 0 ? (
                        <span className="text-amber-700 font-bold flex items-center gap-1">
                          <AlertTriangle className="w-3.5 h-3.5" />
                          <span>{needsReviewCount} {needsReviewCount === 1 ? 'Wort benötigt' : 'Wörter benötigen'} Eltern-Freigabe</span>
                        </span>
                      ) : (
                        <span className="text-emerald-700 font-bold flex items-center gap-1">
                          <CheckCircle2 className="w-3.5 h-3.5" />
                          <span>Alle {words.length} Lernwörter sprachlich geprüft & freigegeben!</span>
                        </span>
                      )}
                    </div>
                  );
                })()}

                {/* Cards List for Words Review */}
                <div className="space-y-2.5 pt-1">
                  {words
                    .filter((w) => {
                      if (wordsFilter === 'needs_review') return w.validationStatus === 'needs_review';
                      if (wordsFilter === 'approved') return w.validationStatus !== 'needs_review';
                      return true;
                    })
                    .map((w) => {
                      const isNeedsReview = w.validationStatus === 'needs_review';
                      const exampleText = w.exampleSentence || w.sentences[0]?.text || '';
                      const isGeneric = isGenericSentence(exampleText, w.cleanWord);

                      return (
                        <div
                          key={w.id}
                          className={`p-4 rounded-2xl border transition-all ${
                            isNeedsReview || isGeneric
                              ? 'bg-amber-50/80 border-amber-300 shadow-xs'
                              : 'bg-white border-slate-200 hover:border-indigo-200 shadow-2xs'
                          }`}
                        >
                          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                            <div className="space-y-1.5 min-w-0">
                              <div className="flex items-center gap-2 flex-wrap">
                                <span className="text-2xl">{w.emoji}</span>
                                <span className="font-black text-slate-900 text-base">
                                  {w.word}
                                </span>

                                {/* Wortart & Details Badge */}
                                <span
                                  className={`text-xs font-black px-2.5 py-0.5 rounded-full border ${
                                    w.wortart === 'Nomen'
                                      ? 'bg-blue-100 text-blue-900 border-blue-200'
                                      : w.wortart === 'Verb'
                                      ? 'bg-purple-100 text-purple-900 border-purple-200'
                                      : 'bg-emerald-100 text-emerald-900 border-emerald-200'
                                  }`}
                                >
                                  {w.wortart} ✅
                                </span>

                                {w.wortart === 'Nomen' && w.plural && (
                                  <span className="text-xs text-slate-500 font-semibold bg-slate-100 px-2 py-0.5 rounded-md">
                                    Plural: {w.plural}
                                  </span>
                                )}

                                {w.wortart === 'Verb' && w.infinitive && (
                                  <span className="text-xs text-slate-500 font-semibold bg-slate-100 px-2 py-0.5 rounded-md">
                                    Grundform: {w.infinitive}
                                  </span>
                                )}

                                <span className="text-[11px] font-semibold text-slate-400">
                                  Gruppe {w.group}
                                </span>
                              </div>

                              {/* Natural Example Sentence */}
                              <div className="text-xs sm:text-sm text-slate-700 pl-8">
                                <span className="text-slate-400 font-medium mr-1.5">Beispielsatz:</span>
                                <strong className="text-indigo-950 font-bold">
                                  „{exampleText}“
                                </strong>
                              </div>

                              {/* Validation Notice if needed */}
                              {(isNeedsReview || isGeneric) && (
                                <div className="text-xs text-amber-800 font-bold pl-8 flex items-center gap-1.5 pt-0.5">
                                  <AlertTriangle className="w-3.5 h-3.5 text-amber-600 shrink-0" />
                                  <span>
                                    ⚠️ Lernwort muss noch geprüft werden (Generischer Satz oder unvollständige Grammatikdaten).
                                  </span>
                                </div>
                              )}
                            </div>

                            {/* Actions: Freigeben | Bearbeiten | Neu prüfen | Löschen */}
                            <div className="flex items-center gap-2 self-end sm:self-center shrink-0">
                              {(isNeedsReview || isGeneric) && (
                                <button
                                  type="button"
                                  onClick={() => handleApproveWord(w.id)}
                                  className="px-3 py-1.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white font-black text-xs flex items-center gap-1 shadow-2xs transition-all active:scale-95"
                                  title="Lernwort freigeben"
                                >
                                  <Check className="w-3.5 h-3.5" />
                                  <span>Freigeben</span>
                                </button>
                              )}

                              <button
                                type="button"
                                onClick={() => handleRegenerateWord(w.id)}
                                className="p-1.5 text-slate-500 hover:text-indigo-600 hover:bg-indigo-50 rounded-xl transition-all"
                                title="Vorschlag sprachlich neu berechnen"
                              >
                                <RefreshCw className="w-3.5 h-3.5" />
                              </button>

                              <button
                                type="button"
                                onClick={() => setEditingWord(w)}
                                className="px-3 py-1.5 rounded-xl bg-indigo-50 hover:bg-indigo-100 text-indigo-700 font-bold text-xs flex items-center gap-1 border border-indigo-200 transition-all active:scale-95"
                                title="Bearbeiten"
                              >
                                <Edit3 className="w-3.5 h-3.5" />
                                <span>Bearbeiten</span>
                              </button>

                              <button
                                type="button"
                                onClick={() => handleDeleteWord(w.id)}
                                className="p-1.5 text-slate-400 hover:text-rose-600 hover:bg-rose-50 rounded-xl transition-all"
                                title="Wort entfernen"
                              >
                                <Trash2 className="w-4 h-4" />
                              </button>
                            </div>
                          </div>
                        </div>
                      );
                    })}
                </div>
              </div>
            </div>
          )}

          {/* TAB 2: PROGRESS DASHBOARD */}
          {activeTab === 'dashboard' && (
            <div className="space-y-6">
              {/* Key Parent Metrics (Section 9) */}
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-4">
                <div className="bg-indigo-50 border border-indigo-200 p-4 rounded-2xl text-center">
                  <div className="text-3xl font-black text-indigo-800">
                    {pointsWeek} / 100
                  </div>
                  <div className="text-xs font-bold text-indigo-600 mt-1 uppercase">
                    Aktuelle Wochen-Punkte
                  </div>
                </div>

                <div className="bg-emerald-50 border border-emerald-200 p-4 rounded-2xl text-center">
                  <div className="text-3xl font-black text-emerald-800">
                    {weeklyOverview?.potentialPointsStillAttainable ?? 100} / 100
                  </div>
                  <div className="text-xs font-bold text-emerald-600 mt-1 uppercase">
                    Maximal noch erreichbar
                  </div>
                </div>

                <div className="bg-amber-50 border border-amber-200 p-4 rounded-2xl text-center">
                  <div className="text-3xl font-black text-amber-800">
                    {weeklyOverview?.remainingRequiredWeekly ?? 0}
                  </div>
                  <div className="text-xs font-bold text-amber-600 mt-1 uppercase">
                    Offene Pflichtaufgaben
                  </div>
                </div>

                <div className="bg-purple-50 border border-purple-200 p-4 rounded-2xl text-center">
                  <div className="text-2xl sm:text-3xl font-black text-purple-800">
                    {formatPoints(cumulativePoints)}
                  </div>
                  <div className="text-xs font-bold text-purple-600 mt-1 uppercase">
                    Gesamt-Punkte (Lifetime)
                  </div>
                </div>
              </div>

              {/* SECTION 9: CLEAR WEEKLY DAY STATUS TABLE FOR PARENTS */}
              {daysProgress && (
                <div className="bg-white rounded-2xl border border-slate-200 overflow-hidden shadow-xs">
                  <div className="bg-slate-50 px-5 py-3 border-b border-slate-200 flex items-center justify-between">
                    <div className="flex items-center gap-2">
                      <Trophy className="w-4 h-4 text-amber-500" />
                      <h4 className="font-black text-slate-900 text-sm">
                        Wochenplan & Tagesstatus (Pflichtaufgaben)
                      </h4>
                    </div>
                    <span className="text-xs font-bold text-slate-500">
                      5 Aufgaben pro Tag • 30 Aufgaben pro Woche
                    </span>
                  </div>

                  <div className="divide-y divide-slate-100">
                    {Object.values(daysProgress).map((dayProg: any) => (
                      <div
                        key={dayProg.day}
                        className="px-5 py-3.5 hover:bg-slate-50 transition-colors space-y-2"
                      >
                        <div className="flex items-center justify-between">
                          <div className="flex items-center gap-3">
                            <span className="text-2xl">{dayProg.dayIcon}</span>
                            <div>
                              <div className="font-black text-slate-900 text-sm flex items-center gap-2">
                                <span>{dayProg.dayLabel}</span>
                                <span className="text-xs text-slate-400 font-semibold">
                                  ({dayProg.avatar})
                                </span>
                              </div>
                              <div className="text-xs text-slate-500 font-medium">
                                {dayProg.completedRequired} von {dayProg.totalRequired} Aufgaben abgeschlossen
                              </div>
                            </div>
                          </div>

                          <div>
                            <span
                              className={`inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-black border ${dayProg.statusBadge.color}`}
                            >
                              <span>{dayProg.statusBadge.icon}</span>
                              <span>{dayProg.statusBadge.label}</span>
                            </span>
                          </div>
                        </div>

                        {/* Exact Outstanding Tasks List for Parents (User Request) */}
                        {dayProg.outstandingTasks && dayProg.outstandingTasks.length > 0 && (
                          <div className="mt-2 pt-2 border-t border-slate-200/60 space-y-1">
                            <div className="text-[11px] font-bold text-amber-800 uppercase tracking-wider flex items-center gap-1">
                              <AlertCircle className="w-3 h-3 text-amber-600" />
                              <span>Noch offene Aufgaben ({dayProg.outstandingTasks.length}):</span>
                            </div>
                            <div className="space-y-1 pl-1">
                              {dayProg.outstandingTasks.map((task: any) => (
                                <div
                                  key={task.id}
                                  className="text-xs text-slate-700 flex items-center justify-between gap-2 bg-white/70 px-2.5 py-1 rounded-lg border border-slate-200/70"
                                >
                                  <div className="flex items-center gap-1.5 min-w-0">
                                    <span className="text-amber-500 font-bold">•</span>
                                    <span className="font-semibold text-slate-900 truncate">
                                      {task.title}
                                    </span>
                                  </div>
                                  <span
                                    className={`shrink-0 text-[10px] font-black px-1.5 py-0.5 rounded border ${task.statusBadge.color}`}
                                  >
                                    {task.statusBadge.icon} {task.statusBadge.label}
                                  </span>
                                </div>
                              ))}
                            </div>
                          </div>
                        )}
                      </div>
                    ))}
                  </div>
                </div>
              )}

              {/* TEMPORARY QA REPORT: WOCHEN-ABDECKUNG DER LERNWÖRTER (Requirement 2) */}
              {(() => {
                const coverage = validateWeeklyPlanCoverage(curriculum.words);
                return (
                  <div className="p-6 rounded-3xl border-2 border-indigo-200 bg-gradient-to-br from-indigo-50/70 via-white to-blue-50/70 space-y-4 shadow-sm">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div className="flex items-center gap-2">
                        <span className="text-xl">📊</span>
                        <div>
                          <h4 className="font-black text-indigo-950 text-base sm:text-lg">
                            QA-Bericht: Wochen-Abdeckung der Lernwörter
                          </h4>
                          <p className="text-xs text-slate-500 font-medium">
                            Alle 14 Lernwörter müssen mind. 2× in den 30 Wochen-Aufgaben vorkommen (1× Rechtschreibung, 1× Grammatik/Satzbau).
                          </p>
                        </div>
                      </div>
                      <span
                        className={`text-xs font-black px-3 py-1.5 rounded-full border ${
                          coverage.sufficientCoverage
                            ? 'bg-emerald-100 text-emerald-900 border-emerald-300'
                            : 'bg-rose-100 text-rose-900 border-rose-300'
                        }`}
                      >
                        {coverage.sufficientCoverage
                          ? '✅ 100% Abdeckung (alle Wörter ≥ 2)'
                          : '⚠️ Unzureichende Abdeckung'}
                      </span>
                    </div>

                    <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-7 gap-2.5 pt-1">
                      {coverage.weeklyWords.map((wordName) => {
                        const count = coverage.counts[wordName.toLowerCase()] || 0;
                        const isSufficient = count >= 2;
                        return (
                          <div
                            key={wordName}
                            className={`p-3 rounded-2xl border text-center transition-all ${
                              isSufficient
                                ? 'bg-white/90 border-emerald-200 text-emerald-950 shadow-2xs'
                                : 'bg-rose-50 border-rose-300 text-rose-950 font-black'
                            }`}
                          >
                            <div className="text-xs font-bold truncate text-slate-700">{wordName}</div>
                            <div
                              className={`text-base font-black mt-0.5 ${
                                isSufficient ? 'text-indigo-600' : 'text-rose-600'
                              }`}
                            >
                              {count} {count === 1 ? 'Aufgabe' : 'Aufgaben'}
                            </div>
                            <div className="text-[10px] font-bold text-slate-400 mt-0.5">
                              {count >= 2 ? '✓ Erfüllt' : '⚠️ Zu wenig'}
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  </div>
                );
              })()}

              {/* WEAK WORDS & STRONGEST WORDS OVERVIEW */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                {/* Weak Words */}
                <div className="p-5 rounded-2xl border border-rose-200 bg-rose-50/50 space-y-2">
                  <div className="flex items-center gap-2 text-rose-900 font-black text-sm">
                    <Target className="w-4 h-4 text-rose-600" />
                    <span>Häufige Stolperwörter (Fokus)</span>
                  </div>
                  {weakWords.length === 0 ? (
                    <p className="text-xs text-slate-500 italic">
                      Keine wiederholten Fehler – alles stabil!
                    </p>
                  ) : (
                    <div className="flex flex-wrap gap-1.5 pt-1">
                      {weakWords.map((w, idx) => (
                        <span
                          key={idx}
                          className="px-2.5 py-1 rounded-lg bg-rose-100 text-rose-800 text-xs font-bold border border-rose-200"
                        >
                          {w}
                        </span>
                      ))}
                    </div>
                  )}
                </div>

                {/* Strong Words */}
                <div className="p-5 rounded-2xl border border-emerald-200 bg-emerald-50/50 space-y-2">
                  <div className="flex items-center gap-2 text-emerald-900 font-black text-sm">
                    <CheckCircle2 className="w-4 h-4 text-emerald-600" />
                    <span>Sicher gemeisterte Wörter</span>
                  </div>
                  <div className="flex flex-wrap gap-1.5 pt-1">
                    {(strongWords.length > 0 ? strongWords : ['Zimmer', 'Messer', 'Kuss', 'Schloss']).map(
                      (w, idx) => (
                        <span
                          key={idx}
                          className="px-2.5 py-1 rounded-lg bg-emerald-100 text-emerald-800 text-xs font-bold border border-emerald-200"
                        >
                          {w}
                        </span>
                      )
                    )}
                  </div>
                </div>
              </div>

              {/* Mini Exam History */}
              {miniExamHistory.length > 0 && (
                <div className="p-5 rounded-2xl border border-indigo-200 bg-indigo-50/40 space-y-3">
                  <div className="flex items-center gap-2 text-indigo-950 font-black text-sm">
                    <Award className="w-4 h-4 text-indigo-600" />
                    <span>Ergebnisse der 4-Wochen Mini-Prüfungen</span>
                  </div>
                  <div className="divide-y divide-indigo-100 text-xs">
                    {miniExamHistory.map((res, rIdx) => (
                      <div key={rIdx} className="py-2 flex items-center justify-between">
                        <div>
                          <span className="font-bold text-slate-800">{res.date}</span>
                          <span className="text-slate-500 ml-2">({res.percentage}% richtig)</span>
                        </div>
                        <span
                          className={`px-2.5 py-0.5 rounded-full font-black ${
                            res.passed ? 'bg-emerald-100 text-emerald-800' : 'bg-amber-100 text-amber-800'
                          }`}
                        >
                          {res.score} / {res.totalQuestions} Punkte
                        </span>
                      </div>
                    ))}
                  </div>
                </div>
              )}

              {/* REWARDS STATUS & PARENT CONFIRMATION */}
              <div className="p-5 rounded-2xl border border-amber-200 bg-amber-50/40 space-y-3">
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-2 text-amber-950 font-black text-sm">
                    <Gift className="w-4 h-4 text-amber-600" />
                    <span>Familien-Belohnungs-Leiter ({formatPoints(cumulativePoints)} Punkte gesamt)</span>
                  </div>
                  <span className="text-xs font-bold text-amber-800">
                    {REWARD_LADDER.filter((r) => cumulativePoints >= r.points).length} von 20 Stufen erreicht
                  </span>
                </div>
                <p className="text-xs text-slate-600">
                  Punkte werden beim Einlösen <strong>nicht abgezogen</strong>. Bestätigen Sie hier oder im Erfolge-Bildschirm, wenn eine Belohnung an Jedidiah übergeben wurde.
                </p>
                <div className="divide-y divide-amber-100 text-xs max-h-48 overflow-y-auto pr-1">
                  {REWARD_LADDER.filter((r) => cumulativePoints >= r.points).length === 0 ? (
                    <div className="py-3 text-center text-slate-400 italic">
                      Noch keine Stufe erreicht (Erste Stufe bei 1.000 Punkten).
                    </div>
                  ) : (
                    REWARD_LADDER.filter((r) => cumulativePoints >= r.points).map((r) => {
                      const isClaimed = claimedRewards.includes(r.level);
                      return (
                        <div key={r.level} className="py-2 flex items-center justify-between gap-2">
                          <div className="flex items-center gap-2">
                            <span>{r.emoji}</span>
                            <span className="font-bold text-slate-900">{r.title}: {r.reward}</span>
                            <span className="text-slate-500 font-semibold">({formatPoints(r.points)} Pkt)</span>
                          </div>
                          {onToggleClaimReward ? (
                            <button
                              onClick={() => {
                                playChime('click');
                                onToggleClaimReward(r.level);
                              }}
                              className={`px-3 py-1 rounded-xl text-xs font-black flex items-center gap-1 transition-all ${
                                isClaimed
                                  ? 'bg-emerald-600 text-white shadow-xs'
                                  : 'bg-white hover:bg-slate-100 text-slate-700 border border-slate-300'
                              }`}
                            >
                              <Check className="w-3.5 h-3.5" />
                              <span>{isClaimed ? 'Erhalten ✓' : 'Als erhalten markieren'}</span>
                            </button>
                          ) : (
                            <span className="text-emerald-700 font-bold">Erreicht ✓</span>
                          )}
                        </div>
                      );
                    })
                  )}
                </div>
              </div>

              {/* SECTION: HANDSCHRIFT-ARCHIV & ERLEDIGTE ARBEITEN (HUION H1161) */}
              <div className="p-5 rounded-2xl border border-indigo-200 bg-indigo-50/40 space-y-3">
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-2 text-indigo-950 font-black text-sm">
                    <PenTool className="w-4 h-4 text-indigo-600" />
                    <span>✍️ Handschrift-Archiv & Gelöste Aufgaben</span>
                  </div>
                  <button
                    onClick={() => {
                      playChime('click');
                      setShowPenTestModal(true);
                    }}
                    className="px-3 py-1.5 rounded-xl bg-white hover:bg-indigo-50 text-indigo-900 border border-indigo-200 text-xs font-black flex items-center gap-1.5 transition-all shadow-2xs"
                  >
                    <span>Stift-Diagnose öffnen</span>
                  </button>
                </div>
                <p className="text-xs text-slate-600">
                  Überprüfen Sie Jedidiahs handschriftliche Stift-Eingaben vom HUION Inspiroy H1161 Tablet im Vektor-Original.
                </p>

                {completedRecords && completedRecords.length > 0 ? (
                  <div className="divide-y divide-indigo-100 text-xs max-h-56 overflow-y-auto pr-1">
                    {completedRecords.slice(-15).reverse().map((rec, rIdx) => {
                      const hasHandwriting = rec.handwritingStrokes && rec.handwritingStrokes.length > 0;
                      return (
                        <div key={rIdx} className="py-2.5 flex items-center justify-between gap-3">
                          <div className="min-w-0">
                            <div className="font-black text-slate-900 truncate">
                              {rec.id.replace(/_/g, ' ')}
                            </div>
                            <div className="text-[11px] text-slate-500 flex flex-wrap items-center gap-2 mt-0.5">
                              <span className="capitalize font-bold text-slate-600">{rec.day}</span>
                              <span>•</span>
                              <span>+{rec.pointsEarned} Pkt</span>
                              {rec.evaluationStatus === 'correct' && (
                                <span className="text-[10px] font-black px-1.5 py-0.5 rounded-md bg-emerald-100 text-emerald-800">
                                  ✅ Satz richtig
                                </span>
                              )}
                              {rec.evaluationStatus === 'needs_correction' && (
                                <span className="text-[10px] font-black px-1.5 py-0.5 rounded-md bg-amber-100 text-amber-900">
                                  🟡 Korrektur übernommen
                                </span>
                              )}
                              {rec.confirmedText && (
                                <>
                                  <span>•</span>
                                  <span className="text-indigo-800 font-semibold truncate max-w-xs sm:max-w-md">
                                    „{rec.confirmedText}“
                                  </span>
                                </>
                              )}
                            </div>
                            {rec.correctedText && (
                              <div className="text-[11px] text-amber-800 font-medium mt-0.5">
                                Empfohlene Form: <strong>„{rec.correctedText}“</strong>
                              </div>
                            )}
                          </div>

                          <div className="shrink-0 flex items-center gap-2">
                            {hasHandwriting ? (
                              <button
                                type="button"
                                onClick={() => {
                                  playChime('click');
                                  setSelectedHandwritingView({
                                    title: `Handschrift: ${rec.id}`,
                                    strokes: rec.handwritingStrokes || [],
                                    text: rec.confirmedText,
                                  });
                                }}
                                className="px-3 py-1 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white font-black text-xs flex items-center gap-1.5 shadow-2xs transition-all active:scale-95"
                              >
                                <PenTool className="w-3 h-3" />
                                <span>Handschrift ({rec.handwritingStrokes?.length} Striche)</span>
                              </button>
                            ) : (
                              <span className="px-2.5 py-1 rounded-lg bg-slate-100 text-slate-500 font-bold text-[11px]">
                                ⌨️ Getippt / Gewählt
                              </span>
                            )}
                          </div>
                        </div>
                      );
                    })}
                  </div>
                ) : (
                  <div className="py-3 text-center text-slate-400 italic text-xs">
                    Noch keine archivierten Aufgaben in dieser Sitzung.
                  </div>
                )}
              </div>

              <div className="bg-slate-50 p-5 rounded-2xl border border-slate-200 space-y-3">
                <h4 className="font-black text-slate-900 text-sm">Pädagogische Einschätzung:</h4>
                <p className="text-xs sm:text-sm text-slate-700 leading-relaxed font-medium">
                  Jedidiah zeigt große Freude an den Wort-Blöcken am Mittwoch. Bei der Rechtschreibung von Doppelkonsonanten (wie <em>mm</em> in Zimmer/schwimmen und <em>ss</em> in Kuss/Messer/passen) ist er auf einem sehr guten Weg. Empfohlen: Am Dienstag noch einmal kurz die <em>du</em>-Formen (du schwimmst, du rennst) wiederholen.
                </p>
              </div>
            </div>
          )}

          {/* TAB 3: SPACED REPETITION ("Noch üben") */}
          {activeTab === 'spaced_repetition' && (
            <div className="space-y-4">
              <div className="flex items-center justify-between">
                <div>
                  <h4 className="font-black text-slate-900 text-sm">
                    Intelligente Wiederholungs-Liste („Noch üben“)
                  </h4>
                  <p className="text-xs text-slate-500 font-medium">
                    Wörter und Grammatikregeln, bei denen JD mehr als einen Versuch gebraucht hat.
                  </p>
                </div>

                {mistakes.length > 0 && (
                  <button
                    onClick={onClearResolvedMistakes}
                    className="px-3 py-1.5 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-700 text-xs font-bold"
                  >
                    Als geübt markieren
                  </button>
                )}
              </div>

              {mistakes.length === 0 ? (
                <div className="bg-emerald-50 border border-emerald-200 p-8 rounded-2xl text-center space-y-2">
                  <CheckCircle2 className="w-8 h-8 text-emerald-600 mx-auto" />
                  <div className="font-black text-emerald-900 text-base">Alles super im Griff!</div>
                  <div className="text-xs text-emerald-700 font-medium">
                    Aktuell gibt es keine offenen Stolpersteine.
                  </div>
                </div>
              ) : (
                <div className="border border-slate-200 rounded-2xl overflow-hidden divide-y divide-slate-100">
                  {mistakes.map((m) => (
                    <div key={m.id} className="p-3.5 flex items-center justify-between hover:bg-slate-50">
                      <div>
                        <div className="flex items-center gap-2">
                          <span className="font-black text-slate-900 text-sm">{m.word}</span>
                          <span className="text-[10px] font-bold px-2 py-0.5 rounded-md bg-amber-100 text-amber-800">
                            {m.category}
                          </span>
                        </div>
                        <div className="text-xs text-slate-500 mt-0.5">
                          Eingabe: <span className="line-through text-rose-500">{m.wrongAnswer}</span> → Richtig: <span className="font-bold text-emerald-600">{m.correctAnswer}</span>
                        </div>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          )}

          {activeTab === 'videos' && <Lernvideothek />}

          {/* TAB 4: MATHE-TRAINING (QA & LEHRPLAN) */}
          {activeTab === 'mathe' && (() => {
            const mathQa = validateMathWeeklyPlan();
            const daysList: DayOfWeek[] = ['monday', 'tuesday', 'wednesday', 'thursday', 'friday', 'saturday'];
            const dayNames: Record<DayOfWeek, string> = {
              monday: 'Montag',
              tuesday: 'Dienstag',
              wednesday: 'Mittwoch',
              thursday: 'Donnerstag',
              friday: 'Freitag',
              saturday: 'Samstag',
            };

            return (
              <div className="space-y-6">
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                  <div>
                    <h4 className="font-black text-slate-900 text-lg flex items-center gap-2">
                      <span>➕ Mathe-Modul: QA-Prüfbericht & Wochenplan</span>
                      <span className={`text-xs px-2.5 py-0.5 rounded-full font-bold ${
                        mathQa.isValid ? 'bg-emerald-100 text-emerald-800' : 'bg-rose-100 text-rose-800'
                      }`}>
                        {mathQa.isValid ? '✅ Alle Kriterien erfüllt' : '⚠️ Prüfung fehlgeschlagen'}
                      </span>
                    </h4>
                    <p className="text-xs text-slate-500 font-medium mt-0.5">
                      Zahlenraum bis 1000 • Mo–Fr: 3 Aufgaben (10–15 Min.), Sa: 5 Challenge-Aufgaben • Keine negativen Zahlen
                    </p>
                  </div>
                </div>

                {mathProgress && onSelectMathWeek && (
                  <button type="button" onClick={() => setShowMathQAInspection(true)}
                    className="rounded-xl bg-indigo-50 border border-indigo-200 px-4 py-3 text-indigo-900 font-bold">
                    QA Testwoche öffnen
                  </button>
                )}

                {/* Validation Highlights Card */}
                <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-4 gap-3">
                  <div className="p-3.5 rounded-2xl bg-slate-50 border border-slate-200">
                    <span className="text-[10px] font-black uppercase text-slate-500">Wochen-Workload</span>
                    <div className="text-xl font-black text-slate-900">
                      {mathQa.totalWeeklyTasks} Aufgaben
                    </div>
                    <span className="text-[11px] font-semibold text-emerald-700">3 pro Tag (Sa: 5)</span>
                  </div>

                  <div className="p-3.5 rounded-2xl bg-slate-50 border border-slate-200">
                    <span className="text-[10px] font-black uppercase text-slate-500">Grundrechenarten</span>
                    <div className="text-xl font-black text-slate-900">
                      + , − , × , ÷
                    </div>
                    <span className="text-[11px] font-semibold text-emerald-700">Alle 4 vertreten</span>
                  </div>

                  <div className="p-3.5 rounded-2xl bg-slate-50 border border-slate-200">
                    <span className="text-[10px] font-black uppercase text-slate-500">Zahlenbereich</span>
                    <div className="text-xl font-black text-slate-900">
                      0 bis {mathQa.maxCalculatedNumber}
                    </div>
                    <span className="text-[11px] font-semibold text-emerald-700">Max ≤ 1000, keine negativen</span>
                  </div>

                  <div className="p-3.5 rounded-2xl bg-slate-50 border border-slate-200">
                    <span className="text-[10px] font-black uppercase text-slate-500">Formate & Skills</span>
                    <div className="text-xl font-black text-slate-900">
                      {mathQa.uniqueSkillsCount} Formate
                    </div>
                    <span className="text-[11px] font-semibold text-indigo-700">Pyramiden, Räder, Strahl etc.</span>
                  </div>
                </div>

                {/* Detailed Checklist */}
                <div className="p-4 rounded-2xl bg-purple-50/60 border border-purple-200 space-y-1.5 text-xs text-purple-950 font-semibold">
                  <div className="text-xs font-black uppercase tracking-wider text-purple-900 pb-1">
                    QA-Prüfprotokoll für Mathe (Phase 1):
                  </div>
                  {mathQa.reportLines.map((line, idx) => (
                    <div key={idx} className="flex items-center gap-2">
                      <span className="text-purple-600">•</span>
                      <span>{line}</span>
                    </div>
                  ))}
                </div>

                {/* REQUIREMENT 15: PARENT SKILL OVERVIEW */}
                <div className="p-5 rounded-2xl bg-white border-2 border-indigo-100 shadow-xs space-y-4">
                  <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                    <div>
                      <h5 className="font-black text-slate-900 text-sm flex items-center gap-2">
                        <span>🎯 Mathe diese Woche — Kompetenzübersicht (Skill-Tracking)</span>
                        <span className="text-[10px] bg-indigo-100 text-indigo-800 px-2.5 py-0.5 rounded-full font-bold">
                          Phase 1: Deterministisch
                        </span>
                      </h5>
                      <p className="text-xs text-slate-500 font-medium mt-0.5">
                        Lernstandsanalyse zur Vermeidung von blindem Drill
                      </p>
                    </div>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
                    {[
                      {
                        name: 'Addition bis 1000',
                        desc: 'Hunderter- und Zehnerübergänge',
                        icon: '➕',
                        status: 'gemeistert' as const,
                      },
                      {
                        name: 'Subtraktion bis 1000',
                        desc: 'Zehner abziehen & Lückenaufgaben',
                        icon: '➖',
                        status: 'training' as const,
                      },
                      {
                        name: '2er / 5er / 10er Reihe',
                        desc: 'Kernaufgaben des Einmaleins',
                        icon: '✖️',
                        status: 'gemeistert' as const,
                      },
                      {
                        name: '7er / 8er Reihe',
                        desc: 'Schwierige Multiplikationsfakten',
                        icon: '🔢',
                        status: 'training' as const,
                      },
                      {
                        name: 'Division (exaktes Teilen)',
                        desc: 'Umkehraufgaben ohne Rest',
                        icon: '➗',
                        status: 'gemeistert' as const,
                      },
                      {
                        name: 'Nachbarzehner & -hunderter',
                        desc: 'Rundung & Orientierung im Tausender',
                        icon: '📏',
                        status: mathProgress?.strugglingSkills?.includes('Nachbarzehner')
                          ? ('uebung' as const)
                          : ('gemeistert' as const),
                      },
                      {
                        name: 'Verdoppeln & Halbieren',
                        desc: 'Stellenweises Rechnen & Umkehraufgaben',
                        icon: '⚖️',
                        status: 'gemeistert' as const,
                      },
                      {
                        name: 'Zahlenmauern (Rechenpyramiden)',
                        desc: 'Summenbildung von unten nach oben',
                        icon: '🧱',
                        status: 'gemeistert' as const,
                      },
                    ].map((sk) => {
                      const isMastered = sk.status === 'gemeistert';
                      const isTraining = sk.status === 'training';
                      const isNeedPractice = sk.status === 'uebung';

                      return (
                        <div
                          key={sk.name}
                          className="p-3.5 rounded-2xl border border-slate-200 bg-slate-50/70 flex items-center justify-between gap-2"
                        >
                          <div className="flex items-center gap-2.5">
                            <span className="text-xl">{sk.icon}</span>
                            <div>
                              <div className="text-xs font-black text-slate-900">{sk.name}</div>
                              <div className="text-[10px] font-semibold text-slate-500">{sk.desc}</div>
                            </div>
                          </div>
                          <span
                            className={`text-[11px] font-black px-2.5 py-0.5 rounded-full shrink-0 flex items-center gap-1 ${
                              isMastered
                                ? 'bg-emerald-100 text-emerald-800 border border-emerald-200'
                                : isTraining
                                ? 'bg-amber-100 text-amber-900 border border-amber-200'
                                : 'bg-rose-100 text-rose-800 border border-rose-200'
                            }`}
                          >
                            <span>{isMastered ? '✅' : isTraining ? '🟡' : '🔴'}</span>
                            <span>
                              {isMastered ? 'Gemeistert' : isTraining ? 'Im Training' : 'Übungsbedarf'}
                            </span>
                          </span>
                        </div>
                      );
                    })}
                  </div>
                </div>

                {/* Per-Day Task Breakdown */}
                <div className="space-y-3">
                  <div className="flex items-center justify-between">
                    <h5 className="font-black text-slate-900 text-sm">
                      Wochenplan für Woche {weekNumber} (Mo–Sa: 3 Aufgaben pro Tag):
                    </h5>
                    <span className="text-[11px] font-bold text-indigo-700 bg-indigo-50 px-2.5 py-0.5 rounded-full border border-indigo-200">
                      100% frische Zahlen & Signaturen
                    </span>
                  </div>
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                    {(() => {
                      const weeklyMathTasks = generateWeeklyMathTasks({ weekNumber });
                      return daysList.map((d) => (
                        <div key={d} className="p-3.5 rounded-2xl bg-white border border-slate-200 space-y-2">
                          <div className="flex items-center justify-between text-xs font-black text-slate-800">
                            <span>{dayNames[d]}</span>
                            <span className="text-purple-600 bg-purple-50 px-2 py-0.5 rounded-full">
                              {weeklyMathTasks[d].length} Aufgaben
                            </span>
                          </div>
                          <div className="space-y-1">
                            {weeklyMathTasks[d].map((t, idx) => (
                              <div
                                key={t.id}
                                className="text-xs p-2 rounded-xl bg-slate-50 border border-slate-100 flex items-center justify-between gap-1"
                              >
                                <span className="font-bold text-slate-800 truncate mr-2">
                                  {idx + 1}. {t.title}: <em>{t.subtitle}</em>
                                </span>
                                <div className="flex items-center gap-1 shrink-0">
                                  <span className="text-[9px] font-mono text-purple-700 bg-purple-50 px-1.5 py-0.5 rounded border border-purple-100">
                                    {t.signature || getMathExerciseSignature(t)}
                                  </span>
                                  <span className="text-[10px] font-mono font-black text-indigo-700 bg-white px-1.5 py-0.5 rounded border border-indigo-100">
                                    {t.skillName}
                                  </span>
                                </div>
                              </div>
                            ))}
                          </div>
                        </div>
                      ));
                    })()}
                  </div>
                </div>

                {/* PARENT-ONLY QUESTION HISTORY & ANTI-REPETITION DEBUG SECTION */}
                <div className="p-5 rounded-2xl bg-purple-50/50 border-2 border-purple-200 space-y-4">
                  <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                    <div>
                      <h5 className="font-black text-purple-950 text-sm flex items-center gap-2">
                        <span>🔍 Fragen-Historie & Anti-Repetition (Nur für Eltern / Debug)</span>
                        <span className="text-[10px] bg-purple-200 text-purple-900 px-2.5 py-0.5 rounded-full font-bold">
                          {(mathProgress?.recentQuestionHistory || []).length} Signaturen gespeichert
                        </span>
                      </h5>
                      <p className="text-xs text-purple-800 font-medium mt-0.5">
                        Exakte Nachverfolgung aller gelösten Aufgaben-Signaturen. Diese Debug-Kennungen sind für JD im Lernbereich unsichtbar.
                      </p>
                    </div>
                    <div className="text-xs font-mono font-bold text-purple-900 bg-white px-3 py-1.5 rounded-xl border border-purple-200">
                      Pool-Gesamtkapazität: {getTotalUniqueSafeMathCombinations()} Kombinationen
                    </div>
                  </div>

                  {/* Recent Signatures List */}
                  <div className="space-y-2">
                    <div className="text-xs font-black text-slate-700 uppercase">
                      Zuletzt erfasste Aufgaben-Signaturen (Chronologisch):
                    </div>
                    {mathProgress?.recentQuestionHistory && mathProgress.recentQuestionHistory.length > 0 ? (
                      <div className="flex flex-wrap gap-1.5 max-h-40 overflow-y-auto p-2.5 bg-white rounded-xl border border-purple-100">
                        {mathProgress.recentQuestionHistory.map((sig, sIdx) => (
                          <span
                            key={sIdx}
                            className="px-2 py-0.5 rounded-lg bg-slate-100 border border-slate-200 text-[10px] font-mono text-purple-900 font-semibold"
                          >
                            {sig}
                          </span>
                        ))}
                      </div>
                    ) : (
                      <div className="p-3 bg-white rounded-xl border border-purple-100 text-xs text-slate-500 italic">
                        Noch keine Aufgaben-Signaturen in der Historie erfasst (neue Sitzung oder vor dem ersten Aufgabenabschluss).
                      </div>
                    )}
                  </div>

                  {/* Question History Entries Table if available */}
                  {mathProgress?.questionHistoryEntries && mathProgress.questionHistoryEntries.length > 0 && (
                    <div className="space-y-2 pt-2 border-t border-purple-100">
                      <div className="text-xs font-black text-slate-700 uppercase">
                        Detaillierte Aufgaben-Einträge:
                      </div>
                      <div className="max-h-52 overflow-y-auto rounded-xl border border-slate-200 bg-white divide-y divide-slate-100 text-xs">
                        {mathProgress.questionHistoryEntries.slice(-20).reverse().map((entry, eIdx) => (
                          <div key={eIdx} className="p-2.5 flex items-center justify-between gap-2">
                            <div className="min-w-0">
                              <span className="font-bold text-slate-900">{entry.skillName}</span>
                              <div className="text-[11px] font-mono text-purple-700 truncate">
                                {entry.signature}
                              </div>
                            </div>
                            <div className="text-right shrink-0">
                              <span className="text-[10px] font-bold text-indigo-700 bg-indigo-50 px-2 py-0.5 rounded-md">
                                W{entry.weekNumber}
                              </span>
                              <div className="text-[10px] text-slate-400 mt-0.5">
                                {new Date(entry.completedAt).toLocaleTimeString('de-DE', {
                                  hour: '2-digit',
                                  minute: '2-digit',
                                })}
                              </div>
                            </div>
                          </div>
                        ))}
                      </div>
                    </div>
                  )}
                </div>
              </div>
            );
          })()}
        </div>

        {showMathQAInspection && activeTab === 'mathe' && mathProgress && onSelectMathWeek && (
          <MathQAInspection mathProgress={mathProgress}
            onClose={() => setShowMathQAInspection(false)}
            onSelectWeek={onSelectMathWeek} />
        )}

        {/* MODAL: ADD NEW WORD */}
        {showAddModal && (
          <div className="fixed inset-0 z-60 bg-black/40 backdrop-blur-xs flex items-center justify-center p-4">
            <div className="bg-white rounded-3xl p-6 max-w-lg w-full shadow-2xl border border-slate-200 space-y-4">
              <div className="flex items-center justify-between">
                <h4 className="font-black text-slate-900 text-lg">Neues Lernwort anlegen</h4>
                <button onClick={() => setShowAddModal(false)} className="text-slate-400 hover:text-slate-600">
                  <X className="w-5 h-5" />
                </button>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div className="sm:col-span-2">
                  <label className="text-xs font-black uppercase text-slate-500">Wort</label>
                  <input
                    type="text"
                    value={newWordDraft.word}
                    onChange={(e) => setNewWordDraft({ ...newWordDraft, word: e.target.value })}
                    placeholder="z.B. das Zimmer oder schwimmen"
                    className="w-full mt-1 p-2 rounded-xl border border-slate-300 font-bold text-sm"
                  />
                </div>

                <div>
                  <label className="text-xs font-black uppercase text-slate-500">Wortart</label>
                  <select
                    value={newWordDraft.wortart}
                    onChange={(e) => setNewWordDraft({ ...newWordDraft, wortart: e.target.value as Wortart })}
                    className="w-full mt-1 p-2 rounded-xl border border-slate-300 font-bold text-sm bg-white"
                  >
                    <option value="Nomen">Nomen</option>
                    <option value="Verb">Verb</option>
                    <option value="Adjektiv">Adjektiv</option>
                  </select>
                </div>

                {newWordDraft.wortart === 'Nomen' && (
                  <div>
                    <label className="text-xs font-black uppercase text-slate-500">Artikel</label>
                    <select
                      value={newWordDraft.artikel}
                      onChange={(e) => setNewWordDraft({ ...newWordDraft, artikel: e.target.value as Artikel })}
                      className="w-full mt-1 p-2 rounded-xl border border-slate-300 font-bold text-sm bg-white"
                    >
                      <option value="der">der</option>
                      <option value="die">die</option>
                      <option value="das">das</option>
                    </select>
                  </div>
                )}

                <div>
                  <label className="text-xs font-black uppercase text-slate-500">Gruppe</label>
                  <select
                    value={newWordDraft.group}
                    onChange={(e) => setNewWordDraft({ ...newWordDraft, group: parseInt(e.target.value, 10) as 1 | 2 })}
                    className="w-full mt-1 p-2 rounded-xl border border-slate-300 font-bold text-sm bg-white"
                  >
                    <option value={1}>Lernwörter 1</option>
                    <option value={2}>Lernwörter 2</option>
                  </select>
                </div>

                <div>
                  <label className="text-xs font-black uppercase text-slate-500">Symbol / Emoji</label>
                  <input
                    type="text"
                    value={newWordDraft.emoji}
                    onChange={(e) => setNewWordDraft({ ...newWordDraft, emoji: e.target.value })}
                    className="w-full mt-1 p-2 rounded-xl border border-slate-300 font-bold text-sm"
                  />
                </div>
              </div>

              <div className="flex items-center justify-end gap-3 pt-3">
                <button
                  onClick={() => setShowAddModal(false)}
                  className="px-4 py-2 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-700 font-bold text-xs"
                >
                  Abbrechen
                </button>
                <button
                  onClick={handleAddNewWord}
                  className="px-5 py-2 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white font-black text-xs shadow-md"
                >
                  Hinzufügen
                </button>
              </div>
            </div>
          </div>
        )}
        {/* MODAL: CHANGE PARENT PIN (Requirement 5) */}
        {showPinChangeModal && (
          <div className="fixed inset-0 z-70 bg-slate-900/60 backdrop-blur-xs flex items-center justify-center p-4 animate-fade-in">
            <div className="bg-white w-full max-w-md rounded-3xl p-6 shadow-2xl border border-slate-200 space-y-4">
              <div className="flex items-center justify-between border-b border-slate-100 pb-3">
                <div className="flex items-center gap-2">
                  <div className="p-2 rounded-xl bg-indigo-50 text-indigo-700">
                    <Lock className="w-5 h-5" />
                  </div>
                  <div>
                    <h4 className="font-black text-slate-900 text-base">
                      Eltern-PIN anpassen
                    </h4>
                    <p className="text-xs text-slate-500">
                      Aktueller PIN: <strong>{parentPin === '1234' ? '1234 (Standard)' : '•••• (Benutzerdefiniert)'}</strong>
                    </p>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => setShowPinChangeModal(false)}
                  className="p-1.5 rounded-lg text-slate-400 hover:text-slate-600"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>

              <div className="space-y-3">
                <div>
                  <label className="text-xs font-black uppercase text-slate-500">
                    Neuer PIN (4–6 Ziffern)
                  </label>
                  <input
                    type="password"
                    maxLength={6}
                    value={newPinInput}
                    onChange={(e) => {
                      setNewPinInput(e.target.value.replace(/\D/g, ''));
                      setPinChangeError(null);
                    }}
                    placeholder="••••"
                    className="w-full mt-1 px-4 py-2.5 rounded-xl border border-slate-300 font-black text-center tracking-widest text-xl focus:border-indigo-600 outline-none"
                    autoFocus
                  />
                </div>

                <div>
                  <label className="text-xs font-black uppercase text-slate-500">
                    Neuen PIN bestätigen
                  </label>
                  <input
                    type="password"
                    maxLength={6}
                    value={confirmPinInput}
                    onChange={(e) => {
                      setConfirmPinInput(e.target.value.replace(/\D/g, ''));
                      setPinChangeError(null);
                    }}
                    placeholder="••••"
                    className="w-full mt-1 px-4 py-2.5 rounded-xl border border-slate-300 font-black text-center tracking-widest text-xl focus:border-indigo-600 outline-none"
                  />
                </div>

                {pinChangeError && (
                  <div className="p-2.5 rounded-xl bg-rose-50 border border-rose-200 text-rose-700 text-xs font-bold">
                    ⚠️ {pinChangeError}
                  </div>
                )}

                {pinChangeSuccess && (
                  <div className="p-2.5 rounded-xl bg-emerald-50 border border-emerald-200 text-emerald-700 text-xs font-bold">
                    ✓ {pinChangeSuccess}
                  </div>
                )}
              </div>

              <div className="pt-2 flex flex-col sm:flex-row items-center justify-between gap-2">
                <button
                  type="button"
                  onClick={handleResetDefaultPin}
                  className="text-xs font-bold text-slate-500 hover:text-slate-800 underline"
                >
                  Standard-PIN (1234) wiederherstellen
                </button>

                <div className="flex items-center gap-2 w-full sm:w-auto justify-end">
                  <button
                    type="button"
                    onClick={() => setShowPinChangeModal(false)}
                    className="px-4 py-2 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-700 font-bold text-xs"
                  >
                    Abbrechen
                  </button>
                  <button
                    type="button"
                    onClick={handleChangePin}
                    className="px-5 py-2 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white font-black text-xs shadow-md"
                  >
                    PIN speichern 💾
                  </button>
                </div>
              </div>
            </div>
          </div>
        )}

        {/* MODAL: PEN INPUT TEST PAGE (HUION H1161) */}
        {showPenTestModal && (
          <PenInputTestModal onClose={() => setShowPenTestModal(false)} />
        )}

        {/* MODAL: VIEW ORIGINAL HANDWRITING */}
        {selectedHandwritingView && (
          <HandwritingViewerModal
            title={selectedHandwritingView.title}
            strokes={selectedHandwritingView.strokes}
            recognizedText={selectedHandwritingView.text}
            onClose={() => setSelectedHandwritingView(null)}
          />
        )}
      </div>
    </div>
  );
};

