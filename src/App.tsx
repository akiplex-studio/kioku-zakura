import { useState, useEffect, useRef } from 'react';
import sakuraSmileImg from './assets/face/sakura_smile.png';
import { useWordStore } from './store/wordStore';
import { getDueReviewWords, isWordMastered } from './utils/reviewSchedule';
import { getCurrentStation } from './utils/stationProgress';
import { STATION_TIPS, ENDING_TIP } from './data/stationTips';
import SetupPage from './pages/SetupPage';
import HomePage from './pages/HomePage';
import ReviewPage from './pages/ReviewPage';
import WordListPage from './pages/WordListPage';
import TutorialPage, { TUTORIAL_DONE_KEY } from './pages/TutorialPage';
import { WordModal } from './components/WordModal';
import { SettingsModal } from './components/SettingsModal';
import { AppInfoModal } from './components/AppInfoModal';
import { TabBtn } from './components/TabBtn';
import { StationClearModal } from './components/StationClearModal';

const SETUP_DONE_KEY = 'kioku-zakura-setup-done';
const TIP_INDEX_KEY = 'kioku-zakura-tip-index';

type Screen = 'main' | 'setup' | 'review';
type Tab = 'home' | 'list';

export default function App() {
  const [, setTutorialDone] = useState(() => localStorage.getItem(TUTORIAL_DONE_KEY) === 'true');
  const [showTutorial, setShowTutorial] = useState(() => localStorage.getItem(TUTORIAL_DONE_KEY) !== 'true');
  const [tutorialInitialStep, setTutorialInitialStep] = useState(0);
  const [showSetupHint, setShowSetupHint] = useState(false);        // 一括タブへの▼ガイド
  const [setupFromTutorial, setSetupFromTutorial] = useState(false); // 一括をチュートリアルから開いた
  const [showSetupBubble, setShowSetupBubble] = useState(false);     // 一括ページ上のサクラ吹き出し
  const tutorialSetupSkipCount = useRef(0); // チュートリアル中のスキップ数
  const [showSetupEarlyPrompt, setShowSetupEarlyPrompt] = useState(false); // 3語スキップ後の促しポップアップ
  const [showSetupWordHint, setShowSetupWordHint] = useState(false);       // ⑤ 一括: 最初の未設定単語にヒント
  const [showSetupAfterSkipBubble, setShowSetupAfterSkipBubble] = useState(false); // ⑤ スキップ後のサクラ吹き出し
  const [showHomeHint, setShowHomeHint] = useState(false);                 // ⑦ 一覧後: ホームにここをタップ
  const [showListHint, setShowListHint] = useState(false);           // 一覧タブへの▼ガイド
  const [listFromTutorial, setListFromTutorial] = useState(false);   // 一覧をチュートリアルから開いた
  const [showListBubble, setShowListBubble] = useState(false);       // 一覧ページ上のサクラ吹き出し
  const [listBubblePage, setListBubblePage] = useState(0);           // 吹き出しのページ
  const [setupDone, setSetupDone] = useState(() => localStorage.getItem(SETUP_DONE_KEY) === 'true');
  const [screen, setScreen] = useState<Screen>(() => localStorage.getItem(SETUP_DONE_KEY) === 'true' ? 'main' : 'setup');
  const [tab, setTab] = useState<Tab>('home');
  const [showSettings, setShowSettings] = useState(false);
  const [showAppInfo, setShowAppInfo] = useState(false);
  const [selectedWordId, setSelectedWordId] = useState<string | null>(null);
  const [navWordIds, setNavWordIds] = useState<string[]>([]);
  const [showStationClear, setShowStationClear] = useState(false);
  const [clearedStation, setClearedStation] = useState<{ num: number; name: string } | null>(null);
  const prevCompleteStations = useRef<Set<number> | null>(null);
  const [showStationTip, setShowStationTip] = useState(false);
  const [stationTipPages, setStationTipPages] = useState<string[]>([]);
  const [stationTipPageIdx, setStationTipPageIdx] = useState(0);
  const [isEndingTip, setIsEndingTip] = useState(false);
  const [isReviewingTip, setIsReviewingTip] = useState(false);
  const [showComplete, setShowComplete] = useState(false);
  const [showConversationList, setShowConversationList] = useState(false);
  const [, setTick] = useState(0);
  const { words: allWords, skipWord, unskipWord, answerWord, toggleStar, updateMemo, updateCustomFront, addCustomWord, deleteCustomWord, exportProgress, importProgress } = useWordStore();

  // 裏モード（宿場 54 以降）は東海道53宿をクリアするまで非表示
  const endingSeen = typeof window !== 'undefined' && localStorage.getItem('kioku-zakura-ending-seen') === 'true';
  const words = endingSeen ? allWords : allWords.filter(w => w.station <= 53);

  // ロック画面の残り時間更新（30秒ごと）
  useEffect(() => {
    const t = setInterval(() => setTick(n => n + 1), 30000);
    return () => clearInterval(t);
  }, []);

  // 宿場クリア検知（初回クリア時のみ演出を表示）
  useEffect(() => {
    const byStation = new Map<number, typeof words>();
    for (const w of words) {
      if (!byStation.has(w.station)) byStation.set(w.station, []);
      byStation.get(w.station)!.push(w);
    }
    const completeNow = new Set<number>();
    for (const [s, ws] of byStation) {
      if (ws.length > 0 && ws.every(w => isWordMastered(w))) {
        completeNow.add(s);
      }
    }

    // 過去に一度でもクリアした宿場をlocalStorageから読み込む
    const everClearedRaw = localStorage.getItem('kioku-zakura-cleared-stations');
    const everCleared = new Set<number>(everClearedRaw ? JSON.parse(everClearedRaw) : []);

    if (prevCompleteStations.current === null) {
      prevCompleteStations.current = completeNow;
      // 起動時点で完了している宿場はすでにクリア済みとして記録（演出は出さない）
      for (const s of completeNow) everCleared.add(s);
      localStorage.setItem('kioku-zakura-cleared-stations', JSON.stringify([...everCleared]));
      return;
    }
    for (const s of completeNow) {
      if (!prevCompleteStations.current.has(s) && !everCleared.has(s)) {
        // 初回クリアのみ演出を表示
        const ws = byStation.get(s)!;
        setClearedStation({ num: s, name: ws[0]?.station_name ?? '' });
        setShowStationClear(true);
        everCleared.add(s);
        localStorage.setItem('kioku-zakura-cleared-stations', JSON.stringify([...everCleared]));
        break;
      }
    }
    prevCompleteStations.current = completeNow;
  }, [words]);

  function completeTutorial() {
    localStorage.setItem(TUTORIAL_DONE_KEY, 'true');
    localStorage.setItem(SETUP_DONE_KEY, 'true');
    setTutorialDone(true);
    setSetupDone(true);
    setShowTutorial(false);
    setScreen('main');
  }

  function restartTutorial() {
    localStorage.removeItem(TUTORIAL_DONE_KEY);
    setTutorialDone(false);
    setTutorialInitialStep(0);
    setShowTutorial(true);
    setShowSettings(false);
  }

  // step2（一括）の台詞が終わったらホーム画面に誘導
  function handleNeedSetupHint() {
    // setupDone を true にしてフッター付きレイアウトで一括ページを開けるようにする
    localStorage.setItem(SETUP_DONE_KEY, 'true');
    setSetupDone(true);
    setShowTutorial(false);
    setShowSetupHint(true);
    setTutorialInitialStep(3);
    setScreen('main');
    setTab('home');
  }

  // 桜グリッドステップ終了：チュートリアルを中断して一覧タブに誘導
  function handleNeedListHint() {
    setShowTutorial(false);
    setShowListHint(true);
    setTutorialInitialStep(5);   // 一覧から戻ったらStep5（締め）を再開
    setScreen('main');
    setTab('home');
  }

  // 一括ページの完了 → ホームに戻り、チュートリアルから来た場合はStep3を再開
  function handleSetupComplete() {
    setSetupFromTutorial(false);
    setShowSetupBubble(false);
    setShowSetupEarlyPrompt(false);
    setShowSetupWordHint(false);
    setShowSetupAfterSkipBubble(false);
    tutorialSetupSkipCount.current = 0;
    setScreen('main');
    if (setupFromTutorial) {
      setShowTutorial(true);
    }
  }

  // チュートリアル中の一括スキップ
  function handleSetupSkip(id: string) {
    skipWord(id);
    if (setupFromTutorial) {
      // ⑤ ワードヒント中の最初のスキップ → 「想像と違ったら」吹き出しへ
      if (showSetupWordHint) {
        setShowSetupWordHint(false);
        setShowSetupAfterSkipBubble(true);
        return;
      }
      tutorialSetupSkipCount.current += 1;
      if (tutorialSetupSkipCount.current >= 3) setShowSetupEarlyPrompt(true);
    }
  }

  // チュートリアル表示中
  if (showTutorial) {
    return (
      <TutorialPage
        words={words}
        onAnswer={answerWord}
        onSkip={skipWord}
        onUnskip={unskipWord}
        onComplete={completeTutorial}
        initialStep={tutorialInitialStep}
        onNeedSetupHint={handleNeedSetupHint}
        onNeedListHint={handleNeedListHint}
      />
    );
  }

  const dueCount = getDueReviewWords(words).length;
  const selectedWord = selectedWordId ? words.find(w => w.id === selectedWordId) : null;
  const navIdx = selectedWordId ? navWordIds.indexOf(selectedWordId) : -1;
  const navPrevId = navIdx > 0 ? navWordIds[navIdx - 1] : null;
  const navNextId = navIdx >= 0 && navIdx < navWordIds.length - 1 ? navWordIds[navIdx + 1] : null;

  // 現在の宿場と満開チェック
  const wordsByStation = new Map<number, typeof words>();
  for (const w of words) {
    if (!wordsByStation.has(w.station)) wordsByStation.set(w.station, []);
    wordsByStation.get(w.station)!.push(w);
  }
  const currentStation = getCurrentStation(words);
  const currentStationWords = wordsByStation.get(currentStation) ?? [];
  const currentStationComplete = currentStationWords.length > 0 &&
    currentStationWords.every(w => isWordMastered(w));
  // 開放済み宿場（station <= currentStation OR 着手済み）に今すぐ復習できる単語がなく、かつ現宿場未完了 → ロック
  const openDue = getDueReviewWords(words).filter(w => {
    if (w.station <= currentStation) return true;
    const stationWords = wordsByStation.get(w.station) ?? [];
    return stationWords.some(sw => sw.learnedAt !== null);
  });
  const currentUnlearned = words.filter(w => w.station === currentStation && w.status === 'unlearned');
  const nextStationLocked = !currentStationComplete && openDue.length === 0 && currentUnlearned.length === 0;

  function completeSetup() {
    localStorage.setItem(SETUP_DONE_KEY, 'true');
    setSetupDone(true);
    setScreen('main');
  }

  // 初回セットアップはフッターなし・全画面
  if (screen === 'setup' && !setupDone) {
    return (
      <div>
        <SetupPage
          words={words}
          onSkip={skipWord}
          onUnskip={unskipWord}
          onComplete={completeSetup}
          canSkipAll={false}
          currentStation={currentStation}
        />
      </div>
    );
  }

  return (
    <div style={{ minHeight: '100svh', position: 'relative' }}>
      <div style={{ paddingBottom: 80 }}>
        {screen === 'setup' && (
          <SetupPage
            words={words}
            onSkip={setupFromTutorial ? handleSetupSkip : skipWord}
            onUnskip={unskipWord}
            onComplete={handleSetupComplete}
            canSkipAll={true}
            onBack={setupFromTutorial ? handleSetupComplete : undefined}
            currentStation={currentStation}
            tutorialHintWordId={showSetupWordHint ? words.find(w => w.status === 'unlearned' && w.station <= currentStation)?.id : undefined}
          />
        )}
        {screen === 'review' && nextStationLocked && (() => {
          // 開放済み宿場全体の最短nextReviewAtを表示
          const openWords = words.filter(w => {
            if (w.station <= currentStation) return true;
            const stationWords = wordsByStation.get(w.station) ?? [];
            return stationWords.some(sw => sw.learnedAt !== null);
          });
          const nextAt = Math.min(
            ...openWords
              .filter(w => w.nextReviewAt !== null && w.nextReviewAt !== undefined)
              .map(w => w.nextReviewAt as number)
          );
          const diffMs = isFinite(nextAt) ? nextAt - Date.now() : 0;
          const diffMin = Math.max(1, Math.ceil(diffMs / 60000));
          const waitStr = diffMin >= 60
            ? `${Math.floor(diffMin / 60)}時間${diffMin % 60 > 0 ? `${diffMin % 60}分` : ''}`
            : `${diffMin}分`;
          return (
            <div
              className="flex flex-col items-center justify-center px-8"
              style={{ minHeight: '100svh', backgroundColor: '#FFF9F0' }}
            >
              <div style={{ fontSize: 56, marginBottom: 16 }}>🌱</div>
              <p className="text-center font-bold mb-3" style={{ fontSize: 18, color: '#333' }}>
                まだ覚えてない単語があります
              </p>
              <p className="text-center mb-2" style={{ fontSize: 14, color: '#888', lineHeight: 1.8 }}>
                次の復習まであと
              </p>
              <p className="text-center font-bold mb-6" style={{ fontSize: 28, color: '#D4537E' }}>
                {waitStr}
              </p>
              <p className="text-center mb-4" style={{ fontSize: 13, color: '#BBB', lineHeight: 1.7 }}>
                復習のタイミングになったら<br />また学習ボタンを押してみてください
              </p>
              <div
                className="flex items-center gap-2 px-4 py-2 rounded-2xl mb-6"
                style={{ backgroundColor: '#FFF0F5', border: '1px solid #FFB7C5' }}
              >
                <span style={{ fontSize: 16 }}>🔒</span>
                <p style={{ fontSize: 13, color: '#D4537E' }}>
                  単語をすべて覚えて現在の宿場を満開にすると次の宿場が解放されます
                </p>
              </div>
              <button
                onClick={() => setScreen('main')}
                className="px-8 py-3 rounded-2xl font-bold active:scale-95 transition-all"
                style={{ backgroundColor: '#FFB7C5', color: '#FFF', fontSize: 15 }}
              >
                ホームに戻る
              </button>
            </div>
          );
        })()}
        {screen === 'review' && !nextStationLocked && (
          <ReviewPage
            words={words}
            onAnswer={answerWord}
            onDone={() => setScreen('main')}
            onToggleStar={toggleStar}
            onUpdateMemo={updateMemo}
            onUpdateCustomFront={updateCustomFront}
            onSkip={skipWord}
          />
        )}
        {screen === 'main' && tab === 'home' && (
          <HomePage
            words={words}
            onSelectWord={id => setSelectedWordId(id)}
            onAddCustomWord={addCustomWord}
          />
        )}
        {screen === 'main' && tab === 'list' && (
          <WordListPage words={words} onSelectWord={(id, navIds) => { setSelectedWordId(id); setNavWordIds(navIds); }} />
        )}
      </div>

      {/* 単語詳細モーダル */}
      {selectedWord && (
        <WordModal
          word={selectedWord}
          onClose={() => setSelectedWordId(null)}
          onToggleStar={toggleStar}
          onDelete={deleteCustomWord}
          prevId={navPrevId}
          nextId={navNextId}
          onNavigate={id => setSelectedWordId(id)}
        />
      )}

      {/* 宿場クリア演出 */}
      {showStationClear && clearedStation && (
        <StationClearModal
          station={clearedStation}
          onClose={() => {
            setShowStationClear(false);
            if (clearedStation?.num === 53) {
              setStationTipPages(ENDING_TIP.pages);
              setStationTipPageIdx(0);
              setIsEndingTip(true);
              setIsReviewingTip(false);
              setShowStationTip(true);
              localStorage.setItem('kioku-zakura-ending-seen', 'true');
            } else {
              const tipIndex = parseInt(localStorage.getItem(TIP_INDEX_KEY) ?? '0', 10);
              if (tipIndex < STATION_TIPS.length) {
                setStationTipPages(STATION_TIPS[tipIndex].pages);
                setStationTipPageIdx(0);
                setIsEndingTip(false);
                setIsReviewingTip(false);
                setShowStationTip(true);
                localStorage.setItem(TIP_INDEX_KEY, String(tipIndex + 1));
              }
            }
          }}
        />
      )}

      {/* サクラのヒントモーダル */}
      {showStationTip && (
        <div
          className="fixed inset-0 flex items-center justify-center px-4"
          style={{ zIndex: 250, backgroundColor: 'rgba(0,0,0,0.5)' }}
        >
          <div
            className="w-full rounded-2xl p-4"
            style={{ backgroundColor: '#FFF', border: '2px solid #FFB7C5', maxWidth: 390 }}
          >
            <div className="flex gap-3 items-start mb-3">
              <img
                src={sakuraSmileImg}
                alt="サクラ"
                style={{ width: 100, height: 100, borderRadius: 16, flexShrink: 0, objectFit: 'contain' }}
              />
              <p
                className="leading-relaxed whitespace-pre-line flex-1"
                style={{ fontSize: 13, color: '#333', paddingTop: 4 }}
              >
                {stationTipPages[stationTipPageIdx]}
              </p>
            </div>
            <div className="flex items-center justify-between">
              <div className="flex gap-1">
                {stationTipPages.map((_, i) => (
                  <div
                    key={i}
                    style={{
                      width: i === stationTipPageIdx ? 12 : 6,
                      height: 6,
                      borderRadius: 3,
                      backgroundColor: i <= stationTipPageIdx ? '#FFB7C5' : '#EED5DC',
                      transition: 'all 0.2s',
                    }}
                  />
                ))}
              </div>
              <button
                onClick={() => {
                  if (stationTipPageIdx < stationTipPages.length - 1) {
                    setStationTipPageIdx(i => i + 1);
                  } else {
                    setShowStationTip(false);
                    if (isEndingTip && !isReviewingTip) setShowComplete(true);
                  }
                }}
                className="px-5 py-2.5 rounded-2xl text-white font-bold shadow-md active:scale-95 transition-all"
                style={{ backgroundColor: '#FFB7C5', fontSize: 14 }}
              >
                {stationTipPageIdx < stationTipPages.length - 1 ? '次へ →' : 'とじる'}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* COMPLETE 画面 */}
      {showComplete && (() => {
        const masteredCount = words.filter(w => isWordMastered(w)).length;
        const fallingPetals = Array.from({ length: 60 }, (_, i) => ({
          key: i,
          left: Math.random() * 100,
          size: 16 + Math.random() * 24,
          duration: 3 + Math.random() * 4,
          delay: Math.random() * 4,
          drift: (Math.random() - 0.5) * 150,
        }));
        return (
          <div
            className="fixed inset-0 flex flex-col items-center justify-center overflow-hidden"
            style={{ backgroundColor: '#FFF9F0', zIndex: 300 }}
            onClick={() => setShowComplete(false)}
          >
            {/* 落下花びら */}
            <div className="fixed inset-0 pointer-events-none overflow-hidden" style={{ zIndex: 310 }}>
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
            <div className="relative flex flex-col items-center px-6 text-center" style={{ zIndex: 320 }}>
              <div
                className="font-black mb-2"
                style={{
                  fontSize: 56,
                  color: '#D4537E',
                  textShadow: '0 4px 12px rgba(0,0,0,0.15)',
                  animation: 'great-pop 0.8s ease-out forwards',
                  letterSpacing: '-1px',
                  lineHeight: 1,
                }}
              >
                COMPLETE
              </div>
              <div className="text-4xl mb-6">🌸🌸🌸</div>
              <div
                className="rounded-2xl px-8 py-5 mb-6"
                style={{ backgroundColor: 'rgba(255,255,255,0.85)', border: '2px solid #FFB7C5' }}
              >
                <p className="text-sm mb-3" style={{ color: '#888' }}>東海道53宿を満開にしました！</p>
                <p style={{ fontSize: 40, fontWeight: 'bold', color: '#D4537E', lineHeight: 1 }}>
                  {masteredCount}
                </p>
                <p className="text-sm mt-1" style={{ color: '#AAA' }}>本の桜を咲かせました 🌸</p>
              </div>
              <p style={{ fontSize: 12, color: '#BBB' }}>タップして閉じる</p>
            </div>
          </div>
        );
      })()}

      {/* サクラとの会話一覧 */}
      {showConversationList && (() => {
        const tipIndex = parseInt(localStorage.getItem(TIP_INDEX_KEY) ?? '0', 10);
        const endingSeen = localStorage.getItem('kioku-zakura-ending-seen') === 'true';
        const allEntries = [...STATION_TIPS, ENDING_TIP];
        return (
          <div
            className="fixed inset-0 flex flex-col"
            style={{ zIndex: 200, backgroundColor: '#FFF9F0' }}
          >
            <div className="flex items-center px-4 pt-8 pb-3 flex-shrink-0">
              <button
                onClick={() => setShowConversationList(false)}
                className="text-sm mr-3"
                style={{ color: '#888' }}
              >
                ← 戻る
              </button>
              <h2 className="text-base font-bold" style={{ color: '#333' }}>📖 サクラとの会話</h2>
            </div>
            <div className="flex-1 overflow-y-auto px-4 pb-8" style={{ minHeight: 0 }}>
              <div className="flex flex-col gap-2">
                {allEntries.map((entry, i) => {
                  const isEnding = i === allEntries.length - 1;
                  const unlocked = isEnding ? endingSeen : i < tipIndex;
                  return (
                    <button
                      key={i}
                      disabled={!unlocked}
                      onClick={() => {
                        if (!unlocked) return;
                        setStationTipPages(entry.pages);
                        setStationTipPageIdx(0);
                        setIsEndingTip(isEnding);
                        setIsReviewingTip(true);
                        setShowConversationList(false);
                        setShowStationTip(true);
                      }}
                      className="w-full rounded-2xl px-4 py-3 text-left active:scale-95 transition-all"
                      style={{
                        backgroundColor: unlocked ? '#FFF' : '#F5F5F5',
                        border: `1px solid ${unlocked ? '#FFB7C5' : '#EEE'}`,
                        cursor: unlocked ? 'pointer' : 'default',
                      }}
                    >
                      <div className="flex items-center gap-2">
                        <span style={{ fontSize: 16 }}>{unlocked ? '🌸' : '🔒'}</span>
                        <span
                          className="text-sm font-medium"
                          style={{ color: unlocked ? '#D4537E' : '#BBB' }}
                        >
                          {unlocked ? entry.title : `第${i + 1}話 🔒`}
                        </span>
                      </div>
                    </button>
                  );
                })}
              </div>
            </div>
          </div>
        );
      })()}

      {/* 設定モーダル */}
      {showSettings && (
        <SettingsModal
          onClose={() => setShowSettings(false)}
          onExport={exportProgress}
          onImport={importProgress}
          onRestartTutorial={restartTutorial}
          onOpenConversationList={() => { setShowSettings(false); setShowConversationList(true); }}
          onOpenAppInfo={() => { setShowSettings(false); setShowAppInfo(true); }}
        />
      )}

      {showAppInfo && (
        <AppInfoModal onClose={() => setShowAppInfo(false)} />
      )}

      {/* 一覧タブへの▼ガイド（チュートリアルStep4後） */}
      {showListHint && (
        <div
          style={{
            position: 'fixed',
            bottom: 80,
            left: 'calc(30% + 10px)',
            transform: 'translateX(-50%)',
            zIndex: 50,
            textAlign: 'center',
            pointerEvents: 'none',
          }}
        >
          <p style={{ fontSize: 11, fontWeight: 'bold', color: '#D4537E', marginBottom: 2, whiteSpace: 'nowrap' }}>
            ここをタップ！
          </p>
          <div
            style={{
              fontSize: 28,
              color: '#D4537E',
              animation: 'tutorial-bounce 0.7s ease-in-out infinite',
              display: 'inline-block',
            }}
          >
            ▼
          </div>
        </div>
      )}

      {/* 一括タブへの▼ガイド（チュートリアルStep2後） */}
      {showSetupHint && (
        <div
          style={{
            position: 'fixed',
            bottom: 80,
            left: 'calc(70% + 10px)',
            transform: 'translateX(-50%)',
            zIndex: 50,
            textAlign: 'center',
            pointerEvents: 'none',
          }}
        >
          <p style={{ fontSize: 11, fontWeight: 'bold', color: '#D4537E', marginBottom: 2, whiteSpace: 'nowrap' }}>
            ここをタップ！
          </p>
          <div
            style={{
              fontSize: 28,
              color: '#D4537E',
              animation: 'tutorial-bounce 0.7s ease-in-out infinite',
              display: 'inline-block',
              transformOrigin: 'center top',
            }}
          >
            ▼
          </div>
        </div>
      )}

      {/* 一覧ページ：サクラのミニ吹き出し（Step4台詞） */}
      {showListBubble && screen === 'main' && tab === 'list' && (
        <div
          style={{
            position: 'fixed',
            bottom: 80,
            left: 0,
            right: 0,
            zIndex: 60,
            padding: '0 16px',
          }}
        >
          <div
            className="rounded-2xl p-3 shadow-lg"
            style={{ backgroundColor: '#FFF', border: '2px solid #FFB7C5', maxWidth: 390, margin: '0 auto' }}
          >
            <div className="flex gap-3 items-start mb-2">
              <img
                src={sakuraSmileImg}
                alt="サクラ"
                style={{ width: 64, height: 64, objectFit: 'contain', flexShrink: 0, borderRadius: 12 }}
              />
              <p style={{ fontSize: 13, color: '#333', lineHeight: 1.6, whiteSpace: 'pre-line', flex: 1, paddingTop: 2 }}>
                {listBubblePage === 0
                  ? `この単語リストはNGSLという\n新聞・映画・テレビ・ラジオなど\n2800語のデータを分析して\n選び抜かれた単語がベースです。`
                  : `そこから似た表現をまとめたり\n難しすぎる単語をAIで省いて\n2,743語に厳選しました。これだけ覚えれば\n日常会話はきっと大丈夫ですよ。`}
              </p>
            </div>
            <div className="flex items-center justify-between">
              <div className="flex gap-1">
                {[0, 1].map(i => (
                  <div
                    key={i}
                    style={{
                      width: i === listBubblePage ? 12 : 6,
                      height: 6,
                      borderRadius: 3,
                      backgroundColor: i <= listBubblePage ? '#FFB7C5' : '#EED5DC',
                      transition: 'all 0.2s',
                    }}
                  />
                ))}
              </div>
              {listBubblePage === 0 ? (
                <button
                  onClick={() => setListBubblePage(1)}
                  className="px-4 py-1.5 rounded-2xl font-medium text-sm active:scale-95 transition-all"
                  style={{ backgroundColor: '#FFB7C5', color: '#FFF' }}
                >
                  次へ →
                </button>
              ) : (
                <div className="flex flex-col items-center gap-1">
                  <div className="flex flex-col items-center animate-bounce" style={{ color: '#FFB7C5', lineHeight: 1 }}>
                    <span style={{ fontSize: 10, fontWeight: 700 }}>ここをタップ</span>
                    <span style={{ fontSize: 14 }}>↓</span>
                  </div>
                  <button
                    onClick={() => { setShowListBubble(false); setShowHomeHint(true); }}
                    className="px-4 py-1.5 rounded-2xl font-medium text-sm active:scale-95 transition-all"
                    style={{ backgroundColor: '#FFB7C5', color: '#FFF' }}
                  >
                    閉じる
                  </button>
                </div>
              )}
            </div>
          </div>
        </div>
      )}

      {/* 一括ページ：サクラのミニ吹き出し */}
      {showSetupBubble && screen === 'setup' && (
        <div
          style={{
            position: 'fixed',
            bottom: 80,
            left: 0,
            right: 0,
            zIndex: 60,
            padding: '0 16px',
          }}
        >
          <div
            className="flex gap-3 items-end rounded-2xl p-3 shadow-lg"
            style={{ backgroundColor: '#FFF', border: '2px solid #FFB7C5', maxWidth: 390, margin: '0 auto' }}
          >
            <img
              src={sakuraSmileImg}
              alt="サクラ"
              style={{ width: 64, height: 64, objectFit: 'contain', flexShrink: 0, borderRadius: 12 }}
            />
            <div className="flex-1">
              <p style={{ fontSize: 13, color: '#333', lineHeight: 1.6 }}>
                この画面ではすでに知っている単語を{'\n'}まとめてOKにできるんですよ。{'\n'}知らない単語だけに集中できて{'\n'}とっても楽ですよ。
              </p>
            </div>
            <button
              onClick={() => {
                setShowSetupBubble(false);
                if (setupFromTutorial) setShowSetupWordHint(true); // ⑤
              }}
              style={{ fontSize: 18, color: '#CCC', alignSelf: 'flex-start', lineHeight: 1, padding: '0 4px' }}
            >
              ×
            </button>
          </div>
        </div>
      )}

      {/* ⑤ 一括ページ：スキップ後のサクラ吹き出し（想像と違ったら） */}
      {showSetupAfterSkipBubble && screen === 'setup' && (
        <div
          style={{ position: 'fixed', bottom: 80, left: 0, right: 0, zIndex: 65, padding: '0 16px' }}
        >
          <div
            className="flex gap-3 items-end rounded-2xl p-3 shadow-lg"
            style={{ backgroundColor: '#FFF', border: '2px solid #FFB7C5', maxWidth: 390, margin: '0 auto' }}
          >
            <img
              src={sakuraSmileImg}
              alt="サクラ"
              style={{ width: 64, height: 64, objectFit: 'contain', flexShrink: 0, borderRadius: 12 }}
            />
            <div className="flex-1">
              <p style={{ fontSize: 13, color: '#333', lineHeight: 1.6 }}>
                想像してた単語と違ったら{'\n'}再度タップして学習中の状態にしてくださいね
              </p>
            </div>
            <button
              onClick={() => setShowSetupAfterSkipBubble(false)}
              style={{ fontSize: 18, color: '#CCC', alignSelf: 'flex-start', lineHeight: 1, padding: '0 4px' }}
            >
              ×
            </button>
          </div>
        </div>
      )}

      {/* ⑦ 一覧チュートリアル後：ホームタブにここをタップ */}
      {showHomeHint && (
        <div
          style={{
            position: 'fixed',
            bottom: 80,
            left: 'calc(10% + 10px)',
            transform: 'translateX(-50%)',
            zIndex: 50,
            textAlign: 'center',
            pointerEvents: 'none',
          }}
        >
          <p style={{ fontSize: 11, fontWeight: 'bold', color: '#D4537E', marginBottom: 2, whiteSpace: 'nowrap' }}>
            ここをタップ！
          </p>
          <div
            style={{
              fontSize: 28,
              color: '#D4537E',
              animation: 'tutorial-bounce 0.7s ease-in-out infinite',
              display: 'inline-block',
            }}
          >
            ▼
          </div>
        </div>
      )}

      {/* 一括ページ：3語スキップ後の促しポップアップ */}
      {showSetupEarlyPrompt && screen === 'setup' && (
        <div
          className="fixed inset-0 flex items-center justify-center px-6"
          style={{ zIndex: 90, backgroundColor: 'rgba(0,0,0,0.45)' }}
        >
          <div
            className="w-full rounded-3xl shadow-xl p-7 text-center"
            style={{ backgroundColor: '#FFF', maxWidth: 340 }}
          >
            <img
              src={sakuraSmileImg}
              alt="サクラ"
              style={{ width: 80, height: 80, objectFit: 'contain', margin: '0 auto 16px', borderRadius: 16 }}
            />
            <p className="font-bold mb-3" style={{ fontSize: 17, color: '#333' }}>
              その調子です！
            </p>
            <p className="text-sm mb-7 leading-relaxed" style={{ color: '#666' }}>
              この一括設定は後からでも出来ますので{'\n'}まずは次に進みましょう
            </p>
            <button
              onClick={handleSetupComplete}
              className="w-full py-3.5 rounded-2xl text-white font-bold shadow-md active:scale-95 transition-all"
              style={{ backgroundColor: '#FFB7C5', fontSize: 15 }}
            >
              次へ →
            </button>
          </div>
        </div>
      )}

      {/* フッター（5タブ） */}
      <nav
        className="flex items-center border-t"
        style={{
          position: 'fixed',
          bottom: 0,
          left: 0,
          right: 0,
          backgroundColor: '#FFF',
          borderColor: '#FFE0E0',
          height: 80,
          zIndex: 40,
        }}
      >
        <TabBtn
          icon="🏠"
          label="ホーム"
          active={screen === 'main' && tab === 'home'}
          onClick={() => {
            setScreen('main');
            setTab('home');
            setShowHomeHint(false);
            if (listFromTutorial) {
              setListFromTutorial(false);
              setShowTutorial(true);
            }
          }}
        />
        <TabBtn
          icon="📝"
          label="一覧"
          active={screen === 'main' && tab === 'list'}
          onClick={() => {
            setScreen('main');
            setTab('list');
            if (showListHint) {
              setShowListHint(false);
              setListFromTutorial(true);
              setShowListBubble(true);
              setListBubblePage(0);
            }
          }}
        />
        <TabBtn
          icon="🌸"
          label="学習"
          active={screen === 'review'}
          onClick={() => setScreen('review')}
          highlight={dueCount > 0}
          badge={dueCount > 0 ? dueCount : undefined}
          subLabel={(() => {
            if (dueCount > 0) return undefined; // 要復習があるときは不要
            const times = words
              .filter(w => w.nextReviewAt && w.nextReviewAt > Date.now())
              .map(w => w.nextReviewAt as number);
            if (times.length === 0) return undefined;
            const nextAt = Math.min(...times);
            const diffMin = Math.max(1, Math.ceil((nextAt - Date.now()) / 60000));
            return diffMin >= 60
              ? `あと${Math.floor(diffMin / 60)}時間${diffMin % 60 > 0 ? `${diffMin % 60}分` : ''}`
              : `あと${diffMin}分`;
          })()}
        />
        <TabBtn
          icon="✨"
          label="一括"
          active={screen === 'setup'}
          onClick={() => {
            setScreen('setup');
            if (showSetupHint) {
              setShowSetupHint(false);
              setSetupFromTutorial(true);
              setShowSetupBubble(true);
              tutorialSetupSkipCount.current = 0;
              setShowSetupEarlyPrompt(false);
            }
          }}
        />
        <TabBtn
          icon="⚙️"
          label="設定"
          active={showSettings}
          onClick={() => setShowSettings(true)}
        />
      </nav>
    </div>
  );
}

