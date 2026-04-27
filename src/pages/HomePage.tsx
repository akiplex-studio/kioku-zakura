import { useRef, useEffect, useState } from 'react';
import type { Word } from '../types/word';
import { isWordMastered } from '../utils/reviewSchedule';
import { getGrowthIcon } from '../utils/wordIcon';
import { getCurrentStation } from '../utils/stationProgress';
import { STATION_TRIVIA } from '../data/stationTrivia';
import { ENGLISH_TIPS } from '../data/englishTips';

const bgImages = import.meta.glob('../assets/backgrounds/*.png', { eager: true, import: 'default' }) as Record<string, string>;

const walkFrames = import.meta.glob('../assets/sakura_walk/*.png', { eager: true, import: 'default' }) as Record<string, string>;
const WALK_FRAME_PATHS = Object.keys(walkFrames).sort().filter(k => !k.endsWith('walkbg.png') && !k.endsWith('glass.png'));
const WALK_FRAMES = WALK_FRAME_PATHS.map(k => walkFrames[k]);
const GLASS_IMG = walkFrames['../assets/sakura_walk/glass.png'] ?? '';

function getStationBg(station: number): string {
  // 宿場 54 以降（裏モード）は背景画像がないので、53宿の画像を循環で再利用
  const base = ((station - 1) % 53) + 1;
  const pad = String(base).padStart(2, '0');
  return bgImages[`../assets/backgrounds/${pad}.png`] ?? '';
}

type Props = {
  words: Word[];
  onSelectWord: (id: string) => void;
  onAddCustomWord: (w: { back: string; front: string; example_en?: string; example_ja?: string }) => void;
};

const ALL_STATIONS = Array.from({ length: 68 }, (_, i) => i + 1);
const ENDING_SEEN_KEY = 'kioku-zakura-ending-seen';


