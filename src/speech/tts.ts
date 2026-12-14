// Đọc tiếng Anh bằng Web Speech API có sẵn trong trình duyệt (miễn phí, chạy offline trên nhiều máy).
// Mỗi NPC có một giọng (accent) riêng; nếu máy không có giọng đó thì dùng giọng tiếng Anh bất kỳ.

let voices: SpeechSynthesisVoice[] = [];
const synth = typeof window !== 'undefined' ? window.speechSynthesis : undefined;

function loadVoices() {
  if (!synth) return;
  voices = synth.getVoices();
}
if (synth) {
  loadVoices();
  synth.addEventListener?.('voiceschanged', loadVoices);
}

export const ttsAvailable = () => !!synth;

function pickVoice(lang: string) {
  return (
    voices.find((v) => v.lang === lang) ??
    voices.find((v) => v.lang.replace('_', '-').startsWith(lang)) ??
    voices.find((v) => v.lang.startsWith('en-US')) ??
    voices.find((v) => v.lang.startsWith('en'))
  );
}

export function speak(text: string, opts: { lang?: string; slow?: boolean } = {}) {
  if (!synth) return;
  synth.cancel();
  const u = new SpeechSynthesisUtterance(text);
  const lang = opts.lang ?? 'en-US';
  u.lang = lang;
  const v = pickVoice(lang);
  if (v) u.voice = v;
  u.rate = opts.slow ? 0.75 : 0.95;
  synth.speak(u);
}

export function stopSpeaking() {
  synth?.cancel();
}
