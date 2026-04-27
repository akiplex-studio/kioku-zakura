/**
 * front/example が空の単語に日本語訳・例文を付与する
 * _translations_data.mjs から翻訳データを読み込んで一括適用する
 */
import { readFileSync, writeFileSync } from 'fs';

const DATA_PATH = 'src/data/preset/ngsl_with_stations.json';

// 翻訳データを動的インポート
const { translations } = await import('./_translations_data.mjs');

// ── データ読み込み ────────────────────────────────────────────
const data = JSON.parse(readFileSync(DATA_PATH, 'utf8'));

// ── 処理対象を取得（front空） ───────────────────────────────────
const targets = data.filter(w => !w.front);
console.log(`翻訳データ: ${Object.keys(translations).length} 語`);
console.log(`front空の単語: ${targets.length} 語`);

let applied = 0, skipped = 0;
const skippedWords = [];

for (const w of targets) {
  const t = translations[w.back];
  if (!t) {
    skipped++;
    skippedWords.push(w.back);
    continue;
  }
  const entry = data.find(d => d.id === w.id);
  entry.front      = t.front;
  entry.example_en = t.example_en;
  entry.example_ja = t.example_ja;
  applied++;
}

// ── データ保存 ────────────────────────────────────────────────
writeFileSync(DATA_PATH, JSON.stringify(data, null, 2), 'utf8');

// ── レポート ─────────────────────────────────────────────────
const totalEmpty  = data.filter(w => !w.front).length;
const totalFilled = data.filter(w =>  w.front).length;

console.log(`\n適用: ${applied} 語 / スキップ（翻訳データなし）: ${skipped} 語`);
if (skippedWords.length) console.log('翻訳データなし:', skippedWords.join(', '));
console.log(`\n--- 現在の状況 ---`);
console.log(`総単語数      : ${data.length}`);
console.log(`front追加済み : ${totalFilled}`);
console.log(`まだ空        : ${totalEmpty}`);

if (totalEmpty === 0) {
  console.log('\n✓ 全ての翻訳が完了しました！');
}