export default function HomePage({ words, onSelectWord, onAddCustomWord }: Props) {
  const stationScrollRef = useRef<HTMLDivElement>(null);
  const currentStationRef = useRef<HTMLDivElement>(null);
  const gridScrollRef = useRef<HTMLDivElement>(null);
  const gridCurrentRef = useRef<HTMLDivElement>(null);

  const [showAddModal, setShowAddModal] = useState(false);
  const [addBack, setAddBack] = useState('');
  const [addFront, setAddFront] = useState('');
  const [addExEn, setAddExEn] = useState('');
  const [addExJa, setAddExJa] = useState('');

  function handleAddSave() {
    if (!addBack.trim() || !addFront.trim()) return;
    onAddCustomWord({
      back: addBack.trim(),
      front: addFront.trim(),
      example_en: addExEn.trim() || undefined,
      example_ja: addExJa.trim() || undefined,
    });
    setAddBack(''); setAddFront(''); setAddExEn(''); setAddExJa('');
    setShowAddModal(false);
  }

  // 宿場ごとに単語をグループ化
  const wordsByStation = new Map<number, Word[]>();
  for (const w of words) {
    if (!wordsByStation.has(w.station)) wordsByStation.set(w.station, []);
    wordsByStation.get(w.station)!.push(w);
  }

  // 現在の宿場：最初の未完了宿場
  const currentStation = getCurrentStation(words);

  // 裏モード（宿場 54-68）は東海道53宿をクリアするまで非表示
  const endingSeen = typeof window !== 'undefined' && localStorage.getItem(ENDING_SEEN_KEY) === 'true';
  const visibleStations = endingSeen ? ALL_STATIONS : ALL_STATIONS.filter(s => s <= 53);

  const [selectedStation, setSelectedStation] = useState(currentStation);
  const [walkFrame, setWalkFrame] = useState(0);
  const [triviaVisible, setTriviaVisible] = useState(true);
  const [triviaText, setTriviaText] = useState('');

  useEffect(() => {
    const id = setInterval(() => {
      setWalkFrame(f => (f + 1) % WALK_FRAMES.length);
    }, 83);
    return () => clearInterval(id);
  }, []);

  // currentStation が変わったら selectedStation もリセット
  useEffect(() => {
    setSelectedStation(currentStation);
  }, [currentStation]);

  // 宿場を切り替えたらセリフを再抽選＆再表示し、10秒後にふわっと消す
  // 宿場の豆知識70%、英語の勉強Tips30%でランダム表示
  useEffect(() => {
    const entry = STATION_TRIVIA[selectedStation];
    const stationTexts = entry ? (Array.isArray(entry) ? entry : [entry]) : [];
    const useStation = stationTexts.length > 0 && Math.random() < 0.7;
    const pool = useStation ? stationTexts : ENGLISH_TIPS;
    if (pool.length === 0) { setTriviaText(''); return; }
    setTriviaText(pool[Math.floor(Math.random() * pool.length)]);
    setTriviaVisible(true);
    const id = setTimeout(() => setTriviaVisible(false), 10000);
    return () => clearTimeout(id);
  }, [selectedStation]);

  // 現在の宿場を横スクロールの中央に表示
  useEffect(() => {
    const el = currentStationRef.current;
    const container = stationScrollRef.current;
    if (!el || !container) return;
    container.scrollLeft = el.offsetLeft - container.clientWidth / 2 + el.clientWidth / 2;
  }, [currentStation, words.length]);

  // グリッドの現在宿場へ自動スクロール
  useEffect(() => {
    const el = gridCurrentRef.current;
    const container = gridScrollRef.current;
    if (!el || !container) return;
    container.scrollTop = el.offsetTop - 8;
  }, [currentStation, words.length]);

  function getStationInfo(s: number) {
    const ws = wordsByStation.get(s) ?? [];
    const total = ws.length;
    const mastered = ws.filter(w => isWordMastered(w)).length;
    const isComplete = total > 0 && mastered === total;
    const isUnreached = total === 0 || ws.every(w => w.status === 'unlearned');
    const name = ws[0]?.station_name ?? '';
    return { total, mastered, isComplete, isUnreached, name };
  }

  const customWords = words.filter(w => w.isCustom);

  return (
    <div className="flex flex-col" style={{ backgroundColor: '#FFF9F0', height: '100svh' }}>
      {/* 単語追加モーダル */}
      {showAddModal && (
        <div
          className="fixed inset-0 flex items-end justify-center"
          style={{ zIndex: 90, backgroundColor: 'rgba(0,0,0,0.4)' }}
          onClick={() => setShowAddModal(false)}
        >
          <div
            className="w-full rounded-t-3xl p-6 pb-10"
            style={{ backgroundColor: '#FFF', maxWidth: 480 }}
            onClick={e => e.stopPropagation()}
          >
            <h3 className="text-base font-bold mb-4" style={{ color: '#333' }}>単語を追加</h3>
            <div className="flex flex-col gap-3">
              <div>
                <label className="text-xs font-medium mb-1 block" style={{ color: '#888' }}>英語 *</label>
                <input
                  value={addBack}
                  onChange={e => setAddBack(e.target.value)}
                  placeholder="例: fragile"
                  className="w-full rounded-xl px-3 py-2.5 text-sm"
                  style={{ border: '1px solid #F0E0E0', backgroundColor: '#FFF9F0', outline: 'none' }}
                  autoFocus
                />
              </div>
              <div>
                <label className="text-xs font-medium mb-1 block" style={{ color: '#888' }}>日本語 *</label>
                <input
                  value={addFront}
                  onChange={e => setAddFront(e.target.value)}
                  placeholder="例: 壊れやすい"
                  className="w-full rounded-xl px-3 py-2.5 text-sm"
                  style={{ border: '1px solid #F0E0E0', backgroundColor: '#FFF9F0', outline: 'none' }}
                />
              </div>
              <div>
                <label className="text-xs font-medium mb-1 block" style={{ color: '#AAA' }}>例文・英語（任意）</label>
                <input
                  value={addExEn}
                  onChange={e => setAddExEn(e.target.value)}
                  placeholder="例: Handle with care, it's fragile."
                  className="w-full rounded-xl px-3 py-2.5 text-sm"
                  style={{ border: '1px solid #F0E0E0', backgroundColor: '#FFF9F0', outline: 'none' }}
                />
              </div>
              <div>
                <label className="text-xs font-medium mb-1 block" style={{ color: '#AAA' }}>例文・日本語（任意）</label>
                <input
                  value={addExJa}
                  onChange={e => setAddExJa(e.target.value)}
                  placeholder="例: 丁寧に扱って、壊れやすいから。"
                  className="w-full rounded-xl px-3 py-2.5 text-sm"
                  style={{ border: '1px solid #F0E0E0', backgroundColor: '#FFF9F0', outline: 'none' }}
                />
              </div>
            </div>
            <div className="flex gap-3 mt-4">
              <button
                onClick={() => setShowAddModal(false)}
                className="flex-1 py-3 rounded-2xl font-medium text-sm active:scale-95 transition-all"
                style={{ backgroundColor: '#F0F0F0', color: '#888' }}
              >
                キャンセル
              </button>
              <button
                onClick={handleAddSave}
                disabled={!addBack.trim() || !addFront.trim()}
                className="flex-1 py-3 rounded-2xl font-medium text-sm text-white active:scale-95 transition-all"
                style={{
                  backgroundColor: addBack.trim() && addFront.trim() ? '#FFB7C5' : '#DDD',
                }}
              >
                追加する
              </button>
            </div>
          </div>
        </div>
      )}
      {/* 選択中宿場の背景画像 */}
      {getStationBg(selectedStation) && (
        <div className="flex-shrink-0">
          <div style={{ width: '100%', overflow: 'hidden', borderBottom: '3px solid #000', position: 'relative' }}>
            {/* 下層：先頭フレーム固定（フェードアウト時に透けて見える） */}
            <img
              src={getStationBg(selectedStation)}
              alt=""
              style={{
                display: 'block',
                width: 'auto',
                minWidth: '150%',
                height: 'auto',
              }}
            />
            {/* 上層：パンアニメーション */}
            <img
              key={selectedStation}
              src={getStationBg(selectedStation)}
              alt={`第${selectedStation}宿`}
              style={{
                display: 'block',
                position: 'absolute',
                top: 0,
                left: 0,
                width: 'auto',
                minWidth: '150%',
                height: 'auto',
                animation: 'bg-pan-loop 24s linear infinite',
              }}
            />
            {/* grass スクロールレーン（サクラの後ろ） */}
            {GLASS_IMG && (
              <div style={{
                position: 'absolute',
                bottom: -5,
                left: 0,
                right: 0,
                height: 40,
                backgroundImage: `url(${GLASS_IMG})`,
                backgroundRepeat: 'repeat-x',
                backgroundSize: 'auto 40px',
                imageRendering: 'pixelated',
                animation: 'glass-scroll 10s linear infinite',
                pointerEvents: 'none',
              }} />
            )}
            {WALK_FRAMES.length > 0 && (
              <img
                src={WALK_FRAMES[walkFrame]}
                alt=""
                style={{
                  position: 'absolute',
                  bottom: -2,
                  left: 23,
                  height: 120,
                  width: 'auto',
                  imageRendering: 'pixelated',
                  pointerEvents: 'none',
                }}
              />
            )}
            {/* サクラの吹き出し（宿場の豆知識） */}
            {triviaText && (
              <div style={{
                position: 'absolute',
                bottom: 135,
                left: 8,
                maxWidth: 240,
                padding: '7px 10px 8px',
                backgroundColor: 'rgba(255,255,255,0.7)',
                border: '2px solid #FFB7C5',
                borderRadius: 12,
                fontSize: 11,
                color: '#333',
                lineHeight: 1.5,
                pointerEvents: 'none',
                zIndex: 5,
                boxShadow: '0 2px 6px rgba(0,0,0,0.15)',
                opacity: triviaVisible ? 1 : 0,
                transition: 'opacity 1.5s ease-out',
              }}>
                {triviaText}
                {/* 吹き出しのしっぽ（外枠） */}
                <div style={{
                  position: 'absolute',
                  bottom: -9,
                  left: 32,
                  width: 0,
                  height: 0,
                  borderLeft: '7px solid transparent',
                  borderRight: '7px solid transparent',
                  borderTop: '9px solid rgba(255,183,197,0.7)',
                }} />
                {/* 吹き出しのしっぽ（内側白） */}
                <div style={{
                  position: 'absolute',
                  bottom: -6,
                  left: 34,
                  width: 0,
                  height: 0,
                  borderLeft: '5px solid transparent',
                  borderRight: '5px solid transparent',
                  borderTop: '7px solid rgba(255,255,255,0.7)',
                }} />
              </div>
            )}
            {getStationInfo(selectedStation).name && (
              <div style={{
                position: 'absolute',
                bottom: 2,
                right: 12,
                color: '#FFF',
                fontSize: 15,
                fontWeight: 'bold',
                textShadow: '0 1px 4px rgba(0,0,0,0.7), 1px 1px 0 #000, -1px -1px 0 #000, 1px -1px 0 #000, -1px 1px 0 #000',
                pointerEvents: 'none',
              }}>
                第{selectedStation}宿　{getStationInfo(selectedStation).name}
              </div>
            )}
          </div>
          <div style={{ height: 12 }} />
        </div>
      )}

      {/* 宿場横スクロール */}
      <div
        ref={stationScrollRef}
        className="flex gap-2 px-4 pb-3 overflow-x-auto flex-shrink-0"
        style={{ scrollbarWidth: 'none', msOverflowStyle: 'none' } as React.CSSProperties}
      >
        {visibleStations.map(s => {
          const { total, mastered, isComplete, isUnreached, name } = getStationInfo(s);
          const isCurrent = s === currentStation;
          const isSelected = s === selectedStation;
          // 一度でも学習が始まった宿場（learnedAt あり）は再ロックしない
          const neverStarted = (wordsByStation.get(s) ?? []).every(w => w.learnedAt === null);
          const isLocked = neverStarted && s > currentStation;
          return (
            <div
              key={s}
              ref={isCurrent ? currentStationRef : undefined}
              className="flex-shrink-0 rounded-xl p-2 text-center"
              style={{
                width: 72,
                border: isSelected ? '2px solid #D4537E' : isComplete ? '1px solid #e0a8c8' : '1px solid #EEE',
                backgroundColor: isSelected ? '#f9d8ea' : isComplete ? '#f9d8ea' : '#FFF',
                opacity: isLocked ? 0.5 : 1,
                cursor: isLocked ? 'default' : 'pointer',
              }}
              onClick={() => { if (!isLocked) setSelectedStation(s); }}
            >
              <div
                className="text-base font-bold"
                style={{ color: isCurrent ? '#b05880' : isComplete ? '#b05880' : '#CCC' }}
              >
                {isLocked ? '🔒' : isComplete ? `${s} 🌸` : s}
              </div>
              <div
                className="truncate"
                style={{ fontSize: 11, color: isCurrent ? '#b05880' : isComplete ? '#b05880' : '#BBB', lineHeight: '1.3' }}
              >
                {name || '　'}
              </div>
              <div
                className="mt-1 rounded-full overflow-hidden"
                style={{ height: 3, backgroundColor: '#EEE' }}
              >
                {total > 0 && !isLocked && (
                  <div
                    className="h-full rounded-full"
                    style={{
                      width: `${(mastered / total) * 100}%`,
                      backgroundColor: isComplete ? '#e0a8c8' : isUnreached ? '#EEE' : '#D4537E',
                    }}
                  />
                )}
              </div>
            </div>
          );
        })}
      </div>

      {/* 単語グリッド（独立スクロール） */}
      <div
        ref={gridScrollRef}
        className="flex-1 overflow-y-auto px-3 pb-24 flex flex-col"
        style={{ gap: 3, minHeight: 0 }}
      >
        {/* マイ単語セクション */}
        {customWords.length > 0 && (
          <div
            className="rounded-lg"
            style={{
              padding: '6px 6px',
              border: '1px solid rgba(255,183,197,0.5)',
              backgroundColor: 'rgba(255,183,197,0.08)',
            }}
          >
            <div className="text-xs font-medium mb-1 flex items-center gap-1" style={{ color: '#FFB7C5' }}>
              ✏️ マイ単語
            </div>
            <div className="flex flex-wrap" style={{ gap: 3 }}>
              {customWords.map(w => {
                const isUnlearned = w.status === 'unlearned';
                const gridIcon = getGrowthIcon(w);
                return (
                  <button
                    key={w.id}
                    onClick={() => onSelectWord(w.id)}
                    title={`${w.front} / ${w.back}`}
                    className="flex items-center justify-center"
                    style={{
                      width: 20, height: 20,
                      borderRadius: 3,
                      flexShrink: 0,
                      padding: 0,
                      cursor: 'pointer',
                      backgroundColor: isUnlearned ? '#FFF' : 'transparent',
                      border: isUnlearned ? '1px solid rgba(255,183,197,0.5)' : 'none',
                      fontSize: isUnlearned ? 10 : 14,
                      lineHeight: 1,
                    }}
                  >
                    {gridIcon}
                  </button>
                );
              })}
            </div>
          </div>
        )}

        {visibleStations.map(s => {
          const ws = wordsByStation.get(s);
          if (!ws || ws.length === 0) return null;
          const isCurrent = s === currentStation;
          // 一度でも学習が始まった宿場（learnedAt あり）は再ロックしない
          const neverStarted = (wordsByStation.get(s) ?? []).every(w => w.learnedAt === null);
          const isLocked = neverStarted && s > currentStation;
          if (isLocked && s !== currentStation + 1) return null;
          return (
            <div
              key={s}
              ref={isCurrent ? gridCurrentRef : undefined}
              className="rounded-lg"
              style={{
                padding: '6px 6px',
                border: isCurrent
                  ? '1px solid rgba(212,83,126,0.25)'
                  : '1px solid transparent',
                backgroundColor: isCurrent
                  ? 'rgba(212,83,126,0.06)'
                  : 'transparent',
              }}
            >
              <div className="text-xs font-medium mb-1 flex items-center gap-1" style={{ color: isCurrent ? '#D4537E' : '#888' }}>
                第{s}宿 {ws[0].station_name}
                {isLocked && <span style={{ fontSize: 11 }}>🔒</span>}
              </div>
              {!isLocked && (
                <div className="flex flex-wrap" style={{ gap: 3 }}>
                  {ws.map(w => {
                    const isUnlearned = w.status === 'unlearned';
                    const gridIcon = getGrowthIcon(w);
                    return (
                      <button
                        key={w.id}
                        onClick={() => onSelectWord(w.id)}
                        title={`${w.front} / ${w.back}`}
                        className="flex items-center justify-center"
                        style={{
                          width: 20,
                          height: 20,
                          borderRadius: 3,
                          flexShrink: 0,
                          padding: 0,
                          cursor: 'pointer',
                          backgroundColor: isUnlearned ? '#FFF' : 'transparent',
                          border: isUnlearned ? '1px solid rgba(0,0,0,0.1)' : 'none',
                          fontSize: isUnlearned ? 10 : 14,
                          lineHeight: 1,
                        }}
                      >
                        {gridIcon}
                      </button>
                    );
                  })}
                </div>
              )}
            </div>
          );
        })}
        {/* 単語を追加ボタン */}
        <button
          onClick={() => setShowAddModal(true)}
          className="w-full rounded-2xl font-medium active:scale-95 transition-all mt-2"
          style={{
            padding: '14px',
            backgroundColor: '#FFF',
            border: '2px dashed #FFB7C5',
            color: '#FFB7C5',
            fontSize: 15,
            fontWeight: 600,
          }}
        >
          ＋ 単語を追加（マイ単語）
        </button>

        {/* アイコン凡例 */}
        <div className="rounded-xl p-3 mt-2" style={{ backgroundColor: '#FFF', border: '1px solid #F0E0E0' }}>
          <p className="text-xs font-medium mb-2" style={{ color: '#AAA' }}>アイコンの意味</p>
          <div className="grid grid-cols-2 gap-x-4 gap-y-1">
            {[
              { icon: '🌱', label: '学習中（初日）' },
              { icon: '🪴', label: '初日すぐ思い出した' },
              { icon: '🌳', label: '2回目以降正解' },
              { icon: '💮', label: '2週間以上先' },
              { icon: '🌸', label: '1ヶ月以上・満開' },
              { icon: '🥀', label: '要復習' },
            ].map(({ icon, label }) => (
              <div key={label} className="flex items-center gap-1.5">
                <span style={{ fontSize: 14 }}>{icon}</span>
                <span style={{ fontSize: 11, color: '#888' }}>{label}</span>
              </div>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}
