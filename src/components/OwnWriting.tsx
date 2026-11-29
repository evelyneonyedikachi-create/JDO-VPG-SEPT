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
export async function checkOwnAnswer(text:string,context:string):Promise<{ok:boolean;feedback:string}>{
 try{const r=await fetch('/api/check-learning-answer',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({text,context})});if(!r.ok)throw Error();const j=await r.json();return {ok:j.ok===true,feedback:typeof j.feedback==='string'?j.feedback:'Bitte überprüfe deinen Satz.'}}catch{return {ok:false,feedback:'Die Überprüfung ist gerade nicht verfügbar. Dein Text bleibt gespeichert. Bitte versuche es später erneut.'}}
}
