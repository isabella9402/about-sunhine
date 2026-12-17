// Tiếng nền kiểu ASMR "ngồi làm việc chung": tiếng phòng êm (máy lạnh), xì xào rất xa và mờ
// (file thu sẵn từ giọng Kokoro, lọc trầm để không nghe rõ chữ), vài người gõ phím êm,
// thỉnh thoảng cốc chạm, ghế lăn, chuông tin nhắn nhỏ. Tạo bằng Web Audio, ngẫu nhiên, không lặp nhàm.
// Tự nhỏ lại khi giọng đọc đang nói, và nhỏ hơn trong phòng kín.
import { onSpeakingChange } from './tts';

type Ctx = AudioContext;
const AC: typeof AudioContext | undefined = typeof window !== 'undefined' ? window.AudioContext ?? (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext : undefined;

let ctx: Ctx | null = null;
let master: GainNode | null = null;
let murmurGain: GainNode | null = null;
let fxGain: GainNode | null = null;
let noise: AudioBuffer | null = null;
let roomTone: AudioBufferSourceNode | null = null;
let murmur: AudioBufferSourceNode | null = null;
let murmurLoading = false;
let running = false;
let wanted = false;
let room = 1;
let ducked = false;
let muted = false;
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
    // xì xào thật nhỏ, như từ phòng bên vọng sang (người chơi thấy "chồng quá nhiều tiếng")
    murmurGain.gain.value = 0.16;
    murmurGain.connect(master);
    fxGain = ctx.createGain();
    fxGain.gain.value = 0.7;
    // cắt bớt âm cao: tiếng phím, chuột nghe êm, "thocky" thay vì lách cách
    const soft = ctx.createBiquadFilter();
    soft.type = 'lowpass';
    soft.frequency.value = 3200;
    soft.Q.value = 0.5;
    fxGain.connect(soft).connect(master);
    noise = ctx.createBuffer(1, ctx.sampleRate, ctx.sampleRate);
    const d = noise.getChannelData(0);
    for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
  }
  return ctx;
}

const level = () => (wanted && !muted ? MASTER * volume * room * (ducked ? DUCK : 1) : 0);

/** Tắt tiếng nền tạm thời (khi ghi âm luyện nói, để micro không thu tiếng văn phòng) */
export function muteAmbience(on: boolean) {
  if (muted === on) return;
  muted = on;
  applyLevel(on ? 0.05 : 0.8);
}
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
  const keys = 8 + Math.floor(Math.random() * 24);
  for (let i = 0; i < keys; i++) {
    const space = Math.random() < 0.15;
    click(t, space ? 520 + Math.random() * 160 : base + Math.random() * 700, space ? 0.09 : 0.05 + Math.random() * 0.03, space ? 0.07 : 0.035, pan);
    t += 0.11 + Math.random() * 0.16 + (Math.random() < 0.1 ? 0.5 : 0);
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
  { every: [4, 12], play: () => { const t = ctx!.currentTime, pan = Math.random() * 1.6 - 0.8; click(t, 2400, 0.04, 0.012, pan); if (Math.random() < 0.3) click(t + 0.14, 2400, 0.035, 0.012, pan); } },
  // chuông tin nhắn Slack rất nhỏ ở bàn ai đó
  { every: [45, 100], play: () => { const t = ctx!.currentTime, pan = Math.random() * 1.6 - 0.8; tone(t, 1046, 0.022, 0.6, pan); tone(t + 0.13, 1318, 0.018, 0.9, pan); } },
  // cốc chạm bàn
  { every: [35, 80], play: () => { const t = ctx!.currentTime, pan = Math.random() * 1.6 - 0.8; tone(t, 2100, 0.015, 0.3, pan, 'triangle'); click(t, 600, 0.06, 0.06, pan); } },
  // ghế lăn bánh xe
  {
    every: [50, 110],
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
      g.gain.linearRampToValueAtTime(0.05, t + 0.15);
      g.gain.linearRampToValueAtTime(0, t + 0.7);
      const p = ctx.createStereoPanner();
      p.pan.value = Math.random() * 1.6 - 0.8;
      src.connect(bp).connect(g).connect(p).connect(fxGain);
      src.start(t, Math.random() * 0.2, 0.75);
    },
  },
  // máy in ở xa thỉnh thoảng chạy vài giây
  {
    every: [150, 300],
    play: () => {
      if (!ctx || !noise || !fxGain) return;
      const t = ctx.currentTime;
      const src = ctx.createBufferSource();
      src.buffer = noise;
      src.loop = true;
      const lp = ctx.createBiquadFilter();
      lp.type = 'lowpass';
      lp.frequency.value = 380;
      const g = ctx.createGain();
      g.gain.setValueAtTime(0, t);
      for (let k = 0; k < 6; k++) g.gain.linearRampToValueAtTime(k % 2 ? 0.02 : 0.045, t + 0.3 + k * 0.5);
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
  let id = 0;
  const tick = () => {
    if (!running) return;
    // tab ẩn / AudioContext đang ngủ: đừng xếp hàng âm thanh (mở lại sẽ phát dồn một lúc)
    const busy = ctx && ctx.state === 'running' && !document.hidden ? fn() : undefined;
    const i = timers.indexOf(id);
    if (i >= 0) timers.splice(i, 1);
    id = window.setTimeout(tick, (typeof busy === 'number' ? busy * 1000 : 0) + rand(every));
    timers.push(id);
  };
  id = window.setTimeout(tick, rand([0.5, every[1]]));
  timers.push(id);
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
    // lọc trầm như nghe qua vách: còn nhịp trò chuyện ấm áp, không còn rõ chữ chồng lên nhau
    const far = ctx.createBiquadFilter();
    far.type = 'lowpass';
    far.frequency.value = 520;
    far.Q.value = 0.4;
    murmur.connect(far).connect(murmurGain);
    murmur.start(0, Math.random() * data.duration);
  } catch {
    /* không tải được thì chỉ còn tiếng gõ phím */
  } finally {
    murmurLoading = false;
  }
}

