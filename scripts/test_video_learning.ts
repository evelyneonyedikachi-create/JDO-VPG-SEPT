import {test} from 'node:test';
import assert from 'node:assert/strict';
import {assignedVideos,assignableVideos,watchRecords,videoStatus,assessVideo,playedPercent} from '../src/services/videoLearning';
import {mergeCompletedRecords} from '../src/services/progressReconcile';
import type {LearningVideo} from '../src/data/learningVideos';
const fixture:LearningVideo={id:'synthetic',title:'Synthetic only',subject:'Mathematik',topic:'Zahlen',level:'Test',durationSeconds:60,objective:'Test',summary:'Test',contentVerified:true,redistributionAuthorized:true,source:'/learning-videos/synthetic.mp4',thumbnail:'/learning-videos/synthetic.webp',questions:[{prompt:'1+1?',options:['1','2'],correctIndex:1,explanation:'1+1=2'},{prompt:'2+2?',options:['4','5'],correctIndex:0,explanation:'2+2=4'}]};
const entries=[fixture];
test('assignment requires release and a valid verified question set',()=>{
 assert.deepEqual(assignableVideos(),[]);
 assert.deepEqual(assignedVideos(['synthetic'],entries),entries);
 assert.deepEqual(assignableVideos([{...fixture,redistributionAuthorized:false},{...fixture,questions:[]}]),[]);
 assert.deepEqual(assignedVideos(['unknown'],entries),[]);
});
test('seeking alone does not count as played; watch stages award no points',()=>{
 const ranges={length:2,start:(i:number)=>i===0?0:50,end:(i:number)=>i===0?10:60};
 assert.ok(playedPercent(ranges,60)<34);
 const watched=watchRecords(fixture,90,[],100,entries);
 assert.equal(watched.length,4);assert.ok(watched.every(r=>r.pointsEarned===0));
 assert.equal(videoStatus(fixture,watched).watched,90);
 assert.deepEqual(watchRecords(fixture,90,watched,101,entries),[]);
 assert.deepEqual(watchRecords(fixture,90,[],100),[]);
});
test('quiz requires watching, complete genuine correct answers, one reward across devices',()=>{
 assert.equal(assessVideo(fixture,{0:1,1:0},[],100,entries),null);
 const watched=watchRecords(fixture,90,[],100,entries);
 assert.equal(assessVideo(fixture,{0:1},watched,100,entries),null);
 assert.equal(assessVideo(fixture,{0:0,1:0},watched,100,entries)?.award,null);
 const award=assessVideo(fixture,{0:1,1:0},watched,101,entries)?.award;
 assert.ok(award);assert.equal(award.pointsEarned,2);
 const duplicate=assessVideo(fixture,{0:1,1:0},watched,102,entries)?.award;
 assert.ok(duplicate);assert.equal(mergeCompletedRecords([award],[duplicate]).length,1);
 assert.equal(assessVideo(fixture,{0:1,1:0},[...watched,award],103,entries)?.award,null);
});
