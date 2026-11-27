'use strict';

const assert = require('assert');
const fs = require('fs');
const path = require('path');
const { parseManuscript } = require('../scripts/lib/parse_manuscript');

const FIXTURES = path.join(__dirname, 'fixtures');

function load(name) {
  return fs.readFileSync(path.join(FIXTURES, name), 'utf8');
}

function run(name, expected) {
  const parsed = parseManuscript(load(name));
  console.log(`\n--- ${name} ---`);
  console.log('category:', parsed.category);
  console.log('titleCandidates:', parsed.titleCandidates.length);
  console.log('photoNumbers:', parsed.photoNumbers.join(','));
  console.log('tags:', parsed.tags.length);
  console.log('bloggerBlanks:', parsed.bloggerBlanks.length);
  const subtitles = parsed.bodyBlocks.filter((b) => b.type === 'subtitle');
  console.log(
    'subtitles:',
    subtitles.map((s) => `${s.confidence}:${s.text}`).join(' | ')
  );

  assert.strictEqual(parsed.category, expected.category, `${name}: category`);
  assert.strictEqual(
    parsed.titleCandidates.length,
    expected.titleCandidates,
    `${name}: titleCandidates count`
  );
  assert.deepStrictEqual(parsed.photoNumbers, expected.photoNumbers, `${name}: photoNumbers`);
  assert.strictEqual(parsed.tags.length, expected.tags, `${name}: tags count`);
  assert.strictEqual(
    parsed.bloggerBlanks.length,
    expected.bloggerBlanks,
    `${name}: bloggerBlanks count`
  );
  if (expected.minHighConfidenceSubtitles !== undefined) {
    const high = subtitles.filter((s) => s.confidence === 'high').length;
    assert.ok(
      high >= expected.minHighConfidenceSubtitles,
      `${name}: expected at least ${expected.minHighConfidenceSubtitles} high-confidence subtitles, got ${high}`
    );
  }
}

const tenPhotos = Array.from({ length: 10 }, (_, idx) => String(idx + 1).padStart(2, '0'));

run('sample1_아동수당.txt', {
  category: '육아 정보',
  titleCandidates: 5,
  photoNumbers: tenPhotos,
  tags: 10,
  bloggerBlanks: 4,
});

run('sample2_산후풍.txt', {
  category: '출산일기',
  titleCandidates: 5,
  photoNumbers: tenPhotos,
  tags: 10,
  bloggerBlanks: 3,
  minHighConfidenceSubtitles: 7,
});

run('sample3_수유텀.txt', {
  category: '육아일기',
  titleCandidates: 5,
  photoNumbers: tenPhotos,
  tags: 10,
  bloggerBlanks: 4,
});

console.log('\n모든 파서 테스트 통과');
