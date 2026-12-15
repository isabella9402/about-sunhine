// @vitest-environment jsdom
import { afterEach, describe, expect, it, vi } from 'vitest';
import fc from 'fast-check';
import manifest from '../src/content/audio-manifest.json';

/** FNV-1a 32-bit cài đặt độc lập bằng BigInt (không dùng Math.imul) */
function fnvRef(s: string) {
  let h = 0x811c9dc5n;
  for (const b of new TextEncoder().encode(s)) h = ((h ^ BigInt(b)) * 0x01000193n) & 0xffffffffn;
  return h.toString(16).padStart(8, '0');
}

describe('audio file names (TS must match scripts/gen_audio.py)', async () => {
  const { audioKey } = await import('../src/speech/tts');
  // Giá trị sinh từ chính hàm key() trong scripts/gen_audio.py
  const PY: [string, string, string][] = [
    ['', '', 'f90c4a3b'],
    ['narrator@2', 'mentor', 'f0593ee3'],
    ['rm@2', 'Hey, you must be the new intern!', '502567bf'],
    ['player@2', 'Không sao — “quotes” 😀 naïve', '0ea71e53'],
    ['x', 'a'.repeat(1000), 'c3398be9'],
  ];
  it('matches the Python generator on reference vectors (incl. Vietnamese, emoji)', () => {
    for (const [v, t, k] of PY) expect(audioKey(v, t)).toBe(k);
  });
  it('equals true FNV-1a mod 2^32 for any unicode text', () => {
    fc.assert(fc.property(fc.string({ unit: 'binary', maxLength: 60 }), fc.string({ maxLength: 12 }), (t, v) => audioKey(v, t) === fnvRef(`${v}|${t}`)), { numRuns: 3000 });
  });
});

// Lỗi đã sửa: iPhone chặn tiếng nếu lần phát đầu không nằm trong một lần chạm; khi mở khóa,
// lệnh pause() của âm thanh mở khóa không được dừng nhầm câu thoại thật phát ngay sau đó.
describe('iOS audio unlock', () => {
  afterEach(() => {
    vi.unstubAllGlobals();
    vi.resetModules();
  });

  it('the unlock clip never pauses a real line that started in the same tap, whatever the timing', async () => {
    await fc.assert(
      fc.asyncProperty(fc.integer({ min: 0, max: 3 }), async (speakAfterTicks) => {
        vi.resetModules();
        const created: FakeAudio[] = [];
        class FakeAudio {
          src = '';
          paused = true;
          playbackRate = 1;
          preservesPitch = true;
          private pending: (() => void)[] = [];
          constructor() {
            created.push(this);
          }
          play() {
            this.paused = false;
            return new Promise<void>((r) => this.pending.push(r));
          }
          pause() {
            this.paused = true;
          }
          /** mọi lần play() trước đó đều hoàn tất (theo thứ tự) */
          finish() {
            this.pending.splice(0).forEach((r) => r());
          }
        }
        vi.stubGlobal('Audio', FakeAudio);
        const tts = await import('../src/speech/tts');
        window.dispatchEvent(new Event('pointerup'));
        const text = 'mentor';
        const key = tts.audioKey(tts.NARRATOR_VOICE, text);
        expect((manifest as string[]).includes(key)).toBe(true);
        for (let i = 0; i < speakAfterTicks; i++) await Promise.resolve();
        tts.speak(text);
        // phần tử đang phát câu thoại (có thể chính là phần tử đã dùng để mở khóa)
        const a = created.find((c) => c.src.includes(`${key}.mp3`));
        expect(a).toBeDefined();
        created.forEach((c) => c.finish()); // promise phát âm thanh mở khóa xong muộn
        for (let i = 0; i < 5; i++) await Promise.resolve();
        return a!.paused === false;
      }),
      { numRuns: 8 },
    );
  });
});
