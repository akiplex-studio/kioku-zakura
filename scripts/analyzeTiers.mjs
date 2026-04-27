import { readFileSync, writeFileSync } from 'fs';

const INPUT = 'src/data/preset/allWords.json';
const OUTPUT = 'scripts/_tiers_report.md';
const SFI_THRESHOLD = 1500;

// 手動勝者オーバーライド: sfi_rank を無視してこの語をクラスタ勝者にする
// { クラスタキー: 勝者にしたい back }
const WINNER_OVERRIDES = {
  'こんにちは': 'hello',        // hi より一般的
  '映画': 'movie',              // film より日常的
  '荷物': 'luggage',            // load は動詞寄り
  '会議': 'meeting',            // conference より日常
  '割合': 'percentage',         // rate より明示的
  '熱': 'fever',                // "I have a fever" 必須
  '捨てる': 'throw away',       // abandon より日常
  '与える': 'feed',             // grant はレア
  '胸': 'chest',                // "My chest hurts" は chest
  '薬': 'medicine',             // drug は麻薬ニュアンス
  '服': 'clothes',              // dress はドレス1着
  '修正': 'correction',         // amendment は法律改正
  '性別': 'gender',             // 現代は gender が適切
};

// 曖昧解消ヒント: 両方残したい語の front にカッコ書きで補足を追加
// { back: 新しい front }
// これにより同じ日本語でも異なる英語として出題でき、Tier C で消えない
const DISAMBIGUATION_HINTS = {
  'exercise': '運動（体操）',        // movement と区別
  'chip': 'チップ（IC/ポテチ）',     // tip と区別
  'universe': '宇宙（全体）',        // space と区別
  'house': '家（建物）',             // home と区別
  'moon': '月（天体）',              // month と区別
  'skill': '技術（技能）',           // technology と区別
  'slide': '滑る（滑り台）',         // slip と区別
  'watch': '見る（注視）',           // see と区別
  'shape': '形（形状）',             // form と区別
  'species': '種（生物）',           // seed と区別
  'slow': '遅い（速度）',            // late と区別
  'recruit': '採用（人材）',         // adopt と区別
  'evening': '夜（夕方）',           // night と区別
  'trip': '旅行（短期）',            // travel と区別
  'column': '列（縦）',              // row と区別
  'wood': '木（木材）',              // tree と区別
  'lesson': '授業（レッスン）',      // class と区別
  'percentage': '割合（%）',         // 百分率（例: 30%）
  'rate': '割合（率）',              // 速度・頻度（例: 成功率）
  'proportion': '割合（比率）',      // 相対比率（例: 学生の割合）

  // ─── 確率（何%くらいか）─────────────────────────────
  'maybe': '多分（50%）',
  'probably': 'たぶん（8割）',
  'possibly': 'もしかすると（2割）',
  'perhaps': 'おそらく（推量）',
  'presumably': 'おそらく（きっと）',

  // ─── 頻度（どのくらい頻繁か）─────────────────────────
  'sometimes': '時々（3割）',
  'occasionally': '時々（たまに・2割）',
  'usually': 'たいてい（8割）',
  'often': 'よく（6割）',
  'rarely': 'めったに〜ない（1割以下）',
  'frequently': '頻繁に（高頻度）',

  // ─── 完全度（どのくらい完全か）─────────────────────
  'completely': '完全に（100%）',
  'fully': '完全に（全面）',
  'totally': '完全に（強調）',
  'entirely': '完全に（すべて）',

  // ─── 近似度 ──────────────────────────────────────
  'nearly': 'ほぼ（9割以上）',
  'virtually': 'ほぼ（実質）',
  'approximately': 'およそ（約）',
  'roughly': 'おおよそ（大まか）',

  // ─── 程度強調 ────────────────────────────────────
  'quite': 'かなり（強調）',
  'fairly': 'かなり（中程度）',
  'somewhat': 'やや（少し）',

  // ─── 量（数量） ─────────────────────────────────
  'many': 'たくさん（数えられる）',
  'lot': 'たくさん（口語）',
  'plenty': 'たくさん（十分）',

  // ─── 「主に」ニュアンス ─────────────────────────
  'mostly': '主に（大部分）',
  'mainly': '主に（主要に）',
  'largely': '主に（大半）',
  'primarily': '主に（第一に）',

  // ─── 強調副詞 ────────────────────────────────
  'especially': '特に（強調）',
  'particularly': '特に（特定の）',
  'moreover': 'さらに（しかも）',
  'furthermore': 'さらに（加えて）',

  // ─── 確信度 ──────────────────────────────────
  'certainly': '確かに（確信）',
  'indeed': '確かに（強調）',
  'definitely': '確かに（絶対）',
  'certain': '確かな（確信）',

  // ─── 推量・即時 ─────────────────────────────
  'suppose': '思う（推測）',
  'soon': 'すぐに（まもなく）',
  'immediately': 'すぐに（即座に）',
};

