import React, { useMemo, useState, useEffect } from 'react';
import { MonkeyTraining } from './MonkeyTraining';

type PracticeTask =
  | { id: string; type: 'choice'; area: string; prompt: string; options: string[]; answer: string; hint: string }
  | { id: string; type: 'text'; area: string; prompt: string; answer: string; hint: string };

type MonkeyProfile = {
  animalName: string;
  animalGroup: string;
  size: string;
  color: string;
  appearance: string;
  specialFeatures: string;
  habitat: string;
  food: string;
  facts: string;
};

const SCHOOL_TOPICS = {
  deutsch: [
    'Satzarten und Satzzeichen (. ? !)',
    'Wörtliche Rede: Begleitsatz, Doppelpunkt und Redezeichen',
    'Nomen: Artikel, Einzahl/Mehrzahl, Großschreibung, zusammengesetzte Nomen',
    'Verben: Personenformen, Wortstamm, trennbare Verben und Zeitformen',
    'Adjektive: Grundform, Mehrstufe, Meiststufe, als/wie',
    'Umlaute und Ableiten (ä/ö/ü/äu)',
    'Satzbau, freies Schreiben und Bildgeschichten',
    'Leseverständnis: Fragen, richtig/falsch und Informationen finden',
  ],
  mathe: [
    'Zahlenraum bis 1000',
    'Addition und Subtraktion bis 1000',
    'Vorteilhaft rechnen und Rechenwege erklären',
    'Multiplikation und Division',
    'Verdoppeln und Halbieren',
    'Zahlenstrahl, Zahlenfolgen und Nachbarzahlen',
    'Stellenwert H/Z/E und Bündeln',
    'Zahlenmauern, Rechenräder und Rechentabellen',
    'Sachaufgaben und Geldbeträge',
  ],
};

const PRACTICE_TASKS: PracticeTask[] = [
  {
    id: 'punctuation-question',
    type: 'choice',
    area: 'Satzzeichen',
    prompt: 'Welches Satzzeichen gehört ans Ende? „Wie spät ist es__“',
    options: ['.', '?', '!'],
    answer: '?',
    hint: 'Das ist ein Fragesatz.',
  },
  {
    id: 'article-baum',
    type: 'choice',
    area: 'Artikel & Nomen',
    prompt: 'Welcher Artikel passt? ___ Baum',
    options: ['der', 'die', 'das'],
    answer: 'der',
    hint: 'Sprich das Wort mit Artikel laut: der Baum.',
  },
  {
    id: 'verb-laufen',
    type: 'choice',
    area: 'Verben',
    prompt: 'Welche Form passt? „Wir ___ schnell nach Hause.“',
    options: ['laufe', 'läufst', 'laufen'],
    answer: 'laufen',
    hint: 'Bei „wir“ endet das Verb oft auf -en.',
  },
  {
    id: 'adjective-schnell',
    type: 'choice',
    area: 'Adjektive',
    prompt: 'Wie heißt die Mehrstufe von „schnell“?',
    options: ['schneller', 'am schnellsten', 'schnellste'],
    answer: 'schneller',
    hint: 'Grundform → Mehrstufe → Meiststufe.',
  },
  {
    id: 'umlaut-buecher',
    type: 'choice',
    area: 'Ableiten & Umlaute',
    prompt: 'Welche Mehrzahl ist richtig?',
    options: ['die Bucher', 'die Bücher', 'die Büchere'],
    answer: 'die Bücher',
    hint: 'Buch → Bücher.',
  },
  {
    id: 'reading',
    type: 'choice',
    area: 'Leseverständnis',
    prompt: 'Lies: „Lina hat einen kleinen Hund. Jeden Morgen geht sie mit ihm in den Park.“ Wohin geht Lina jeden Morgen?',
    options: ['in die Schule', 'in den Park', 'zum Bahnhof'],
    answer: 'in den Park',
    hint: 'Die Antwort steht direkt im Text.',
  },
];

