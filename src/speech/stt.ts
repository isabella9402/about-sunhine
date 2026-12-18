// Nhận diện giọng nói (Web Speech API). Có trên Chrome, Edge, Safari (iPhone iOS 14.5+); Firefox chưa hỗ trợ.
/* eslint-disable @typescript-eslint/no-explicit-any */
const Ctor: any = typeof window !== 'undefined' ? (window as any).SpeechRecognition || (window as any).webkitSpeechRecognition : null;

export const sttAvailable = () => !!Ctor;

export interface ListenHandlers {
  /** chữ nghe được tạm thời (đang nói) */
  onInterim?: (text: string) => void;
  /** kết quả cuối, kèm các phương án nhận diện khác */
  onFinal: (alternatives: string[]) => void;
  onError?: (code: string) => void;
  onEnd?: () => void;
  /** ngôn ngữ nhận diện (mặc định en-US) */
  lang?: string;
}

/** Bắt đầu nghe. Trả về hàm để dừng. */
export function listen(h: ListenHandlers): () => void {
  if (!Ctor) {
    h.onError?.('not-supported');
    return () => {};
  }
  const rec = new Ctor();
  rec.lang = h.lang ?? 'en-US';
  rec.interimResults = true;
  rec.maxAlternatives = 3;
  rec.continuous = false;
  let done = false;
  rec.onresult = (e: any) => {
    const r = e.results[e.results.length - 1];
    if (r.isFinal) {
      done = true;
      const alts: string[] = [];
      for (let i = 0; i < r.length; i++) alts.push(r[i].transcript);
      h.onFinal(alts);
    } else h.onInterim?.(r[0].transcript);
  };
  rec.onerror = (e: any) => h.onError?.(e.error ?? 'error');
  rec.onend = () => {
    if (!done) h.onError?.('no-speech');
    h.onEnd?.();
  };
  rec.start();
  return () => {
    try {
      rec.stop();
    } catch {
      /* đã dừng */
    }
  };
}