const rawWords = JSON.parse(readFileSync(INPUT, 'utf8'));

// DISAMBIGUATION_HINTS を適用: 指定された back の front を書き換え
// これによりクラスタリングから分離され、両方を別々の学習対象として残せる
const words = rawWords.map(w => {
  const hint = DISAMBIGUATION_HINTS[w.back];
  return hint ? { ...w, front: hint, _frontOriginal: w.front, _hinted: true } : w;
});

// ─── クラスタキー生成 ────────────────────────────────────────────────
// front を正規化して同概念をまとめるキーを作る
//   "完全に"     → "完全"
//   "完全な"     → "完全"
//   "許可する"   → "許可"
//   "許可"       → "許可"
//   "大きい"     → "大きい"  (i-adjective は語幹まで剥がさない)
//   "大きな"     → "大き"    (実質同じ語と判定したいが残念ながら別キーになる)
//   "完全に、全く" → "完全"  (、で区切って先頭のみ)
function clusterKey(front) {
  const first = String(front || '').split(/[、,，]/)[0].trim();
  let key = first
    .replace(/(すること|させること|されること|させる|される|られる|する)$/, '')
    .replace(/(である|です|だ)$/, '')
    .replace(/(こと|もの|の)$/, '')
    .replace(/(な|に|と)$/, '');
  return key || first;
}

// ─── front の品詞推定 ────────────────────────────────────────────────
function frontType(front) {
  const f = String(front || '').split(/[、,，]/)[0].trim();
  if (/する$/.test(f)) return 'verb';
  if (/い$/.test(f) && f.length >= 2) return 'i_adj';
  if (/[にな]$/.test(f)) return 'adv_or_na';
  return 'noun';
}

// ─── クラスタ内の勝者 vs 敗者 の関係判定 ──────────────────────────────
//   'synonym'   : 完全同義（Tier C 削除候補）
//   'verb_noun' : 動詞/名詞ペア（Tier B 裏モード候補）
//   'nuance'    : ニュアンス違い（Tier B 裏モード候補）
function classifyPair(winner, loser) {
  const wFront = String(winner.front || '').split(/[、,，]/)[0].trim();
  const lFront = String(loser.front || '').split(/[、,，]/)[0].trim();
  const wType = frontType(winner.front);
  const lType = frontType(loser.front);

  // front が完全一致 → 完全同義
  if (wFront === lFront) return 'synonym';

  // 動詞⇔名詞ペア
  if ((wType === 'verb' && lType === 'noun') || (wType === 'noun' && lType === 'verb')) {
    return 'verb_noun';
  }

  // 副詞/形容動詞/形容詞 同士の活用違い（例: 完全に vs 完全な）→ 実質同義
  if ((wType === 'adv_or_na' || wType === 'i_adj') && (lType === 'adv_or_na' || lType === 'i_adj')) {
    return 'synonym';
  }

  return 'nuance';
}

// ─── クラスタリング ─────────────────────────────────────────────────
const clusters = new Map();
for (const w of words) {
  const key = clusterKey(w.front);
  if (!clusters.has(key)) clusters.set(key, []);
  clusters.get(key).push(w);
}

// ─── ティア分類 ─────────────────────────────────────────────────────
const tiers = { A: [], B: [], C: [] };
const clusterDecisions = []; // レポート用

function sortBySfiRankAsc(a, b) {
  const ar = a.sfi_rank > 0 ? a.sfi_rank : 99999;
  const br = b.sfi_rank > 0 ? b.sfi_rank : 99999;
  if (ar !== br) return ar - br;
  return Number(a.id) - Number(b.id);
}

