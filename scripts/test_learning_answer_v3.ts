import {test} from 'node:test';
import assert from 'node:assert/strict';
import {createLearningAnswerHandler} from '../api/check-learning-answer.ts';
function response(){const data:any={statusCode:200};const res:any={setHeader(){},status(code:number){data.statusCode=code;return res;},json(body:any){data.body=body;return res;}};return {data,res};}
const req={method:'POST',body:{text:'Das Kind pflanzt eine Bohne. Dann gießt es die Erde.',context:'Zwei Bilder beschreiben.',mode:'story'}};
const good={ok:true,feedback:'Gut beschrieben.',bonus:true,praise:'Du verbindest die Sätze mit Dann.',original:'Dann gießt es die Erde.',correction:'Dann gießt es die Erde.',challenge:'Versuche es mit weil.',example:'Ich lese, weil es Spaß macht.',connector:'weil',usedConnector:'Dann'};
const noSecret=()=> 'synthetic-only';
test('valid response and identical correction removed',async()=>{const {data,res}=response();await createLearningAnswerHandler(noSecret,()=>async()=>({text:JSON.stringify(good)}),100)(req,res);assert.equal(data.statusCode,200);assert.equal(data.body.bonus,true);assert.equal(data.body.coaching.original,'');assert.equal(data.body.coaching.correction,'');});
test('misspelled connector cannot earn bonus',async()=>{const {data,res}=response();const bad={...good,usedConnector:'Dan'};await createLearningAnswerHandler(noSecret,()=>async()=>({text:JSON.stringify(bad)}),100)({...req,body:{...req.body,text:req.body.text.replace('Dann','Dan')}},res);assert.equal(data.body.bonus,false);});
test('malformed provider reply and quota failure never fabricate success',async()=>{const {data,res}=response();let calls=0;await createLearningAnswerHandler(noSecret,()=>async()=>{calls++;if(calls===1)return {text:'{}'};throw Object.assign(new Error('synthetic quota'),{status:429});},100)(req,res);assert.equal(calls,3);assert.equal(data.statusCode,503);assert.equal(data.body.ok,false);assert.match(data.body.feedback,/Text bleibt gespeichert/);});
test('auth failure stops fallback; key not disclosed',async()=>{const {data,res}=response();let calls=0;await createLearningAnswerHandler(noSecret,()=>async()=>{calls++;throw Object.assign(new Error('synthetic invalid key'),{status:403});},100)(req,res);assert.equal(calls,1);assert.equal(data.statusCode,503);assert.equal(data.body.ok,false);});
test('timeout aborts provider and returns non-fabricated failure',async()=>{const {data,res}=response();let aborted=0;await createLearningAnswerHandler(noSecret,()=>async(params)=>new Promise(resolve=>{params.config.abortSignal.addEventListener('abort',()=>{aborted++;});}),15)(req,res);assert.equal(aborted,3);assert.equal(data.statusCode,503);assert.equal(data.body.ok,false);});


test('incomplete story cannot expose a model solution or award a bonus',async()=>{
 const {data,res}=response();
 await createLearningAnswerHandler(noSecret,()=>async()=>({text:JSON.stringify({...good,ok:false,feedback:'Die fehlende Szene ist: Die Bohne wächst.',example:'Die Bohne wächst, weil sie Wasser bekommt.'})}),100)(req,res);
 assert.equal(data.body.ok,false);assert.equal(data.body.bonus,false);
 assert.equal(data.body.coaching,undefined);assert.doesNotMatch(data.body.feedback,/Bohne|wächst/);
 assert.match(data.body.feedback,/jedem Bild/);
});
test('accepted story without validated connector receives grounded praise and one short correction',async()=>{
 const {data,res}=response();
 const text='Das Kind pflanzt eine Bone in einen Topf. Dan giest es die Erde. Eine kleine Pflanze wechst.';
 const reply={...good,bonus:false,usedConnector:'',praise:'Du hast Dan richtig benutzt!',original:text,correction:'Das Kind pflanzt eine Bohne in einen Topf. Dann gießt es die Erde. Eine kleine Pflanze wächst.'};
 await createLearningAnswerHandler(noSecret,()=>async()=>({text:JSON.stringify(reply)}),100)({...req,body:{...req.body,text}},res);
 assert.equal(data.body.ok,true);assert.equal(data.body.bonus,false);assert.doesNotMatch(data.body.coaching.praise,/Dan/);
 assert.equal(data.body.coaching.original,'Bone');assert.equal(data.body.coaching.correction,'Bohne');
});
test('overlong unalignable rewrite is not shown as a short correction',async()=>{
 const {data,res}=response();
 const text='Das Kind pflanzt eine Bone in einen Topf. Dan giest es die Erde. Eine kleine Pflanze wechst.';
 const reply={...good,bonus:false,usedConnector:'',original:text,correction:'Die Bohne wird gepflanzt und die Pflanze wächst.'};
 await createLearningAnswerHandler(noSecret,()=>async()=>({text:JSON.stringify(reply)}),100)({...req,body:{...req.body,text}},res);
 assert.equal(data.body.coaching.original,'');assert.equal(data.body.coaching.correction,'');
});
