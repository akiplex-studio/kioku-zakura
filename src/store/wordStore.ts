import { useState, useEffect } from 'react';
import type { Word } from '../types/word';
import type { ProgressSnapshot } from '../types/progress';
import { getWordStatus, markAnswered } from '../utils/reviewSchedule';
import { extractProgress, applyProgress, mergeProgress, parseSnapshot } from '../utils/progressUtils';
import { addDailyWrongId, getDailyWrongIds, DAILY_WRONG_LIMIT } from '../utils/dailyLimit';

const STORAGE_KEY = 'kioku-zakura-words';
const MASTER_VERSION_KEY = 'kioku-zakura-master-version';
const DATA_VERSION_KEY = 'kioku-zakura-data-version';
const CURRENT_DATA_VERSION = 'ngsl-v2';

// 単語データが切り替わった場合に学習データをリセット
function resetIfNeeded() {
  if (localStorage.getItem(DATA_VERSION_KEY) !== CURRENT_DATA_VERSION) {
    localStorage.removeItem(STORAGE_KEY);
    localStorage.removeItem(MASTER_VERSION_KEY);
    localStorage.removeItem('kioku-zakura-setup-done');
    localStorage.removeItem('kioku-zakura-daily-wrong');
    localStorage.setItem(DATA_VERSION_KEY, CURRENT_DATA_VERSION);
    console.log('🌸 単語データが更新されたため、学習データをリセットしました');
  }
}

function loadWords(): Word[] {
  resetIfNeeded();
  try {
    const saved = localStorage.getItem(STORAGE_KEY);
    if (saved) return JSON.parse(saved) as Word[];
  } catch { /* ignore */ }
  return [];
}

function saveWords(words: Word[]) {
  localStorage.setItem(STORAGE_KEY, JSON.stringify(words));
}

// マスターデータ（allWords.json）を動的に読み込んでマージする
async function mergeWithMaster(current: Word[]): Promise<Word[] | null> {
  try {
    const mod = await import('../data/preset/allWords.json');
    const master = mod.default as Omit<Word, 'status' | 'learnedAt' | 'nextReviewAt' | 'reviewStage' | 'sm2Repetition' | 'sm2Interval' | 'sm2Efactor'>[];
    const masterVersion = `${master.length}-ngsl`;
    const savedVersion = localStorage.getItem(MASTER_VERSION_KEY);

    // すでに同じバージョンをマージ済みならスキップ
    if (savedVersion === masterVersion) return null;

    const currentMap = new Map(current.map(w => [w.id, w]));

    // 新規単語を追加
    const newWords: Word[] = master
      .filter(w => !currentMap.has(w.id))
      .map(w => ({
        ...w,
        status: 'unlearned' as const,
        learnedAt: null,
        nextReviewAt: null,
        reviewStage: 0,
        sm2Repetition: 0,
        sm2Interval: 0,
        sm2Efactor: 2.5,
      }));

    // 既存単語のマスターフィールド（note等）を更新（ユーザーの学習データは保持）
    const updated: Word[] = current.map(w => {
      if (w.isCustom) return w; // カスタム単語はマスターデータで上書きしない
      const m = master.find(mw => mw.id === w.id);
      if (!m) return w;
      // customFront はユーザーが編集した問題文なので上書きしない
      return { ...w, back: m.back, front: m.front, example_en: m.example_en, example_ja: m.example_ja, level: m.level, station: m.station, station_name: m.station_name, sfi_rank: m.sfi_rank, note: m.note, customFront: w.customFront };
    });

    const merged = [...updated, ...newWords];
    localStorage.setItem(MASTER_VERSION_KEY, masterVersion);
    saveWords(merged);
    if (newWords.length > 0) {
      console.log(`🌸 ${newWords.length}語の新しい単語を追加しました（合計${merged.length}語）`);
    }
    return merged;
  } catch {
    return null;
  }
}