const INITIAL_PROFILE: MonkeyProfile = {
  animalName: 'Affe',
  animalGroup: 'Säugetier',
  size: 'Je nach Affenart unterschiedlich.',
  color: 'Braun, schwarz, grau oder rötlich – je nach Art.',
  appearance: 'Affen haben Fell, Hände und Füße zum Greifen. Viele haben lange Arme und manche einen langen Schwanz.',
  specialFeatures: 'Viele Affen können sehr gut klettern. Sie sind geschickt und lernen schnell.',
  habitat: 'Viele Affen leben in warmen Wäldern in Afrika, Asien sowie Mittel- und Südamerika. Manche Arten leben auch in offenen Landschaften.',
  food: 'Viele Affen fressen Früchte, Blätter, Samen und manchmal Insekten. Die Nahrung ist je nach Affenart verschieden.',
  facts: 'Viele Affen leben in Gruppen. Sie verständigen sich mit Lauten, Gesichtsausdrücken und Bewegungen. Manche Affen benutzen einfache Werkzeuge.',
};

const PRESENTATION_SENTENCES = [
  'Mein Tier ist der Affe.',
  'Affen sind Säugetiere.',
  'Affen haben Fell und können gut greifen.',
  'Viele Affen leben in warmen Wäldern.',
  'Sie fressen zum Beispiel Früchte, Blätter und Samen.',
  'Viele Affen können sehr gut klettern.',
  'Viele Affen leben in Gruppen und verständigen sich miteinander.',
];

const KEYWORDS = {
  Aussehen: ['Fell', 'lange Arme', 'greifen', 'manche mit Schwanz'],
  Lebensraum: ['warme Wälder', 'Afrika', 'Asien', 'Mittel- und Südamerika'],
  Nahrung: ['Früchte', 'Blätter', 'Samen', 'manchmal Insekten'],
  'Spannende Fakten': ['lebt oft in Gruppen', 'klettert gut', 'lernt schnell', 'kommuniziert mit Lauten und Mimik'],
};

