// Phân tích giọng nói để luyện nói (thuần, không phụ thuộc trình duyệt, có test):
// - dò cao độ (F0) theo từng khung 10 ms bằng thuật toán YIN
// - so đường ngữ điệu và nhịp nhấn của người chơi với giọng mẫu
// - chấm độ rõ từng chữ dựa trên chữ mà máy nhận diện được, kèm mẹo cho lỗi hay gặp của người Việt

export interface Track {
  /** cao độ mỗi khung (Hz), NaN = không có thanh (im lặng, phụ âm vô thanh) */
  f0: number[];
  /** năng lượng (RMS) mỗi khung */
  rms: number[];
  /** số khung mỗi giây */
  fps: number;
}

const HOP_S = 0.01;
const WIN_S = 0.04;
const F_MIN = 70;
const F_MAX = 420;

/** Hạ mẫu về khoảng 16 kHz cho nhanh (lấy trung bình từng nhóm mẫu) */
function downsample(x: Float32Array, sr: number): { x: Float32Array; sr: number } {
  const k = Math.max(1, Math.floor(sr / 16000));
  if (k === 1) return { x, sr };
  const y = new Float32Array(Math.floor(x.length / k));
  for (let i = 0; i < y.length; i++) {
    let s = 0;
    for (let j = 0; j < k; j++) s += x[i * k + j];
    y[i] = s / k;
  }
  return { x: y, sr: sr / k };
}

/** Dò cao độ và năng lượng theo khung (YIN, ngưỡng 0.15) */
export function analyze(samples: Float32Array, sampleRate: number): Track {
  const { x, sr } = downsample(samples, sampleRate);
  const hop = Math.round(sr * HOP_S);
  const win = Math.round(sr * WIN_S);
  const tauMin = Math.floor(sr / F_MAX);
  const tauMax = Math.min(Math.ceil(sr / F_MIN), win - 1);
  const f0: number[] = [];
  const rms: number[] = [];
  const d = new Float64Array(tauMax + 1);
  let peak = 0;
  for (let start = 0; start + win + tauMax <= x.length; start += hop) {
    let e = 0;
    for (let j = 0; j < win; j++) e += x[start + j] * x[start + j];
    const r = Math.sqrt(e / win);
    rms.push(r);
    peak = Math.max(peak, r);
    // hàm hiệu và hàm hiệu chuẩn hóa tích lũy (cumulative mean normalized difference)
    let run = 0;
    let best = -1;
    for (let tau = 1; tau <= tauMax; tau++) {
      let s = 0;
      for (let j = 0; j < win; j++) {
        const v = x[start + j] - x[start + j + tau];
        s += v * v;
      }
      run += s;
      d[tau] = run > 0 ? (s * tau) / run : 1;
    }
    for (let tau = tauMin; tau <= tauMax; tau++) {
      if (d[tau] < 0.15) {
        while (tau + 1 <= tauMax && d[tau + 1] < d[tau]) tau++;
        best = tau;
        break;
      }
    }
    if (best < 0) {
      let m = tauMin;
      for (let tau = tauMin; tau <= tauMax; tau++) if (d[tau] < d[m]) m = tau;
      if (d[m] < 0.3) best = m;
    }
    if (best > 0) {
      // nội suy parabol quanh cực tiểu cho cao độ mịn hơn
      const a = d[best - 1] ?? d[best], b = d[best], c = d[best + 1] ?? d[best];
      const den = a - 2 * b + c;
      const shift = den !== 0 ? Math.max(-1, Math.min(1, (a - c) / (2 * den))) : 0;
      f0.push(sr / (best + shift));
    } else f0.push(NaN);
  }
  // khung quá nhỏ tiếng thì coi như im lặng
  const gate = peak * 0.08;
  for (let i = 0; i < f0.length; i++) if (rms[i] < gate) f0[i] = NaN;
  return { f0: cleanPitch(f0), rms, fps: 1 / HOP_S };
}

