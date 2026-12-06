import React,{useState,useEffect} from 'react';
import {HandwritingCanvas} from './HandwritingCanvas';
import {HandwritingRecognitionConfirmation} from './HandwritingRecognitionConfirmation';
import {recognizeHandwritingStrokes} from '../services/handwritingRecognitionService';
import {Stroke} from '../types/handwriting';
export function useSaved<T>(key:string,initial:T){const [v,set]=useState<T>(()=>{try{const raw=localStorage.getItem(key);return raw?JSON.parse(raw):initial}catch{return initial}});useEffect(()=>{try{localStorage.setItem(key,JSON.stringify(v))}catch{}},[key,v]);return [v,set] as const}
export function OwnWriting({id,value,onChange,disabled=false}:{id:string;value:string;onChange:(v:string)=>void;disabled?:boolean}){
 const [mode,setMode]=useState<'keyboard'|'pen'>('keyboard');const [ink,setInk]=useSaved<Stroke[]>('jd_own_ink_'+id,[]);const [recognized,setRecognized]=useState('');const [busy,setBusy]=useState(false);const [error,setError]=useState('');
 return <div className="space-y-3"><div className="flex gap-2"><button disabled={disabled} onClick={()=>setMode('keyboard')} className={'rounded-xl border px-4 py-2 font-bold '+(mode==='keyboard'?'bg-indigo-600 text-white':'bg-white')}>Tippen</button><button disabled={disabled} onClick={()=>setMode('pen')} className={'rounded-xl border px-4 py-2 font-bold '+(mode==='pen'?'bg-indigo-600 text-white':'bg-white')}>Mit Stift schreiben</button></div>
 {mode==='pen'&&!disabled&&<HandwritingCanvas initialStrokes={ink} linesCount={5} height={380} onStrokesChange={s=>{setInk(s);onChange('');setRecognized('')}} isRecognizing={busy} onRecognizeRequest={async s=>{setBusy(true);setError('');try{const r=await recognizeHandwritingStrokes(s,{language:'de',mode:'text'});if(r.text&&!r.errorCode)setRecognized(r.text);else setError(r.errorMessage||'Bitte versuche es erneut.')}catch{setError('Erkennung nicht verfügbar. Du kannst deine Antwort tippen.')}finally{setBusy(false)}}}/>}
 {recognized&&<HandwritingRecognitionConfirmation recognizedText={recognized} onConfirm={t=>{onChange(t);setRecognized('')}} onRetry={()=>setRecognized('')}/>}
 {error&&<p className="text-amber-800 font-bold">{error}</p>}
 <label className="block font-bold text-slate-700">{mode==='pen'?'Bestätigter Text':'Deine Antwort'}<textarea disabled={disabled} rows={5} value={value} onChange={e=>onChange(e.target.value)} className="block w-full rounded-xl border-2 border-slate-300 p-4 text-xl leading-relaxed" placeholder="Schreibe in deinen eigenen Worten …"/></label></div>
}
export type WritingCoaching={praise:string;original:string;correction:string;challenge:string;example:string;connector:string};
export async function checkOwnAnswer(text:string,context:string,mode?:'story'):Promise<{ok:boolean;feedback:string;unavailable?:boolean;bonus?:boolean;coaching?:WritingCoaching}>{
 try{const r=await fetch('/api/check-learning-answer',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({text,context,mode})});if(!r.ok)throw Error();const j=await r.json();return {ok:j.ok===true,bonus:j.bonus===true,coaching:j.coaching,feedback:typeof j.feedback==='string'?j.feedback:'Bitte überprüfe deinen Satz.'}}catch{return {ok:false,unavailable:true,feedback:'Die Überprüfung ist gerade nicht verfügbar. Dein Text bleibt gespeichert. Bitte versuche es später erneut.'}}
}

export function ParentWritingReview({onApprove,disabled=false}:{onApprove:()=>void;disabled?:boolean}){
 const [open,setOpen]=useState(false),[pin,setPin]=useState(''),[error,setError]=useState(false);
 if(!open)return <button type="button" disabled={disabled} onClick={()=>setOpen(true)} className="block rounded-xl border-2 border-amber-300 bg-amber-50 px-4 py-3 font-bold text-amber-950">Mit einem Elternteil prüfen</button>;
 return <div className="rounded-xl border-2 border-amber-300 bg-amber-50 p-4 space-y-3"><p className="font-bold">Elternprüfung: Stimmt die Antwort mit der Aufgabe überein? Sind alle verlangten Informationen enthalten und die Sätze verständlich?</p><label className="block font-bold">Eltern-PIN<input type="password" autoComplete="off" value={pin} onChange={e=>{setPin(e.target.value);setError(false)}} className="block rounded-lg border bg-white p-2 mt-1"/></label>{error&&<p role="alert">Der PIN stimmt nicht.</p>}<button type="button" disabled={disabled} onClick={()=>{if(pin.trim()!==(localStorage.getItem('jd_parent_pin')||'1234')){setError(true);return}setPin('');setOpen(false);onApprove()}} className="bg-emerald-700 text-white px-4 py-3 rounded-xl font-bold">Antwort als richtig bestätigen</button><button type="button" onClick={()=>{setOpen(false);setPin('');setError(false)}} className="ml-2 underline">Abbrechen</button></div>
}
