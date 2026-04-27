/**
 * generateTranslations.mjs
 * ngsl_with_stations.json の front が空の単語に日本語訳・例文を Claude API で生成し
 * _translations_data.mjs に書き出す。中断→再開対応。
 *
 * 使い方:
 *   ANTHROPIC_API_KEY=sk-... node scripts/generateTranslations.mjs
 *
 * オプション:
 *   --batch-size 20   1リクエストあたりの単語数（デフォルト 20）
 *   --dry-run         API を呼ばず出力だけ確認
 *   --limit 40        最初の N 単語だけ処理（動作確認用）
 */

import Anthropic from '@anthropic-ai/sdk';
import { readFileSync, writeFileSync, existsSync } from 'fs';
import { fileURLToPath } from 'url';
import { dirname, join } from 'path';

const __dirname = dirname(fileURLToPath(import.meta.url));
const DATA_PATH    = join(__dirname, '../src/data/preset/ngsl_with_stations.json');
const CACHE_PATH   = join(__dirname, '_translations_cache.json');
const OUTPUT_PATH  = join(__dirname, '_translations_data.mjs');

// --- CLI 引数パース ---
const args = process.argv.slice(2);
const getArg = (name, def) => {
  const idx = args.indexOf(name);
  return idx !== -1 ? args[idx + 1] : def;
};
const BATCH_SIZE = parseInt(getArg('--batch-size', '20'), 10);
const DRY_RUN    = args.includes('--dry-run');
const LIMIT      = args.includes('--limit') ? parseInt(getArg('--limit', '20'), 10) : Infinity;

// --- キャッシュ読み込み（再開用） ---
let cache = {};
if (existsSync(CACHE_PATH)) {
  cache = JSON.parse(readFileSync(CACHE_PATH, 'utf-8'));
  console.log(`キャッシュ読み込み: ${Object.keys(cache).length} 語処理済み`);
}

// --- .mjs ファイルを生成 ---
function saveMjs(translations) {
  const lines = Object.entries(translations).map(([word, t]) => {
    const front      = (t.front      || '').replace(/\\/g, '\\\\').replace(/'/g, "\\'");
    const example_en = (t.example_en || '').replace(/\\/g, '\\\\').replace(/'/g, "\\'");
    const example_ja = (t.example_ja || '').replace(/\\/g, '\\\\').replace(/'/g, "\\'");
    const key = word.replace(/\\/g, '\\\\').replace(/'/g, "\\'");
    return `  '${key}': { front: '${front}', example_en: '${example_en}', example_ja: '${example_ja}' },`;
  });
  const content = `export const translations = {\n${lines.join('\n')}\n};\n`;
  writeFileSync(OUTPUT_PATH, content, 'utf-8');
}

// --- メイン処理 ---
async function main() {
  const apiKey = process.env.ANTHROPIC_API_KEY;
  if (!apiKey && !DRY_RUN) {
    console.error('Error: ANTHROPIC_API_KEY が設定されていません');
    process.exit(1);
  }

  const client = DRY_RUN ? null : new Anthropic({ apiKey });

  // front が空の単語を取得
  const data = JSON.parse(readFileSync(DATA_PATH, 'utf-8'));
  const allEmpty = data.filter(w => !w.front);
  const targets  = allEmpty.filter(w => !cache[w.back]).slice(0, LIMIT);

  console.log(`未処理: ${targets.length} 語 / バッチサイズ: ${BATCH_SIZE}`);
  if (DRY_RUN) console.log('[DRY RUN モード]');
  if (targets.length === 0) {
    console.log('全ての翻訳が生成済みです。');
    saveMjs(cache);
    console.log(`${OUTPUT_PATH} を出力しました。`);
    return;
  }

  // バッチ処理
  for (let i = 0; i < targets.length; i += BATCH_SIZE) {
    const batch    = targets.slice(i, i + BATCH_SIZE);
    const batchNum = Math.floor(i / BATCH_SIZE) + 1;
    const total    = Math.ceil(targets.length / BATCH_SIZE);
    console.log(`\nバッチ ${batchNum}/${total}: ${batch[0].back} 〜 ${batch[batch.length - 1].back}`);

    const wordList = batch.map(w => w.back).join('\n');

    const prompt = `以下の英単語それぞれに、日本語訳・英語例文・日本語例文を付けてください。

条件:
- 日本語訳（front）: 1〜4語の自然な日本語。品詞に合わせる（動詞なら「〜する」形）
- 英語例文（example_en）: 中学生レベルのシンプルな一文。マレーシアの日常会話を想定
- 日本語例文（example_ja）: example_en の自然な日本語訳（意訳OK）
- 例文はできるだけ短く（15語以内）

形式: 各行を「英単語\t日本語訳\t英語例文\t日本語例文」で出力。ヘッダーや説明は不要。

単語リスト:
${wordList}`;

    if (DRY_RUN) {
      console.log('  [DRY RUN] プロンプト:');
      console.log(prompt.slice(0, 200) + '...');
      batch.forEach(w => {
        cache[w.back] = { front: '（仮）', example_en: 'Example.', example_ja: '例文。' };
      });
      continue;
    }

    try {
      const message = await client.messages.create({
        model: 'claude-haiku-4-5-20251001',
        max_tokens: 3000,
        messages: [{ role: 'user', content: prompt }],
      });

      const responseText = message.content[0].text.trim();
      const lines = responseText.split('\n').filter(l => l.trim());

      let updated = 0;
      for (const line of lines) {
        const parts = line.split('\t');
        if (parts.length < 4) continue;
        const [word, front, example_en, example_ja] = parts.map(p => p.trim());
        if (!word || !front) continue;
        cache[word] = { front, example_en: example_en || '', example_ja: example_ja || '' };
        updated++;
      }
      console.log(`  → ${updated}/${batch.length} 語を生成`);

      // キャッシュ保存
      writeFileSync(CACHE_PATH, JSON.stringify(cache, null, 2), 'utf-8');
      // .mjs 保存
      saveMjs(cache);
      console.log(`  → 保存完了 (累計 ${Object.keys(cache).length} 語)`);

      // レート制限を避けるために少し待機
      if (i + BATCH_SIZE < targets.length) {
        await new Promise(r => setTimeout(r, 800));
      }
    } catch (err) {
      console.error(`バッチ ${batchNum} でエラー:`, err.message);
      // エラーが発生しても続行
    }
  }

  console.log('\n=== 完了 ===');
  console.log(`生成済み: ${Object.keys(cache).length} 語`);
  console.log(`未処理の単語（front空）: ${data.filter(w => !w.front).length - Object.keys(cache).length} 語`);
  if (DRY_RUN) console.log('(DRY RUN のためファイルは更新されていません)');
}

main().catch(err => {
  console.error(err);
  process.exit(1);
});