for (const [key, members] of clusters) {
  if (members.length === 1) {
    const w = members[0];
    if (w.sfi_rank === 0) {
      tiers.A.push({ w, tierReason: 'extras (sfi_rank=0 はユーザー意図で追加済)' });
    } else if (w.sfi_rank <= SFI_THRESHOLD) {
      tiers.A.push({ w, tierReason: `非クラスタ低ランク (sfi_rank=${w.sfi_rank} ≤ ${SFI_THRESHOLD})` });
    } else {
      tiers.B.push({ w, tierReason: `非クラスタ高ランク (sfi_rank=${w.sfi_rank} > ${SFI_THRESHOLD})` });
    }
    continue;
  }

  // クラスタ: sfi_rank 最小の1語が勝者（オーバーライドがあればそれを優先）
  const sorted = [...members].sort(sortBySfiRankAsc);
  const override = WINNER_OVERRIDES[key];
  let winner, losers;
  if (override && sorted.some(w => w.back === override)) {
    winner = sorted.find(w => w.back === override);
    losers = sorted.filter(w => w.back !== override);
  } else {
    winner = sorted[0];
    losers = sorted.slice(1);
  }
  tiers.A.push({ w: winner, tierReason: `クラスタ「${key}」勝者 (sfi_rank=${winner.sfi_rank})` });

  const decision = { key, winner, losers: [] };
  for (const loser of losers) {
    const rel = classifyPair(winner, loser);
    if (rel === 'synonym') {
      tiers.C.push({ w: loser, tierReason: `クラスタ「${key}」完全同義`, mergeTo: winner.back });
      decision.losers.push({ word: loser, tier: 'C', relation: rel });
    } else if (rel === 'verb_noun') {
      tiers.B.push({ w: loser, tierReason: `クラスタ「${key}」動詞/名詞ペア名詞側` });
      decision.losers.push({ word: loser, tier: 'B', relation: rel });
    } else {
      tiers.B.push({ w: loser, tierReason: `クラスタ「${key}」ニュアンス違い` });
      decision.losers.push({ word: loser, tier: 'B', relation: rel });
    }
  }
  clusterDecisions.push(decision);
}

// ─── レポート生成 ───────────────────────────────────────────────────
function fmtWordInline(w) {
  return `\`${w.back}\` (id:${w.id}, front:${w.front}, sfi_rank:${w.sfi_rank}, L${w.level}, 宿${w.station})`;
}

function renderClusterRow(w, note = '') {
  const frontShort = (w.front || '').length > 20 ? w.front.slice(0, 20) + '…' : w.front;
  const exShort = (w.example_en || '').length > 40 ? w.example_en.slice(0, 40) + '…' : w.example_en;
  return `| ${w.id} | \`${w.back}\` | ${frontShort} | ${w.sfi_rank} | ${w.level} | ${w.station} | ${exShort} | ${note} |`;
}

