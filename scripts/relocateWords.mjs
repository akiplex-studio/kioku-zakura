import { readFileSync, writeFileSync } from 'fs';

const data = JSON.parse(readFileSync('src/data/preset/ngsl_with_stations.json', 'utf8'));

const stationNames = [
  '日本橋','品川','川崎','神奈川','保土ヶ谷','戸塚','藤沢','平塚',
  '大磯','小田原','箱根','三島','沼津','原','吉原','蒲原','由比','興津',
  '江尻','府中','丸子','岡部','藤枝','島田','金谷','日坂','掛川','袋井',
  '見附','浜松','舞坂','新居','白須賀','二川','吉田','御油','赤坂','藤川',
  '岡崎','池鯉鮒','鳴海','宮','桑名','四日市','石薬師','庄野','亀山',
  '関','坂下','土山','水口','石部','草津',
];

// station番号 → level
function stationToLevel(s) {
  if (s <= 11) return 1;
  if (s <= 21) return 2;
  if (s <= 32) return 3;
  if (s <= 43) return 4;
  return 5;
}

// ── 移動定義（word → 移動先station番号）─────────────────────────
// L5（station 44-53）: とても難しい
// L4（station 33-43）: 難しい
// L3（station 22-32）: やや難しい

const moves = {
  // ===== L5：科学複合語・抽象的複合フレーズ =====
  'solar energy':      48,  // 科学複合語
  'future dream':      48,  // 抽象的複合フレーズ
  'global warming':    48,  // 環境/学術複合語
  'working adult':     47,  // 日本特有の社会人概念
  'cultural exchange': 47,  // 学術的複合語
  'study abroad':      47,  // 留学：複合語・学術

  // ===== L4：医療・科学・抽象概念・制度語 =====
  'tolerance':         40,  // 抽象/社会概念
  'fulfillment':       40,  // 抽象概念
  'nutrition':         38,  // 医療・栄養学
  'overtime':          38,  // ビジネス/日本文化
  'bow':               38,  // 日本特有の文化
  'logical':           40,  // 学術的思考用語
  'empathy':           40,  // 心理学的抽象概念
  'conservation':      40,  // 環境/学術
  'equality':          38,  // 政治・社会概念
  'rational':          40,  // 学術的抽象概念
  'allergy':           38,  // 医療用語
  'intuition':         40,  // 心理的抽象概念
  'plateau':           40,  // 地理専門用語
  'fracture':          40,  // 医療用語
  'oxygen':            38,  // 科学用語
  'copyright':         40,  // 法的用語
  'commemoration':     40,  // 儀式的公式語
  'pulse':             40,  // 医療用語
  'human rights':      38,  // 政治・社会概念
  'discrimination':    40,  // 政治・社会概念
  'subordinate':       40,  // ビジネス/組織語
  'chairperson':       40,  // 制度的公式語
  'deadline':          38,  // ビジネス用語
  'persistence':       40,  // 抽象的性格概念
  'neutral':           38,  // 抽象/政治概念
  'hearing':           38,  // 医療（聴力）
  'eyesight':          38,  // 医療（視力）

  // ===== L3：ビジネス・旅行・専門・複合語 =====
  'reservation':       27,  // ビジネス/旅行
  'saving':            27,  // 金融概念
  'calorie':           27,  // 健康/栄養科学
  'meeting':           25,  // ビジネス用語
  'elderly person':    27,  // 複合語
  'frost':             25,  // 気象専門語
  'triangle':          25,  // 数学用語
  'handshake':         25,  // 公式的ジェスチャー
  'width':             25,  // 数学/工学
  'humidity':          28,  // 気象科学語
  'jungle':            28,  // 地理専門語
  'foreign country':   28,  // 複合語
  'check in':          25,  // 旅行/ビジネス
  'check out':         25,  // 旅行/ビジネス
  'invention':         28,  // 抽象/学術
  'notification':      28,  // IT/ビジネス
  'client':            28,  // ビジネス用語
  'grassland':         28,  // 地理専門語
  'confirmation':      27,  // ビジネス/公式
  'cancellation':      27,  // ビジネス/公式
  'privacy':           28,  // 法的/抽象
  'translation':       28,  // 専門的スキル
  'passport':          28,  // 旅行/公式書類
  'departure':         28,  // 旅行/公式
  'ambulance':         27,  // 医療緊急サービス
  'correction':        25,  // 抽象概念
  'sincere':           28,  // 抽象的性格
  'rejection':         28,  // 抽象/公式
  'gratitude':         27,  // 抽象/公式
  'never give up':     28,  // 複合フレーズ
  'reception':         28,  // ビジネス/公式
  'scold':             28,  // やや格式語
  'grandchild':        27,  // 複合語
  'credit card':       27,  // 金融複合語
  'recycle':           27,  // 環境/政策語
  'humble':            28,  // 抽象的性格
  'completion':        28,  // 抽象概念
  'be absent':         28,  // 複合/公式
  'patience':          28,  // 抽象的性格
  'courage':           28,  // 抽象的性格
  'breathing':         28,  // 医療/健康
  'fortunately':       25,  // 副詞/やや書き言葉
  'AI':                27,  // 技術専門語
};