export function SchoolHub({onWeeklyReward,earnedWeeks=[]}:{onWeeklyReward?:(week:number)=>void;earnedWeeks?:number[]}) {
  const [tab, setTab] = useState<'school' | 'presentation'>('presentation');
  const [profile, setProfile] = useState<MonkeyProfile>(() => {
    try {
      const saved = localStorage.getItem('jd_monkey_presentation_profile');
      return saved ? JSON.parse(saved) : INITIAL_PROFILE;
    } catch {
      return INITIAL_PROFILE;
    }
  });
  const [checkedSteps, setCheckedSteps] = useState<string[]>(() => {
    try {
      const saved = localStorage.getItem('jd_monkey_presentation_steps');
      return saved ? JSON.parse(saved) : [];
    } catch {
      return [];
    }
  });
  const [answers, setAnswers] = useState<Record<string, string>>({});
  const [results, setResults] = useState<Record<string, boolean>>({});
  const [practiceSection, setPracticeSection] = useState<keyof typeof KEYWORDS>('Aussehen');
  const [timerSeconds, setTimerSeconds] = useState(0);
  const [timerRunning, setTimerRunning] = useState(false);

  useEffect(() => {
    try {
      localStorage.setItem('jd_monkey_presentation_profile', JSON.stringify(profile));
    } catch {}
  }, [profile]);

  useEffect(() => {
    try {
      localStorage.setItem('jd_monkey_presentation_steps', JSON.stringify(checkedSteps));
    } catch {}
  }, [checkedSteps]);

  useEffect(() => {
    if (!timerRunning) return;
    const id = window.setInterval(() => setTimerSeconds((s) => s + 1), 1000);
    return () => window.clearInterval(id);
  }, [timerRunning]);

  const completedPractice = useMemo(
    () => Object.values(results).filter(Boolean).length,
    [results]
  );

  const toggleStep = (step: string) => {
    setCheckedSteps((prev) =>
      prev.includes(step) ? prev.filter((s) => s !== step) : [...prev, step]
    );
  };

  const formatTime = (seconds: number) => {
    const min = Math.floor(seconds / 60);
    const sec = seconds % 60;
    return `${min}:${String(sec).padStart(2, '0')}`;
  };

  const updateProfile = (key: keyof MonkeyProfile, value: string) => {
    setProfile((prev) => ({ ...prev, [key]: value }));
  };

  const checkTask = (task: PracticeTask) => {
    const raw = answers[task.id] || '';
    const normalized = raw.trim().toLocaleLowerCase('de-DE');
    const expected = task.answer.trim().toLocaleLowerCase('de-DE');
    setResults((prev) => ({ ...prev, [task.id]: normalized === expected }));
  };

  return (
    <div className="w-full max-w-6xl mx-auto space-y-5">
      <section className="bg-white rounded-3xl border border-slate-200 shadow-sm p-5 sm:p-7">
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
          <div>
            <div className="inline-flex items-center gap-2 px-3 py-1.5 rounded-full bg-emerald-50 text-emerald-800 border border-emerald-200 text-sm font-black">
              🏫 Aktueller Schulstoff · 3. Klasse
            </div>
            <h2 className="mt-3 text-3xl sm:text-4xl font-black text-slate-950">Schule & Tier-Präsentation</h2>
            <p className="mt-2 text-base sm:text-lg font-semibold text-slate-600">
              Übungen aus dem aktuellen Schulstoff und Vorbereitung auf die Präsentation über den Affen.
            </p>
          </div>
          <div className="flex bg-slate-100 rounded-2xl p-1.5 border border-slate-200 self-start">
            <button
              onClick={() => setTab('presentation')}
              className={`px-4 py-2.5 rounded-xl font-black text-sm sm:text-base ${tab === 'presentation' ? 'bg-emerald-600 text-white shadow-sm' : 'text-slate-600'}`}
            >
              🐒 Tier-Präsentation
            </button>
            <button
              onClick={() => setTab('school')}
              className={`px-4 py-2.5 rounded-xl font-black text-sm sm:text-base ${tab === 'school' ? 'bg-indigo-600 text-white shadow-sm' : 'text-slate-600'}`}
            >
              📚 Schulstoff
            </button>
          </div>
        </div>
      </section>

      {tab === 'school' && (
        <>
          <section className="grid lg:grid-cols-2 gap-4">
            <div className="bg-white rounded-3xl border border-indigo-100 shadow-sm p-5 sm:p-6">
              <h3 className="text-2xl font-black text-indigo-950">🇩🇪 Deutsch</h3>
              <p className="mt-1 text-slate-600 font-semibold">Aus den aktuell hochgeladenen Schulunterlagen.</p>
              <div className="mt-4 grid gap-2">
                {SCHOOL_TOPICS.deutsch.map((topic) => (
                  <div key={topic} className="px-4 py-3 rounded-2xl bg-indigo-50 border border-indigo-100 font-bold text-slate-800">
                    ✓ {topic}
                  </div>
                ))}
              </div>
            </div>
            <div className="bg-white rounded-3xl border border-purple-100 shadow-sm p-5 sm:p-6">
              <h3 className="text-2xl font-black text-purple-950">➕ Mathe</h3>
              <p className="mt-1 text-slate-600 font-semibold">Zahlenraum bis 1000 und aktuelle Rechenstrategien.</p>
              <div className="mt-4 grid gap-2">
                {SCHOOL_TOPICS.mathe.map((topic) => (
                  <div key={topic} className="px-4 py-3 rounded-2xl bg-purple-50 border border-purple-100 font-bold text-slate-800">
                    ✓ {topic}
                  </div>
                ))}
              </div>
            </div>
          </section>

          <section className="bg-white rounded-3xl border border-slate-200 shadow-sm p-5 sm:p-7">
            <div className="flex items-center justify-between gap-3 flex-wrap">
              <div>
                <p className="text-sm font-black uppercase tracking-wider text-indigo-600">Kurzes Schultraining</p>
                <h3 className="text-2xl sm:text-3xl font-black text-slate-950">6 Aufgaben aus dem aktuellen Stoff</h3>
              </div>
              <div className="px-4 py-2 rounded-2xl bg-emerald-50 border border-emerald-200 font-black text-emerald-800">
                {completedPractice} / {PRACTICE_TASKS.length} richtig
              </div>
            </div>
            <div className="mt-5 grid gap-4">
              {PRACTICE_TASKS.map((task, index) => (
                <div key={task.id} className="rounded-3xl border border-slate-200 p-4 sm:p-5 bg-slate-50/70">
                  <div className="flex items-center gap-3">
                    <span className="w-9 h-9 rounded-xl bg-indigo-600 text-white flex items-center justify-center font-black">{index + 1}</span>
                    <span className="text-xs uppercase tracking-wider font-black text-indigo-600">{task.area}</span>
                  </div>
                  <p className="mt-3 text-xl sm:text-2xl font-black text-slate-950">{task.prompt}</p>
                  {task.type === 'choice' ? (
                    <div className="mt-4 flex flex-wrap gap-2">
                      {task.options.map((option) => (
                        <button
                          key={option}
                          onClick={() => setAnswers((prev) => ({ ...prev, [task.id]: option }))}
                          className={`px-5 py-3 rounded-2xl border-2 font-black text-lg transition-all ${answers[task.id] === option ? 'bg-indigo-600 border-indigo-600 text-white' : 'bg-white border-slate-200 text-slate-800 hover:border-indigo-300'}`}
                        >
                          {option}
                        </button>
                      ))}
                    </div>
                  ) : (
                    <input
                      value={answers[task.id] || ''}
                      onChange={(e) => setAnswers((prev) => ({ ...prev, [task.id]: e.target.value }))}
                      className="mt-4 w-full px-4 py-3 rounded-2xl border-2 border-slate-200 text-lg font-bold"
                    />
                  )}
                  <div className="mt-4 flex items-center gap-3 flex-wrap">
                    <button
                      onClick={() => checkTask(task)}
                      className="px-5 py-3 rounded-2xl bg-indigo-600 text-white font-black"
                    >
                      Antwort prüfen
                    </button>
                    {results[task.id] === true && <span className="font-black text-emerald-700">✅ Richtig!</span>}
                    {results[task.id] === false && (
                      <span className="font-bold text-amber-800">💡 {task.hint}</span>
                    )}
                  </div>
                </div>
              ))}
            </div>
          </section>
        </>
      )}

      {tab === 'presentation' && (
        <>
          <MonkeyTraining onWeeklyReward={onWeeklyReward} earnedWeeks={earnedWeeks}/>
          <section className="bg-gradient-to-br from-emerald-600 to-teal-700 text-white rounded-3xl shadow-md p-6 sm:p-8">
            <div className="grid md:grid-cols-[1fr_auto] gap-6 items-center">
              <div>
                <p className="text-sm uppercase tracking-wider font-black text-emerald-100">Sachunterricht · Präsentationsvorbereitung</p>
                <h3 className="mt-2 text-4xl sm:text-5xl font-black">🐒 Mein Tier: Affe</h3>
                <p className="mt-3 text-lg sm:text-xl font-bold text-emerald-50">
                  Genau nach dem Schul-Steckbrief: Aussehen, Lebensraum, Nahrung und spannende Fakten.
                </p>
              </div>
              <div className="text-8xl sm:text-9xl" aria-hidden="true">🐒</div>
            </div>
          </section>

          <section className="bg-white rounded-3xl border border-slate-200 shadow-sm p-5 sm:p-7">
            <div className="flex items-center justify-between gap-3 flex-wrap">
              <div>
                <p className="text-sm uppercase tracking-wider font-black text-emerald-600">1. Steckbrief</p>
                <h3 className="text-2xl sm:text-3xl font-black text-slate-950">Die Informationen für die Schule</h3>
              </div>
              <span className="px-3 py-2 rounded-xl bg-emerald-50 text-emerald-800 border border-emerald-200 font-black">3. Klasse</span>
            </div>

            <div className="mt-5 grid md:grid-cols-2 gap-4">
              <Field label="Name des Tieres" value={profile.animalName} onChange={(v) => updateProfile('animalName', v)} />
              <Field label="Tiergruppe" value={profile.animalGroup} onChange={(v) => updateProfile('animalGroup', v)} />
              <Field label="Größe" value={profile.size} onChange={(v) => updateProfile('size', v)} />
              <Field label="Farbe" value={profile.color} onChange={(v) => updateProfile('color', v)} />
              <Field label="Aussehen" value={profile.appearance} onChange={(v) => updateProfile('appearance', v)} multiline />
              <Field label="Besondere Merkmale" value={profile.specialFeatures} onChange={(v) => updateProfile('specialFeatures', v)} multiline />
              <Field label="Lebensraum" value={profile.habitat} onChange={(v) => updateProfile('habitat', v)} multiline />
              <Field label="Nahrung" value={profile.food} onChange={(v) => updateProfile('food', v)} multiline />
              <div className="md:col-span-2">
                <Field label="Spannende Fakten" value={profile.facts} onChange={(v) => updateProfile('facts', v)} multiline />
              </div>
            </div>

            <div className="mt-5 p-4 rounded-2xl bg-amber-50 border border-amber-200">
              <p className="font-black text-amber-950">💡 Wichtig bei „Affe“</p>
              <p className="mt-1 font-semibold text-amber-900">
                Es gibt viele verschiedene Affenarten. Größe, Farbe, Lebensraum und Nahrung können sich unterscheiden. Deshalb sind die Angaben bewusst allgemein formuliert.
              </p>
            </div>
          </section>

          <section className="grid lg:grid-cols-2 gap-4">
            <div className="bg-white rounded-3xl border border-slate-200 shadow-sm p-5 sm:p-7">
              <p className="text-sm uppercase tracking-wider font-black text-emerald-600">2. Einfache Sätze</p>
              <h3 className="text-2xl font-black text-slate-950">So kann Jedidiah es sagen</h3>
              <p className="mt-2 font-semibold text-slate-600">Kurze Sätze zum Verstehen und Üben – nicht als langen Text ablesen.</p>
              <div className="mt-4 grid gap-2">
                {PRESENTATION_SENTENCES.map((sentence) => (
                  <div key={sentence} className="px-4 py-3 rounded-2xl bg-emerald-50 border border-emerald-100 text-lg font-bold text-slate-900">
                    {sentence}
                  </div>
                ))}
              </div>
            </div>

            <div className="bg-white rounded-3xl border border-slate-200 shadow-sm p-5 sm:p-7">
              <p className="text-sm uppercase tracking-wider font-black text-teal-600">3. Stichwortzettel</p>
              <h3 className="text-2xl font-black text-slate-950">Nur Stichwörter zum freien Erzählen</h3>
              <div className="mt-4 grid gap-3">
                {Object.entries(KEYWORDS).map(([title, words]) => (
                  <button
                    key={title}
                    onClick={() => setPracticeSection(title as keyof typeof KEYWORDS)}
                    className={`text-left p-4 rounded-2xl border-2 transition-all ${practiceSection === title ? 'border-teal-500 bg-teal-50' : 'border-slate-200 bg-white'}`}
                  >
                    <div className="font-black text-lg text-slate-950">{title}</div>
                    <div className="mt-2 flex flex-wrap gap-2">
                      {words.map((word) => (
                        <span key={word} className="px-3 py-1.5 rounded-full bg-white border border-teal-200 text-sm font-bold text-teal-900">{word}</span>
                      ))}
                    </div>
                  </button>
                ))}
              </div>
            </div>
          </section>

          <section className="bg-white rounded-3xl border border-slate-200 shadow-sm p-5 sm:p-7">
            <p className="text-sm uppercase tracking-wider font-black text-indigo-600">4. Präsentation üben</p>
            <h3 className="text-2xl sm:text-3xl font-black text-slate-950">Sprich frei mit den Stichwörtern</h3>
            <div className="mt-5 grid lg:grid-cols-[1fr_auto] gap-5 items-start">
              <div className="rounded-3xl bg-indigo-50 border-2 border-indigo-100 p-5">
                <p className="text-sm uppercase font-black tracking-wider text-indigo-600">{practiceSection}</p>
                <div className="mt-3 flex flex-wrap gap-3">
                  {KEYWORDS[practiceSection].map((word) => (
                    <span key={word} className="px-4 py-2 rounded-2xl bg-white border border-indigo-200 text-xl font-black text-indigo-950">{word}</span>
                  ))}
                </div>
                <p className="mt-5 text-lg font-bold text-slate-700">
                  Erzähle jetzt 1–3 eigene Sätze zu diesen Stichwörtern. Du musst nicht alles auswendig sagen.
                </p>
              </div>
              <div className="min-w-[220px] rounded-3xl bg-slate-950 text-white p-5 text-center">
                <p className="text-xs uppercase tracking-wider font-black text-slate-300">Übungszeit</p>
                <div className="mt-2 text-5xl font-black tabular-nums">{formatTime(timerSeconds)}</div>
                <div className="mt-4 flex gap-2 justify-center">
                  <button onClick={() => setTimerRunning((v) => !v)} className="px-4 py-2 rounded-xl bg-emerald-500 text-white font-black">
                    {timerRunning ? 'Pause' : 'Start'}
                  </button>
                  <button onClick={() => { setTimerRunning(false); setTimerSeconds(0); }} className="px-4 py-2 rounded-xl bg-white/10 text-white font-black">
                    Neu
                  </button>
                </div>
              </div>
            </div>
          </section>

          <section className="bg-white rounded-3xl border border-slate-200 shadow-sm p-5 sm:p-7">
            <p className="text-sm uppercase tracking-wider font-black text-emerald-600">5. Checkliste</p>
            <h3 className="text-2xl font-black text-slate-950">Bin ich bereit?</h3>
            <div className="mt-4 grid sm:grid-cols-2 gap-3">
              {[
                'Ich kenne den Namen und die Tiergruppe.',
                'Ich kann das Aussehen erklären.',
                'Ich weiß, wo Affen leben.',
                'Ich kann etwas über die Nahrung sagen.',
                'Ich kenne mindestens zwei spannende Fakten.',
                'Ich habe einmal frei mit Stichwörtern geübt.',
              ].map((step) => {
                const checked = checkedSteps.includes(step);
                return (
                  <button
                    key={step}
                    onClick={() => toggleStep(step)}
                    className={`text-left p-4 rounded-2xl border-2 font-bold text-base sm:text-lg transition-all ${checked ? 'bg-emerald-50 border-emerald-300 text-emerald-900' : 'bg-white border-slate-200 text-slate-800'}`}
                  >
                    {checked ? '✅' : '⬜'} {step}
                  </button>
                );
              })}
            </div>
            {checkedSteps.length === 6 && (
              <div className="mt-5 p-5 rounded-3xl bg-gradient-to-r from-emerald-500 to-teal-500 text-white text-center">
                <div className="text-3xl font-black">🎉 Bereit für die Tier-Präsentation!</div>
                <p className="mt-1 font-bold">Jetzt nur noch ruhig mit den Stichwörtern erzählen.</p>
              </div>
            )}
          </section>
        </>
      )}
    </div>
  );
}

function Field({
  label,
  value,
  onChange,
  multiline = false,
}: {
  label: string;
  value: string;
  onChange: (value: string) => void;
  multiline?: boolean;
}) {
  return (
    <label className="block">
      <span className="text-sm uppercase tracking-wider font-black text-slate-500">{label}</span>
      {multiline ? (
        <textarea
          value={value}
          onChange={(e) => onChange(e.target.value)}
          rows={4}
          className="mt-2 w-full rounded-2xl border-2 border-slate-200 bg-slate-50 px-4 py-3 text-base sm:text-lg font-semibold text-slate-900 focus:outline-none focus:border-emerald-400 resize-y"
        />
      ) : (
        <input
          value={value}
          onChange={(e) => onChange(e.target.value)}
          className="mt-2 w-full rounded-2xl border-2 border-slate-200 bg-slate-50 px-4 py-3 text-base sm:text-lg font-semibold text-slate-900 focus:outline-none focus:border-emerald-400"
        />
      )}
    </label>
  );
}
