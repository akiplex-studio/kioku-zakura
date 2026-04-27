# 記憶ザクラ — 仕様書

> Claude Web版などへ共有するための最新仕様まとめ（2026-04-07時点）

---

## 概要

**記憶ザクラ**は間隔反復学習（SRS）を使った英単語暗記 PWA。
「江戸の花屋・サクラ」というキャラクターが案内役を務め、東海道53宿場をテーマに進行する。

- **技術スタック**: React + TypeScript + Vite + Tailwind CSS v4
- **対象デバイス**: スマートフォン（max-width: 390px 中央寄せ）
- **データ永続化**: localStorage のみ（サーバーなし）
- **単語データ**: NGSL（New General Service List）準拠。`src/data/preset/allWords.json`

---

## 画面構成

ルーターなし。`App.tsx` が `screen` と `tab` state で切り替える。

```
TutorialPage          ← 初回のみ（kioku-zakura-tutorial-done が未設定）
  ↓ 完了後
SetupPage（screen='setup'）  ← 初回一括スキップ設定 / フッター「一括」タブ
MainPage（screen='main'）
  ├─ tab='home'  → HomePage
  └─ tab='list'  → WordListPage
ReviewPage（screen='review'）
```

フッターは5タブ: ホーム・一覧・学習・一括・設定

モーダル類（`App.tsx` にインライン定義）:
- `WordModal` — 単語詳細・スキップ操作
- `SettingsModal` — エクスポート/インポート・チュートリアル再開・会話一覧リンク
- `ConversationList` — 宿場クリア時に解放されるサクラとの会話履歴（`STATION_TIPS` + `ENDING_TIP`）

---

## データモデル

### Word 型（`src/types/word.ts`）

| フィールド | 型 | 説明 |
|---|---|---|
| `id` | string | 一意ID |
| `back` | string | **英語**（注意: front/back が直感と逆） |
| `front` | string | **日本語訳** |
| `example_en` | string | 英語例文 |
| `example_ja` | string | 日本語例文 |
| `level` | number | 難易度 1〜5 |
| `station` | number | 宿場番号 1〜53 |
| `station_name` | string | 宿場名 |
| `sfi_rank` | number | NGSL頻度順位 |
| `note?` | string | 使い分け補足（マスターデータのみ） |
| `memo?` | string | ユーザーメモ |
| `starred?` | boolean | お気に入りフラグ |
| `status` | WordStatus | 下記参照。毎回 `deriveStatus()` で再計算 |
| `learnedAt` | number\|null | 最初に学習した Unix ms |
| `nextReviewAt` | number\|null | 次の復習予定 Unix ms |
| `reviewStage` | number | repetition のキャッシュ（後方互換用） |
| `sm2Repetition` | number | SM-2: 連続正解回数 |
| `sm2Interval` | number | SM-2: 次回まで何日後か |
| `sm2Efactor` | number | SM-2: 記憶容易さ（初期値 2.5、下限 1.3） |

### WordStatus フロー

```
unlearned → learning → overdue → blooming → golden
```

| Status | 条件 |
|---|---|
| `unlearned` | `learnedAt === null` |
| `learning` | 学習済み & `nextReviewAt` が未来 & interval < 30日 |
| `overdue` | `nextReviewAt <= now`（期限切れ） |
| `blooming` | `sm2Interval >= 30` & 期限前 |
| `golden` | `sm2Interval >= 90` & 期限前 |

`status` はDBに保存されるが、起動時・1分ごとに `getWordStatus()` で再計算されるキャッシュ扱い。

`isWordMastered()`: `blooming` / `golden` または `learning` かつ `sm2Repetition >= 1` → 「習得済み」判定

---

## SM-2 アルゴリズム（カスタム版）

`src/lib/sm2.ts` が純粋関数として実装。`src/utils/reviewSchedule.ts` の `markAnswered()` が Word 型に適用。

### 回答ボタンと quality 値

| ボタンラベル | quality | 説明 |
|---|---|---|
| 🌸 すぐに思い出した | 5 | 即答 |
| 🙂 すこし考えた | 4 | 少し考えた（自信あり） |
| 😅 だいぶ考えた | 3 | だいぶ考えた（微妙） |
| ❌ わからない | 1 | 不正解 |

quality=2 は使わない。

### `markAnswered()` のスケジュール決定ロジック

```
quality < 3 (不正解):
  limitMode=true  → 5分後
  通常             → 3分後

quality >= 3 かつ limitMode=true → 1時間後

初回学習 (sm2Repetition=0) かつ quality=3 → 1時間後
初回学習 (sm2Repetition=0) かつ quality=4 → 3時間後

それ以外 → SM-2標準計算（interval * efactor）
```

### SM-2 コアロジック（`sm2.ts`）

