import { readFileSync, writeFileSync } from 'fs';

const data = JSON.parse(readFileSync('src/data/preset/cleaned_ngsl.json', 'utf8'));

// lowercase -> entry mapping
const wordMap = new Map(data.map(w => [w.word.toLowerCase(), w]));

// 統合グループ定義
// Array: rank最小を残す
// Object { words, keep }: 口語優先で keep を残す
const mergeGroups = [
  // ===== 感情・状態 =====
  ['happy', 'glad', 'joyful', 'cheerful', 'pleased', 'content', 'delighted', 'merry'],
  ['sad', 'unhappy', 'miserable', 'sorrowful', 'gloomy', 'depressed', 'melancholy'],
  ['angry', 'furious', 'enraged', 'annoyed', 'irritated', 'outraged'],
  { words: ['scared', 'frightened', 'afraid', 'terrified', 'fearful', 'horrified'], keep: 'scared' },
  ['tired', 'exhausted', 'weary'],
  ['surprised', 'astonished', 'amazed', 'astounded'],
  ['worried', 'anxious', 'concerned', 'uneasy'],
  ['excited', 'thrilled', 'enthusiastic', 'eager'],
  ['embarrassed', 'ashamed', 'humiliated'],
  ['confused', 'puzzled', 'bewildered', 'perplexed'],
  ['calm', 'peaceful', 'serene', 'relaxed', 'tranquil'],
  ['jealous', 'envious'],
  ['nervous', 'tense'],
  ['bored', 'uninterested'],
  ['lonely', 'isolated'],

  // ===== 大きさ・外見 =====
  { words: ['big', 'large', 'huge', 'enormous', 'giant', 'massive', 'immense', 'vast'], keep: 'big' },
  { words: ['small', 'little', 'tiny', 'miniature'], keep: 'small' },
  { words: ['fat', 'obese', 'overweight', 'chubby', 'plump'], keep: 'fat' },
  { words: ['thin', 'slim', 'slender', 'skinny', 'lean'], keep: 'thin' },
  ['wide', 'broad'],
  { words: ['beautiful', 'pretty', 'lovely', 'attractive', 'gorgeous'], keep: 'beautiful' },
  ['ugly', 'unattractive', 'hideous'],

  // ===== 質・性質 =====
  { words: ['clean', 'neat', 'tidy', 'spotless'], keep: 'clean' },
  { words: ['dirty', 'messy', 'filthy', 'nasty', 'foul'], keep: 'dirty' },
  { words: ['fast', 'quick', 'rapid', 'swift', 'speedy'], keep: 'fast' },
  ['slow', 'gradual'],
  { words: ['easy', 'simple', 'straightforward'], keep: 'easy' },
  { words: ['hard', 'difficult', 'tough', 'challenging'], keep: 'hard' },
  { words: ['cold', 'chilly', 'freezing', 'icy'], keep: 'cold' },
  { words: ['dangerous', 'risky', 'hazardous', 'unsafe', 'perilous'], keep: 'dangerous' },
  { words: ['important', 'significant', 'crucial', 'essential', 'vital', 'critical'], keep: 'important' },
  { words: ['interesting', 'fascinating', 'intriguing', 'engaging'], keep: 'interesting' },
  { words: ['boring', 'dull', 'tedious', 'monotonous'], keep: 'boring' },
  { words: ['funny', 'humorous', 'amusing', 'hilarious', 'comical'], keep: 'funny' },
  { words: ['strange', 'weird', 'odd', 'unusual', 'bizarre', 'peculiar'], keep: 'strange' },
  { words: ['normal', 'regular', 'usual', 'ordinary', 'typical'], keep: 'normal' },
  { words: ['real', 'actual', 'genuine', 'authentic'], keep: 'real' },
  { words: ['fake', 'false', 'artificial', 'phony', 'counterfeit'], keep: 'fake' },
  { words: ['right', 'correct', 'accurate', 'proper'], keep: 'right' },
  { words: ['wrong', 'incorrect', 'mistaken', 'inaccurate'], keep: 'wrong' },
  { words: ['smart', 'intelligent', 'clever', 'bright', 'brilliant'], keep: 'smart' },
  { words: ['stupid', 'foolish', 'dumb', 'idiotic', 'silly'], keep: 'stupid' },
  { words: ['kind', 'caring', 'generous', 'considerate', 'thoughtful'], keep: 'kind' },
  ['cruel', 'harsh', 'brutal', 'vicious'],
  { words: ['brave', 'courageous', 'bold', 'daring'], keep: 'brave' },
  { words: ['weak', 'feeble', 'frail', 'fragile'], keep: 'weak' },
  { words: ['strong', 'powerful', 'mighty', 'robust', 'sturdy'], keep: 'strong' },
  { words: ['sick', 'ill', 'unwell'], keep: 'sick' },
  { words: ['rich', 'wealthy', 'affluent', 'prosperous'], keep: 'rich' },
  { words: ['poor', 'needy', 'impoverished', 'broke'], keep: 'poor' },
  ['lucky', 'fortunate'],
  ['safe', 'secure'],
  ['ready', 'prepared'],
  { words: ['enough', 'sufficient', 'adequate'], keep: 'enough' },
  { words: ['hungry', 'starving'], keep: 'hungry' },
  { words: ['old', 'elderly', 'aged'], keep: 'old' },
  { words: ['young', 'youthful', 'juvenile'], keep: 'young' },
  ['empty', 'vacant', 'hollow'],
  { words: ['busy', 'occupied'], keep: 'busy' },
  ['complete', 'entire', 'whole'],

  // ===== 動詞：開始・終了・継続 =====
  { words: ['start', 'begin', 'commence', 'initiate', 'launch'], keep: 'start' },
  { words: ['end', 'finish', 'conclude', 'terminate', 'complete'], keep: 'end' },
  { words: ['stop', 'halt', 'cease', 'quit'], keep: 'stop' },
  { words: ['continue', 'proceed', 'persist'], keep: 'continue' },

  // ===== 動詞：移動・動作 =====
  { words: ['run', 'sprint', 'dash', 'race'], keep: 'run' },
  { words: ['jump', 'leap', 'hop'], keep: 'jump' },
  { words: ['throw', 'toss', 'hurl', 'fling'], keep: 'throw' },
  ['push', 'shove'],
  ['carry', 'transport'],
  { words: ['hurry', 'rush', 'hasten'], keep: 'hurry' },
  { words: ['walk', 'stroll', 'wander'], keep: 'walk' },
  { words: ['climb', 'ascend', 'mount'], keep: 'climb' },
  { words: ['fall', 'tumble', 'collapse'], keep: 'fall' },
  ['pull', 'drag'],
  ['lift', 'hoist'],

  // ===== 動詞：コミュニケーション =====
  { words: ['say', 'state', 'declare', 'utter', 'remark'], keep: 'say' },
  { words: ['tell', 'inform', 'notify', 'advise'], keep: 'tell' },
  { words: ['ask', 'inquire', 'query'], keep: 'ask' },
  { words: ['answer', 'reply', 'respond'], keep: 'answer' },
  { words: ['shout', 'yell', 'scream', 'holler'], keep: 'shout' },
  { words: ['laugh', 'chuckle', 'giggle'], keep: 'laugh' },
  { words: ['cry', 'weep', 'sob'], keep: 'cry' },
  ['warn', 'caution', 'alert'],
  ['greet', 'welcome'],

  // ===== 動詞：認知・思考 =====
  { words: ['remember', 'recall', 'recollect'], keep: 'remember' },
  { words: ['forget', 'overlook', 'neglect'], keep: 'forget' },
  { words: ['choose', 'select', 'pick'], keep: 'choose' },
  { words: ['understand', 'comprehend', 'grasp'], keep: 'understand' },
  { words: ['imagine', 'picture', 'visualize', 'envision'], keep: 'imagine' },

  // ===== 動詞：一般行動 =====
  { words: ['help', 'assist', 'aid', 'support'], keep: 'help' },
  { words: ['show', 'demonstrate', 'display', 'exhibit'], keep: 'show' },
  { words: ['use', 'utilize', 'employ', 'apply'], keep: 'use' },
  { words: ['try', 'attempt', 'endeavor'], keep: 'try' },
  { words: ['hate', 'dislike', 'despise', 'detest', 'loathe'], keep: 'hate' },
  { words: ['find', 'discover', 'locate'], keep: 'find' },
  { words: ['win', 'defeat', 'beat', 'overcome', 'conquer'], keep: 'win' },
  { words: ['refuse', 'reject', 'decline'], keep: 'refuse' },
  { words: ['allow', 'permit', 'enable', 'authorize'], keep: 'allow' },
  { words: ['prevent', 'block', 'hinder', 'prohibit'], keep: 'prevent' },
  { words: ['lead', 'guide', 'direct'], keep: 'lead' },
  { words: ['control', 'manage', 'handle', 'oversee'], keep: 'control' },
  { words: ['check', 'verify', 'confirm', 'inspect', 'examine'], keep: 'check' },
  { words: ['change', 'alter', 'modify', 'adjust'], keep: 'change' },
  { words: ['build', 'construct', 'erect'], keep: 'build' },
  { words: ['break', 'smash', 'shatter', 'crack'], keep: 'break' },
  { words: ['fix', 'repair', 'mend', 'restore'], keep: 'fix' },
  { words: ['cut', 'slice', 'chop', 'trim'], keep: 'cut' },
  { words: ['mix', 'blend', 'combine', 'stir'], keep: 'mix' },
  ['buy', 'purchase'],
  { words: ['earn', 'gain', 'acquire', 'obtain'], keep: 'earn' },
  { words: ['teach', 'educate', 'instruct', 'train'], keep: 'teach' },
  { words: ['reduce', 'decrease', 'lower', 'diminish'], keep: 'reduce' },
  { words: ['keep', 'maintain', 'retain', 'preserve'], keep: 'keep' },
  { words: ['leave', 'depart', 'exit'], keep: 'leave' },
  ['arrive', 'reach'],
  ['meet', 'encounter'],
  { words: ['improve', 'enhance', 'upgrade'], keep: 'improve' },
  { words: ['protect', 'guard', 'defend', 'shield'], keep: 'protect' },
  { words: ['attack', 'assault', 'strike'], keep: 'attack' },
  ['include', 'contain', 'involve'],
  { words: ['get', 'obtain', 'receive', 'acquire'], keep: 'get' },
  { words: ['give', 'provide', 'offer', 'supply', 'deliver'], keep: 'give' },
  ['share', 'distribute', 'divide'],
  { words: ['grow', 'develop', 'expand'], keep: 'grow' },
  { words: ['increase', 'rise', 'boost'], keep: 'increase' },
  { words: ['destroy', 'ruin', 'demolish', 'wreck'], keep: 'destroy' },
  { words: ['save', 'rescue'], keep: 'save' },
  ['fill', 'stuff'],
  ['close', 'shut', 'seal'],
  ['cover', 'hide', 'conceal'],
  ['collect', 'gather', 'assemble'],
  ['enjoy', 'appreciate', 'relish'],
  ['suffer', 'endure', 'bear'],
  { words: ['solve', 'resolve', 'settle'], keep: 'solve' },
  { words: ['avoid', 'escape', 'evade'], keep: 'avoid' },
  ['follow', 'obey', 'comply'],
  { words: ['join', 'participate', 'attend'], keep: 'join' },
  ['depend', 'rely'],
  { words: ['agree', 'accept', 'approve'], keep: 'agree' },
  ['disagree', 'object', 'oppose', 'protest'],
  ['prove', 'confirm'],
  { words: ['describe', 'explain', 'illustrate'], keep: 'describe' },
  { words: ['realize', 'notice', 'recognize'], keep: 'realize' },
  ['affect', 'influence', 'impact'],
  { words: ['need', 'require', 'demand'], keep: 'need' },
  { words: ['look', 'observe', 'glance', 'stare'], keep: 'look' },
  ['spread', 'scatter'],
  { words: ['measure', 'calculate', 'estimate'], keep: 'measure' },
  { words: ['respect', 'admire', 'honor'], keep: 'respect' },
  ['cook', 'prepare', 'make'],
  ['send', 'deliver', 'forward'],
  { words: ['move', 'shift', 'transfer'], keep: 'move' },
  ['open', 'unlock'],

  // ===== 名詞：人 =====
  { words: ['child', 'kid', 'youngster'], keep: 'kid' },
  ['baby', 'infant', 'toddler'],
  { words: ['friend', 'companion', 'buddy', 'pal', 'mate'], keep: 'friend' },
  ['enemy', 'foe', 'opponent'],

  // ===== 名詞：場所・物・概念 =====
  { words: ['shop', 'store'], keep: 'shop' },
  ['country', 'nation'],
  { words: ['car', 'vehicle', 'automobile'], keep: 'car' },
  { words: ['clothes', 'clothing', 'garment', 'outfit'], keep: 'clothes' },
  { words: ['money', 'cash', 'funds', 'currency'], keep: 'money' },
  { words: ['problem', 'issue', 'trouble', 'difficulty'], keep: 'problem' },
  { words: ['idea', 'concept', 'notion', 'thought'], keep: 'idea' },
  { words: ['plan', 'scheme', 'strategy'], keep: 'plan' },
  { words: ['method', 'approach', 'technique', 'procedure', 'way'], keep: 'way' },
  { words: ['part', 'piece', 'section', 'portion', 'bit'], keep: 'part' },
  { words: ['result', 'outcome', 'consequence'], keep: 'result' },
  { words: ['chance', 'opportunity'], keep: 'chance' },
  ['body', 'figure'],
  ['language', 'tongue'],
  { words: ['reason', 'cause', 'purpose'], keep: 'reason' },
  { words: ['picture', 'photo', 'photograph', 'image'], keep: 'picture' },
  ['phone', 'telephone'],
  ['bag', 'sack', 'pack'],
  { words: ['disease', 'illness', 'sickness', 'disorder'], keep: 'disease' },
  { words: ['road', 'street', 'path'], keep: 'road' },
  { words: ['test', 'exam', 'examination'], keep: 'test' },
  { words: ['goal', 'aim', 'objective', 'target'], keep: 'goal' },
  { words: ['task', 'duty', 'assignment', 'chore'], keep: 'task' },
  { words: ['reward', 'prize', 'award'], keep: 'reward' },
  { words: ['damage', 'harm', 'injury'], keep: 'damage' },
  { words: ['speed', 'pace', 'velocity'], keep: 'speed' },
  { words: ['price', 'cost', 'fee', 'charge'], keep: 'price' },
  { words: ['choice', 'option', 'alternative'], keep: 'choice' },
  { words: ['story', 'tale', 'narrative'], keep: 'story' },
  { words: ['trip', 'journey', 'voyage'], keep: 'trip' },
  { words: ['power', 'strength', 'force', 'energy'], keep: 'power' },
  { words: ['skill', 'ability', 'talent', 'capability'], keep: 'skill' },
  { words: ['mistake', 'error', 'fault', 'blunder'], keep: 'mistake' },
  { words: ['law', 'rule', 'regulation'], keep: 'law' },
  { words: ['group', 'crowd', 'bunch'], keep: 'group' },
  { words: ['type', 'kind', 'sort', 'category'], keep: 'type' },
  { words: ['fact', 'truth', 'reality'], keep: 'fact' },
  { words: ['habit', 'custom', 'practice'], keep: 'habit' },
  { words: ['war', 'battle', 'conflict', 'fight'], keep: 'war' },
  { words: ['house', 'home', 'residence', 'dwelling'], keep: 'home' },
  { words: ['area', 'region', 'zone', 'district'], keep: 'area' },
  { words: ['event', 'occasion', 'incident'], keep: 'event' },
  { words: ['feeling', 'emotion', 'sensation'], keep: 'feeling' },
  { words: ['memory', 'recollection', 'remembrance'], keep: 'memory' },
  { words: ['wish', 'desire', 'hope'], keep: 'wish' },
];

