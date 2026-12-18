// Giọng đọc tiếng Anh.
// 1) Ưu tiên file MP3 thu sẵn bằng Kokoro TTS (giọng tự nhiên, mỗi nhân vật một giọng), tạo bởi scripts/gen_audio.py.
// 2) Nếu câu chưa có file (ví dụ nội dung mới), dùng giọng có sẵn của trình duyệt, chọn giọng chất lượng cao nhất.
import manifest from '../content/audio-manifest.json';
import voices from '../content/voices.json';
import koManifest from '../content/audio-ko-manifest.json';

const available = new Set<string>(manifest as string[]);
/** Giọng tiếng Hàn thu sẵn (Supertonic 2, scripts/gen_audio_ko.py): public/audio/ko/<key>.mp3, key = audioKey('ko', câu) */
const availableKo = new Set<string>(koManifest as string[]);

export const PLAYER_VOICE = voices.player;
export const NARRATOR_VOICE = voices.narrator;
export const voiceForNpc = (npcId: string) => (voices.npc as Record<string, string>)[npcId] ?? NARRATOR_VOICE;
/** Giọng đọc email: giọng của người gửi nếu là nhân vật (khớp tên trước "(" hoặc "<"), bot thì giọng dẫn truyện.
 *  Giống email_voice() trong scripts/gen_audio.py */