/** Tiếng phòng êm như máy lạnh: nhiễu nâu lọc trầm, lặp liên tục */
function startRoomTone() {
  if (!ctx || !master || roomTone) return;
  const len = ctx.sampleRate * 4;
  const buf = ctx.createBuffer(1, len, ctx.sampleRate);
  const d = buf.getChannelData(0);
  let last = 0;
  for (let i = 0; i < len; i++) {
    last = (last + 0.02 * (Math.random() * 2 - 1)) / 1.02;
    d[i] = last * 3.5;
  }
  // nối đầu cuối mềm để vòng lặp không có tiếng "tách"
  for (let i = 0; i < 2000; i++) d[len - 1 - i] = d[len - 1 - i] * (i / 2000) + d[i] * (1 - i / 2000);
  roomTone = ctx.createBufferSource();
  roomTone.buffer = buf;
  roomTone.loop = true;
  const lp = ctx.createBiquadFilter();
  lp.type = 'lowpass';
  lp.frequency.value = 420;
  const g = ctx.createGain();
  g.gain.value = 0.12;
  roomTone.connect(lp).connect(g).connect(master);
  roomTone.start();
}

function startAll() {
  if (running || !ensureCtx()) return;
  running = true;
  startRoomTone();
  void startMurmur();
  // 3 người gõ phím ở các bàn khác nhau, nhịp thong thả
  for (const [pan, base] of [[-0.6, 1500], [0.2, 1800], [0.65, 1650]] as const) loop(() => typingBurst(pan, base), [4, 14]);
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
  try {
    roomTone?.stop();
  } catch {
    /* đã dừng */
  }
  roomTone = null;
}

/** Bật / tắt tiếng nền (gọi khi vào màn chơi, đổi cài đặt) */
export function setAmbience(on: boolean) {
  wanted = on;
  if (!AC) return;
  if (on) {
    ensureCtx();
    if (ctx!.state === 'running') startAll();
    else void ctx!.resume().then(() => wanted && startAll()).catch(() => {});
    applyLevel(1.2);
  } else {
    applyLevel(0.3);
    // tắt hẳn bộ xử lý âm thanh khi không dùng, để máy không phải chạy ngầm (đỡ hao pin)
    window.setTimeout(() => {
      if (wanted) return;
      stopAll();
      void ctx?.suspend();
    }, 800);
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
    if (wanted) void c.resume().then(() => wanted && startAll());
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
