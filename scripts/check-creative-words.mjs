#!/usr/bin/env node
// Content check of 단어 만들기 (docs/planning/creative-mode.html §8): the
// dictionary and the syllable sets in types/creative-content/words.ts.
//
//   node --no-warnings scripts/check-creative-words.mjs            # check + table
//   node --no-warnings scripts/check-creative-words.mjs --sample 10 # also 10 random sets
//
// Needs Node 22.18+ (it imports the .ts file through Node's own type
// stripping); nothing else, and nothing here ships with the app.
// Exits with 1 when a rule fails.

import { fileURLToPath } from 'node:url';

const source = fileURLToPath(new URL('../types/creative-content/words.ts', import.meta.url));

let content;
try {
  content = await import(source);
} catch (error) {
  console.error(`Could not import ${source} (Node ${process.version}).`);
  console.error('This check needs Node 22.18 or newer, which strips TypeScript types itself.');
  console.error(error.message);
  process.exit(1);
}

const { WORDS_BY_CATEGORY, WORD_CATEGORY_LABELS, SYLLABLE_SETS } = content;

const MIN_WORDS = 8;
const TILES = 8;
/** easy: mostly two syllables · medium: mixed · hard: more three- and four-syllable words */
const LEVEL_RULES = {
  easy: { test: (two, long) => two / (two + long) >= 0.75 && long >= 1, text: '2글자 75% 이상, 긴 단어 1개 이상' },
  medium: { test: (two, long) => two / (two + long) >= 0.5 && two / (two + long) < 0.8 && long >= 3, text: '2글자 50~80%, 긴 단어 3개 이상' },
  hard: { test: (two, long) => two / (two + long) <= 0.6 && long >= 4, text: '2글자 60% 이하, 긴 단어 4개 이상' },
};
const MAX_SHARED_TILES = 3;
const MAX_SHARED_WORDS = 2;
const MIN_SETS_PER_LEVEL = 5;

const errors = [];
const fail = (message) => errors.push(message);
const isSyllable = (s) => /^[가-힣]$/.test(s);
const syllables = (word) => Array.from(word);

// ── Dictionary ────────────────────────────────────────────────────────────
const dictionary = [];
const seen = new Map();
for (const [category, words] of Object.entries(WORDS_BY_CATEGORY)) {
  if (!WORD_CATEGORY_LABELS[category]) fail(`category "${category}" has no label`);
  if (words.length === 0) fail(`category "${category}" is empty`);
  for (const word of words) {
    const length = syllables(word).length;
    if (!syllables(word).every(isSyllable) || length < 2 || length > 4) {
      fail(`"${word}" (${category}) is not a 2–4 syllable Hangul word`);
    }
    if (seen.has(word)) fail(`"${word}" is listed twice (${seen.get(word)}, ${category})`);
    seen.set(word, category);
    dictionary.push(word);
  }
}

const buildable = (tiles) => dictionary.filter((word) => syllables(word).every((s) => tiles.includes(s)));

// ── Sets ──────────────────────────────────────────────────────────────────
const ids = new Set();
const rows = [];
for (const set of SYLLABLE_SETS) {
  const name = `set ${set.id}`;
  if (ids.has(set.id)) fail(`${name}: duplicate id`);
  ids.add(set.id);
  if (set.id !== set.syllables.join('')) fail(`${name}: id should be the tiles in order (${set.syllables.join('')})`);
  if (!LEVEL_RULES[set.level]) fail(`${name}: unknown level "${set.level}"`);
  if (set.syllables.length !== TILES || new Set(set.syllables).size !== TILES) {
    fail(`${name}: needs ${TILES} different tiles, has ${set.syllables.join(' ')}`);
  }
  if (!set.syllables.every(isSyllable)) fail(`${name}: a tile is not one Hangul syllable`);

  const expected = buildable(set.syllables);
  const missing = expected.filter((word) => !set.words.includes(word));
  const extra = set.words.filter((word) => !expected.includes(word));
  if (missing.length) fail(`${name}: buildable but not listed: ${missing.join(' ')}`);
  if (extra.length) fail(`${name}: listed but not buildable from the dictionary: ${extra.join(' ')}`);
  if (new Set(set.words).size !== set.words.length) fail(`${name}: a word is listed twice`);

  const byLength = [2, 3, 4].map((n) => set.words.filter((word) => syllables(word).length === n).length);
  const [two, three, four] = byLength;
  const long = three + four;
  if (set.words.length < MIN_WORDS) fail(`${name}: only ${set.words.length} words (need ${MIN_WORDS})`);
  if (two === 0 || long === 0) fail(`${name}: no mix of lengths (${byLength.join('/')})`);
  const rule = LEVEL_RULES[set.level];
  if (rule && !rule.test(two, long)) fail(`${name}: ${set.level} needs ${rule.text}, has ${byLength.join('/')}`);

  const used = new Set(set.words.flatMap(syllables));
  const unused = set.syllables.filter((s) => !used.has(s));
  if (unused.length) fail(`${name}: tile ${unused.join(' ')} is in no word`);

  rows.push({ set, byLength });
}