const semi = (hz: number) => 12 * Math.log2(hz / 100);
const median = (a: number[]) => {
  if (!a.length) return NaN;
  const b = [...a].sort((p, q) => p - q);
  return b[Math.floor(b.length / 2)];
};
const quantile = (a: number[], q: number) => {
  if (!a.length) return NaN;
  const b = [...a].sort((p, q2) => p - q2);
  return b[Math.min(b.length - 1, Math.max(0, Math.round(q * (b.length - 1))))];
};

/** Bỏ điểm nhảy quãng tám, đoạn có thanh quá ngắn, rồi lọc trung vị 5 điểm */
function cleanPitch(f0: number[]): number[] {
  const voiced = f0.filter((v) => !Number.isNaN(v)).map(semi);
  const mid = median(voiced);
  const out = f0.map((v) => (Number.isNaN(v) || Math.abs(semi(v) - mid) > 9 ? NaN : v));
  // đoạn có thanh ngắn hơn 3 khung (30 ms) thường là nhiễu
  for (let i = 0; i < out.length; ) {
    if (Number.isNaN(out[i])) {
      i++;
      continue;
    }
    let j = i;
    while (j < out.length && !Number.isNaN(out[j])) j++;
    if (j - i < 3) for (let k = i; k < j; k++) out[k] = NaN;
    i = j;
  }
  return out.map((v, i) => {
    if (Number.isNaN(v)) return v;
    const w = out.slice(Math.max(0, i - 2), i + 3).filter((x) => !Number.isNaN(x));
    return median(w);
  });
}

/** Khoảng có tiếng nói (bỏ im lặng đầu/cuối) */
export function speechSpan(t: Track): [number, number] {
  const peak = Math.max(0, ...t.rms);
  const thr = peak * 0.12;
  let a = t.rms.findIndex((r) => r > thr);
  let b = t.rms.length - 1;
  while (b > 0 && t.rms[b] <= thr) b--;
  if (a < 0) return [0, 0];
  a = Math.max(0, a - 2);
  b = Math.min(t.rms.length - 1, b + 2);
  return [a, b + 1];
}

/** Lấy mẫu lại một dãy (có thể có NaN) thành n điểm theo thời gian chuẩn hóa; lỗ trống được nội suy tuyến tính */
export function resample(v: number[], n: number): number[] {
  const idx = v.map((x, i) => (Number.isNaN(x) ? -1 : i)).filter((i) => i >= 0);
  if (!idx.length) return new Array(n).fill(0);
  const fill = v.map((x, i) => {
    if (!Number.isNaN(x)) return x;
    let lo = -1, hi = -1;
    for (const k of idx) {
      if (k < i) lo = k;
      else {
        hi = k;
        break;
      }
    }
    if (lo < 0) return v[hi];
    if (hi < 0) return v[lo];
    return v[lo] + ((v[hi] - v[lo]) * (i - lo)) / (hi - lo);
  });
  const out: number[] = [];
  for (let i = 0; i < n; i++) {
    const p = (i * (fill.length - 1)) / Math.max(1, n - 1);
    const a = Math.floor(p), b = Math.min(fill.length - 1, a + 1);
    out.push(fill[a] + (fill[b] - fill[a]) * (p - a));
  }
  return out;
}

export interface Contour {
  /** cao độ (nửa cung, quanh trung vị của chính người nói = 0), n điểm theo thời gian chuẩn hóa */
  pitch: number[];
  /** năng lượng 0..1, n điểm: chỗ cao là chỗ nhấn */
  energy: number[];
  /** có thanh hay không ở mỗi điểm (để vẽ đứt quãng) */
  voiced: boolean[];
  /** độ dài phần có tiếng nói (giây) */
  dur: number;
  /** khoảng cao độ p10..p90 (nửa cung) */
  range: number;
  /** số chỗ ngừng > 0,25 s ở giữa câu */
  pauses: number;
}

export const POINTS = 80;