function renderReport() {
  const lines = [];
  const total = words.length;
  const pct = (n) => (n * 100 / total).toFixed(1);

  lines.push('# ティア分類レポート');
  lines.push('');
  lines.push(`生成日: ${new Date().toISOString().split('T')[0]}`);
  lines.push(`対象: \`${INPUT}\` (${total} 語)`);
  lines.push(`sfi_rank しきい値: ${SFI_THRESHOLD}（非クラスタ語がこれ以下なら Tier A、超えたら Tier B）`);
  lines.push('');

  lines.push('## サマリ');
  lines.push('');
  lines.push(`| ティア | 語数 | 割合 | 宿場平均 |`);
  lines.push(`|---|---|---|---|`);
  lines.push(`| **A（表・東海道1-53）** | **${tiers.A.length}** | ${pct(tiers.A.length)}% | ${(tiers.A.length / 53).toFixed(1)} 語/宿 |`);
  lines.push(`| **B（裏・山陽道→九州54-）** | **${tiers.B.length}** | ${pct(tiers.B.length)}% | — |`);
  lines.push(`| **C（統合削除）** | **${tiers.C.length}** | ${pct(tiers.C.length)}% | — |`);
  lines.push('');
  lines.push(`総クラスタ数: ${clusters.size}（うち複数語クラスタ: ${[...clusters.values()].filter(m => m.length > 1).length}）`);
  lines.push(`削減率（Tier C 削除）: -${pct(tiers.C.length)}%`);
  lines.push('');

  // ─── Disambiguation Hints 適用結果 ─────────────────────
  const hintedEntries = [];
  for (const tier of ['A', 'B', 'C']) {
    for (const entry of tiers[tier]) {
      if (entry.w._hinted) hintedEntries.push({ tier, ...entry });
    }
  }
  if (hintedEntries.length > 0) {
    lines.push('---');
    lines.push('');
    lines.push(`## 曖昧解消ヒント適用（${hintedEntries.length} 語）`);
    lines.push('');
    lines.push('同じ front を持つ別概念を両方残すため、front にカッコ書きで補足を追加。これにより別クラスタになり削除を回避。');
    lines.push('');
    lines.push('| back | 元の front | 新 front | sfi | 配置ティア |');
    lines.push('|---|---|---|---|---|');
    hintedEntries.sort((a, b) => a.w.back.localeCompare(b.w.back));
    for (const h of hintedEntries) {
      lines.push(`| \`${h.w.back}\` | ${h.w._frontOriginal} | **${h.w.front}** | ${h.w.sfi_rank} | ${h.tier} |`);
    }
    lines.push('');
  }

  // ─── Tier C (統合削除) ─────────────────────────────────
  lines.push('---');
  lines.push('');
  lines.push(`## Tier C: 統合削除候補（${tiers.C.length} 語）`);
  lines.push('');
  lines.push('完全同義と判定されたクラスタの敗者。Phase 2 で削除し、勝者の `note` に `Merged: X, Y` を追記する。');
  lines.push('');

  const cClusters = clusterDecisions.filter(d => d.losers.some(l => l.tier === 'C'));
  // クラスタをキー順でソート
  cClusters.sort((a, b) => a.key.localeCompare(b.key, 'ja'));

  for (const d of cClusters) {
    const cLosers = d.losers.filter(l => l.tier === 'C');
    if (cLosers.length === 0) continue;
    lines.push(`### 「${d.key}」`);
    lines.push('');
    lines.push('| id | back | front | sfi | L | 宿 | example_en | 判定 |');
    lines.push('|---|---|---|---|---|---|---|---|');
    lines.push(renderClusterRow(d.winner, '✅ A: 勝者'));
    for (const l of cLosers) {
      lines.push(renderClusterRow(l.word, `🗑 C: 削除 → merge to \`${d.winner.back}\``));
    }
    // 同クラスタの B 敗者も見えるように
    for (const l of d.losers.filter(x => x.tier === 'B')) {
      lines.push(renderClusterRow(l.word, `📦 B: 裏モード (${l.relation})`));
    }
    lines.push('');
  }

  // ─── Tier B (裏モード移動) ─────────────────────────────────
  lines.push('---');
  lines.push('');
  lines.push(`## Tier B: 裏モード移動候補（${tiers.B.length} 語）`);
  lines.push('');

  // B-1: クラスタ由来
  const bClusters = clusterDecisions.filter(d => d.losers.some(l => l.tier === 'B'));
  const bClusterWordCount = bClusters.reduce((s, d) => s + d.losers.filter(l => l.tier === 'B').length, 0);

  lines.push(`### B-1: クラスタ内ニュアンス/動詞名詞ペア（${bClusterWordCount} 語）`);
  lines.push('');

  // Tier C に含まれないクラスタのみ（上のセクションと重複させない）
  const bOnlyClusters = bClusters.filter(d => !d.losers.some(l => l.tier === 'C'));
  bOnlyClusters.sort((a, b) => a.key.localeCompare(b.key, 'ja'));

  for (const d of bOnlyClusters) {
    const bLosers = d.losers.filter(l => l.tier === 'B');
    if (bLosers.length === 0) continue;
    lines.push(`#### 「${d.key}」`);
    lines.push('');
    lines.push('| id | back | front | sfi | L | 宿 | example_en | 判定 |');
    lines.push('|---|---|---|---|---|---|---|---|');
    lines.push(renderClusterRow(d.winner, '✅ A: 勝者'));
    for (const l of bLosers) {
      lines.push(renderClusterRow(l.word, `📦 B: 裏 (${l.relation})`));
    }
    lines.push('');
  }

  // B-2: 非クラスタ高ランク（サンプルのみ）
  const bNonCluster = tiers.B.filter(x => !x.tierReason.startsWith('クラスタ')).map(x => x.w);
  lines.push(`### B-2: 非クラスタ語で sfi_rank > ${SFI_THRESHOLD}（${bNonCluster.length} 語）`);
  lines.push('');
  lines.push('機械的に sfi_rank ベースで振り分けた語。目視でサンプリング確認。');
  lines.push('');
  lines.push('<details><summary>先頭 50 語のサンプル（クリックで展開）</summary>');
  lines.push('');
  lines.push('| id | back | front | sfi | L | 宿 | example_en |');
  lines.push('|---|---|---|---|---|---|---|');
  const sample = [...bNonCluster].sort((a, b) => (a.sfi_rank || 99999) - (b.sfi_rank || 99999)).slice(0, 50);
  for (const w of sample) {
    lines.push(`| ${w.id} | \`${w.back}\` | ${w.front} | ${w.sfi_rank} | ${w.level} | ${w.station} | ${(w.example_en || '').slice(0, 40)} |`);
  }
  lines.push('');
  lines.push('</details>');
  lines.push('');

  // ─── Tier A (表モード) ─────────────────────────────────
  lines.push('---');
  lines.push('');
  lines.push(`## Tier A: 表モード維持（${tiers.A.length} 語）`);
  lines.push('');
  lines.push('東海道 1-53 に残す。現状の station 配置をそのまま維持。');
  lines.push('');
  const aFromCluster = tiers.A.filter(x => x.tierReason.startsWith('クラスタ')).length;
  const aExtras = tiers.A.filter(x => x.tierReason.startsWith('extras')).length;
  const aNonCluster = tiers.A.filter(x => x.tierReason.startsWith('非クラスタ')).length;
  lines.push(`- クラスタ勝者: ${aFromCluster} 語`);
  lines.push(`- extras (sfi_rank=0): ${aExtras} 語`);
  lines.push(`- 非クラスタ低ランク: ${aNonCluster} 語`);
  lines.push('');

  // ─── 手動レビュー候補 ─────────────────────────────────
  lines.push('---');
  lines.push('');
  lines.push('## 手動レビュー要ポイント');
  lines.push('');
  lines.push('以下は機械判定では決めきれない、人間が判断すべきケース。');
  lines.push('');

  // クラスタで複数の敗者を nuance 判定したもの
  const nuanceClusters = clusterDecisions.filter(d => d.losers.some(l => l.relation === 'nuance') && d.losers.length >= 2);
  lines.push(`### ニュアンス違い判定されたクラスタ（${nuanceClusters.length} 件）`);
  lines.push('');
  lines.push('`front` が似ているが完全一致しない。Tier B に回したが、実は Tier C（削除してよい同義）かもしれない。');
  lines.push('');
  nuanceClusters.slice(0, 20).forEach(d => {
    const nWords = [d.winner, ...d.losers.map(l => l.word)];
    const desc = nWords.map(w => `\`${w.back}\`(${w.front})`).join(' / ');
    lines.push(`- 「${d.key}」: ${desc}`);
  });
  if (nuanceClusters.length > 20) lines.push(`- …他 ${nuanceClusters.length - 20} 件`);
  lines.push('');

  // 大きいクラスタ（4語以上）
  const bigClusters = clusterDecisions.filter(d => d.losers.length >= 3);
  lines.push(`### 4語以上の大きいクラスタ（${bigClusters.length} 件）`);
  lines.push('');
  bigClusters.sort((a, b) => b.losers.length - a.losers.length);
  bigClusters.slice(0, 20).forEach(d => {
    const all = [d.winner, ...d.losers.map(l => l.word)];
    lines.push(`- 「${d.key}」（${all.length}語）: ${all.map(w => `\`${w.back}\``).join(', ')}`);
  });
  lines.push('');

  return lines.join('\n');
}

writeFileSync(OUTPUT, renderReport(), 'utf8');

// ─── コンソール出力 ─────────────────────────────────────────────────
console.log('=== ティア分類結果 ===');
console.log(`総単語数: ${words.length}`);
console.log(`クラスタ数: ${clusters.size}`);
console.log('');
console.log(`Tier A (表モード):  ${tiers.A.length.toString().padStart(4)} 語 (${(tiers.A.length / 53).toFixed(1)} 語/宿)`);
console.log(`Tier B (裏モード):  ${tiers.B.length.toString().padStart(4)} 語`);
console.log(`Tier C (削除):      ${tiers.C.length.toString().padStart(4)} 語`);
console.log(`合計:              ${(tiers.A.length + tiers.B.length + tiers.C.length).toString().padStart(4)} 語`);
console.log('');
console.log(`削減率: -${(tiers.C.length * 100 / words.length).toFixed(1)}%`);
console.log('');
console.log(`レポート出力: ${OUTPUT}`);

// ─── --apply: 実際に allWords.json を書き換え ──────────────────────
if (process.argv.includes('--apply')) {
  console.log('');
  console.log('=== --apply: allWords.json を書き換え中 ===');

  // 1. Tier A 勝者の note にマージ履歴を追記（Tier C の敗者を記録）
  let noteUpdates = 0;
  for (const d of clusterDecisions) {
    const cLosers = d.losers.filter(l => l.tier === 'C');
    if (cLosers.length === 0) continue;
    const newBacks = cLosers.map(l => l.word.back);
    const winner = words.find(w => w.id === d.winner.id);
    const prev = winner.note || '';
    const mergedMatch = prev.match(/^Merged:\s*(.+)$/);
    if (mergedMatch) {
      winner.note = `Merged: ${mergedMatch[1]}, ${newBacks.join(', ')}`;
    } else if (prev) {
      winner.note = `${prev} | Merged: ${newBacks.join(', ')}`;
    } else {
      winner.note = `Merged: ${newBacks.join(', ')}`;
    }
    noteUpdates++;
  }
  console.log(`  note 追記: ${noteUpdates} 語の勝者に Merged 履歴を追加`);

  // 2. Tier A 単語を 53 宿に再割当（assignStations.mjs と同じロジック）
  const FORWARD_STATIONS = [
    '日本橋','品川','川崎','神奈川','保土ヶ谷','戸塚','藤沢','平塚',
    '大磯','小田原','箱根','三島','沼津','原','吉原','蒲原','由比','興津',
    '江尻','府中','丸子','岡部','藤枝','島田','金谷','日坂','掛川','袋井',
    '見附','浜松','舞坂','新居','白須賀','二川','吉田','御油','赤坂','藤川',
    '岡崎','池鯉鮒','鳴海','宮','桑名','四日市','石薬師','庄野','亀山',
    '関','坂下','土山','水口','石部','草津',
  ];
  const tierAWords = tiers.A.map(e => e.w);
  const ngslA = tierAWords.filter(w => w.sfi_rank > 0).sort((a, b) => a.sfi_rank - b.sfi_rank);
  const extrasA = tierAWords.filter(w => w.sfi_rank === 0);
  // NGSL 語を 53 宿に均等分割（余りは先頭宿から +1）
  const baseSize = Math.floor(ngslA.length / 53);
  const largeCount = ngslA.length % 53;
  const boundaries = [];
  {
    let pos = 0;
    for (let s = 0; s < 53; s++) {
      pos += s < largeCount ? baseSize + 1 : baseSize;
      boundaries.push(pos);
    }
  }
  ngslA.forEach((w, i) => {
    const stIdx = boundaries.findIndex(b => i < b);
    w.station = stIdx + 1;
    w.station_name = FORWARD_STATIONS[stIdx];
    // level: NGSL位置パーセンタイルで再計算（L1=0-20%, L2=20-40%, ...）
    const pct = (i + 1) / ngslA.length;
    w.level = pct <= 0.2 ? 1 : pct <= 0.4 ? 2 : pct <= 0.6 ? 3 : pct <= 0.8 ? 4 : 5;
  });
  // extras: level1 宿場（1〜l1End）に循環配置
  const l1End = ngslA[Math.ceil(ngslA.length * 0.2) - 1].station;
  extrasA.forEach((w, i) => {
    const s = (i % l1End) + 1;
    w.station = s;
    w.station_name = FORWARD_STATIONS[s - 1];
    w.level = 1;
  });
  console.log(`  表モード再配分: ${tierAWords.length} 語を宿場1-53に再割当（平均 ${(tierAWords.length/53).toFixed(1)} 語/宿）`);

  // 3. Tier B 単語の station/station_name を 54-68 に再割当（15宿）
  const REVERSE_STATIONS = [
    '大津', '京都', '大阪', '神戸', '姫路',
    '岡山', '倉敷', '尾道', '広島', '岩国',
    '下関', '小倉', '博多', '熊本', '鹿児島'
  ];
  const tierBWords = tiers.B.map(e => e.w);
  // sfi_rank 昇順（0 は extras として最後）
  tierBWords.sort((a, b) => {
    const ar = a.sfi_rank > 0 ? a.sfi_rank : 99999;
    const br = b.sfi_rank > 0 ? b.sfi_rank : 99999;
    if (ar !== br) return ar - br;
    return Number(a.id) - Number(b.id);
  });
  const countPerStation = Math.ceil(tierBWords.length / REVERSE_STATIONS.length);
  tierBWords.forEach((w, i) => {
    const stIdx = Math.min(Math.floor(i / countPerStation), REVERSE_STATIONS.length - 1);
    w.station = 54 + stIdx;
    w.station_name = REVERSE_STATIONS[stIdx];
  });
  console.log(`  裏モード配置: ${tierBWords.length} 語を宿場54-${54 + REVERSE_STATIONS.length - 1}に再割当（${countPerStation} 語/宿）`);

  // 4. Tier C ids を削除リストに
  const tierCIds = new Set(tiers.C.map(e => e.w.id));

  // 5. 出力: Tier C 除外、Word 型フィールドのみに揃える
  const output = words
    .filter(w => !tierCIds.has(w.id))
    .map(w => ({
      id: w.id,
      back: w.back,
      sfi_rank: w.sfi_rank,
      station: w.station,
      station_name: w.station_name,
      level: w.level,
      front: w.front,
      example_en: w.example_en || '',
      example_ja: w.example_ja || '',
      note: w.note || '',
    }));

  writeFileSync(INPUT, JSON.stringify(output, null, 2), 'utf8');
  console.log('');
  console.log(`🌸 ${INPUT} を書き換えました`);
  console.log(`   出力: ${output.length} 語（Tier C ${tierCIds.size} 語を削除）`);
  console.log('');
  console.log('【次の手順】');
  console.log('1. src/store/wordStore.ts の CURRENT_DATA_VERSION を "ngsl-v1" → "ngsl-v2" に変更');
  console.log('2. 既存ユーザーは: 事前に exportProgress → git pull → importProgress で進捗復元');
}

// ─── 自己検証 ───────────────────────────────────────────────────────
if (process.env.ANALYZE_SELFTEST) {
  console.log('');
  console.log('=== 自己検証 ===');
  const testCases = [
    { cluster: '許可', expectA: 'allow', expectBorC: ['permission'] },
    { cluster: '完全', expectA: 'completely', expectBorC: ['fully', 'totally', 'entirely'] },
    { cluster: 'すばらしい', expectA: 'great', expectBorC: ['wonderful'] },
    { cluster: 'たくさん', expectA: 'many', expectBorC: ['lot', 'plenty'] },
    { cluster: 'さら', expectA: 'further', expectBorC: ['moreover', 'furthermore'] },
  ];
  let passed = 0, failed = 0;
  for (const tc of testCases) {
    const d = clusterDecisions.find(x => x.key === tc.cluster);
    if (!d) { console.log(`  ❌ [${tc.cluster}] クラスタ見つからず`); failed++; continue; }
    const winnerOk = d.winner.back === tc.expectA;
    const loserBacks = d.losers.map(l => l.word.back);
    const allExpected = [...(tc.expectB || []), ...(tc.expectC || []), ...(tc.expectBorC || [])];
    const loserOk = allExpected.every(b => loserBacks.includes(b));
    if (winnerOk && loserOk) {
      console.log(`  ✅ [${tc.cluster}] winner=${d.winner.back}, losers=[${loserBacks.join(',')}]`);
      passed++;
    } else {
      console.log(`  ❌ [${tc.cluster}] winner=${d.winner.back} (expect ${tc.expectA}), losers=[${loserBacks.join(',')}] (expect ${allExpected.join(',')})`);
      failed++;
    }
  }
  console.log(`  ${passed}/${passed + failed} 合格`);
}