for (let i = 0; i < SYLLABLE_SETS.length; i++) {
  for (let j = i + 1; j < SYLLABLE_SETS.length; j++) {
    const a = SYLLABLE_SETS[i];
    const b = SYLLABLE_SETS[j];
    const tiles = a.syllables.filter((s) => b.syllables.includes(s));
    const words = a.words.filter((w) => b.words.includes(w));
    if (tiles.length > MAX_SHARED_TILES || words.length > MAX_SHARED_WORDS) {
      fail(`sets ${a.id} and ${b.id} are too alike: tiles ${tiles.join('')}, words ${words.join(' ')}`);
    }
  }
}

for (const level of Object.keys(LEVEL_RULES)) {
  const count = SYLLABLE_SETS.filter((set) => set.level === level).length;
  if (count < MIN_SETS_PER_LEVEL) fail(`level ${level}: only ${count} sets (need ${MIN_SETS_PER_LEVEL})`);
}

// ── Report ────────────────────────────────────────────────────────────────
const reachable = new Set(SYLLABLE_SETS.flatMap((set) => set.words));
console.log(`사전: ${dictionary.length}단어 (${Object.keys(WORDS_BY_CATEGORY).length}개 분류)`);
console.log(
  '  ' +
    Object.entries(WORDS_BY_CATEGORY)
      .map(([category, words]) => `${WORD_CATEGORY_LABELS[category] ?? category} ${words.length}`)
      .join(' · ')
);
const lengths = [2, 3, 4].map((n) => dictionary.filter((w) => syllables(w).length === n).length);
console.log(`  길이: 2글자 ${lengths[0]} · 3글자 ${lengths[1]} · 4글자 ${lengths[2]}`);
console.log(`글자 묶음: ${SYLLABLE_SETS.length}개, 묶음에서 만들 수 있는 단어 ${reachable.size}개\n`);

console.log('level   words  2/3/4   tiles      words');
for (const { set, byLength } of rows) {
  console.log(
    `${set.level.padEnd(7)} ${String(set.words.length).padStart(5)}  ${byLength.join('/').padEnd(7)} ${set.syllables.join('')}  ${set.words.join(' ')}`
  );
}
for (const level of Object.keys(LEVEL_RULES)) {
  const sets = rows.filter((row) => row.set.level === level);
  const counts = sets.map((row) => row.set.words.length);
  console.log(
    `\n${level}: ${sets.length}개 묶음, 단어 ${Math.min(...counts)}~${Math.max(...counts)}개 (${LEVEL_RULES[level].text})`
  );
}

const sampleAt = process.argv.indexOf('--sample');
if (sampleAt > 0) {
  const n = Number(process.argv[sampleAt + 1] ?? 10);
  const shuffled = [...SYLLABLE_SETS].sort(() => Math.random() - 0.5).slice(0, n);
  console.log(`\n무작위 ${shuffled.length}개 묶음:`);
  for (const set of shuffled) {
    console.log(`- [${set.level}] ${set.syllables.join(' ')} → ${set.words.join(', ')}`);
  }
}

if (errors.length) {
  console.error(`\n실패 ${errors.length}건:`);
  for (const error of errors) console.error(`  ✗ ${error}`);
  process.exit(1);
}
console.log('\n✓ 모든 검사 통과');
