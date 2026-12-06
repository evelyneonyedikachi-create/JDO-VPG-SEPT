import React,{useState} from 'react';
import {OwnWriting,useSaved,checkOwnAnswer,ParentWritingReview} from './OwnWriting';
const lessons=[
  [
    "Tiergruppe",
    "Der Igel ist ein Säugetier. Junge Igel trinken Milch bei ihrer Mutter. Sein Bauch ist mit Fell bedeckt. Auf dem Rücken trägt er Stacheln. Er atmet mit einer Lunge.",
    "Zu welcher Tiergruppe gehört der Igel?",
    "Woran erkennst du, dass ein Igel ein Säugetier ist?",
    "Säugetier, Milch, Mutter, Fell"
  ],
  [
    "Aussehen",
    "Der Igel hat eine spitze Schnauze. Seine Augen sind klein. Er hat vier kurze Beine. Auf seinem Rücken wachsen viele Stacheln. Am Bauch hat er weiches Fell.",
    "Wie sieht der Igel aus?",
    "Was ist der Unterschied zwischen Rücken und Bauch?",
    "Schnauze, Augen, Stacheln, Fell"
  ],
  [
    "Größe",
    "Ein erwachsener Braunbrustigel wird etwa 20 bis 30 Zentimeter lang. Junge Igel sind kleiner. Ihr Gewicht verändert sich beim Wachsen. Im Herbst können Igel zunehmen. Sie brauchen Fett für den Winter.",
    "Wie lang wird ein erwachsener Braunbrustigel?",
    "Warum nimmt ein Igel im Herbst zu?",
    "Zentimeter, wachsen, Fett, Winter"
  ],
  [
    "Lebensraum",
    "Igel leben auch in Österreich. Sie mögen Gärten mit Hecken. Auch Wiesen und Waldränder bieten ihnen Nahrung. Unter Laub finden sie Verstecke. Sie brauchen sichere Wege zwischen ihren Lebensräumen.",
    "Wo leben Igel? Nenne drei Beispiele.",
    "Warum sind Hecken und Laub wichtig?",
    "Garten, Hecke, Wiese, Schutz"
  ],
  [
    "Nahrung",
    "Der Igel sucht in der Nacht nach Futter. Er frisst Käfer und andere Insekten. Auch Larven und Regenwürmer gehören zu seiner Nahrung. Mit seiner Nase findet er Beute. Zum Trinken braucht er Wasser.",
    "Was frisst der Igel? Nenne drei Beispiele.",
    "Wie findet er seine Nahrung?",
    "Käfer, Insekten, Regenwürmer, Nase"
  ],
  [
    "Stacheln",
    "Ein Igel trägt mehrere Tausend Stacheln. Bei Gefahr rollt er sich zusammen. Dabei versteckt er seinen Kopf und seine Beine. Die Stacheln zeigen nach außen. So kann er sich vor vielen Feinden schützen.",
    "Was macht der Igel bei Gefahr?",
    "Wie helfen ihm seine Stacheln?",
    "Stacheln, Kugel, Gefahr, Schutz"
  ],
  [
    "Igelbabys",
    "Igelbabys kommen in einem Nest zur Welt. Sie sind anfangs blind. Ihre ersten Stacheln sind weich. Die Mutter säugt ihre Jungen. Später suchen die jungen Igel selbst Futter.",
    "Wie versorgt die Mutter ihre Jungen?",
    "Was verändert sich, wenn die Jungen größer werden?",
    "Nest, Mutter, Milch, Futter"
  ],
  [
    "Sinne",
    "Der Igel hat einen guten Geruchssinn. Auch sein Gehör hilft ihm bei der Futtersuche. In der Dunkelheit kann er sich orientieren. Er schnuppert am Boden. So entdeckt er kleine Beutetiere.",
    "Welche Sinne helfen dem Igel?",
    "Warum sind diese Sinne in der Nacht wichtig?",
    "Nase, hören, dunkel, Beute"
  ],
  [
    "Nachtaktiv",
    "Am Tag versteckt sich der Igel oft in einem Nest. In der Dämmerung wird er aktiv. Er läuft durch Gärten und sucht Futter. Dabei kann er weite Strecken zurücklegen. Am Morgen sucht er wieder einen Ruheplatz.",
    "Wann ist der Igel meistens aktiv?",
    "Was macht er in der Nacht?",
    "Dämmerung, Nacht, Futter, Ruheplatz"
  ],
  [
    "Winterschlaf",
    "Im Herbst frisst sich der Igel Fettreserven an. Er baut ein geschütztes Nest. Im Winter findet er wenig Nahrung. Deshalb hält er Winterschlaf. Sein Herz schlägt dabei langsamer und sein Körper wird kühler.",
    "Warum hält der Igel Winterschlaf?",
    "Wie bereitet er sich darauf vor?",
    "Herbst, Fett, Nest, Winterschlaf"
  ],
  [
    "Frühling",
    "Wenn es im Frühling wärmer wird, erwachen Igel aus dem Winterschlaf. Sie haben dabei Fettreserven verbraucht. Nun suchen sie wieder Nahrung. Sie trinken Wasser und bewegen sich mehr. Bald finden sie wieder viele Insekten.",
    "Was passiert im Frühling?",
    "Warum braucht der Igel dann Nahrung?",
    "Frühling, erwachen, Nahrung, Wasser"
  ],
  [
    "Gefahren",
    "Straßen können für Igel gefährlich sein. Auch Mähroboter können sie verletzen. Besonders nachts sollten Mähroboter nicht fahren. Ein naturnaher Garten bietet Verstecke. Menschen können Igel schützen, indem sie aufmerksam sind.",
    "Welche Gefahren gibt es für Igel?",
    "Wie können Menschen helfen?",
    "Straße, Mähroboter, Garten, Schutz"
  ],
  [
    "Igel im Garten",
    "Ein Garten mit Hecken bietet dem Igel Schutz. Laubhaufen können ihm als Versteck dienen. Eine flache Schale mit Wasser hilft an trockenen Tagen. Igel brauchen keine Milch. Sie sind Wildtiere und sollen in Freiheit leben.",
    "Was hilft einem Igel im Garten?",
    "Warum soll man einem Igel keine Milch geben?",
    "Hecke, Laub, Wasser, Wildtier"
  ],
  [
    "Steckbrief: Aussehen",
    "Lina liest ein Buch über Igel. Sie sieht die spitze Schnauze und die kleinen Augen. Der Rücken ist mit Stacheln bedeckt. Am Bauch wächst Fell. Lina schreibt die wichtigsten Merkmale auf.",
    "Schreibe zwei Sätze über das Aussehen.",
    "Erkläre ein besonderes Körpermerkmal.",
    "Schnauze, Stacheln, Fell, Rücken"
  ],
  [
    "Steckbrief: Lebensraum",
    "Leo entdeckt einen Igel im Garten. Das Tier läuft an einer Hecke entlang. Dort findet es Insekten und Schutz. Auch Wiesen und Waldränder sind geeignete Lebensräume. Leo lässt den Igel in Ruhe.",
    "Beschreibe den Lebensraum in zwei Sätzen.",
    "Warum braucht der Igel Verstecke?",
    "Garten, Hecke, Wiese, Schutz"
  ],
  [
    "Steckbrief: Nahrung",
    "Mia beobachtet einen Igel aus der Ferne. Er schnuppert zwischen den Blättern. Dort findet er kleine Käfer. Auch Larven und Regenwürmer kann er fressen. Mia weiß nun, dass der Igel vor allem kleine Tiere frisst.",
    "Erkläre in zwei Sätzen, was Igel fressen.",
    "Wie hilft dem Igel seine Nase bei der Nahrungssuche?",
    "Käfer, Larven, Regenwürmer, schnuppern"
  ],
  [
    "Spannende Fakten",
    "Ben erfährt, dass Igel nachts aktiv sind. Bei Gefahr rollen sie sich zusammen. Im Winter halten sie Winterschlaf. Erwachsene Igel tragen mehrere Tausend Stacheln. Ben möchte diese Fakten seiner Klasse erklären.",
    "Wähle zwei spannende Fakten und erkläre sie.",
    "Welcher Fakt gefällt dir besonders und warum?",
    "Nacht, Kugel, Winterschlaf, Stacheln"
  ],
  [
    "Mein Vortrag",
    "Jedidiah bereitet seinen Vortrag über den Igel vor. Zuerst nennt er das Tier und die Tiergruppe. Dann beschreibt er das Aussehen. Danach erzählt er vom Lebensraum und der Nahrung. Zum Schluss nennt er spannende Fakten. Er spricht mit eigenen Worten.",
    "Schreibe einen kurzen Anfang und zwei Sätze über das Aussehen.",
    "Schreibe zwei bis vier Sätze über Lebensraum, Nahrung und Besonderheiten.",
    "zuerst, danach, außerdem, zum Schluss"
  ]
];
const days=['Montag','Dienstag','Mittwoch','Donnerstag','Freitag','Samstag'];
export function MonkeyTraining({onWeeklyReward,earnedWeeks=[]}:{onWeeklyReward?:(week:number)=>void;earnedWeeks?:number[]}){
 const [week,setWeek]=useState(0),[day,setDay]=useState(0);const [drafts,setDrafts]=useSaved<Record<string,string>>('jd_igel_training_drafts_v1',{});const [done,setDone]=useSaved<Record<string,string>>('jd_igel_training_done_v1',{});const [feedback,setFeedback]=useState<Record<string,string>>({});const [busy,setBusy]=useState('');const [approved,setApproved]=useState<Record<string,string>>({});const [offline,setOffline]=useState<Record<string,boolean>>({});
 const lesson=lessons[week*6+day];const count=(w:number)=>Object.keys(done).filter(k=>k.startsWith(w+'-')).length;
 return <section className="bg-white rounded-3xl border border-emerald-200 p-5 sm:p-7 space-y-5"><h2 className="text-3xl font-black text-emerald-900">Igel – Lesen, verstehen und schreiben</h2><p className="text-lg">Jeden Tag zwei Aufgaben. Lies den Text und schreibe deine eigenen Sätze. Jede vollständige Woche bringt 10 Punkte.</p><div className="flex flex-wrap gap-2">{[0,1,2].map(w=><button key={w} onClick={()=>{setWeek(w);setDay(0)}} disabled={w>0&&count(w-1)<12} className={'p-3 rounded-xl border font-bold '+(w===week?'bg-emerald-700 text-white':'bg-slate-50')}>Woche {w+1} · {count(w)}/12 {earnedWeeks.includes(w)?'· 10 Pkt ✓':''}</button>)}</div><div className="flex flex-wrap gap-2">{days.map((d,i)=><button key={d} onClick={()=>setDay(i)} className={'p-3 rounded-xl border font-bold '+(i===day?'bg-indigo-700 text-white':'bg-white')}>{d} {done[week+'-'+i+'-0']&&done[week+'-'+i+'-1']?'✓':''}</button>)}</div><div className="rounded-2xl bg-emerald-50 p-5"><h3 className="text-2xl font-black">{lesson[0]}</h3><p className="text-xl leading-relaxed mt-3">{lesson[1]}</p></div>{[0,1].map(q=>{const id=week+'-'+day+'-'+q;const value=drafts[id]||'';return <article key={id} className="border-2 rounded-2xl p-4 space-y-4"><h3 className="text-2xl font-black text-indigo-800">{q+1}. {lesson[q+2]}</h3>{done[id]?<div className="bg-emerald-50 p-4 rounded-xl"><strong>✓ Erledigt</strong><p>{done[id]}</p></div>:<><div className="bg-amber-50 rounded-xl p-3 text-lg"><b>Wörter-Hilfe:</b> {lesson[4]}<p>Beginne zum Beispiel mit: Der Igel … / Igel können … / Das ist wichtig, weil …</p></div><OwnWriting key={id} id={'igel-'+id} value={value} onChange={v=>{setDrafts(p=>({...p,[id]:v}));setApproved(p=>({...p,[id]:''}));setOffline(p=>({...p,[id]:false}));}}/><button disabled={!!busy||!value.trim()} onClick={async()=>{setBusy(id);const r=await checkOwnAnswer(value,lesson[1]+' Frage: '+lesson[q+2]);setFeedback(p=>({...p,[id]:r.feedback}));setApproved(p=>({...p,[id]:r.ok?value:''}));setOffline(p=>({...p,[id]:!!r.unavailable}));setBusy('')}} className="bg-indigo-600 text-white rounded-xl px-5 py-3 font-bold">{busy===id?'Prüfe …':'Antwort prüfen'}</button>{feedback[id]&&<p className="text-lg font-bold">{feedback[id]}</p>}{offline[id]&&<ParentWritingReview disabled={!value.trim()||!!busy} onApprove={()=>{setApproved(p=>({...p,[id]:value}));setOffline(p=>({...p,[id]:false}));setFeedback(p=>({...p,[id]:'Von einem Elternteil bestätigt.'}))}}/>}<button disabled={!value||approved[id]!==value||!!busy} onClick={()=>{const updated={...done,[id]:value};setDone(updated);if(Object.keys(updated).filter(k=>k.startsWith(week+'-')).length===12)onWeeklyReward?.(week)}} className="bg-emerald-600 disabled:opacity-40 text-white rounded-xl px-5 py-3 font-bold ml-2">Abgeben</button></>}</article>})}{count(week)===12&&<div className="bg-emerald-100 p-4 rounded-xl font-bold">Woche geschafft! {earnedWeeks.includes(week)?'10 Punkte erhalten.':<button onClick={()=>onWeeklyReward?.(week)}>10 Punkte erhalten</button>}</div>}</section>
}