// ── 移動前の各宿場の単語数を記録 ──────────────────────────────
const beforeCounts = Array(53).fill(0);
data.forEach(w => beforeCounts[w.station - 1]++);

// ── 移動処理 ────────────────────────────────────────────────
const movedLog = [];

const updated = data.map(w => {
  const targetStation = moves[w.back];
  if (!targetStation) return w;
  // level1の宿場にある単語のみ移動
  if (w.station > 11) return w;

  const newLevel = stationToLevel(targetStation);
  movedLog.push({
    word: w.back,
    front: w.front,
    fromStation: w.station,
    fromName: w.station_name,
    toStation: targetStation,
    toName: stationNames[targetStation - 1],
    level: newLevel,
    reason: '',
  });

  return {
    ...w,
    station:      targetStation,
    station_name: stationNames[targetStation - 1],
    level:        newLevel,
  };
});

// ── IDを振り直し（station順→sfi_rank順） ──────────────────────
const sorted = updated.sort((a, b) => {
  if (a.station !== b.station) return a.station - b.station;
  if (a.sfi_rank === 0 && b.sfi_rank > 0) return 1;
  if (a.sfi_rank > 0 && b.sfi_rank === 0) return -1;
  return a.sfi_rank - b.sfi_rank;
});
const result = sorted.map((w, i) => ({ ...w, id: String(i + 1) }));

writeFileSync('src/data/preset/ngsl_with_stations.json', JSON.stringify(result, null, 2), 'utf8');

// ── 移動後の各宿場の単語数を集計 ──────────────────────────────
const afterCounts = Array(53).fill(0);
result.forEach(w => afterCounts[w.station - 1]++);

// ── レポート ─────────────────────────────────────────────────
console.log('=== 移動した単語一覧 ===');
const byLevel = { L3: [], L4: [], L5: [] };
movedLog.forEach(m => {
  const lk = 'L' + m.level;
  if (byLevel[lk]) byLevel[lk].push(m);
});

console.log('\n--- L3（やや難しい）に移動 ---');
byLevel.L3.forEach(m => console.log(`  ${m.word}${m.front ? ' ['+m.front+']' : ''} : 宿場${m.fromStation} ${m.fromName} → 宿場${m.toStation} ${m.toName}`));

console.log('\n--- L4（難しい）に移動 ---');
byLevel.L4.forEach(m => console.log(`  ${m.word}${m.front ? ' ['+m.front+']' : ''} : 宿場${m.fromStation} ${m.fromName} → 宿場${m.toStation} ${m.toName}`));

console.log('\n--- L5（とても難しい）に移動 ---');
byLevel.L5.forEach(m => console.log(`  ${m.word}${m.front ? ' ['+m.front+']' : ''} : 宿場${m.fromStation} ${m.fromName} → 宿場${m.toStation} ${m.toName}`));

console.log('\n移動合計:', movedLog.length, '語',
  `（L3: ${byLevel.L3.length}, L4: ${byLevel.L4.length}, L5: ${byLevel.L5.length}）`);

console.log('\n=== 移動前後の宿場別単語数（Level1: 宿場1-11）===');
console.log('宿場  名前     移動前 → 移動後');
for (let i = 0; i < 11; i++) {
  const diff = afterCounts[i] - beforeCounts[i];
  const diffStr = diff === 0 ? ' (変化なし)' : ` (${diff > 0 ? '+' : ''}${diff})`;
  console.log(`  ${String(i+1).padStart(2)}. ${stationNames[i].padEnd(5)}  ${String(beforeCounts[i]).padStart(3)}語 → ${String(afterCounts[i]).padStart(3)}語${diffStr}`);
}

console.log('\n移動先の宿場（増加分）:');
const targetStations = new Set(movedLog.map(m => m.toStation));
[...targetStations].sort((a,b)=>a-b).forEach(s => {
  const diff = afterCounts[s-1] - beforeCounts[s-1];
  console.log(`  宿場${s} ${stationNames[s-1]}: ${beforeCounts[s-1]}語 → ${afterCounts[s-1]}語 (+${diff})`);
});