/** Chuẩn hóa một bản ghi thành đường ngữ điệu so sánh được (giọng nam/nữ cao thấp khác nhau vẫn so được) */
export function contour(t: Track, n = POINTS): Contour {
  const [a, b] = speechSpan(t);
  const f = t.f0.slice(a, b);
  const st = f.map((v) => (Number.isNaN(v) ? NaN : semi(v)));
  const vs = st.filter((v) => !Number.isNaN(v));
  const mid = median(vs);
  const rel = st.map((v) => (Number.isNaN(v) ? NaN : v - mid));
  const db = t.rms.slice(a, b).map((r) => 20 * Math.log10(r + 1e-6));
  const top = Math.max(...db, -120);
  const energy = resample(db.map((x) => Math.max(0, 1 + (x - top) / 30)), n);
  const voiced = resample(f.map((v) => (Number.isNaN(v) ? 0 : 1)), n).map((x) => x > 0.5);
  let pauses = 0;
  let quiet = 0;
  const thr = Math.max(...t.rms.slice(a, b), 0) * 0.1;
  for (const r of t.rms.slice(a, b)) {
    if (r < thr) quiet++;
    else {
      if (quiet >= 25) pauses++;
      quiet = 0;
    }
  }
  const smooth = (p: number[]) => p.map((_, i) => (p[Math.max(0, i - 1)] + p[i] + p[Math.min(p.length - 1, i + 1)]) / 3);
  return {
    pitch: vs.length ? smooth(resample(rel, n)) : new Array(n).fill(0),
    energy,
    voiced,
    dur: (b - a) / t.fps,
    range: vs.length ? quantile(vs, 0.9) - quantile(vs, 0.1) : 0,
    pauses,
  };
}

/** Căn hai bản theo thời gian (DTW, lệch tối đa `band`) dựa trên cả nhịp âm tiết (năng lượng) lẫn cao độ */
function align(a: Contour, b: Contour, band = 0.1): [number, number][] {
  const n = a.pitch.length, m = b.pitch.length;
  const w = Math.max(2, Math.round(Math.max(n, m) * band));
  const cost = (i: number, j: number) =>
    2 * Math.abs(a.energy[i] - b.energy[j]) + Math.abs(a.pitch[i] - b.pitch[j]) / 4 + (a.voiced[i] !== b.voiced[j] ? 0.5 : 0);
  const D = Array.from({ length: n + 1 }, () => new Float64Array(m + 1).fill(Infinity));
  D[0][0] = 0;
  for (let i = 1; i <= n; i++)
    for (let j = Math.max(1, i - w); j <= Math.min(m, i + w); j++)
      D[i][j] = cost(i - 1, j - 1) + Math.min(D[i - 1][j], D[i][j - 1], D[i - 1][j - 1]);
  const path: [number, number][] = [];
  let i = n, j = m;
  while (i > 0 && j > 0) {
    path.push([i - 1, j - 1]);
    const c = [D[i - 1][j - 1], D[i - 1][j], D[i][j - 1]];
    const k = c.indexOf(Math.min(...c));
    if (k === 0) {
      i--;
      j--;
    } else if (k === 1) i--;
    else j--;
  }
  return path.reverse();
}

function corr(a: number[], b: number[]) {
  const n = a.length;
  const ma = a.reduce((s, x) => s + x, 0) / n, mb = b.reduce((s, x) => s + x, 0) / n;
  let num = 0, da = 0, db = 0;
  for (let i = 0; i < n; i++) {
    num += (a[i] - ma) * (b[i] - mb);
    da += (a[i] - ma) ** 2;
    db += (b[i] - mb) ** 2;
  }
  return da > 0 && db > 0 ? num / Math.sqrt(da * db) : 0;
}

const clamp100 = (x: number) => Math.round(Math.max(0, Math.min(100, x)));

