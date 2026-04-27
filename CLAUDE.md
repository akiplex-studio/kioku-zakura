# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

## リポジトリ構成

本体の React/Vite プロジェクトは **`kioku-zakura/` 配下**。ビルドやテストは必ず `kioku-zakura/` で実行する（`C:\hirai\21_MemorySakura` 直下では `package.json` すら無い）。LP（ランディングページ）は `kioku-zakura/LP/` にあり、独立した npm プロジェクト。`axios/` は脆弱性スキャン関連の付属物で本体とは無関係。

## Commands

```bash
npm run dev        # 開発サーバー起動
npm run build      # TypeScriptチェック + Viteビルド
npm run lint       # ESLint
npm run preview    # ビルドのプレビュー
npx vitest         # テスト実行（全件）
npx vitest run src/lib/sm2.test.ts  # 単一テストファイル実行
```

## デプロイ

`master` ブランチへの push で GitHub Actions が自動デプロイ（`.github/workflows/deploy.yml`）。メインアプリ + `LP/`（ランディングページ）をビルドし、GitHub Pages（`/kioku-zakura/`）に公開。`LP/` は独立した npm プロジェクトで、ビルド成果物は `dist/lp/` に配置される。

## アーキテクチャ概要

**記憶ザクラ**は間隔反復学習（SRS）を使った英単語暗記PWA（`public/manifest.json` で standalone モード）。React + TypeScript + Vite + Tailwind CSS v4。base パスは `/kioku-zakura/`。

### 画面遷移

ルーターなし。`App.tsx` が `screen`（`'setup' | 'main' | 'review'`）と `tab`（`'home' | 'list'`）の state で画面を切り替える。

```
TutorialPage（初回のみ、kioku-zakura-tutorial-done が未設定の場合）
  ↓ 完了後
setup（初回一括学習設定 / フッタータブ「一括」）
main
  ├─ home タブ → HomePage
  └─ list タブ → WordListPage
review → ReviewPage
```

フッターは5タブ（ホーム・一覧・学習・一括・設定）。max-width: 390px 中央寄せ。主要モーダル（`WordModal`・`SettingsModal`・`AppInfoModal`・`StationClearModal`）は `src/components/` に分割。`ConversationList`（設定モーダルから開く会話例リスト）は `SettingsModal.tsx` 内に定義。

### 状態管理

`src/store/wordStore.ts` の `useWordStore()` カスタムフックが唯一のグローバル状態。localStorage に永続化（キー: `kioku-zakura-words`）。

**起動時の処理順序（`useEffect`）：**
1. SM-2フィールドのマイグレーション + `status` 再計算
2. `allWords.json` との非同期マージ（バージョンが変わった場合のみ）

`useWordStore()` が返すAPI：`words`, `skipWord`, `unskipWord`, `answerWord`, `toggleStar`, `updateMemo`, `updateCustomFront`, `addCustomWord`, `deleteCustomWord`, `exportProgress`, `importProgress`

### Word 型の注意点

`src/types/word.ts` の `Word` 型：`front` = 日本語、`back` = 英語（直感と逆）。`Tab` 型は `App.tsx` でローカル定義。

`Word` の主要フィールド：`id`, `back`（英語）, `front`（日本語）, `example_en`, `example_ja`, `level`（1〜5）, `station`（宿場番号1〜68 — 表1〜53／裏54〜68）, `station_name`, `sfi_rank`（NGSL頻度順位）, `note?`, `memo?`, `starred?`, `customFront?`（ユーザーが書き換えた問題文・表示時は `front` より優先）, `isCustom?`（ユーザー登録のカスタム単語フラグ）

`isCustom` な単語はマスターマージ時にマスターデータで上書きされない。非カスタム単語でも `customFront` はマージで保持される。

### SM-2アルゴリズム

`src/lib/sm2.ts` が純粋関数として実装。`src/utils/reviewSchedule.ts` がそれをラップして `Word` 型に適用する。

回答の quality 値（2は使わない）：
- `5` = すぐに思い出した（ボタン: 🌸 すぐに思い出した）
- `4` = すこし考えた
- `3` = だいぶ考えた（微妙）
- `1` = わからない → repetition/interval リセット、**3分後**に再登場

`markAnswered` の `nextReviewAt` 上書きルール（優先順位順）：
1. q<3（不正解）→ 3分後（limitMode時は5分後）
2. limitMode && q>=3 → 1時間後
3. isFirstLearn(sm2Repetition===0) && q===3 → **1時間後**
4. isFirstLearn && q===4 → **3時間後**
5. sm2Repetition===1 && q===4 → **4日後**
6. それ以外 → sm2 の標準スケジュール（`card.nextReview`）

