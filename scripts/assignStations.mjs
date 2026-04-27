import { readFileSync, writeFileSync } from 'fs';

const data = JSON.parse(readFileSync('src/data/preset/merged_ngsl.json', 'utf8'));

const stationNames = [
  '日本橋','品川','川崎','神奈川','保土ヶ谷','戸塚','藤沢','平塚',
  '大磯','小田原','箱根','三島','沼津','原','吉原','蒲原','由比','興津',
  '江尻','府中','丸子','岡部','藤枝','島田','金谷','日坂','掛川','袋井',
  '見附','浜松','舞坂','新居','白須賀','二川','吉田','御油','赤坂','藤川',
  '岡崎','池鯉鮒','鳴海','宮','桑名','四日市','石薬師','庄野','亀山',
  '関','坂下','土山','水口','石部','草津',
]; // 53駅

// NGSL語（sfi_rank>0）とextra語（sfi_rank=0）を分離
const ngslWords = data.filter(w => w.sfi_rank > 0).sort((a, b) => a.sfi_rank - b.sfi_rank);
const extraWords = data.filter(w => w.sfi_rank === 0);

const ngslCount = ngslWords.length;  // 2462
const totalCount = data.length;      // 2743

// ── NGSL語: 53宿場に均等分割 ──────────────────────────────────
// 2462 / 53 = 46余24 → 先頭24駅が47語、残り29駅が46語
const baseSize = Math.floor(ngslCount / 53);
const largeCount = ngslCount % 53; // 24駅が(base+1)語

const ngslStationBoundary = []; // 各宿場の終端インデックス（exclusive）
let pos = 0;
for (let s = 0; s < 53; s++) {
  pos += s < largeCount ? baseSize + 1 : baseSize;
  ngslStationBoundary.push(pos);
}

// NGSL語に宿場・level を付与
// level: NGSL語の位置パーセンタイルで5段階
//   0-20% → 1, 20-40% → 2, 40-60% → 3, 60-80% → 4, 80-100% → 5
ngslWords.forEach((w, i) => {
  const stationIdx = ngslStationBoundary.findIndex(b => i < b);
  w.station      = stationIdx + 1;
  w.station_name = stationNames[stationIdx];

  const pct = (i + 1) / ngslCount;
  w.level = pct <= 0.2 ? 1 : pct <= 0.4 ? 2 : pct <= 0.6 ? 3 : pct <= 0.8 ? 4 : 5;
});

// ── Level境界を特定（宿場番号で） ───────────────────────────────
// 20%境界: index 492 → ngslWords[492] の station
const l1EndStation = ngslWords[Math.ceil(ngslCount * 0.2) - 1].station; // ~11
const l2EndStation = ngslWords[Math.ceil(ngslCount * 0.4) - 1].station; // ~22
const l3EndStation = ngslWords[Math.ceil(ngslCount * 0.6) - 1].station; // ~32
const l4EndStation = ngslWords[Math.ceil(ngslCount * 0.8) - 1].station; // ~43

// ── extra語: level1宿場(1〜l1EndStation)に均等に振り分け ─────────
// sfi_rank=0語はすべてlevel1
const extraCount = extraWords.length; // 281
extraWords.forEach((w, i) => {
  const s = (i % l1EndStation) + 1; // 1〜l1EndStation を循環
  w.station      = s;
  w.station_name = stationNames[s - 1];
  w.level        = 1;
});

// ── 全語を宿場順・sfi_rank順にソートしてIDを振り直す ──────────────
const all = [...ngslWords, ...extraWords].sort((a, b) => {
  if (a.station !== b.station) return a.station - b.station;
  // 同一宿場内: NGSL語→sfi_rank順、extra語→末尾
  if (a.sfi_rank === 0 && b.sfi_rank > 0) return 1;
  if (a.sfi_rank > 0 && b.sfi_rank === 0) return -1;
  return a.sfi_rank - b.sfi_rank;
});

const result = all.map((w, i) => ({
  id:           String(i + 1),
  back:         w.back,
  sfi_rank:     w.sfi_rank,
  station:      w.station,
  station_name: w.station_name,
  level:        w.level,
  front:        w.front   || '',
  example_en:   w.example_en || '',
  example_ja:   w.example_ja || '',
  note:         w.note    || '',
}));

writeFileSync('src/data/preset/ngsl_with_stations.json', JSON.stringify(result, null, 2), 'utf8');

// ── レポート ─────────────────────────────────────────────────────
const stationCounts = Array(53).fill(0);
result.forEach(w => stationCounts[w.station - 1]++);

console.log('=== 結果 ===');
console.log('総単語数:', result.length);
console.log('1宿場あたり平均:', (result.length / 53).toFixed(1), '語');
console.log('');
console.log('Level境界:');
console.log('  Level1: 宿場1-' + l1EndStation);
console.log('  Level2: 宿場' + (l1EndStation+1) + '-' + l2EndStation);
console.log('  Level3: 宿場' + (l2EndStation+1) + '-' + l3EndStation);
console.log('  Level4: 宿場' + (l3EndStation+1) + '-' + l4EndStation);
console.log('  Level5: 宿場' + (l4EndStation+1) + '-53');
console.log('');
console.log('=== 各宿場の単語数 ===');
stationCounts.forEach((cnt, i) => {
  const levelMark =
    i + 1 <= l1EndStation ? '[L1]' :
    i + 1 <= l2EndStation ? '[L2]' :
    i + 1 <= l3EndStation ? '[L3]' :
    i + 1 <= l4EndStation ? '[L4]' : '[L5]';
  console.log(`  ${String(i+1).padStart(2)}. ${stationNames[i].padEnd(5)} ${levelMark} ${cnt}語`);
});
console.log('');
console.log('=== 最初の5語（サンプル）===');
result.slice(0, 5).forEach(w => console.log(JSON.stringify(w)));
