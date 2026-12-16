// Ghi âm micro thành mẫu PCM (để phân tích cao độ và phát lại), tự dừng khi người nói im lặng.
import { muteAmbience } from './ambience';

const AC: typeof AudioContext | undefined =
  typeof window !== 'undefined' ? window.AudioContext ?? (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext : undefined;

let ctx: AudioContext | null = null;
export const recorderAvailable = () => !!AC && typeof navigator !== 'undefined' && !!navigator.mediaDevices?.getUserMedia;

/** AudioContext riêng cho luyện nói (tạo trong lần chạm của người chơi) */
export function practiceCtx() {
  if (!AC) return null;
  ctx ??= new AC();
  if (ctx.state === 'suspended') void ctx.resume();
  return ctx;
}

export interface Recording {
  samples: Float32Array;
  sampleRate: number;
}

export interface RecordHandlers {
  /** mức âm lượng 0..1 để vẽ thanh đo */
  onLevel?: (v: number) => void;
  /** tối đa bao nhiêu giây */
  maxSeconds: number;
}

/** Bắt đầu ghi. Trả về { stop, done }: done xong khi đã dừng (tự dừng sau ~1,3 s im lặng, hoặc gọi stop()). */
export async function record(h: RecordHandlers): Promise<{ stop: () => void; done: Promise<Recording> }> {
  const c = practiceCtx();
  if (!c || !recorderAvailable()) throw new Error('not-supported');
  const stream = await navigator.mediaDevices.getUserMedia({ audio: { echoCancellation: true, noiseSuppression: true, autoGainControl: true } });
  muteAmbience(true);
  const src = c.createMediaStreamSource(stream);
  // ScriptProcessor đã cũ nhưng chạy được trên mọi trình duyệt (kể cả Safari iPhone) và đủ cho việc ghi ngắn
  const proc = c.createScriptProcessor(4096, 1, 1);
  const sink = c.createGain();
  sink.gain.value = 0;
  const chunks: Float32Array[] = [];
  let total = 0;
  let heard = false;
  let quietFor = 0;
  let stopped = false;
  let resolve!: (r: Recording) => void;
  const done = new Promise<Recording>((r) => (resolve = r));
  const maxSamples = h.maxSeconds * c.sampleRate;
  const stop = () => {
    if (stopped) return;
    stopped = true;
    proc.disconnect();
    src.disconnect();
    sink.disconnect();
    stream.getTracks().forEach((t) => t.stop());
    muteAmbience(false);
    const out = new Float32Array(total);
    let o = 0;
    for (const ch of chunks) {
      out.set(ch, o);
      o += ch.length;
    }
    resolve({ samples: out, sampleRate: c.sampleRate });
  };
  proc.onaudioprocess = (e) => {
    if (stopped) return;
    const d = e.inputBuffer.getChannelData(0);
    chunks.push(new Float32Array(d));
    total += d.length;
    let s = 0;
    for (let i = 0; i < d.length; i++) s += d[i] * d[i];
    const rms = Math.sqrt(s / d.length);
    h.onLevel?.(Math.min(1, rms * 8));
    if (rms > 0.02) {
      heard = true;
      quietFor = 0;
    } else if (heard) quietFor += d.length / c.sampleRate;
    if ((heard && quietFor > 1.3) || total > maxSamples) stop();
  };
  src.connect(proc).connect(sink).connect(c.destination);
  return { stop, done };
}

let playing: AudioBufferSourceNode | null = null;

/** Phát lại bản ghi của người chơi */
export function playRecording(r: Recording, then?: () => void) {
  const c = practiceCtx();
  if (!c || !r.samples.length) return;
  stopRecordingPlayback();
  const buf = c.createBuffer(1, r.samples.length, r.sampleRate);
  buf.getChannelData(0).set(r.samples);
  const s = c.createBufferSource();
  s.buffer = buf;
  s.connect(c.destination);
  s.onended = () => {
    if (playing === s) playing = null;
    then?.();
  };
  playing = s;
  s.start();
}

export function stopRecordingPlayback() {
  if (!playing) return;
  const p = playing;
  playing = null;
  p.onended = null;
  try {
    p.stop();
  } catch {
    /* đã dừng */
  }
}

/** Tải và giải mã file giọng mẫu thành PCM để vẽ đường ngữ điệu mẫu */
export async function loadClip(url: string): Promise<Recording> {
  const c = practiceCtx();
  if (!c) throw new Error('not-supported');
  const bytes = await fetch(url).then((r) => {
    if (!r.ok) throw new Error('missing');
    return r.arrayBuffer();
  });
  const buf = await new Promise<AudioBuffer>((res, rej) => c.decodeAudioData(bytes, res, rej));
  return { samples: buf.getChannelData(0), sampleRate: buf.sampleRate };
}