q===3 の非firstLearnケースは sm2.ts 内の `UNSURE_INTERVALS`（repetition=1→2日後、repetition≥2→interval×efactor×0.5日）が適用される。q>=4 の標準スケジュールは繰り返し回数0→1日、1→6日、以降efactor倍。

### WordStatus フロー

```
unlearned → learning → overdue（期限切れ）→ blooming（interval≥30日）→ golden（interval≥90日）
```

`status` は `nextReviewAt` と `sm2Interval` から毎回 `deriveStatus()` で再計算されるため、DB保存値はあくまでキャッシュ。`STATUS_COLORS` / `STATUS_LABELS` は `reviewSchedule.ts` からエクスポート。

`isWordMastered(word)` — blooming/golden、または sm2Repetition≥1 の learning を「覚えた」と判定。宿場クリア判定（`App.tsx`）で使用。

`skipWord()` は単語を `blooming`（interval=30）として登録し、学習対象から外す。一括設定画面の「OK」ボタンと、学習中の答え画面にある「🎓 完全記憶済（復習しない）」ボタンの両方から呼ばれる。

### 復習キュー

- `getTodayReviewWords(words, excludeUnlearned?)` — overdue を古い順 + unlearned を追加。**overdue が10個以上の場合、新規単語は追加しない**。`ReviewPage` のキュー構築に使用。
- `getDueReviewWords(words)` — overdue のみ（unlearned 除外）。`App.tsx` のバッジカウント・宿場クリア判定に使用。

`ReviewPage` は**マウント時点のキューをスナップショットとして固定**（`useState(() => getTodayReviewWords(...))`）。レンダリング中の `words` は `starred` 表示の更新にのみ使用し、キュー自体は変化しない。疲労アラートは1セッション中に10回不正解で発動（wrongThreshold=10、「続ける」で+20に延長）。

### 表モード / 裏モード

- **表モード**（宿場 1〜53、東海道）— 1,481 語の核語彙。日常英会話の最低限。新規ユーザーはここから始める。
- **裏モード**（宿場 54〜68、山陽道→九州 15 宿：大津〜鹿児島）— 1,080 語の上級語彙。53 宿完クリア → エンディング閲覧 → `kioku-zakura-ending-seen` フラグが立った後に解放。

**解放ゲート実装**：`App.tsx` が `localStorage.getItem('kioku-zakura-ending-seen') === 'true'` の時のみ `words` に宿場54以上を含める（未設定時は `filter(w => w.station <= 53)`）。下流の全ページ（HomePage/WordListPage/ReviewPage）は既にフィルター済みの `words` を受け取る。`HomePage.tsx` の `visibleStations` は宿場カード自体の表示も同じフラグでゲートする。

**裏モードの背景画像**：専用画像は未作成。`HomePage.tsx` の `getStationBg` は `((station - 1) % 53) + 1` で 01〜53.png を循環再利用。

**単語データの再分類**：`scripts/analyzeTiers.mjs` がティア分類（A=表・B=裏・C=削除）と allWords.json の書き換えを一括で行う。`node scripts/analyzeTiers.mjs` でレポート `_tiers_report.md` 生成、`--apply` 付けると実データ書き換え。分類ルールの微調整は同スクリプト内の `WINNER_OVERRIDES`（クラスタ勝者の手動指定）と `DISAMBIGUATION_HINTS`（同 front の語を別クラスタに分離するカッコ書きヒント、例：`'moon': '月（天体）'`）で行う。

### 1日の不正解上限（dailyLimit）

`src/utils/dailyLimit.ts` が「今日わからなかった単語」を追跡。上限は `DAILY_WRONG_LIMIT = 20`。

上限到達後、その対象単語に再回答すると **limitMode** が発動：
- 不正解 → 5分後（通常10分）
- 正解 → 1時間後（通常のSM-2スケジュール）

### データリセット機構

`wordStore.ts` の `CURRENT_DATA_VERSION = 'ngsl-v2'`。この値を変えると**全端末でlocalStorageの全学習データが消去**される（`resetIfNeeded()` による）。単語データを大幅に差し替える際に使う。移行時は事前に `exportProgress()` → データ更新後に `importProgress()` で id マッチによる進捗復元が可能（削除された単語の進捗のみ失われる）。

マスターマージのバージョンキーは `${master.length}-ngsl` 形式。`allWords.json` の語数が変わると全端末で再マージが走る。

