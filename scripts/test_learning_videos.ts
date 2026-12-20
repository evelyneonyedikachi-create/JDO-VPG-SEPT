import {test} from 'node:test';
import assert from 'node:assert/strict';
import {getReleasedVideos, type LearningVideo} from '../src/data/learningVideos';
const fixture:LearningVideo = {id:'synthetic',title:'Test',subject:'Deutsch',topic:'Test',level:'3. Klasse',durationSeconds:60,objective:'Test',summary:'Test',contentVerified:true,redistributionAuthorized:true,source:'/learning-videos/synthetic.mp4',thumbnail:'/learning-videos/synthetic.webp'};
test('private source inventory is not exposed',()=>assert.deepEqual(getReleasedVideos(),[]));
test('both content verification and redistribution authorization are required',()=>{
 assert.deepEqual(getReleasedVideos([{...fixture,contentVerified:false},{...fixture,redistributionAuthorized:false}]),[]);
 assert.deepEqual(getReleasedVideos([fixture]),[fixture]);
});
test('external, traversal and private album URLs cannot enter playback',()=>{
 assert.deepEqual(getReleasedVideos([{...fixture,source:'https://photos.app.goo.gl/example'},{...fixture,source:'/learning-videos/../private.mp4'},{...fixture,thumbnail:'https://example.com/image.jpg'}]),[]);
});