```
quality >= 4 (自信あり):
  repetition=0 → interval=1日
  repetition=1 → interval=6日
  それ以降 → interval = round(interval * efactor)
  repetition += 1

quality = 3 (微妙):
  repetition=0 → interval=3時間（UNSURE_INTERVALS）
  repetition=1 → interval=2日（UNSURE_INTERVALS）
  それ以降 → interval = round(interval * efactor * 0.5)
  repetition += 1

quality < 3 (不正解):
  repetition=0, interval=0 にリセット

efactor更新（全ケース）:
  efactor += 0.1 - (5 - q) * (0.08 + (5 - q) * 0.02)
  下限: 1.3
```

---

## 復習キュー

`src/utils/reviewSchedule.ts` の2つの関数:

| 関数 | 用途 | 内容 |
|---|---|---|
| `getTodayReviewWords(words, excludeUnlearned?)` | ReviewPage のキュー構築 | overdue（古い順）+ unlearned を追加。overdue が10個以上の場合・上限到達時は unlearned を除外 |
| `getDueReviewWords(words)` | App.tsx のバッジカウント・宿場クリア判定 | overdue のみ（unlearned 除外） |

**ReviewPage の重要な設計**:
- マウント時点のキューをスナップショットとして `useState` に固定
- `words` は毎レンダー最新だが、**starred 表示の更新にのみ**使用しキューは変化しない
- overdue を全消化した時点で「復習コンプリート」演出（花びら落下 + GREAT!! テキスト）
- 未学習がまだある場合は「未学習の単語も続ける」ボタンが出現

### 疲労アラート

1セッション中に不正解10回で「学習お疲れ様でした」ポップアップ表示。「続ける」で+20回延長。

---

## 1日の不正解上限（dailyLimit）

`src/utils/dailyLimit.ts` が管理。

- **上限**: `DAILY_WRONG_LIMIT = 20`語
- 上限到達後、その対象単語に再回答すると **limitMode** 発動:
  - 不正解 → 5分後（通常3分）
  - 正解 → 1時間後（通常SM-2スケジュール）
- `isLimitCleared()`: 上限到達した単語が全て復習済み（`nextReviewAt > now`）かを確認
- 上限到達時、ReviewPage にトーストポップアップ（2.5秒自動消去）
- `excludeUnlearned=true` で `getTodayReviewWords` を呼ぶと新規単語は追加されない

---

## 状態管理

`src/store/wordStore.ts` の `useWordStore()` カスタムフックが唯一のグローバル状態。

### 公開 API

```typescript
const { words, skipWord, unskipWord, answerWord, toggleStar, updateMemo, exportProgress, importProgress } = useWordStore();
```

| メソッド | 動作 |
|---|---|
| `skipWord(id)` | 単語を blooming（interval=30, nextReviewAt=MAX_SAFE_INTEGER）として登録。スキップ扱い |
| `unskipWord(id)` | スキップ解除。learning 状態に戻し、3分後に復習登録 |
| `answerWord(id, quality)` | dailyLimit チェック後 `markAnswered()` 呼び出し |
| `toggleStar(id)` | お気に入りトグル |
| `updateMemo(id, memo)` | ユーザーメモ更新 |
| `exportProgress()` | 進捗を JSON 文字列でエクスポート |
| `importProgress(json)` | 進捗インポート・マージ |

### 起動時の処理順序（useEffect）

1. SM-2フィールドのマイグレーション（reviewStage→sm2Repetition変換）+ status 再計算
2. `allWords.json` との非同期マージ（`${master.length}-ngsl` バージョンが変わった場合のみ）
3. 1分ごとの status 再計算タイマーセット

---

## データリセット機構

`wordStore.ts` の `CURRENT_DATA_VERSION = 'ngsl-v1'`。
この値を変えると**全端末で localStorage の全学習データが消去**（`resetIfNeeded()`）。

マスターマージバージョンキー: `${master.length}-ngsl`（allWords.json の語数が変わると再マージ）

---

## 進捗エクスポート/インポート

`ProgressSnapshot`（`src/types/progress.ts`、`version: 1`）形式で JSON 出力。

マージ戦略（`progressUtils.ts`）:
- `learnedAt` → 古い方（最初に学習した日を保持）
- `nextReviewAt` → 遠い方（最近正解した端末を優先）
- SM-2フィールド → 大きい方（より多く学習した状態を優先）
- `memo` → インポート元優先、なければローカル

---

## localStorage キー一覧

| キー | 内容 |
|---|---|
| `kioku-zakura-words` | 全単語データ（JSON） |
| `kioku-zakura-master-version` | allWords.json バージョン管理（`${length}-ngsl`） |
| `kioku-zakura-setup-done` | 初回セットアップ完了フラグ |
| `kioku-zakura-tutorial-done` | チュートリアル完了フラグ（`TutorialPage.TUTORIAL_DONE_KEY`） |
| `kioku-zakura-daily-wrong` | 今日の不正解単語ID一覧（`{ date, ids[] }` 形式、翌日自動リセット） |
| `kioku-zakura-data-version` | 単語データ世代（`ngsl-v1`）。変更すると全データリセット |
| `kioku-zakura-tip-index` | 宿場クリア時のサクラ会話チップ表示インデックス |
| `kioku-zakura-ending-seen` | エンディングTip表示済みフラグ |