### 進捗エクスポート/インポート

`wordStore.ts` の `exportProgress()` / `importProgress()` で端末間同期が可能。形式は `ProgressSnapshot`（`src/types/progress.ts`、`version: 1`）。

マージ戦略（`progressUtils.ts`）：
- `learnedAt` → 古い方（最初に学習した日を保持）
- `nextReviewAt` → 遠い方（最近正解した端末を優先）
- SM-2フィールド → 大きい方（より多く学習した状態を優先）
- `memo` → インポート元優先、なければローカル

### localStorage キー

- `kioku-zakura-words` — 全単語データ（JSON）
- `kioku-zakura-master-version` — allWords.json のバージョン管理（マージ済みチェック用）
- `kioku-zakura-setup-done` — 初回セットアップ完了フラグ
- `kioku-zakura-daily-wrong` — 今日の不正解単語ID一覧（日付付き、翌日自動リセット）
- `kioku-zakura-data-version` — 単語データ世代（`ngsl-v2`）。変更すると全データリセット
- `kioku-zakura-tutorial-done` — チュートリアル完了フラグ（`TutorialPage.tsx` の `TUTORIAL_DONE_KEY`）
- `kioku-zakura-tip-index` — 宿場クリア時のチップ表示インデックス（`App.tsx` の `TIP_INDEX_KEY`）
- `kioku-zakura-cleared-stations` — 過去にクリアした宿場番号の配列（JSON）。初回クリア演出の重複防止用
- `kioku-zakura-ending-seen` — 53宿完クリア後のエンディング表示済みフラグ。**これが true の場合のみ裏モード（宿場 54〜68）が解放される**。

### サウンド

`src/utils/sound.ts`：`playPirorin()`（正解）、`playBuzzer()`（不正解）、`playPon()`（微妙）は Web Audio API。`speakEnglish(text)` は Web Speech API で英語読み上げ。

### 歩くサクラの吹き出し（HomePage）

ホーム画面の歩くサクラは、現在の宿場に応じて `src/data/stationTrivia.ts`（宿場ごとの豆知識・複数あるとランダム）または `src/data/englishTips.ts`（英語学習Tips）の文言を吹き出し表示する。宿場クリア時の語り（章仕立て）は別ファイル `src/data/stationTips.ts`（`STATION_TIPS` / `ENDING_TIP`）で、`App.tsx` の `kioku-zakura-tip-index` で何話目まで見たかを管理。設定モーダル → 「サクラとの会話」から未読・既読リストを閲覧できる。

### 外部検索ボタン（ReviewPage 答え画面）

答え画面には Google 検索を新規タブで開くボタンがある：「📜 語源」「🔀 似た単語の違い」「📝 その他例文」。それぞれ `${back} 語源`・`${back} 違い`・`${back} 例文` をクエリに投げる。単語詳細モーダル（`WordModal`）にも英英辞書リンクあり。

### カスタム単語登録

ホーム画面から `addCustomWord({ back, front, example_en, example_ja })` で自作単語を登録できる。id は `custom-${timestamp}` 形式、`isCustom: true`、`station` は現在進行中の宿場に割り当てられる。削除は `WordModal` の削除ボタンから `deleteCustomWord(id)`。

### 解析・デプロイ先

- `index.html` に Microsoft Clarity（`wauawf3j0s`）と Google Analytics 4（`G-32WGQ1KJCX`）が直接埋め込まれている。
- プライバシーポリシーは静的 HTML（`public/privacy/index.html`）を `dist/privacy/` として配信。アプリ内からは `AppInfoModal` のリンクで遷移。
- GitHub Pages 上のパスは `/kioku-zakura/`（アプリ本体）、`/kioku-zakura/lp/`（LP）、`/kioku-zakura/privacy/`（プラポリ）。

### scripts/

- `analyzeTiers.mjs` — **ティア分類（A=表／B=裏／C=削除）とデータ書き換え**。`_tiers_report.md` 生成、`--apply` で allWords.json を実書き換え。`WINNER_OVERRIDES` / `DISAMBIGUATION_HINTS` で手動調整可能。
- `addMnemonics.mjs` — allWords.json に語呂合わせフィールドを一括追加するワンタイムスクリプト
- `generateKeywords.mjs` — キーワード生成ユーティリティ
- `mergeNgsl.mjs` / `unifyNgsl.mjs` / `assignStations.mjs` / `relocateWords.mjs` — NGSL ベース初期構築用のワンタイムスクリプト群
- `generateTranslations.mjs` / `applyTranslations.mjs` — Claude API で front/example を埋める
