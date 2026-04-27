import type { Word } from '../types/word';

export function getGrowthIcon(w: Word): string {
  if (w.status === 'unlearned') return '';
  if (w.status === 'overdue') return '🥀';
  const rep = w.sm2Repetition ?? 0;
  const interval = w.sm2Interval ?? 0;
  if (w.status === 'blooming' || w.status === 'golden' || interval >= 30) return '🌸';
  if (interval >= 14) return '💮';
  if (rep >= 2) return '🌳';
  if (rep === 1 && interval >= 1) return '🪴';
  return '🌱';
}
