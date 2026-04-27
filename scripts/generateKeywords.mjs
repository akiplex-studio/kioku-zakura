/**
 * generateKeywords.mjs
 * allWords.json の対象単語に mnemonic（語呂合わせ）フィールドを追加するスクリプト。
 *
 * 対象条件:
 *   - id >= 501
 *   - back（英単語）のスペースを除いた文字数が 6 文字以上
 *   - まだ mnemonic フィールドがない単語
 *
 * 使い方:
 *   ANTHROPIC_API_KEY=sk-... node scripts/generateKeywords.mjs
 *
 * オプション:
 *   --batch-size 50   1リクエストあたりの単語数（デフォルト 50）
 *   --dry-run         実際にファイルを書き換えず出力だけ確認
 *   --limit 50        最初の N 単語だけ処理（動作確認用）
 */

import Anthropic from '@anthropic-ai/sdk';
import { readFileSync, writeFileSync } from 'fs';
import { fileURLToPath } from 'url';
import { dirname, join } from 'path';

const __dirname = dirname(fileURLToPath(import.meta.url));
const WORDS_PATH = join(__dirname, '../src/data/preset/allWords.json');

// --- CLI 引数パース ---
const args = process.argv.slice(2);
const getArg = (name, def) => {
  const idx = args.indexOf(name);
  return idx !== -1 ? args[idx + 1] : def;
};
const BATCH_SIZE = parseInt(getArg('--batch-size', '50'), 10);
const DRY_RUN = args.includes('--dry-run');
const LIMIT = args.includes('--limit') ? parseInt(getArg('--limit', '50'), 10) : Infinity;

// --- メイン処理 ---
async function main() {
  const apiKey = process.env.ANTHROPIC_API_KEY;
  if (!apiKey) {
    console.error('Error: ANTHROPIC_API_KEY が設定されていません');
    process.exit(1);
  }

  const client = new Anthropic({ apiKey });

  // JSON 読み込み
  const words = JSON.parse(readFileSync(WORDS_PATH, 'utf-8'));

  // 対象単語を抽出
  const targets = words.filter(
    (w) =>
      parseInt(w.id, 10) >= 501 &&
      w.back.replace(/ /g, '').length >= 6 &&
      !w.mnemonic,
  ).slice(0, LIMIT);

  console.log(`対象: ${targets.length} 語 / バッチサイズ: ${BATCH_SIZE}`);
  if (DRY_RUN) console.log('[DRY RUN モード]');

  // バッチ処理
  for (let i = 0; i < targets.length; i += BATCH_SIZE) {
    const batch = targets.slice(i, i + BATCH_SIZE);
    const batchNum = Math.floor(i / BATCH_SIZE) + 1;
    const totalBatches = Math.ceil(targets.length / BATCH_SIZE);
    console.log(`\nバッチ ${batchNum}/${totalBatches} を処理中... (${batch[0].id}〜${batch[batch.length - 1].id})`);

    const wordList = batch
      .map((w) => `${w.id}\t${w.back}\t${w.reading}\t${w.front}`)
      .join('\n');

    const prompt = `以下の英単語それぞれに、日本語の「語呂合わせ（キーワードメソッド）」を作成してください。

ルール:
- 日本語で書く
- 英単語の「音の響き」や「カタカナ読み」から連想できる面白いイメージや語呂合わせ
- 短く覚えやすく（1〜2文で）
- 絵文字を1つ使う
- 意味とも関連させると理想的

例:
- strict（ストリクト）→ 「ストリートで栗が厳しい表情をしている🌰」
- calculate（キャルキュレイト）→ 「キャルくんが栗（クリ）を食べながら計算している🧮」
- arrange（アレインジ）→ 「ア！レンジで並べた料理🍳」

形式: 各行を「ID\t語呂合わせ」の形式で出力してください。他のテキストは一切出力しないこと。

単語リスト（ID\t英単語\tカタカナ読み\t日本語）:
${wordList}`;

    try {
      const message = await client.messages.create({
        model: 'claude-haiku-4-5-20251001',
        max_tokens: 2000,
        messages: [{ role: 'user', content: prompt }],
      });

      const responseText = message.content[0].text.trim();
      const lines = responseText.split('\n').filter((l) => l.trim());

      let updated = 0;
      for (const line of lines) {
        const [id, ...rest] = line.split('\t');
        const mnemonic = rest.join('\t').trim();
        if (!id || !mnemonic) continue;

        const word = words.find((w) => w.id === id.trim());
        if (word) {
          word.mnemonic = mnemonic;
          updated++;
        }
      }
      console.log(`  → ${updated}/${batch.length} 語を更新`);

      // ファイルに保存（DRY RUN でない場合）
      if (!DRY_RUN) {
        writeFileSync(WORDS_PATH, JSON.stringify(words, null, 2), 'utf-8');
        console.log('  → 保存完了');
      }

      // API レート制限を避けるために少し待機
      if (i + BATCH_SIZE < targets.length) {
        await new Promise((r) => setTimeout(r, 1000));
      }
    } catch (err) {
      console.error(`バッチ ${batchNum} でエラー:`, err.message);
      // エラーが発生しても続行（スキップ）
    }
  }

  console.log('\n完了！');
  if (DRY_RUN) console.log('(DRY RUN のためファイルは更新されていません)');
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
