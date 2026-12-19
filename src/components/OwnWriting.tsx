import React,{useState,useEffect} from 'react';
export function useSaved<T>(key:string,initial:T){const [v,set]=useState<T>(()=>{try{const raw=localStorage.getItem(key);return raw?JSON.parse(raw):initial}catch{return initial}});useEffect(()=>{try{localStorage.setItem(key,JSON.stringify(v))}catch{}},[key,v]);return [v,set] as const}
export function OwnWriting({id,value,onChange,disabled=false}:{id:string;value:string;onChange:(v:string)=>void;disabled?:boolean}){
 return <div className="space-y-3"><label className="block font-bold text-slate-700">Deine Antwort<textarea disabled={disabled} rows={5} value={value} onChange={e=>onChange(e.target.value)} className="block w-full rounded-xl border-2 border-slate-300 p-4 text-xl leading-relaxed focus:border-teal-600 focus:outline-none" placeholder="Schreibe in deinen eigenen Worten …"/></label></div>
}
export type WritingCoaching={praise:string;original:string;correction:string;challenge:string;example:string;connector:string};
export async function checkOwnAnswer(text:string,context:string,mode?:'story'):Promise<{ok:boolean;feedback:string;unavailable?:boolean;bonus?:boolean;coaching?:WritingCoaching}>{
 try{const r=await fetch('/api/check-learning-answer',{method:'POST',signal:AbortSignal.timeout(28000),headers:{'Content-Type':'application/json'},body:JSON.stringify({text,context,mode})});if(!r.ok)throw Error();const j=await r.json();return {ok:j.ok===true,bonus:j.bonus===true,coaching:j.coaching,feedback:typeof j.feedback==='string'?j.feedback:'Bitte überprüfe deinen Satz.'}}catch{return {ok:false,unavailable:true,feedback:'Die Überprüfung ist gerade nicht verfügbar. Dein Text bleibt gespeichert. Bitte versuche es später erneut.'}}
}

export function ParentWritingReview({onApprove,disabled=false}:{onApprove:()=>void;disabled?:boolean}){
 const [open,setOpen]=useState(false),[pin,setPin]=useState(''),[error,setError]=useState(false);
 if(!open)return <button type="button" disabled={disabled} onClick={()=>setOpen(true)} className="block rounded-xl border-2 border-amber-300 bg-amber-50 px-4 py-3 font-bold text-amber-950">Mit einem Elternteil prüfen</button>;
 return <div className="rounded-xl border-2 border-amber-300 bg-amber-50 p-4 space-y-3"><p className="font-bold">Elternprüfung: Stimmt die Antwort mit der Aufgabe überein? Sind alle verlangten Informationen enthalten und die Sätze verständlich?</p><label className="block font-bold">Eltern-PIN<input type="password" autoComplete="off" value={pin} onChange={e=>{setPin(e.target.value);setError(false)}} className="block rounded-lg border bg-white p-2 mt-1"/></label>{error&&<p role="alert">Der PIN stimmt nicht.</p>}<button type="button" disabled={disabled} onClick={()=>{if(pin.trim()!==(localStorage.getItem('jd_parent_pin')||'1234')){setError(true);return}setPin('');setOpen(false);onApprove()}} className="bg-emerald-700 text-white px-4 py-3 rounded-xl font-bold">Antwort als richtig bestätigen</button><button type="button" onClick={()=>{setOpen(false);setPin('');setError(false)}} className="ml-2 underline">Abbrechen</button></div>
}