export function useWordStore() {
  const [words, setWords] = useState<Word[]>(() => loadWords());

  // 起動時: statusを再計算 + マスターデータとのマージ
  useEffect(() => {
    // SM-2フィールドのマイグレーション + status再計算
    setWords(prev => {
      const updated = prev.map(w => {
        let sm2Rep = w.sm2Repetition ?? 0;
        let sm2Int = w.sm2Interval ?? 0;
        const sm2Ef = w.sm2Efactor ?? 2.5;
        if (w.reviewStage >= 5 && sm2Int < 30) {
          sm2Rep = w.reviewStage;
          sm2Int = 30;
        } else if (w.reviewStage > 0 && sm2Rep === 0 && sm2Int === 0) {
          sm2Rep = w.reviewStage;
          sm2Int = w.reviewStage >= 2 ? 6 : 1;
        }
        return { ...w, sm2Repetition: sm2Rep, sm2Interval: sm2Int, sm2Efactor: sm2Ef };
      }).map(w => ({ ...w, status: getWordStatus(w) }));
      saveWords(updated);
      return updated;
    });

    mergeWithMaster(loadWords()).then(merged => {
      if (!merged) return;
      const withStatus = merged.map(w => ({ ...w, status: getWordStatus(w) }));
      setWords(withStatus);
      saveWords(withStatus);
    });

    // 1分ごとにステータスを再計算（overdue への切り替えをリアルタイム反映）
    const timer = setInterval(() => {
      setWords(prev => {
        const updated = prev.map(w => ({ ...w, status: getWordStatus(w) }));
        saveWords(updated);
        return updated;
      });
    }, 60 * 1000);

    return () => clearInterval(timer);
  }, []);

  function skipWord(id: string) {
    setWords(prev => {
      const now = Date.now();
      const next = prev.map(w =>
        w.id === id
          ? { ...w, status: 'blooming' as const, learnedAt: now, reviewStage: 6, nextReviewAt: Number.MAX_SAFE_INTEGER, sm2Repetition: 6, sm2Interval: 30, sm2Efactor: 2.5 }
          : w
      );
      saveWords(next);
      return next;
    });
  }

  function answerWord(id: string, quality: number) {
    setWords(prev => {
      const word = prev.find(w => w.id === id);
      if (!word) return prev;

      if (quality < 3) addDailyWrongId(id);

      const dailyIds = getDailyWrongIds();
      const limitActive = dailyIds.length >= DAILY_WRONG_LIMIT;
      const limitMode = limitActive && dailyIds.includes(id);

      const next = prev.map(w => w.id === id ? markAnswered(w, quality, limitMode) : w);
      saveWords(next);
      return next;
    });
  }

  function updateMemo(id: string, memo: string) {
    setWords(prev => {
      const next = prev.map(w => w.id === id ? { ...w, memo: memo || undefined } : w);
      saveWords(next);
      return next;
    });
  }

  function updateCustomFront(id: string, customFront: string) {
    setWords(prev => {
      const next = prev.map(w => w.id === id ? { ...w, customFront: customFront || undefined } : w);
      saveWords(next);
      return next;
    });
  }

  function addCustomWord({ back, front, example_en, example_ja }: {
    back: string; front: string; example_en?: string; example_ja?: string;
  }) {
    const id = `custom-${Date.now()}`;
    const newWord: Word = {
      id,
      back,
      front,
      example_en: example_en ?? '',
      example_ja: example_ja ?? '',
      level: 3,
      station: 0,
      station_name: 'マイ単語',
      sfi_rank: 0,
      isCustom: true,
      status: 'unlearned',
      learnedAt: null,
      nextReviewAt: null,
      reviewStage: 0,
      sm2Repetition: 0,
      sm2Interval: 0,
      sm2Efactor: 2.5,
    };
    setWords(prev => {
      const next = [...prev, newWord];
      saveWords(next);
      return next;
    });
  }

  function deleteCustomWord(id: string) {
    setWords(prev => {
      const next = prev.filter(w => w.id !== id);
      saveWords(next);
      return next;
    });
  }

  function toggleStar(id: string) {
    setWords(prev => {
      const next = prev.map(w => w.id === id ? { ...w, starred: !w.starred } : w);
      saveWords(next);
      return next;
    });
  }

  function unskipWord(id: string) {
    setWords(prev => {
      const next = prev.map(w =>
        w.id === id
          ? { ...w, status: 'learning' as const, learnedAt: w.learnedAt ?? Date.now(), reviewStage: 0, nextReviewAt: Date.now() + 3 * 60 * 1000, sm2Repetition: 0, sm2Interval: 0, sm2Efactor: 2.5 }
          : w
      );
      saveWords(next);
      return next;
    });
  }

  function exportProgress(): string {
    const progress = extractProgress(words);
    const snapshot: ProgressSnapshot = {
      version: 1,
      exportedAt: Date.now(),
      wordCount: Object.keys(progress).length,
      progress,
    };
    return JSON.stringify(snapshot, null, 2);
  }

  function importProgress(jsonText: string): { imported: number; error?: string } {
    const remote = parseSnapshot(jsonText);
    if (!remote) return { imported: 0, error: 'ファイル形式が正しくありません' };

    const local = extractProgress(words);
    const merged = mergeProgress(local, remote);
    const next = applyProgress(words, merged).map(w => ({ ...w, status: getWordStatus(w) }));
    saveWords(next);
    setWords(next);

    const importedCount = Object.keys(remote).length;
    return { imported: importedCount };
  }

  return { words, skipWord, unskipWord, answerWord, toggleStar, updateMemo, updateCustomFront, addCustomWord, deleteCustomWord, exportProgress, importProgress };
}
