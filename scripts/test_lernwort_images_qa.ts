import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { DEFAULT_WEEK_1_WORDS } from '../src/data/defaultWeeklyCurriculum';
import { getLernwortImage, LERNWORT_IMAGES } from '../src/data/lernwortImages';

assert.equal(new Set(DEFAULT_WEEK_1_WORDS.map(word => word.id)).size, DEFAULT_WEEK_1_WORDS.length);
assert.equal(Object.keys(LERNWORT_IMAGES).length, DEFAULT_WEEK_1_WORDS.length);
for (const word of DEFAULT_WEEK_1_WORDS) {
  const visual = getLernwortImage(word);
  assert.ok(visual, 'Missing visual: ' + word.id);
  assert.equal(visual.example, word.exampleSentence, 'Example mismatch: ' + word.id);
  assert.ok(visual.src.startsWith('/lernwoerter/'), 'Non-local path');
  assert.ok(visual.width >= 400 && visual.height >= 400, 'Image resolution too low');
  const bytes = readFileSync('public' + visual.src);
  assert.equal(bytes.subarray(0, 4).toString(), 'RIFF');
  assert.equal(bytes.subarray(8, 12).toString(), 'WEBP');
  assert.ok(bytes.length < 250_000, 'Oversized image');
  assert.equal(getLernwortImage({ ...word, cleanWord: 'unrelated' }), undefined);
}
assert.equal(getLernwortImage({id:'missing', cleanWord:'Test'}), undefined);
assert.equal(new Set(Object.values(LERNWORT_IMAGES).map(image => image.src)).size, DEFAULT_WEEK_1_WORDS.length);
console.log('Vocabulary visual coverage passed: ' + DEFAULT_WEEK_1_WORDS.length + ' unique local WebP assets.');
