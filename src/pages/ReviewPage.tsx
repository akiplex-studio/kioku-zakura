import { useState, useCallback, useMemo, useRef } from 'react';
import type { Word } from '../types/word';
import { getTodayReviewWords, STATUS_COLORS, STATUS_LABELS, markAnswered, formatNextReviewShort } from '../utils/reviewSchedule';
import { playPirorin, playBuzzer, speakEnglish } from '../utils/sound';
import { isLimitReached, isLimitCleared, getDailyWrongCount, getRemainingRecoveryCount, DAILY_WRONG_LIMIT } from '../utils/dailyLimit';

type Props = {
  words: Word[];
  onAnswer: (id: string, quality: number) => void;
  onDone: () => void;
  onToggleStar: (id: string) => void;
  onUpdateMemo: (id: string, memo: string) => void;
  onUpdateCustomFront: (id: string, customFront: string) => void;
  onSkip: (id: string) => void;
};

type Petal = { id: number; x: number; y: number; angle: number; scale: number; dx: number; dy: number };
type FallingPetal = { key: number; left: number; size: number; duration: number; delay: number; drift: number };

let petalId = 0;

export default function ReviewPage({ words, onAnswer, onDone, onToggleStar, onUpdateMemo, onUpdateCustomFront, onSkip }: Props) {
  const initLimitActive = isLimitReached() && !isLimitCleared(words);
  const [queue] = useState(() => getTodayReviewWords(words, initLimitActive));
  const [dueCount] = useState(() => {
    const now = Date.now();
    return queue.filter(w =>
      w.status === 'overdue' || (w.nextReviewAt !== null && w.nextReviewAt <= now)
    ).length;
  });
  const [showLimitPopup, setShowLimitPopup] = useState(false);
  const limitPopupTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const [showMemoEdit, setShowMemoEdit] = useState(false);
  const [memoText, setMemoText] = useState('');
  const [showFrontEdit, setShowFrontEdit] = useState(false);
  const [frontText, setFrontText] = useState('');
  const [index, setIndex] = useState(0);
  const [revealed, setRevealed] = useState(false);
  const [finished, setFinished] = useState(false);
  const [reviewComplete, setReviewComplete] = useState(false);
  const [petals, setPetals] = useState<Petal[]>([]);
  const [showGreat, setShowGreat] = useState(false);
  const [wrongCount, setWrongCount] = useState(0);
  const [wrongThreshold, setWrongThreshold] = useState(10);
  const [showTiredAlert, setShowTiredAlert] = useState(false);

  // 復習コンプリート演出用の落下花びら（一度だけ生成）
  const fallingPetals = useMemo<FallingPetal[]>(() =>
    Array.from({ length: 40 }, (_, i) => ({
      key: i,
      left: Math.random() * 100,
      size: 16 + Math.random() * 20,
      duration: 3 + Math.random() * 3,
      delay: Math.random() * 3,
      drift: (Math.random() - 0.5) * 120,
    }))
  , []);

  const current = queue[index];
  // words は毎レンダーで最新状態なので starred の表示に使う
  const currentWord = words.find(w => w.id === current?.id) ?? current;

  const spawnPetals = useCallback(() => {
    const cx = window.innerWidth / 2;
    const cy = window.innerHeight / 2;
    const newPetals: Petal[] = [];
    for (let i = 0; i < 12; i++) {
      const angle = Math.random() * 360;
      const dist = 60 + Math.random() * 120;
      const rad = (angle * Math.PI) / 180;
      newPetals.push({
        id: ++petalId,
        x: cx + (Math.random() - 0.5) * 100,
        y: cy + (Math.random() - 0.5) * 100,
        angle: Math.random() * 360,
        scale: 0.8 + Math.random() * 0.8,
        dx: Math.cos(rad) * dist,
        dy: Math.sin(rad) * dist - 40,
      });
    }
    setPetals(prev => [...prev, ...newPetals]);
    setTimeout(() => {
      setPetals(prev => prev.filter(p => !newPetals.includes(p)));
    }, 1000);
  }, []);

  // 要復習をすべて消化 → 復習コンプリート演出
  if (reviewComplete && !finished) {
    return (
      <div
        className="fixed inset-0 flex flex-col items-center justify-center overflow-hidden"
        style={{ backgroundColor: '#FFF9F0', zIndex: 10 }}
      >
        {/* 全画面落下花びら */}
        <div className="fixed inset-0 pointer-events-none overflow-hidden" style={{ zIndex: 20 }}>
          {fallingPetals.map(p => (
            <div
              key={p.key}
              className="absolute"
              style={{
                left: `${p.left}%`,
                top: -40,
                fontSize: p.size,
                animation: `petal-fall ${p.duration}s ease-in ${p.delay}s forwards`,
                '--drift': `${p.drift}px`,
              } as React.CSSProperties}
            >
              🌸
            </div>
          ))}
        </div>

        {/* GREAT!! + コンプリートメッセージ */}
        <div className="relative flex flex-col items-center px-6 text-center" style={{ zIndex: 30 }}>
          <div
            className="font-black mb-3"
            style={{
              fontSize: 72,
              color: '#FFB600',
              textShadow: '0 4px 12px rgba(0,0,0,0.25), 0 0 40px rgba(255,182,0,0.5)',
              animation: 'great-pop 0.8s ease-out forwards',
              letterSpacing: '-2px',
              lineHeight: 1,
            }}
          >
            GREAT!!
          </div>
          <div className="text-4xl mb-4">🌸🌸🌸</div>
          <h2 className="text-xl font-bold mb-2" style={{ color: '#333' }}>復習コンプリート！</h2>
          <p className="text-sm mb-8" style={{ color: '#888' }}>要復習の単語をすべて復習しました</p>
          <button
            onClick={onDone}
            className="px-10 py-3 rounded-2xl text-white font-bold shadow-md active:scale-95 transition-all mb-3"
            style={{ backgroundColor: '#FFB7C5' }}
          >
            ホームへ戻る
          </button>
          {dueCount < queue.length && (
            <button
              onClick={() => setReviewComplete(false)}
              className="px-8 py-3 rounded-2xl font-bold shadow-md active:scale-95 transition-all"
              style={{ backgroundColor: '#FFF', border: '2px solid #FFB7C5', color: '#FFB7C5' }}
            >
              未学習の単語も続ける
            </button>
          )}
        </div>
      </div>
    );
  }

  if (queue.length === 0 || finished) {
    return (
      <div
        className="flex flex-col items-center justify-center px-4 text-center"
        style={{ minHeight: '100svh', backgroundColor: '#FFF9F0' }}
      >
        <div className="text-6xl mb-4">🌸</div>
        <h2 className="text-xl font-bold mb-2" style={{ color: '#333' }}>学習完了！</h2>
        <p className="text-sm mb-8" style={{ color: '#888' }}>すべての単語を学習しました</p>
        <button
          onClick={onDone}
          className="px-8 py-3 rounded-2xl text-white font-bold shadow-md active:scale-95 transition-all"
          style={{ backgroundColor: '#FFB7C5' }}
        >
          ホームへ戻る
        </button>
      </div>
    );
  }

  function handleAnswer(quality: number) {
    if (quality >= 4) {
      spawnPetals();
      setShowGreat(true);
      playPirorin();
    } else if (quality >= 3) {
      playPirorin();
    } else {
      playBuzzer();
      const newCount = wrongCount + 1;
      setWrongCount(newCount);
      if (newCount >= wrongThreshold) {
        setShowTiredAlert(true);
        onAnswer(current.id, quality);
        return;
      }
    }
    onAnswer(current.id, quality);

    // わからないで上限到達した場合、ポップアップを表示（2.5秒で自動消去）
    if (quality < 3 && getDailyWrongCount() >= DAILY_WRONG_LIMIT) {
      setShowLimitPopup(true);
      if (limitPopupTimer.current) clearTimeout(limitPopupTimer.current);
      limitPopupTimer.current = setTimeout(() => setShowLimitPopup(false), 2500);
    }

    if (quality >= 3) {
      setTimeout(() => {
        setShowGreat(false);
        advance();
      }, 700);
    } else {
      advance();
    }
  }

  function advance() {
    setRevealed(false);
    const nextIndex = index + 1;
    if (dueCount > 0 && nextIndex === dueCount) {
      setIndex(nextIndex);
      setReviewComplete(true);
      return;
    }
    if (nextIndex >= queue.length) {
      setFinished(true);
    } else {
      setIndex(nextIndex);
    }
  }

  return (
    <div className="flex flex-col" style={{ minHeight: '100svh', backgroundColor: '#FFF9F0' }}>
      {/* メモ編集モーダル（ボトムシート） */}
      {showMemoEdit && (
        <div
          className="fixed inset-0 flex items-end justify-center"
          style={{ zIndex: 90, backgroundColor: 'rgba(0,0,0,0.4)' }}
          onClick={() => setShowMemoEdit(false)}
        >
          <div
            className="w-full rounded-t-3xl p-6 pb-10"
            style={{ backgroundColor: '#FFF', maxWidth: 480 }}
            onClick={e => e.stopPropagation()}
          >
            <h3 className="text-base font-bold mb-3" style={{ color: '#333' }}>メモを編集</h3>
            <textarea
              value={memoText}
              onChange={e => setMemoText(e.target.value)}
              className="w-full rounded-xl p-3 text-sm"
              style={{ border: '1px solid #F0E0E0', minHeight: 120, resize: 'none',
                       backgroundColor: '#FFF9F0', outline: 'none', display: 'block' }}
              placeholder="覚え方、例文、関連語など自由に…"
              autoFocus
            />
            <div className="flex gap-3 mt-3">
              <button
                onClick={() => setShowMemoEdit(false)}
                className="flex-1 py-3 rounded-2xl font-medium text-sm active:scale-95 transition-all"
                style={{ backgroundColor: '#F0F0F0', color: '#888' }}
              >
                キャンセル
              </button>
              <button
                onClick={() => { onUpdateMemo(current.id, memoText); setShowMemoEdit(false); }}
                className="flex-1 py-3 rounded-2xl font-medium text-sm text-white active:scale-95 transition-all"
                style={{ backgroundColor: '#FFB7C5' }}
              >
                保存
              </button>
            </div>
          </div>
        </div>
      )}

      {/* 問題文編集モーダル */}
      {showFrontEdit && (
        <div
          className="fixed inset-0 flex items-end justify-center"
          style={{ zIndex: 90, backgroundColor: 'rgba(0,0,0,0.4)' }}
          onClick={() => setShowFrontEdit(false)}
        >
          <div
            className="w-full rounded-t-3xl p-6 pb-10"
            style={{ backgroundColor: '#FFF', maxWidth: 480 }}
            onClick={e => e.stopPropagation()}
          >
            <h3 className="text-base font-bold mb-1" style={{ color: '#333' }}>問題文を編集</h3>
            <p className="text-xs mb-3" style={{ color: '#AAA' }}>元の意味: {current.front}</p>
            <textarea
              value={frontText}
              onChange={e => setFrontText(e.target.value)}
              className="w-full rounded-xl p-3 text-sm"
              style={{ border: '1px solid #F0E0E0', minHeight: 80, resize: 'none',
                       backgroundColor: '#FFF9F0', outline: 'none', display: 'block' }}
              placeholder={current.front}
              autoFocus
            />
            <div className="flex gap-3 mt-3">
              <button
                onClick={() => setShowFrontEdit(false)}
                className="flex-1 py-3 rounded-2xl font-medium text-sm active:scale-95 transition-all"
                style={{ backgroundColor: '#F0F0F0', color: '#888' }}
              >
                キャンセル
              </button>
              {currentWord.customFront && (
                <button
                  onClick={() => { onUpdateCustomFront(current.id, ''); setShowFrontEdit(false); }}
                  className="py-3 px-4 rounded-2xl font-medium text-sm active:scale-95 transition-all"
                  style={{ backgroundColor: '#FFF0F0', color: '#E88' }}
                >
                  元に戻す
                </button>
              )}
              <button
                onClick={() => { onUpdateCustomFront(current.id, frontText); setShowFrontEdit(false); }}
                className="flex-1 py-3 rounded-2xl font-medium text-sm text-white active:scale-95 transition-all"
                style={{ backgroundColor: '#FFB7C5' }}
              >
                保存
              </button>
            </div>
          </div>
        </div>
      )}

      {/* お疲れ様ポップアップ */}
      {showTiredAlert && (
        <div
          className="fixed inset-0 flex items-center justify-center px-6"
          style={{ zIndex: 80, backgroundColor: 'rgba(0,0,0,0.45)' }}
        >
          <div
            className="w-full rounded-3xl shadow-xl p-7 text-center"
            style={{ backgroundColor: '#FFF', maxWidth: 340 }}
          >
            <div className="text-4xl mb-3">🌸</div>
            <h2 className="text-lg font-bold mb-3" style={{ color: '#333' }}>
              学習お疲れ様でした！
            </h2>
            <p className="text-sm mb-6 leading-relaxed" style={{ color: '#666' }}>
              あまり一度に学習中の単語を登録すると、復習する量が増えて大変ですよ！
              <br /><br />
              今日はもうおしまいにしませんか？
            </p>
            <div className="flex flex-col gap-3">
              <button
                onClick={onDone}
                className="w-full py-3.5 rounded-2xl text-white font-bold shadow-md active:scale-95 transition-all"
                style={{ backgroundColor: '#FFB7C5' }}
              >
                今日はおしまい
              </button>
              <button
                onClick={() => { setWrongThreshold(wrongCount + 20); setShowTiredAlert(false); advance(); }}
                className="w-full py-3.5 rounded-2xl font-bold active:scale-95 transition-all"
                style={{ backgroundColor: '#FFF', border: '2px solid #CCC', color: '#888' }}
              >
                続ける
              </button>
            </div>
          </div>
        </div>
      )}

      {/* 1日上限ポップアップ（トースト） */}
      {showLimitPopup && (() => {
        const remaining = getRemainingRecoveryCount(words);
        const cleared = isLimitCleared(words);
        return (
          <div
            className="fixed left-4 right-4 rounded-2xl px-5 py-4 shadow-xl"
            style={{ top: 24, zIndex: 70, backgroundColor: '#FFF3CD', border: '1px solid #FFB600' }}
          >
            <p className="font-bold text-sm mb-0.5" style={{ color: '#8B6000' }}>
              {cleared ? '🎉 復習完了！新しい単語を学べます' : `⚠️ 1日${DAILY_WRONG_LIMIT}語の上限です`}
            </p>
            {!cleared && (
              <p className="text-xs" style={{ color: '#8B6000' }}>
                今日つまずいた単語を復習中（残り{remaining}語）。復習が終わったら新規登録できます。
              </p>
            )}
          </div>
        );
      })()}

      {/* 花びらパーティクル */}
      <div className="fixed inset-0 pointer-events-none" style={{ zIndex: 50 }}>
        {petals.map(p => (
          <div
            key={p.id}
            className="absolute"
            style={{
              left: p.x,
              top: p.y,
              fontSize: `${18 * p.scale}px`,
              transform: `translate(-50%, -50%) rotate(${p.angle}deg)`,
              filter: 'drop-shadow(0 2px 3px rgba(0,0,0,0.25))',
              animation: 'petal-burst 1s ease-out forwards',
              '--dx': `${p.dx}px`,
              '--dy': `${p.dy}px`,
            } as React.CSSProperties}
          >
            🌸
          </div>
        ))}
      </div>

      {/* グレート演出 */}
      {showGreat && (
        <div
          className="fixed inset-x-0 flex justify-center pointer-events-none"
          style={{ zIndex: 60, top: '30%' }}
        >
          <div
            className="text-4xl font-black"
            style={{
              color: '#FFB600',
              textShadow: '0 2px 4px rgba(0,0,0,0.7), 0 4px 12px rgba(0,0,0,0.4), 0 0 20px rgba(255,182,0,0.3)',
              animation: 'great-pop 0.7s ease-out forwards',
            }}
          >
            🌸 Great! 🌸
          </div>
        </div>
      )}

      {/* カード */}
      <div className="flex-1 flex flex-col items-center justify-start px-2 pb-4" style={{ paddingTop: 50 }}>
        <div className="w-full flex items-center gap-1 mb-0 relative">
          {/* 前へボタン */}
          <button
            onClick={() => { if (index > 0) { setIndex(i => i - 1); setRevealed(false); } }}
            disabled={index === 0}
            className="flex-shrink-0 flex items-center justify-center rounded-2xl active:scale-95 transition-all"
            style={{
              width: 28, height: 48,
              backgroundColor: index === 0 ? 'transparent' : '#FFF',
              border: `1px solid ${index === 0 ? 'transparent' : '#F0D0DC'}`,
              color: index === 0 ? '#DDD' : '#FFB7C5',
              fontSize: 22,
            }}
          >
            ‹
          </button>
          <div
            className="flex-1 rounded-3xl shadow-md p-8 text-center flex flex-col items-center relative"
            style={{ backgroundColor: '#FFF', border: '1px solid #FFB7C5', minHeight: 220 }}
          >
          {/* ステータス + ID - 上部固定 */}
          <div className="w-full flex items-center justify-between">
            <span className="text-xs" style={{ color: '#CCC' }}>No.{current.id}</span>
            <div className="flex items-center gap-1.5">
              <div className="w-2.5 h-2.5 rounded-full" style={{ backgroundColor: STATUS_COLORS[current.status] }} />
              <span className="text-xs font-medium" style={{ color: STATUS_COLORS[current.status] }}>
                {STATUS_LABELS[current.status]}
              </span>
            </div>
            <span className="w-8" />
          </div>

          {/* 日本語 + 例文（日本語） */}
          <div className="flex-1 flex flex-col items-center justify-center gap-4">
            <div className="flex flex-col items-center gap-1">
              <div className="text-4xl font-bold" style={{ color: '#333' }}>
                {currentWord.customFront ?? current.front}
              </div>
              <button
                onClick={() => { setFrontText(currentWord.customFront ?? current.front); setShowFrontEdit(true); }}
                className="flex items-center gap-1 px-2 py-0.5 rounded-full active:scale-95 transition-all"
                style={{
                  backgroundColor: currentWord.customFront ? '#FFF3F6' : 'transparent',
                  border: `1px solid ${currentWord.customFront ? '#FFB7C5' : 'transparent'}`,
                }}
              >
                <span className="text-xs" style={{ color: currentWord.customFront ? '#FFB7C5' : '#CCC' }}>
                  ✏️ {currentWord.customFront ? '問題文を編集中' : '問題文を編集'}
                </span>
              </button>
            </div>
            <p className="text-sm text-center px-2 leading-relaxed" style={{ color: '#AAA' }}>
              {current.example_ja}
            </p>
          </div>


          {!revealed ? null : (
            <div className="w-full">
              {/* 英語 + 発音ボタン */}
              <div className="flex items-center justify-center gap-2 mb-1">
                <div className="text-3xl font-bold" style={{ color: '#FF8FAB' }}>
                  {current.back}
                </div>
                <button
                  onClick={() => speakEnglish(current.back)}
                  className="text-xl active:scale-95 transition-all"
                  style={{ color: '#AAA' }}
                >
                  🔊
                </button>
              </div>
              {/* 調べるボタン（語源 / 違い / その他例文） */}
              <div className="flex justify-center gap-2 mb-3 flex-wrap">
                <a
                  href={`https://www.google.com/search?q=${encodeURIComponent(current.back + ' 語源')}`}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="px-3 py-1 rounded-full text-xs font-medium active:scale-95 transition-all"
                  style={{ backgroundColor: '#FFF', border: '1px solid #F0D0DC', color: '#FF8FAB', textDecoration: 'none' }}
                >
                  🔍 語源
                </a>
                <a
                  href={`https://www.google.com/search?q=${encodeURIComponent(current.back + ' 違い')}`}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="px-3 py-1 rounded-full text-xs font-medium active:scale-95 transition-all"
                  style={{ backgroundColor: '#FFF', border: '1px solid #F0D0DC', color: '#FF8FAB', textDecoration: 'none' }}
                >
                  🔍 似た単語の違い
                </a>
                <a
                  href={`https://www.google.com/search?q=${encodeURIComponent(current.back + ' 例文')}`}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="px-3 py-1 rounded-full text-xs font-medium active:scale-95 transition-all"
                  style={{ backgroundColor: '#FFF', border: '1px solid #F0D0DC', color: '#FF8FAB', textDecoration: 'none' }}
                >
                  🔍 その他例文
                </a>
              </div>
              {/* 例文 */}
              <div
                className="rounded-xl p-4 text-left"
                style={{ backgroundColor: '#FFF9F0', border: '1px solid #F0E0E0' }}
              >
                <p className="text-sm italic mb-1" style={{ color: '#555' }}>
                  {current.example_en}
                </p>
                <p className="text-xs" style={{ color: '#888' }}>
                  {current.example_ja}
                </p>
              </div>
              {/* メモ */}
              {currentWord.memo && (
                <div
                  className="rounded-xl p-3 text-left mt-3"
                  style={{ backgroundColor: '#F0F8FF', border: '1px solid #B0D4F0' }}
                >
                  <p className="text-xs font-medium mb-0.5" style={{ color: '#5B9BD5' }}>メモ</p>
                  <p className="text-sm whitespace-pre-wrap" style={{ color: '#555' }}>{currentWord.memo}</p>
                </div>
              )}
              {/* メモボタン */}
              <div className="flex justify-end mt-2">
                <button
                  onClick={() => { setMemoText(currentWord.memo ?? ''); setShowMemoEdit(true); }}
                  className="flex items-center gap-1 px-3 py-1.5 rounded-full active:scale-95 transition-all"
                  style={{
                    backgroundColor: currentWord.memo ? '#F0F8FF' : '#F5F5F5',
                    border: `1px solid ${currentWord.memo ? '#B0D4F0' : '#DDD'}`,
                  }}
                >
                  <span className="text-base" style={{ color: currentWord.memo ? '#5B9BD5' : '#CCC' }}>✏️</span>
                  <span className="text-xs font-medium" style={{ color: currentWord.memo ? '#5B9BD5' : '#AAA' }}>
                    {currentWord.memo ? 'メモを編集する' : 'メモを追加する'}
                  </span>
                </button>
              </div>
            </div>
          )}
          </div>
          {/* 次へボタン */}
          <button
            onClick={() => { if (index < queue.length - 1) { setIndex(i => i + 1); setRevealed(false); } }}
            disabled={index >= queue.length - 1}
            className="flex-shrink-0 flex items-center justify-center rounded-2xl active:scale-95 transition-all"
            style={{
              width: 28, height: 48,
              backgroundColor: index >= queue.length - 1 ? 'transparent' : '#FFF',
              border: `1px solid ${index >= queue.length - 1 ? 'transparent' : '#F0D0DC'}`,
              color: index >= queue.length - 1 ? '#DDD' : '#FFB7C5',
              fontSize: 22,
            }}
          >
            ›
          </button>
          {/* ★ お気に入りボタン（カード右上外側） */}
          {revealed && (
            <button
              onClick={() => onToggleStar(current.id)}
              className="absolute flex items-center gap-1 px-2 py-1 rounded-full active:scale-95 transition-all"
              style={{
                top: -14,
                right: 36,
                backgroundColor: currentWord.starred ? '#FFF8E0' : '#F5F5F5',
                border: `1px solid ${currentWord.starred ? '#FFB600' : '#DDD'}`,
                zIndex: 10,
              }}
            >
              <span className="text-base" style={{ color: currentWord.starred ? '#FFB600' : '#CCC' }}>
                {currentWord.starred ? '★' : '☆'}
              </span>
              <span className="text-xs font-medium" style={{ color: currentWord.starred ? '#FFB600' : '#AAA' }}>
                {currentWord.starred ? 'お気に入り済み' : 'お気に入りに登録する'}
              </span>
            </button>
          )}
        </div>

        {/* 回答ボタン + 正解を見る - カードの外、画面下部 */}
        <div className="w-full mt-4 px-1">
          <AnswerButtons onAnswer={handleAnswer} currentWord={current} onSkip={() => { onSkip(current.id); advance(); }} />
          {!revealed && (
            <button
              onClick={() => {
                setRevealed(true);
                speakEnglish(current.back, () => speakEnglish(current.example_en));
              }}
              className="w-full rounded-2xl font-bold shadow-md transition-all active:scale-95 mt-3"
              style={{
                backgroundColor: '#f5b8df',
                color: '#fff',
                paddingTop: '1.2rem',
                paddingBottom: '1.2rem',
                fontSize: 16,
              }}
            >
              正解を見る
            </button>
          )}
        </div>
      </div>
    </div>
  );
}