export function voiceForSender(from: string, npcs: readonly { id: string; name: string }[]) {
  const name = from.split(/[(<]/)[0].trim().toLowerCase();
  const n = npcs.find((x) => x.name.toLowerCase() === name);
  return n ? voiceForNpc(n.id) : NARRATOR_VOICE;
}

/** FNV-1a 32-bit của "voice|text", giống hàm key() trong scripts/gen_audio.py */
export function audioKey(voice: string, text: string) {
  let h = 0x811c9dc5;
  for (const b of new TextEncoder().encode(`${voice}|${text}`)) {
    h ^= b;
    h = Math.imul(h, 0x01000193) >>> 0;
  }
  return h.toString(16).padStart(8, '0');
}

/** Đường dẫn file giọng thu sẵn của câu, hoặc null nếu chưa có */
export const clipUrl = (voice: string, text: string) => {
  const k = audioKey(voice, text);
  return available.has(k) ? `./audio/${k}.mp3` : null;
};
/** clip tiếng Hàn thu sẵn (null nếu chưa có) */
export const clipUrlKo = (text: string) => {
  const k = audioKey('ko', text);
  return availableKo.has(k) ? `./audio/ko/${k}.mp3` : null;
};

let audio: HTMLAudioElement | null = null;
const synth = typeof window !== 'undefined' ? window.speechSynthesis : undefined;
let sysVoices: SpeechSynthesisVoice[] = [];
if (synth) {
  const load = () => (sysVoices = synth.getVoices());
  load();
  synth.addEventListener?.('voiceschanged', load);
}

// iPhone/Safari chỉ cho phát âm thanh nếu lần phát đầu tiên nằm trong một lần chạm.
// Mở khóa ở lần chạm đầu tiên để câu thoại NPC (phát sau khi nhân vật đi tới) vẫn có tiếng.
const SILENT = 'data:audio/mp3;base64,SUQzBAAAAAAAI1RTU0UAAAAPAAADTGF2ZjU4LjI5LjEwMAAAAAAAAAAAAAAA//tQxAADB8AhSmxhIIEVCSiJrDCQBTcu3UrAIwUdkRgQbFAZC1CQEwTJ9mjRvBA4UOLD8nKVOWfh+UlK3z/177OXrfOdKl7pyn3Xf//WreyTRUoAWgBgkOAGbZHBgG1OF6zM82DWbZaUmMBptgQhGjsyYqc9ae9XFz280948NMBWInljyzsNRFLPWdnZGWrddDsjK1unuSrVN9jJsK8KuQtQCtMBjCEtImISdNKJOopIpBFpNSMbIHCSRpRR5iakjTiyzLhchUUBwCgyKiweBv/7UsQbg8isVNoMPMjAAAA0gAAABEVFGmgqK////9bP/6XCykxBTUUzLjEwMKqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqq';
let unlocked = false;
function unlock() {
  if (unlocked) return;
  unlocked = true;
  try {
    audio ??= new Audio();
    audio.src = SILENT;
    const a = audio;
    a.play().then(() => { if (a.src === SILENT) a.pause(); }).catch(() => {});
    if (synth) synth.speak(new SpeechSynthesisUtterance(''));
  } catch {
    /* bỏ qua */
  }
}
if (typeof window !== 'undefined') {
  for (const ev of ['touchend', 'pointerup', 'keydown']) window.addEventListener(ev, unlock, { once: true, capture: true });
}

export const ttsAvailable = () => typeof Audio !== 'undefined' || !!synth;

// Xếp hạng giọng hệ thống: giọng neural/online nghe tự nhiên hơn nhiều giọng mặc định.
const QUALITY = [/natural/i, /neural/i, /online/i, /premium/i, /enhanced/i, /google/i, /samantha|ava|allison|daniel|karen|moira/i];
function pickSystemVoice(lang: string) {
  const en = sysVoices.filter((v) => v.lang.replace('_', '-').startsWith('en'));
  const score = (v: SpeechSynthesisVoice) =>
    (v.lang.replace('_', '-') === lang ? 10 : 0) +
    QUALITY.reduce((s, re, i) => (re.test(v.name) ? s + (QUALITY.length - i) * 3 : s), 0) +
    (v.localService ? 0 : 1);
  return en.sort((a, b) => score(b) - score(a))[0];
}

export interface SpeakOpts {
  /** Mã giọng Kokoro, ví dụ am_michael (xem src/content/voices.json) */
  voice?: string;
  slow?: boolean;
  /** Đọc xong trọn câu (không bị dừng giữa chừng) thì gọi tiếp, ví dụ để NPC phản ứng sau câu của người chơi */
  then?: () => void;
}

/** Việc chờ làm khi câu đang đọc kết thúc tự nhiên */
let afterEnd: (() => void) | null = null;
let speakSeq = 0;
const ended = () => {
  const f = afterEnd;
  afterEnd = null;
  f?.();
};

/** Bỏ emoji (trình duyệt sẽ đọc thành "waving hand"...) và xuống dòng không có dấu câu thì coi như hết câu */
export const forSpeech = (text: string) =>
  text
    .replace(/\s*[\p{Extended_Pictographic}\u{FE0F}\u{200D}\u{20E3}]+/gu, ', ')
    .replace(/^[\s,]+|[\s,]+$/g, '')
    .replace(/,\s*(?=[.,!?:;])/g, '')
    .replace(/([.!?:;])\s*,/g, '$1')
    .replace(/([^.,!?:;\s])[ \t]*\n\s*/g, '$1. ')
    .replace(/\s+/g, ' ')
    .trim();

/** Báo khi giọng đọc bắt đầu / dừng (để tiếng nền văn phòng nhỏ lại cho dễ nghe) */
const speakingListeners = new Set<(on: boolean) => void>();
export const onSpeakingChange = (cb: (on: boolean) => void) => {
  speakingListeners.add(cb);
  return () => speakingListeners.delete(cb);
};
const setSpeaking = (on: boolean) => speakingListeners.forEach((cb) => cb(on));
let audioHooked = false;
const hookAudio = (a: HTMLAudioElement) => {
  if (audioHooked || typeof a.addEventListener !== 'function') return;
  audioHooked = true;
  a.addEventListener('playing', () => a.src !== SILENT && setSpeaking(true));
  for (const ev of ['ended', 'pause', 'error']) a.addEventListener(ev, () => setSpeaking(false));
  a.addEventListener('ended', () => a.src !== SILENT && ended());
};

export function speak(text: string, opts: SpeakOpts = {}) {
  stopSpeaking();
  afterEnd = opts.then ?? null;
  speakSeq++;
  const voice = opts.voice ?? NARRATOR_VOICE;
  const k = audioKey(voice, text);
  if (available.has(k) && typeof Audio !== 'undefined') {
    audio ??= new Audio();
    hookAudio(audio);
    audio.src = `./audio/${k}.mp3`;
    audio.playbackRate = opts.slow ? 0.8 : 1;
    audio.preservesPitch = true;
    const mine = speakSeq;
    // play() bị huỷ (dừng / sang câu khác) thì thôi, chỉ đọc bằng giọng máy khi file thật sự lỗi
    audio.play().catch((e) => {
      if (e?.name !== 'AbortError' && mine === speakSeq) speakSystem(text, voice, opts.slow);
    });
    return;
  }
  speakSystem(text, voice, opts.slow);
}

function speakSystem(text: string, voice: string, slow?: boolean) {
  if (!synth) return;
  synth.cancel();
  const lang = voice.startsWith('b') ? 'en-GB' : 'en-US';
  const u = new SpeechSynthesisUtterance(forSpeech(text));
  u.lang = lang;
  const v = pickSystemVoice(lang);
  if (v) u.voice = v;
  u.rate = slow ? 0.8 : 1;
  u.onstart = () => setSpeaking(true);
  u.onerror = () => setSpeaking(false);
  const mine = speakSeq;
  u.onend = () => {
    setSpeaking(false);
    // synth.cancel() của câu sau có thể bắn onend của câu trước: chỉ chạy "then" của đúng câu này
    if (mine === speakSeq) ended();
  };
  synth.speak(u);
}

export function stopSpeaking() {
  afterEnd = null;
  // câu đang chờ tải bị bỏ: không cho nó "đọc bù" bằng giọng máy sau này
  speakSeq++;
  if (audio) audio.pause();
  synth?.cancel();
}

/** Đọc câu tiếng Hàn (lớp MC song ngữ): file thu sẵn nếu có, không thì giọng tiếng Hàn của máy (iPhone có sẵn) */
export function speakKo(text: string, opts: { then?: () => void } = {}) {
  stopSpeaking();
  afterEnd = opts.then ?? null;
  speakSeq++;
  const k = audioKey('ko', text);
  if (availableKo.has(k) && typeof Audio !== 'undefined') {
    audio ??= new Audio();
    hookAudio(audio);
    audio.src = `./audio/ko/${k}.mp3`;
    audio.playbackRate = 1;
    const mine = speakSeq;
    audio.play().catch((e) => {
      if (e?.name !== 'AbortError' && mine === speakSeq) speakKoSystem(text);
    });
    return;
  }
  speakKoSystem(text);
}

function speakKoSystem(text: string) {
  if (!synth) return;
  synth.cancel();
  const u = new SpeechSynthesisUtterance(forSpeech(text));
  u.lang = 'ko-KR';
  const ko = sysVoices.filter((v) => v.lang.replace('_', '-').startsWith('ko'));
  const pick = ko.find((v) => /premium|enhanced|neural|natural|online/i.test(v.name)) ?? ko.find((v) => /yuna|sora|google/i.test(v.name)) ?? ko[0];
  if (pick) u.voice = pick;
  u.onstart = () => setSpeaking(true);
  u.onerror = () => setSpeaking(false);
  const mine = speakSeq;
  u.onend = () => {
    setSpeaking(false);
    if (mine === speakSeq) ended();
  };
  synth.speak(u);
}