/** Hướng giọng ở cuối câu: lên / xuống / ngang (so 15% cuối với đoạn 55–75% của câu) */
export function ending(c: Contour): 'up' | 'down' | 'flat' {
  const n = c.pitch.length;
  const tail = c.pitch.slice(Math.floor(n * 0.85));
  const before = c.pitch.slice(Math.floor(n * 0.55), Math.floor(n * 0.75));
  const diff = median(tail) - median(before);
  return diff > 1.5 ? 'up' : diff < -1.5 ? 'down' : 'flat';
}

export interface ProsodyResult {
  /** giống ngữ điệu mẫu, 0..100 */
  intonation: number;
  /** giống nhịp nhấn và tốc độ mẫu, 0..100 */
  rhythm: number;
  /** người chơi nói dài gấp bao nhiêu lần mẫu */
  pace: number;
  tips: string[];
}

/** So ngữ điệu và nhịp của người chơi với giọng mẫu */
export function compareProsody(ref: Contour, me: Contour): ProsodyResult {
  const tips: string[] = [];
  const path = align(ref, me);
  // chỉ so cao độ ở chỗ cả hai cùng có thanh (đoạn nội suy qua phụ âm/im lặng làm điểm cao giả)
  const both = path.filter(([i, j]) => ref.voiced[i] && me.voiced[j]);
  const use = both.length >= 8 ? both : path;
  const ra = use.map(([i]) => ref.pitch[i]);
  const ma = use.map(([, j]) => me.pitch[j]);
  // co giãn khoảng giọng của người chơi về bằng mẫu (giọng trầm/hẹp vẫn so được hình dáng); giọng đều đều bị bắt riêng ở dưới
  const sd = (v: number[]) => Math.sqrt(v.reduce((s, x) => s + x * x, 0) / v.length - (v.reduce((s, x) => s + x, 0) / v.length) ** 2) || 1;
  const k = Math.min(2, sd(ra) / sd(ma));
  const mra = ra.reduce((s, x) => s + x, 0) / ra.length, mma = ma.reduce((s, x) => s + x, 0) / ma.length;
  const meanDiff = ra.reduce((s, x, i) => s + Math.abs(x - mra - (ma[i] - mma) * k), 0) / ra.length;
  const shape = Math.max(0, corr(ra, ma));
  // ×1.15: hai người bản xứ đọc cùng câu thường lệch nhau một chút, vẫn nên được ~85 điểm
  let intonation = clamp100(115 * (0.55 * shape + 0.45 * Math.max(0, 1 - meanDiff / 3)));

  if (me.range < ref.range * 0.55) {
    tips.push('Giọng hơi đều đều. Người bản xứ lên xuống giọng nhiều hơn: nhấn mạnh từ quan trọng bằng cách nâng cao giọng ở đó.');
    intonation = Math.min(intonation, 70);
  } else if (me.range > ref.range * 1.8) tips.push('Giọng lên xuống hơi quá tay. Giữ tự nhiên, chỉ nâng giọng ở từ khóa.');
  const re = ending(ref), ue = ending(me);
  if (re !== ue) {
    if (re === 'down') tips.push('Cuối câu nên xuống giọng ↘ cho dứt khoát (câu khẳng định, câu hỏi Wh-).');
    else if (re === 'up') tips.push('Cuối câu nên lên giọng ↗ (câu hỏi Yes/No, hoặc ý chưa nói hết).');
    else tips.push('Cuối câu mẫu giữ giọng ngang →, chưa lên hay xuống hẳn.');
  }

  const beat = Math.max(0, corr(path.map(([i]) => ref.energy[i]), path.map(([, j]) => me.energy[j])));
  const pace = ref.dur > 0 ? me.dur / ref.dur : 1;
  const paceScore = Math.max(0, 1 - Math.abs(Math.log2(pace)));
  const rhythm = clamp100(100 * (0.6 * beat + 0.4 * paceScore));
  if (pace > 1.4) tips.push('Bạn nói chậm hơn mẫu khá nhiều. Đọc liền theo cụm ý, đừng ngắt từng chữ.');
  else if (pace < 0.7) tips.push('Bạn nói nhanh hơn mẫu. Chậm lại một chút để từng chữ rõ ràng.');
  if (me.pauses > ref.pauses + 1) tips.push('Ngắt nghỉ hơi nhiều. Chỉ dừng ở dấu phẩy, dấu chấm hoặc giữa các cụm ý.');
  return { intonation, rhythm, pace, tips };
}