function AnswerButtons({ onAnswer, currentWord, onSkip }: { onAnswer: (quality: number) => void; currentWord: Word; onSkip: () => void }) {
  const next = (q: number) => formatNextReviewShort(markAnswered(currentWord, q).nextReviewAt);

  const btnStyle = (bg: string): React.CSSProperties => ({
    backgroundColor: bg,
    fontSize: 14,
    paddingTop: '1.0rem',
    paddingBottom: '1.0rem',
  });
  return (
    <div className="flex flex-col gap-3">
      <div className="flex flex-col items-center gap-1">
        <button onClick={onSkip} className="w-full rounded-2xl font-bold active:scale-95 transition-all" style={{ ...btnStyle('#FFF9F0'), color: '#8BB8E8', border: '2px solid #8BB8E8' }}>
          🎓 完全記憶済（復習しない）
        </button>
      </div>
      <div className="grid grid-cols-2 gap-3">
        <div className="flex flex-col items-center gap-1">
          <button onClick={() => onAnswer(3)} className="w-full rounded-2xl font-bold shadow-md active:scale-95 transition-all" style={{ ...btnStyle('#aed888'), color: '#fff' }}>
            😅 だいぶ考えた
          </button>
          <span style={{ fontSize: 11, color: '#BBB' }}>{next(3)}</span>
        </div>
        <div className="flex flex-col items-center gap-1">
          <button onClick={() => onAnswer(4)} className="w-full rounded-2xl font-bold shadow-md active:scale-95 transition-all" style={{ ...btnStyle('#aed888'), color: '#fff' }}>
            🙂 すこし考えた
          </button>
          <span style={{ fontSize: 11, color: '#BBB' }}>{next(4)}</span>
        </div>
        <div className="flex flex-col items-center gap-1">
          <button onClick={() => onAnswer(1)} className="w-full rounded-2xl font-bold shadow-md active:scale-95 transition-all" style={{ ...btnStyle('#a8a7a0'), color: '#fff' }}>
            ❌ わからない
          </button>
          <span style={{ fontSize: 11, color: '#BBB' }}>{next(1)}</span>
        </div>
        <div className="flex flex-col items-center gap-1">
          <button onClick={() => onAnswer(5)} className="w-full rounded-2xl font-bold shadow-md active:scale-95 transition-all" style={{ ...btnStyle('#f5b8df'), color: '#fff' }}>
            🌸 すぐに思い出した
          </button>
          <span style={{ fontSize: 11, color: '#BBB' }}>{next(5)}</span>
        </div>
      </div>
    </div>
  );
}
