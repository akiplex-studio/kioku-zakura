import type { Word } from '../types/word';
import { isWordMastered } from './reviewSchedule';

export function getCurrentStation(words: Word[]): number {
  if (words.length === 0) return 1;
  const byStation = new Map<number, Word[]>();
  for (const w of words) {
    if (!byStation.has(w.station)) byStation.set(w.station, []);
    byStation.get(w.station)!.push(w);
  }
  const maxStation = Math.max(...Array.from(byStation.keys()), 53);
  for (let s = 1; s <= maxStation; s++) {
    const ws = byStation.get(s) ?? [];
    if (ws.length === 0) continue;
    if (ws.some(w => !isWordMastered(w))) return s;
  }
  return maxStation;
}
