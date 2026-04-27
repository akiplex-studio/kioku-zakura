let audioCtx: AudioContext | null = null;

function getAudioContext() {
  if (!audioCtx) audioCtx = new AudioContext();
  return audioCtx;
}

/** ピロリン♪ 覚えたSE */
export function playPirorin() {
  const ctx = getAudioContext();
  const now = ctx.currentTime;

  const notes = [880, 1108.73, 1318.51]; // A5, C#6, E6
  notes.forEach((freq, i) => {
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'sine';
    osc.frequency.value = freq;
    gain.gain.setValueAtTime(0.15, now + i * 0.1);
    gain.gain.exponentialRampToValueAtTime(0.001, now + i * 0.1 + 0.3);
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(now + i * 0.1);
    osc.stop(now + i * 0.1 + 0.3);
  });
}

/** ポンッ 微妙SE */
export function playPon() {
  const ctx = getAudioContext();
  const now = ctx.currentTime;

  const osc = ctx.createOscillator();
  const gain = ctx.createGain();
  osc.type = 'sine';
  osc.frequency.setValueAtTime(660, now);
  osc.frequency.exponentialRampToValueAtTime(440, now + 0.15);
  gain.gain.setValueAtTime(0.2, now);
  gain.gain.exponentialRampToValueAtTime(0.001, now + 0.2);
  osc.connect(gain);
  gain.connect(ctx.destination);
  osc.start(now);
  osc.stop(now + 0.2);
}

/** 英語テキストを読み上げ（Web Speech API） */
export function speakEnglish(text: string, onEnd?: () => void) {
  if (!('speechSynthesis' in window)) return;
  const synth = window.speechSynthesis;

  function doSpeak() {
    // 再生中・待機中なら止める（iOS: cancel直後はspeakしない）
    if (synth.speaking || synth.pending) synth.cancel();

    const utterance = new SpeechSynthesisUtterance(text);
    utterance.lang = 'en-US';
    utterance.rate = 0.9;

    // Android Chrome: ボイスを明示的に選ぶことで無音を防ぐ
    const voices = synth.getVoices();
    const enVoice = voices.find(v => v.lang === 'en-US')
                 ?? voices.find(v => v.lang.startsWith('en'));
    if (enVoice) utterance.voice = enVoice;

    if (onEnd) utterance.onend = onEnd;
    synth.speak(utterance);
  }

  const voices = synth.getVoices();
  if (voices.length > 0) {
    // ボイス読み込み済み（PC・2回目以降）
    doSpeak();
  } else {
    // Android Chrome: 初回は voiceschanged を待つ
    synth.addEventListener('voiceschanged', () => doSpeak(), { once: true });
  }
}

/** ブブー 不正解SE */
export function playBuzzer() {
  const ctx = getAudioContext();
  const now = ctx.currentTime;

  // 低い矩形波2音で「ブブー」
  for (let i = 0; i < 2; i++) {
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'square';
    osc.frequency.value = 150;
    gain.gain.setValueAtTime(0.12, now + i * 0.18);
    gain.gain.exponentialRampToValueAtTime(0.001, now + i * 0.18 + 0.15);
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(now + i * 0.18);
    osc.stop(now + i * 0.18 + 0.15);
  }
}
