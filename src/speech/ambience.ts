// Tiếng nền văn phòng: xì xào trò chuyện (file thu sẵn từ giọng Kokoro, scripts/gen_ambience.py)
// + gõ phím, click chuột, chuông tin nhắn, máy in, cốc chạm tạo bằng Web Audio (ngẫu nhiên, không lặp nhàm).
// Tự nhỏ lại khi giọng đọc đang nói, và nhỏ hơn trong phòng kín.
import { onSpeakingChange } from './tts';

type Ctx = AudioContext;
const AC: typeof AudioContext | undefined = typeof window !== 'undefined' ? window.AudioContext ?? (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext : undefined;

let ctx: Ctx | null = null;
let master: GainNode | null = null;
let murmurGain: GainNode | null = null;
let fxGain: GainNode | null = null;
let noise: AudioBuffer | null = null;
let murmur: AudioBufferSourceNode | null = null;
let murmurLoading = false;
let running = false;
let wanted = false;
let room = 1;
let ducked = false;
const timers: number[] = [];

/** âm lượng 100% trong Cài đặt; có bộ nén ở cuối nên to mà không vỡ tiếng */
const MASTER = 1.8;
let volume = 0.5;
const DUCK = 0.3;

function ensureCtx() {
  if (!AC) return null;
  if (!ctx) {
    ctx = new AC();
    master = ctx.createGain();
    master.gain.value = 0;
    const comp = ctx.createDynamicsCompressor();
    comp.threshold.value = -14;
    comp.knee.value = 8;
    comp.ratio.value = 4;
    comp.attack.value = 0.005;
    comp.release.value = 0.2;
    master.connect(comp).connect(ctx.destination);
    murmurGain = ctx.createGain();
    // tiếng xì xào trò chuyện nhỏ hơn hẳn tiếng gõ phím (người chơi thấy "quá ồn")
    murmurGain.gain.value = 0.35;
    murmurGain.connect(master);
    fxGain = ctx.createGain();
    fxGain.gain.value = 0.9;
    fxGain.connect(master);
    noise = ctx.createBuffer(1, ctx.sampleRate, ctx.sampleRate);
    const d = noise.getChannelData(0);
    for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
  }
  return ctx;
}

const level = () => (wanted ? MASTER * volume * room * (ducked ? DUCK : 1) : 0);
function applyLevel(t = 0.4) {
  if (!ctx || !master) return;
  master.gain.cancelScheduledValues(ctx.currentTime);
  master.gain.setTargetAtTime(level(), ctx.currentTime, t);
}

/** Một tiếng "tách" ngắn: nhiễu qua bộ lọc dải, tắt rất nhanh */
function click(when: number, freq: number, gain: number, len: number, pan: number) {
  if (!ctx || !noise || !fxGain) return;
  const src = ctx.createBufferSource();
  src.buffer = noise;
  const bp = ctx.createBiquadFilter();
  bp.type = 'bandpass';
  bp.frequency.value = freq;
  bp.Q.value = 2.5;
  const g = ctx.createGain();
  g.gain.setValueAtTime(0, when);
  g.gain.linearRampToValueAtTime(gain, when + 0.002);
  g.gain.exponentialRampToValueAtTime(0.0001, when + len);
  const p = ctx.createStereoPanner();
  p.pan.value = pan;
  src.connect(bp).connect(g).connect(p).connect(fxGain);
  src.start(when, Math.random() * 0.9, len + 0.02);
}

/** Một người gõ phím: vài chục phím liền nhau, thỉnh thoảng phím cách (trầm hơn) */
function typingBurst(pan: number, base: number) {
  if (!ctx) return;
  let t = ctx.currentTime + 0.05;
  const keys = 6 + Math.floor(Math.random() * 30);
  for (let i = 0; i < keys; i++) {
    const space = Math.random() < 0.15;
    click(t, space ? 900 + Math.random() * 300 : base + Math.random() * 1500, space ? 0.22 : 0.1 + Math.random() * 0.08, space ? 0.06 : 0.025, pan);
    t += 0.07 + Math.random() * 0.13 + (Math.random() < 0.08 ? 0.4 : 0);
  }
  return t - ctx.currentTime;
}

function tone(when: number, freq: number, gain: number, len: number, pan: number, type: OscillatorType = 'sine') {
  if (!ctx || !fxGain) return;
  const o = ctx.createOscillator();
  o.type = type;
  o.frequency.value = freq;
  const g = ctx.createGain();
  g.gain.setValueAtTime(0, when);
  g.gain.linearRampToValueAtTime(gain, when + 0.005);
  g.gain.exponentialRampToValueAtTime(0.0001, when + len);
  const p = ctx.createStereoPanner();
  p.pan.value = pan;
  o.connect(g).connect(p).connect(fxGain);
  o.start(when);
  o.stop(when + len + 0.05);
}

const SOUNDS: { every: [number, number]; play: () => void }[] = [
  // chuột
  { every: [1, 4], play: () => { const t = ctx!.currentTime, pan = Math.random() * 1.6 - 0.8; click(t, 4200, 0.08, 0.012, pan); if (Math.random() < 0.4) click(t + 0.12, 4200, 0.07, 0.012, pan); } },
  // chuông tin nhắn Slack ở bàn ai đó
  { every: [10, 28], play: () => { const t = ctx!.currentTime, pan = Math.random() * 1.6 - 0.8; tone(t, 1318, 0.05, 0.5, pan); tone(t + 0.11, 1760, 0.045, 0.7, pan); } },
  // cốc chạm bàn
  { every: [20, 50], play: () => { const t = ctx!.currentTime, pan = Math.random() * 1.6 - 0.8; tone(t, 2600, 0.03, 0.25, pan, 'triangle'); tone(t, 4100, 0.015, 0.18, pan); click(t, 700, 0.12, 0.05, pan); } },
  // điện thoại bàn reo hai hồi
  {
    every: [60, 140],
    play: () => {
      const t = ctx!.currentTime, pan = Math.random() * 1.4 - 0.7;
      for (let r = 0; r < 2; r++) for (let k = 0; k < 10; k++) tone(t + r * 1.6 + k * 0.05, k % 2 ? 1300 : 1100, 0.035, 0.05, pan, 'square');
    },
  },
  // ghế lăn bánh xe
  {
    every: [15, 40],
    play: () => {
      if (!ctx || !noise || !fxGain) return;
      const t = ctx.currentTime;
      const src = ctx.createBufferSource();
      src.buffer = noise;
      const bp = ctx.createBiquadFilter();
      bp.type = 'bandpass';
      bp.frequency.setValueAtTime(260, t);
      bp.frequency.linearRampToValueAtTime(420, t + 0.6);
      bp.Q.value = 1.5;
      const g = ctx.createGain();
      g.gain.setValueAtTime(0, t);
      g.gain.linearRampToValueAtTime(0.12, t + 0.1);
      g.gain.linearRampToValueAtTime(0, t + 0.7);
      const p = ctx.createStereoPanner();
      p.pan.value = Math.random() * 1.6 - 0.8;
      src.connect(bp).connect(g).connect(p).connect(fxGain);
      src.start(t, Math.random() * 0.2, 0.75);
    },
  },
  // máy in chạy vài giây
  {
    every: [50, 110],
    play: () => {
      if (!ctx || !noise || !fxGain) return;
      const t = ctx.currentTime;
      const src = ctx.createBufferSource();
      src.buffer = noise;
      src.loop = true;
      const lp = ctx.createBiquadFilter();
      lp.type = 'lowpass';
      lp.frequency.value = 500;
      const g = ctx.createGain();
      g.gain.setValueAtTime(0, t);
      for (let k = 0; k < 6; k++) g.gain.linearRampToValueAtTime(k % 2 ? 0.05 : 0.12, t + 0.3 + k * 0.5);
      g.gain.linearRampToValueAtTime(0, t + 3.6);
      const p = ctx.createStereoPanner();
      p.pan.value = 0.6;
      src.connect(lp).connect(g).connect(p).connect(fxGain);
      src.start(t);
      src.stop(t + 3.7);
    },
  },
];

const rand = ([a, b]: [number, number]) => (a + Math.random() * (b - a)) * 1000;
function loop(fn: () => number | void, every: [number, number]) {
  const tick = () => {
    if (!running) return;
    const busy = fn();
    timers.push(window.setTimeout(tick, (typeof busy === 'number' ? busy * 1000 : 0) + rand(every)));
  };
  timers.push(window.setTimeout(tick, rand([0.5, every[1]])));
}

let murmurData: AudioBuffer | undefined;

async function startMurmur() {
  if (!ctx || !murmurGain || murmur || murmurLoading) return;
  murmurLoading = true;
  try {
    // giải mã một lần, tắt/bật lại tiếng nền không phải tải và giải mã lại file 640 KB
    if (!murmurData) {
      const bytes = await fetch(`${import.meta.env.BASE_URL}audio/ambience/office-murmur.mp3`).then((r) => r.arrayBuffer());
      murmurData = await ctx.decodeAudioData(bytes);
    }
    const data = murmurData;
    if (!running || murmur) return;
    murmur = ctx.createBufferSource();
    murmur.buffer = data;
    murmur.loop = true;
    murmur.connect(murmurGain);
    murmur.start(0, Math.random() * data.duration);
  } catch {
    /* không tải được thì chỉ còn tiếng gõ phím */
  } finally {
    murmurLoading = false;
  }
}

function startAll() {
  if (running || !ensureCtx()) return;
  running = true;
  void startMurmur();
  // 6 người gõ phím ở các bàn khác nhau
  for (const [pan, base] of [[-0.7, 2400], [-0.3, 2900], [0.1, 3000], [0.4, 2600], [0.7, 2700], [0, 3300]] as const) loop(() => typingBurst(pan, base), [1, 6]);
  for (const s of SOUNDS) loop(s.play, s.every);
  applyLevel(1.2);
}

function stopAll() {
  running = false;
  timers.splice(0).forEach((t) => clearTimeout(t));
  try {
    murmur?.stop();
  } catch {
    /* đã dừng */
  }
  murmur = null;
}

/** Bật / tắt tiếng nền (gọi khi vào màn chơi, đổi cài đặt) */
export function setAmbience(on: boolean) {
  wanted = on;
  if (!AC) return;
  if (on) {
    ensureCtx();
    if (ctx!.state === 'running') startAll();
    applyLevel(1.2);
  } else {
    applyLevel(0.3);
    window.setTimeout(() => !wanted && stopAll(), 800);
  }
}

/** Độ ồn theo phòng: 1 = khu làm việc chung, nhỏ hơn trong phòng kín */
/** Âm lượng tiếng nền, 0..1 (thanh trượt trong Cài đặt) */
export function setAmbienceVolume(v: number) {
  const nv = Math.min(1, Math.max(0, Number.isFinite(v) ? v : 0.5));
  if (nv === volume) return;
  volume = nv;
  applyLevel(0.15);
}

export function setAmbienceRoom(level: number) {
  if (level === room) return;
  room = level;
  applyLevel(0.8);
}

if (typeof window !== 'undefined' && AC) {
  // trình duyệt chỉ cho phát tiếng sau một lần chạm / bấm phím
  const unlock = () => {
    const c = ensureCtx();
    if (!c) return;
    void c.resume().then(() => wanted && startAll());
  };
  window.addEventListener('pointerdown', unlock, { passive: true });
  window.addEventListener('keydown', unlock);
  document.addEventListener('visibilitychange', () => {
    if (!ctx) return;
    if (document.hidden) void ctx.suspend();
    else if (wanted) void ctx.resume();
  });
  onSpeakingChange((on) => {
    ducked = on;
    applyLevel(on ? 0.08 : 0.6);
  });
}

/** Tiếng "ting" báo tin nhắn mới (phát cả khi tắt tiếng nền) */
export function notifyPing() {
  const c = ensureCtx();
  if (!c || c.state !== 'running') return;
  const t = c.currentTime;
  for (const [f, d, at] of [[880, 0.18, 0], [1320, 0.32, 0.09]] as const) {
    const o = c.createOscillator();
    o.type = 'sine';
    o.frequency.value = f;
    const g = c.createGain();
    g.gain.setValueAtTime(0, t + at);
    g.gain.linearRampToValueAtTime(0.0001 + 0.28 * volume, t + at + 0.01); // theo thanh âm lượng tiếng nền (50% = như cũ)
    g.gain.exponentialRampToValueAtTime(0.0001, t + at + d);
    o.connect(g).connect(c.destination);
    o.start(t + at);
    o.stop(t + at + d + 0.05);
  }
}
