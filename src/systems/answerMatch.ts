// So khớp câu người chơi nói / tự viết với các đáp án có sẵn.

const CONTRACTIONS: Record<string, string> = {
  "i'm": 'i am', "you're": 'you are', "we're": 'we are', "they're": 'they are', "it's": 'it is',
  "that's": 'that is', "what's": 'what is', "there's": 'there is', "i've": 'i have', "i'll": 'i will',
  "you'll": 'you will', "we'll": 'we will', "i'd": 'i would', "don't": 'do not', "doesn't": 'does not',
  "didn't": 'did not', "can't": 'cannot', "won't": 'will not', "isn't": 'is not', "aren't": 'are not',
  "haven't": 'have not', "let's": 'let us', "everything's": 'everything is', "should've": 'should have',
  ok: 'okay', 'o.k.': 'okay', wanna: 'want to', gonna: 'going to', gotta: 'got to', yep: 'yes', yeah: 'yes',
};
const NUMS: Record<string, string> = { '2': 'two', '5': 'five', '8': 'eight', '11': 'eleven', '12': 'twelve', '100': 'hundred' };

export function words(s: string): string[] {
  return s
    .toLowerCase()
    .replace(/[’‘]/g, "'")
    .replace(/[^a-z0-9'\s/-]/g, ' ')
    .split(/[\s/-]+/)
    .filter(Boolean)
    .flatMap((w) => (CONTRACTIONS[w] ?? NUMS[w] ?? w.replace(/^'+|'+$/g, '')).split(' '))
    .filter(Boolean);
}

function dice<T>(a: T[], b: T[]) {
  if (!a.length || !b.length) return 0;
  const pool = new Map<T, number>();
  b.forEach((x) => pool.set(x, (pool.get(x) ?? 0) + 1));
  let hit = 0;
  for (const x of a) {
    const n = pool.get(x) ?? 0;
    if (n > 0) {
      hit++;
      pool.set(x, n - 1);
    }
  }
  return (2 * hit) / (a.length + b.length);
}
const bigrams = (w: string[]) => w.slice(1).map((x, i) => w[i] + ' ' + x);

/** Độ giống nhau 0..1 giữa hai câu (xét cả từ và cặp từ liền nhau) */
export function similarity(a: string, b: string) {
  const wa = words(a);
  const wb = words(b);
  const ba = bigrams(wa);
  const bb = bigrams(wb);
  // câu một từ không có cặp từ: chỉ so từng từ (nếu không "Good" vs "Good" chỉ được 0.6)
  if (!ba.length && !bb.length) return dice(wa, wb);
  return 0.6 * dice(wa, wb) + 0.4 * dice(ba, bb);
}

/** Tìm đáp án giống nhất */
export function bestMatch(input: string | string[], options: string[]) {
  const inputs = Array.isArray(input) ? input : [input];
  let best = { index: -1, sim: 0, input: inputs[0] ?? '' };
  inputs.forEach((t) =>
    options.forEach((o, i) => {
      const sim = similarity(t, o);
      if (sim > best.sim) best = { index: i, sim, input: t };
    }),
  );
  return best;
}

/** Chấm phát âm: từng từ của câu mẫu có được nghe thấy không */
export function wordCheck(expected: string, heard: string) {
  const pool = new Map<string, number>();
  words(heard).forEach((w) => pool.set(w, (pool.get(w) ?? 0) + 1));
  const tokens = expected.split(/(\s+)/);
  let total = 0;
  let ok = 0;
  const marks = tokens.map((t) => {
    const ws = words(t);
    if (!ws.length) return { t, ok: null as boolean | null };
    total++;
    const hit = ws.every((w) => (pool.get(w) ?? 0) > 0);
    if (hit) {
      ok++;
      ws.forEach((w) => pool.set(w, (pool.get(w) ?? 0) - 1));
    }
    return { t, ok: hit };
  });
  return { marks, accuracy: total ? ok / total : 0 };
}
