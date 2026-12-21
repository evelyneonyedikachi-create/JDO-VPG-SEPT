import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {getLernwortImage} from '../src/data/lernwortImages';
const dog={id:'w1_bissig',cleanWord:'bissig'};
test('bissig retains the negated example and depicts the positive sense elsewhere',()=>{
 assert.equal(getLernwortImage(dog)?.src,'/lernwoerter/bissig.webp');
 assert.equal(getLernwortImage(dog,'Der Hund ist nicht bissig.')?.src,'/lernwoerter/bissig.webp');
 assert.equal(getLernwortImage(dog,'Der Hund ist gar nicht _____.')?.src,'/lernwoerter/bissig.webp');
 assert.equal(getLernwortImage(dog,'Wir streicheln den Hund lieber nicht, falls er bissig ist.')?.src,'/lernwoerter/bissig-positive.webp');
 assert.equal(getLernwortImage(dog,'')?.src,'/lernwoerter/bissig-positive.webp');
 assert.equal(getLernwortImage({...dog,cleanWord:'Hund'},''),undefined);
});
test('new photo assets are compressed local WebP files',()=>{
 for(const item of [getLernwortImage(dog,''),getLernwortImage({id:'w7_schmatzen',cleanWord:'schmatzen'})]){
  assert.ok(item); const bytes=readFileSync('public'+item.src);
  assert.equal(bytes.subarray(8,12).toString(),'WEBP');
  assert.equal(item.width,800); assert.equal(item.height,800); assert.ok(bytes.length<250000);
 }
});
