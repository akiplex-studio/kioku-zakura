import { readFileSync, writeFileSync } from 'fs';

const ngsl = JSON.parse(readFileSync('src/data/preset/unified_ngsl.json', 'utf8'));
const allWords = JSON.parse(readFileSync('src/data/preset/allWords.json', 'utf8'));

// ── 各種セットの構築 ──────────────────────────────────────────
const ngslMap = new Map(ngsl.map(w => [w.word.toLowerCase(), w]));

// unified_ngsl の note から除外済み単語を収集 (Rule 4)
const mergedSet = new Set();
const mergedToKept = new Map(); // 除外語 → 残した語
ngsl.forEach(w => {
  if (w.note && w.note.startsWith('Merged:')) {
    const excl = w.note.replace('Merged:', '').trim().split(', ');
    excl.forEach(m => {
      const ml = m.trim().toLowerCase();
      mergedSet.add(ml);
      mergedToKept.set(ml, w.word);
    });
  }
});

// Rule 3: 機能語リスト
const stopWords = new Set([
  'the','a','an','i','you','he','she','it','we','they','me',
  'him','her','us','them','my','your','his','its','our',
  'their','this','that','these','those','who','which',
  'what','whose','be','have','do','will','would','could',
  'should','may','might','shall','can','must','need',
  'and','but','or','so','because','if','when','while',
  'although','though','as','than','of','to','in','for',
  'on','with','at','by','from','up','about','into',
  'through','during','before','after','above','below',
  'between','out','over','under','off','down','not','no',
  'yes','just','also','very','more','most','only','even',
  'still','well','back','again','then','once','here','there',
]);

// Rule 5: 削除対象の文法・学術用語
const academicDeleteSet = new Set([
  // 文法用語
  'honorific', 'dialect', 'pronunciation', 'vocabulary', 'spelling',
  'dictionary', 'accent', 'fluent', 'meaning', 'idiom', 'proverb',
  'preposition', 'adjective', 'adverb', 'pronoun', 'conjunction',
  'negative sentence', 'positive sentence',
  'past tense', 'present tense', 'future tense',
  'passive voice', 'active voice',
  'subjunctive', 'comparative', 'superlative', 'predicate', 'complement',
  // 学術・抽象用語
  'synthesis', 'statistics', 'intellectual property', 'develop talent',
  'social security', 'diplomacy', 'treaty', 'alliance', 'united nations',
  'stagnation',
]);

// ── allWords の分類 ───────────────────────────────────────────
const stats = {
  rule1_merged: [],       // Rule1: NGSL と同一語（allWords情報を流用）
  rule3_stopword: [],     // Rule3: 機能語で削除
  rule4_merged: [],       // Rule4: unified_ngslで統合済み → 削除
  rule5_academic: [],     // Rule5: 文法・学術用語 → 削除
  added_new: [],          // Rule5: allWordsにしかない語 → 追加
};

// NGSL エントリに allWords の front/example を付与する Map
const allWordsMap = new Map(allWords.map(w => [w.back.toLowerCase(), w]));

// NGSL エントリに allWords 情報を注入
ngsl.forEach(w => {
  const aw = allWordsMap.get(w.word.toLowerCase());
  if (aw) {
    w._front = aw.front;
    w._example_en = aw.example_en;
    w._example_ja = aw.example_ja;
    stats.rule1_merged.push(w.word);
  }
});

// allWords エントリを分類
const newEntries = []; // allWordsにしかない → 追加するもの

allWords.forEach(aw => {
  const b = aw.back.toLowerCase();

  if (stopWords.has(b)) {
    stats.rule3_stopword.push(aw.back);
    return;
  }
  if (mergedSet.has(b)) {
    stats.rule4_merged.push({ word: aw.back, keptAs: mergedToKept.get(b) });
    return;
  }
  if (ngslMap.has(b)) {
    // Rule1: すでに処理済み（上でfront等を注入した）
    return;
  }
  if (academicDeleteSet.has(b)) {
    stats.rule5_academic.push(aw.back);
    return;
  }

  // Rule5: 追加
  stats.added_new.push(aw.back);
  newEntries.push(aw);
});

// ── 出力データの組み立て ─────────────────────────────────────
// NGSL エントリを出力フォーマットに変換（rank順）
const ngslEntries = ngsl.map(w => ({
  back: w.word,
  sfi_rank: w.rank,
  station: 0,
  station_name: '',
  level: 1,
  front: w._front || '',
  example_en: w._example_en || '',
  example_ja: w._example_ja || '',
  note: w.note || '',
}));

// allWords のみエントリを出力フォーマットに変換
const extraEntries = newEntries.map(aw => ({
  back: aw.back,
  sfi_rank: 0,
  station: 0,
  station_name: '',
  level: 1,
  front: aw.front || '',
  example_en: aw.example_en || '',
  example_ja: aw.example_ja || '',
  note: '',
}));

// NGSL を sfi_rank 昇順 → その後 allWords 追加分
const sorted = [
  ...ngslEntries.sort((a, b) => a.sfi_rank - b.sfi_rank),
  ...extraEntries,
];

// id を振り直し
const merged = sorted.map((w, i) => ({ id: String(i + 1), ...w }));

writeFileSync('src/data/preset/merged_ngsl.json', JSON.stringify(merged, null, 2), 'utf8');

// ── レポート ─────────────────────────────────────────────────
const beforeNgsl = ngsl.length;
const addedCount = extraEntries.length;
const deletedStop = stats.rule3_stopword.length;
const deletedMerged = stats.rule4_merged.length;
const deletedAcademic = stats.rule5_academic.length;
const totalAfter = merged.length;

console.log('=== マージ結果 ===');
console.log('マージ前 unified_ngsl 単語数:', beforeNgsl);
console.log('');
console.log('allWordsから追加した単語数:', addedCount);
console.log('');
console.log('削除した単語数（理由別）:');
console.log('  Rule3 機能語:', deletedStop, '語');
console.log('  Rule4 統合済み語:', deletedMerged, '語');
console.log('  Rule5 文法・学術用語:', deletedAcademic, '語');
console.log('');
console.log('マージ後の総単語数:', totalAfter);
console.log('');
console.log('=== Rule1: NGSLとallWordsで一致した語（front/example流用）===');
console.log(stats.rule1_merged.sort().join(', '));
console.log('（', stats.rule1_merged.length, '語 ）');
console.log('');
console.log('=== Rule4: unified_ngslで統合済み → allWordsから削除 ===');
stats.rule4_merged.forEach(({ word, keptAs }) =>
  console.log(`  ${word} → ${keptAs} で統一`)
);
console.log('');
console.log('=== Rule5: 削除した文法・学術用語 ===');
console.log(stats.rule5_academic.join(', '));
console.log('');
console.log('=== Rule5: allWordsから追加した語 ===');
console.log(stats.added_new.join(', '));
