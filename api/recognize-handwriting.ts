import {GoogleGenAI} from '@google/genai';
export default async function handler(req:any,res:any){
 const key=process.env.GEMINI_API_KEY;
 if(req.method==='GET')return res.status(200).json({status:'ok',configured:!!key,service:'literal-handwriting'});
 if(req.method!=='POST')return res.status(405).json({text:'',confidence:0,errorCode:'technical_error'});
 const {image,mode='text'}=req.body||{};
 if(typeof image!=='string'||!/^data:image\/png;base64,[a-zA-Z0-9+/=]+$/.test(image)||image.length>4500000)return res.status(400).json({text:'',confidence:0,errorCode:'technical_error'});
 if(!key)return res.status(503).json({text:'',confidence:0,errorCode:'technical_error'});
 const ai=new GoogleGenAI({apiKey:key});
 for(const model of ['gemini-3.1-flash-lite','gemini-flash-latest'])try{
 const r=await ai.models.generateContent({model,contents:[{role:'user',parts:[{inlineData:{mimeType:'image/png',data:image.split(',')[1]}},{text:mode==='math'?'Transcribe handwritten numbers and symbols exactly. Never solve or correct.':'Transcribe handwritten German exactly as written. Preserve spelling, grammar, punctuation and line breaks. Never correct, infer, expand or paraphrase. If unreadable return [unleserlich].'}]}],config:{systemInstruction:'Literal handwriting transcription only. No scene context or expected answer. Return raw text only, no commentary.',temperature:0.1,maxOutputTokens:1500}});
 const text=(r.text||'').trim();if(!text||text==='[unleserlich]')return res.json({text:'',confidence:0,errorCode:'unreadable'});return res.json({text,confidence:0.8});
 }catch(e){console.warn('Handwriting model unavailable',model)}
 return res.status(503).json({text:'',confidence:0,errorCode:'technical_error'});
}