const beforeCount = data.length;
const removeSet = new Set();
const mergeMap = new Map();

for (const group of mergeGroups) {
  const words = Array.isArray(group) ? group : group.words;
  const forceKeep = Array.isArray(group) ? null : group.keep;

  const present = words.filter(w => wordMap.has(w.toLowerCase()));
  if (present.length < 2) continue;

  let keepWord;
  if (forceKeep && wordMap.has(forceKeep.toLowerCase())) {
    keepWord = forceKeep.toLowerCase();
  } else {
    keepWord = present.reduce((best, w) => {
      const rankA = wordMap.get(best.toLowerCase()).rank;
      const rankB = wordMap.get(w.toLowerCase()).rank;
      return rankB < rankA ? w : best;
    }).toLowerCase();
  }

  const excluded = present
    .filter(w => w.toLowerCase() !== keepWord)
    .filter(w => !removeSet.has(w.toLowerCase()));

  if (excluded.length === 0) continue;

  excluded.forEach(w => removeSet.add(w.toLowerCase()));

  if (!mergeMap.has(keepWord)) mergeMap.set(keepWord, []);
  mergeMap.get(keepWord).push(...excluded);
}

const unified = data
  .filter(w => !removeSet.has(w.word.toLowerCase()))
  .map(w => {
    const merged = mergeMap.get(w.word.toLowerCase());
    if (merged && merged.length > 0) {
      return { ...w, note: 'Merged: ' + merged.join(', ') };
    }
    return w;
  });

writeFileSync('src/data/preset/unified_ngsl.json', JSON.stringify(unified, null, 2), 'utf8');

const afterCount = unified.length;

console.log('=== 結果 ===');
console.log('統合前の単語数:', beforeCount);
console.log('除外した単語数:', removeSet.size);
console.log('統合後の単語数:', afterCount);
console.log('');
console.log('=== 統合ペア一覧（残した語 → 除外した語）===');
let num = 1;
const sortedPairs = [...mergeMap.entries()].sort((a, b) => {
  return (wordMap.get(a[0])?.rank ?? 9999) - (wordMap.get(b[0])?.rank ?? 9999);
});
for (const [keep, excl] of sortedPairs) {
  const rank = wordMap.get(keep)?.rank ?? '?';
  console.log(`${num}. ${keep} (rank:${rank}) → ${excl.join(', ')}`);
  num++;
}