---

## HomePage

- 宿場横スクロールバー（53宿場）: 現在宿場を自動センタリング
- 現在宿場の背景画像（`assets/backgrounds/XX.png`）
- 単語グリッド: 20×20px のアイコンボタン群
  - 未学習: 白い空白セル
  - 🌱 学習中（初日）/ 🪴 初日すぐ / 🌳 2回目以降 / 💮 2週間以上 / 🌸 1ヶ月以上 / 🥀 要復習
- 宿場クリア時: サクラとの会話Tips表示（`STATION_TIPS`）、全宿場クリア後はエンディング

---

## WordListPage

フィルタ: `all` / `starred`（お気に入り）/ `learning`（学習中+要復習）
ソート: `default`（宿場順）/ `nextReview`（復習予定順）/ `learnedAt`（学習日順）

学習中単語がある場合は `setInterval` で1秒ごとに再レンダー（カウントダウン表示のため）

---

## ReviewPage

- カード構成: 日本語（front）+ 日本語例文 → 「正解を見る」クリックで英語（back）+ 英語例文 + メモ表示
- 「正解を見る」クリック時: 英語→英語例文を1.8秒間隔で自動読み上げ（`speakEnglish`）
- お気に入りボタン: 回答表示後、カード右上外側に出現
- 前後ナビボタン: カード左右に配置（白背景、ピンクボーダー）
- メモ編集: ボトムシートモーダル

---

## SetupPage（一括スキップ）

宿場ごとにアコーディオン表示。各単語をタップでスキップ/スキップ解除。
習得済み宿場はデフォルト折りたたみ。単語をロングプレスでプレビュー。

---

## TutorialPage

初回起動時のみ表示するウィザード形式チュートリアル。
- Step 0: アプリ説明（サクラの自己紹介）
- Step 1: フラッシュカード体験（実際に `onAnswer` / `onSkip` を呼び出す）
- Step 2: 一括スキップのガイド（`onNeedSetupHint` でフッタータブへ誘導）
- Step 3: 単語一覧のガイド（`onNeedListHint`）
- 完了後: `kioku-zakura-tutorial-done = 'true'` に保存

設定モーダルからチュートリアル再起動可能（`restartTutorial()`）。

---

## サウンド

`src/utils/sound.ts`（Web Audio API / Web Speech API）:

| 関数 | タイミング | 実装 |
|---|---|---|
| `playPirorin()` | 正解（q>=3） | Web Audio API（合成音） |
| `playBuzzer()` | 不正解（q<3） | Web Audio API（合成音） |
| `speakEnglish(text)` | 正解を見る・発音ボタン | Web Speech API |

---

## アニメーション

- **花びらバースト**: 即答（q>=4）時に画面中央から花びらパーティクル（CSSアニメーション）
- **GREAT!**: 即答時のゴールドテキストポップアップ
- **復習コンプリート**: overdue 全消化時の落下花びら + GREAT!! フルスクリーン演出
- **宿場クリア**: クリアカード → サクラ会話Tips → 次の宿場へ

---

## ファイル構成（主要ファイル）

```
src/
  App.tsx                    # ルートコンポーネント・モーダル定義
  types/
    word.ts                  # Word / WordStatus 型
    progress.ts              # ProgressSnapshot 型
  store/
    wordStore.ts             # グローバル状態・localStorage 永続化
  utils/
    reviewSchedule.ts        # SM-2適用・状態導出・復習キュー
    dailyLimit.ts            # 1日不正解上限管理
    progressUtils.ts         # エクスポート/インポートマージロジック
    sound.ts                 # 効果音・読み上げ
  lib/
    sm2.ts                   # SM-2コアアルゴリズム（純粋関数）
    sm2.test.ts              # Vitestテスト
  pages/
    TutorialPage.tsx         # 初回チュートリアル
    SetupPage.tsx            # 一括スキップ設定
    HomePage.tsx             # 宿場マップ・単語グリッド
    WordListPage.tsx         # 単語一覧（フィルタ・ソート）
    ReviewPage.tsx           # フラッシュカード復習
  data/
    preset/allWords.json     # 単語マスターデータ
    stationTips.ts           # 宿場クリア時のサクラ会話Tips
    initialWords.ts          # 後方互換用（現在は allWords.json に移行済み）
scripts/
  addMnemonics.mjs           # 語呂合わせ一括追加（ワンタイム）
  generateKeywords.mjs       # キーワード生成ユーティリティ
```

---

## 開発コマンド

```bash
npm run dev         # 開発サーバー起動
npm run build       # TypeScriptチェック + Viteビルド
npm run lint        # ESLint
npm run preview     # ビルドのプレビュー
npx vitest          # テスト実行（全件）
npx vitest run src/lib/sm2.test.ts  # sm2単体テスト
```