/* ------------------------------ độ rõ chữ ------------------------------ */

const NUM: Record<string, string> = {
  '0': 'zero', '1': 'one', '2': 'two', '3': 'three', '4': 'four', '5': 'five', '6': 'six', '7': 'seven', '8': 'eight', '9': 'nine', '10': 'ten',
  '11': 'eleven', '12': 'twelve', '15': 'fifteen', '20': 'twenty', '30': 'thirty', '50': 'fifty', '100': 'hundred',
};
const EXPAND: Record<string, string> = {
  "i'm": 'i am', "i'll": 'i will', "i'd": 'i would', "i've": 'i have', "you're": 'you are', "we're": 'we are', "they're": 'they are',
  "it's": 'it is', "that's": 'that is', "there's": 'there is', "let's": 'let us', "don't": 'do not', "doesn't": 'does not',
  "didn't": 'did not', "can't": 'can not', "won't": 'will not', "isn't": 'is not', "aren't": 'are not', "wasn't": 'was not',
  "we'll": 'we will', "you'll": 'you will', "we've": 'we have', "what's": 'what is', "here's": 'here is', cannot: 'can not',
  ok: 'okay', 'o.k.': 'okay',
};

/** Tách chữ để so: chữ thường, bỏ dấu câu, mở rộng dạng rút gọn, số thành chữ */
export function speechWords(s: string): string[] {
  return s
    .toLowerCase()
    .replace(/[‘’]/g, "'")
    .replace(/[\p{Extended_Pictographic}\u{FE0F}\u{200D}]/gu, ' ')
    .replace(/[^a-z0-9'.\s-]/g, ' ')
    .split(/[\s-]+/)
    .map((w) => w.replace(/^'+|'+$/g, '').replace(/\.+$/, ''))
    .filter(Boolean)
    .flatMap((w) => (EXPAND[w] ?? NUM[w] ?? w).split(' '));
}

export interface WordMark {
  /** chữ như hiển thị */
  text: string;
  ok: boolean;
}

/** Tách câu mẫu thành các chữ hiển thị, giữ dấu câu đi kèm */
export const displayWords = (s: string) => s.replace(/[\p{Extended_Pictographic}\u{FE0F}\u{200D}]/gu, '').split(/\s+/).filter(Boolean);

const norm = (w: string) => speechWords(w);

/** Chấm từng chữ của câu mẫu: chữ nào máy nghe ra được (theo thứ tự, LCS) thì rõ */
export function clarity(target: string, heard: string[]): { words: WordMark[]; score: number } {
  const shown = displayWords(target);
  // mỗi chữ hiển thị có thể thành nhiều chữ so sánh (I'm → i am)
  const parts = shown.map(norm);
  const flat = parts.flat();
  let bestOk: boolean[] = flat.map(() => false);
  let bestN = -1;
  for (const alt of heard.length ? heard : ['']) {
    const h = speechWords(alt);
    const L = Array.from({ length: flat.length + 1 }, () => new Array(h.length + 1).fill(0));
    for (let i = flat.length - 1; i >= 0; i--)
      for (let j = h.length - 1; j >= 0; j--)
        L[i][j] = similar(flat[i], h[j]) ? L[i + 1][j + 1] + 1 : Math.max(L[i + 1][j], L[i][j + 1]);
    const ok = flat.map(() => false);
    let i = 0, j = 0;
    while (i < flat.length && j < h.length) {
      if (similar(flat[i], h[j])) {
        ok[i] = true;
        i++;
        j++;
      } else if (L[i + 1][j] >= L[i][j + 1]) i++;
      else j++;
    }
    const n = ok.filter(Boolean).length;
    if (n > bestN) {
      bestN = n;
      bestOk = ok;
    }
  }
  let k = 0;
  const words = shown.map((text, i) => {
    const seg = bestOk.slice(k, k + parts[i].length);
    k += parts[i].length;
    return { text, ok: parts[i].length === 0 || seg.every(Boolean) };
  });
  const scored = words.filter((_, i) => parts[i].length > 0);
  return { words, score: scored.length ? Math.round((100 * scored.filter((w) => w.ok).length) / scored.length) : 0 };
}

/** Coi là cùng chữ nếu giống hệt, hoặc chỉ khác số nhiều / chính tả Anh-Mỹ nhỏ (colour/color) */
function similar(a: string, b: string) {
  if (a === b) return true;
  const strip = (w: string) => w.replace(/our$/, 'or').replace(/ise$/, 'ize').replace(/ise(d|s)$/, 'ize$1');
  return strip(a) === strip(b);
}

/** Mẹo phát âm cho chữ bị máy nghe sai, theo lỗi hay gặp của người Việt (tối đa 3 mẹo, mỗi loại một lần) */
export function pronunciationTips(missed: string[]): string[] {
  const rules: { test: (w: string) => boolean; tip: (w: string) => string }[] = [
    { test: (w) => /th/.test(w), tip: (w) => `"${w}": âm th, đặt đầu lưỡi giữa hai hàm răng rồi thổi hơi ra (không đọc thành "t" hay "d").` },
    { test: (w) => /[^aeiou]ed$/.test(w), tip: (w) => `"${w}": đọc rõ đuôi -ed (/t/, /d/ hoặc /ɪd/), đừng bỏ âm cuối.` },
    { test: (w) => /[^s']s$/.test(w) && w.length > 3, tip: (w) => `"${w}": đọc rõ âm /s/ hoặc /z/ ở cuối, đó là số nhiều hoặc động từ chia.` },
    { test: (w) => /^(spr|str|scr|spl|sp|st|sk|sc|sl|sn|sm|sw|pl|pr|bl|br|cl|cr|dr|fl|fr|gl|gr|tr|tw)/.test(w), tip: (w) => `"${w}": cụm phụ âm đầu đọc liền một hơi, không chèn âm "ơ" vào giữa.` },
    { test: (w) => /(nt|st|sk|ks|pt|kt|ld|nd|ft|lt|mp|nk|ct|xt)s?$/.test(w), tip: (w) => `"${w}": cụm phụ âm cuối, đọc đủ cả hai âm, ví dụ "-${w.slice(-2)}".` },
    { test: (w) => /[tkpdgb]$/.test(w), tip: (w) => `"${w}": đừng nuốt âm cuối /${w.slice(-1)}/, bật nhẹ âm đó ra.` },
    { test: (w) => /^r|[^aeiou]r[aeiou]/.test(w), tip: (w) => `"${w}": âm /r/ cong lưỡi lên, lưỡi không chạm vòm miệng (khác /l/ và "r" rung tiếng Việt).` },
    { test: (w) => /^v|[^aeiou]v/.test(w) || /^w/.test(w), tip: (w) => `"${w}": phân biệt /v/ (răng trên chạm môi dưới) và /w/ (tròn môi, không chạm răng).` },
    { test: (w) => /z|^sh|sh$|ch|j/.test(w), tip: (w) => `"${w}": các âm /z/, /ʃ/ (sh), /tʃ/ (ch), /dʒ/ (j) tiếng Việt không có, phát âm chậm và rõ.` },
  ];
  const used = new Set<number>();
  const tips: string[] = [];
  for (const raw of missed) {
    const w = raw.toLowerCase().replace(/[^a-z']/g, '');
    if (!w) continue;
    const k = rules.findIndex((r, i) => !used.has(i) && r.test(w));
    if (k < 0) continue;
    used.add(k);
    tips.push(rules[k].tip(w));
    if (tips.length >= 3) break;
  }
  return tips;
}
