export type WordStatus = 'unlearned' | 'learning' | 'overdue' | 'blooming' | 'golden';

export type Word = {
  id: string;
  back: string;          // 英単語
  front: string;         // 日本語訳
  example_en: string;    // 例文（英語）
  example_ja: string;    // 例文（日本語）
  level: number;         // 1〜5
  station: number;       // 宿場番号 1〜53（表・東海道）/ 54〜68（裏・山陽道→九州）
  station_name: string;  // 宿場名
  sfi_rank: number;      // NGSLの頻度順位
  note?: string;         // 使い分け補足
  customFront?: string;  // ユーザーが書き換えた問題文（未設定時は front を使用）
  isCustom?: boolean;    // ユーザーが自分で登録したカスタム単語
  // 学習状態（SRS）
  status: WordStatus;
  learnedAt: number | null;
  nextReviewAt: number | null;
  reviewStage: number;
  sm2Repetition: number;
  sm2Interval: number;
  sm2Efactor: number;
  starred?: boolean;
  memo?: string;
};

