import type { Word, WordStatus } from '../types/word';
import { sm2 } from '../lib/sm2';

const DAY = 24 * 60 * 60 * 1000;
const HOUR = 60 * 60 * 1000;
const MIN = 60 * 1000;

// SM-2 の結果から WordStatus を導出
function deriveStatus(word: Word): WordStatus {
  if (word.learnedAt === null) return 'unlearned';
  if (word.nextReviewAt === null) return 'learning';
  // interval 30日以上 & 復習期限前 → blooming
  // interval 90日以上 & 復習期限前 → golden
  const now = Date.now();
  if (now > word.nextReviewAt) return 'overdue';
  if (word.sm2Interval >= 90) return 'golden';
  if (word.sm2Interval >= 30) return 'blooming';
  return 'learning';
}

export function getWordStatus(word: Word): WordStatus {
  return deriveStatus(word);
}

// 「覚えた」判定：blooming/golden、または正解済みlearning（sm2Repetition >= 1）
export function isWordMastered(word: Word): boolean {
  return word.status === 'blooming' || word.status === 'golden' ||
    (word.status === 'learning' && (word.sm2Repetition ?? 0) >= 1);
}

// SM-2ベースの回答処理（quality: 4=すぐわかった, 3=なんとか, 1=わからなかった）
// limitMode=true のとき: 不正解→5分後、正解→1時間後（復習上限到達時の特別スケジュール）
export function markAnswered(word: Word, quality: number, limitMode = false): Word {
  const now = Date.now();
  const card = sm2(
    { repetition: word.sm2Repetition, interval: word.sm2Interval, efactor: word.sm2Efactor, nextReview: word.nextReviewAt ?? now },
    quality,
    now,
  );

  const isFirstLearn = word.sm2Repetition === 0;

  // 初回学習時の独自スケジュール
  let nextReviewAt: number;
  if (quality < 3) {
    nextReviewAt = now + (limitMode ? 5 * MIN : 3 * MIN);
  } else if (limitMode) {
    nextReviewAt = now + HOUR;
  } else if (isFirstLearn && quality === 3) {
    nextReviewAt = now + HOUR;       // だいぶ考えた → 1時間後
  } else if (isFirstLearn && quality === 4) {
    nextReviewAt = now + 3 * HOUR;   // すこし考えた → 3時間後
  } else if (word.sm2Repetition === 1 && quality === 4) {
    nextReviewAt = now + 4 * DAY;    // 2回目「すこし考えた」 → 4日後
  } else {
    nextReviewAt = card.nextReview;
  }

  const updated: Word = {
    ...word,
    sm2Repetition: card.repetition,
    sm2Interval: card.interval,
    sm2Efactor: card.efactor,
    reviewStage: card.repetition,
    learnedAt: word.learnedAt ?? now,
    nextReviewAt,
  };
  // 不正解は一旦「学習中」にする（期限後にoverdueに自動遷移）
  updated.status = quality < 3 ? 'learning' : deriveStatus(updated);
  return updated;
}

// 後方互換（既存コードからの呼び出し用）
export function markRemembered(word: Word): Word {
  return markAnswered(word, 4);
}

export function markForgotten(word: Word): Word {
  return markAnswered(word, 1);
}

// 今日復習すべき単語（要復習を先、未学習を後に）
// excludeUnlearned=true のとき未学習を追加しない（1日上限到達時）
// マイ単語（isCustom）は各グループ内で先頭に来る
export function getTodayReviewWords(words: Word[], excludeUnlearned = false): Word[] {
  const now = Date.now();
  const overdueCustom: Word[] = [];
  const overdueNormal: Word[] = [];
  const unlearnedCustom: Word[] = [];
  const unlearnedNormal: Word[] = [];
  for (const w of words) {
    if (w.status === 'golden' || w.status === 'blooming') continue;
    const isUnlearned = w.status === 'unlearned' || (w.learnedAt === null && w.nextReviewAt === null);
    const isOverdue = w.status === 'overdue' || (w.nextReviewAt !== null && w.nextReviewAt <= now);
    if (isUnlearned) { (w.isCustom ? unlearnedCustom : unlearnedNormal).push(w); continue; }
    if (isOverdue)   { (w.isCustom ? overdueCustom  : overdueNormal).push(w);  continue; }
  }
  // 期限切れは古い順（最も遅れているものから）
  const sortByAge = (a: Word, b: Word) => (a.nextReviewAt ?? 0) - (b.nextReviewAt ?? 0);
  overdueCustom.sort(sortByAge);
  overdueNormal.sort(sortByAge);
  const overdue = [...overdueCustom, ...overdueNormal];
  // 未学習は station 昇順 → 同宿場内は NGSL(sfi_rank>0) を先、extra(sfi_rank=0) を後、その中は sfi_rank 昇順
  const sortByStation = (a: Word, b: Word) => {
    if (a.station !== b.station) return a.station - b.station;
    if (a.sfi_rank === 0 && b.sfi_rank > 0) return 1;
    if (a.sfi_rank > 0 && b.sfi_rank === 0) return -1;
    return a.sfi_rank - b.sfi_rank;
  };
  unlearnedCustom.sort(sortByStation);
  unlearnedNormal.sort(sortByStation);
  // 要復習が10個以上 or 上限到達時は新規単語を追加しない
  if (excludeUnlearned || overdue.length >= 10) return overdue;
  return [...overdue, ...unlearnedCustom, ...unlearnedNormal];
}

// 復習が必要な単語（未学習を除く：一度学習したが忘れた or 期限切れ）
export function getDueReviewWords(words: Word[]): Word[] {
  const now = Date.now();
  return words.filter(w => {
    if (w.status === 'golden') return false;
    if (w.status === 'unlearned') return false;
    if (w.status === 'overdue') return true;
    if (w.nextReviewAt !== null && w.nextReviewAt <= now) return true;
    return false;
  });
}

// 次の復習日を表示用にフォーマット
export function formatNextReview(nextReviewAt: number | null): string {
  if (nextReviewAt === null) return '未学習';
  if (nextReviewAt === Number.MAX_SAFE_INTEGER) return '永久満開';
  const diff = nextReviewAt - Date.now();
  if (diff <= 0) return '今すぐ復習';
  const days = Math.floor(diff / DAY);
  const hours = Math.floor(diff / HOUR);
  const mins = Math.floor(diff / MIN);
  if (days >= 1) return `${days}日後`;
  if (hours >= 1) return `${hours}時間後`;
  if (mins >= 1) return `${mins}分後`;
  return 'まもなく';
}

export const STATUS_COLORS: Record<string, string> = {
  unlearned: '#ECECEC',
  learning:  '#A0CA5A',
  overdue:   '#E05050',
  blooming:  '#FFC0CB',
  golden:    '#FFB600',
};

export function formatNextReviewShort(nextAt: number | null | undefined): string {
  if (!nextAt) return '';
  const diffMs = nextAt - Date.now();
  if (diffMs <= 0) return 'すぐに復習';
  const diffMin = Math.ceil(diffMs / 60000);
  if (diffMin < 60) return `${diffMin}分後に復習`;
  const diffH = Math.floor(diffMin / 60);
  if (diffH < 24) return `${diffH}時間後に復習`;
  return `${Math.floor(diffH / 24)}日後に復習`;
}

export const STATUS_LABELS: Record<string, string> = {
  unlearned: '未学習',
  learning:  '学習中',
  overdue:   '要復習',
  blooming:  '開花',
  golden:    '永久定着',
};
