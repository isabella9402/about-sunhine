import { describe, expect, it } from 'vitest';
import { analyze, clarity, compareProsody, contour, ending, pronunciationTips, speechWords } from '../src/speech/prosody';
import { practiceLines } from '../src/ui/Speaking';

const SR = 24000;
/** "Giọng" tổng hợp: chuỗi hài âm, cao độ đi theo hàm f(t), âm lượng nhấp nhô theo âm tiết, có im lặng đầu/cuối */
function voice(f: (t: number) => number, dur = 1.6, syll = 4, pad = 0.3) {
  const n = Math.round((dur + 2 * pad) * SR);
  const x = new Float32Array(n);
  let ph = 0;
  for (let i = 0; i < n; i++) {
    const t = i / SR - pad;
    if (t < 0 || t > dur) continue;
    const u = t / dur;
    ph += (2 * Math.PI * f(u)) / SR;
    const env = 0.35 + 0.65 * Math.abs(Math.sin(Math.PI * syll * u));
    let s = 0;
    for (let k = 1; k <= 6; k++) s += Math.sin(k * ph) / k;
    x[i] = 0.3 * env * s;
  }
  return contour(analyze(x, SR));
}

describe('pitch tracking', () => {
  it('finds the pitch of a steady 200 Hz voice within 2%', () => {
    const n = SR;
    const x = new Float32Array(n);
    for (let i = 0; i < n; i++) for (let k = 1; k <= 5; k++) x[i] += Math.sin((2 * Math.PI * 200 * k * i) / SR) / k;
    const tr = analyze(x, SR);
    const v = tr.f0.filter((f) => !Number.isNaN(f)).sort((a, b) => a - b);
    expect(v.length).toBeGreaterThan(50);
    expect(Math.abs(v[Math.floor(v.length / 2)] - 200)).toBeLessThan(4);
  });

  it('silence has no pitch and no speech', () => {
    const c = contour(analyze(new Float32Array(SR), SR));
    expect(c.dur).toBe(0);
  });
});

describe('prosody comparison', () => {
  const rise = (base: number) => (u: number) => base * 2 ** ((u * 6) / 12);
  const fall = (base: number) => (u: number) => base * 2 ** ((6 - u * 8) / 12);
  // câu khẳng định: lên ở giữa, xuống ở cuối
  const statement = (base: number) => (u: number) => base * 2 ** ((4 * Math.sin(Math.PI * u * 1.2)) / 12);

  it('same melody from a female and a male voice scores high (pitch is normalized per speaker)', () => {
    const r = compareProsody(voice(statement(220)), voice(statement(120)));
    expect(r.intonation).toBeGreaterThanOrEqual(80);
    expect(r.rhythm).toBeGreaterThanOrEqual(70);
  });

  it('a rising ending where the model falls scores low and says to fall at the end', () => {
    const ref = voice(fall(200));
    const me = voice(rise(200));
    expect(ending(ref)).toBe('down');
    expect(ending(me)).toBe('up');
    const r = compareProsody(ref, me);
    expect(r.intonation).toBeLessThan(50);
    expect(r.tips.join(' ')).toMatch(/xuống giọng/);
  });

  it('a flat monotone reading is flagged and capped', () => {
    const r = compareProsody(voice(statement(200)), voice(() => 200));
    expect(r.intonation).toBeLessThanOrEqual(70);
    expect(r.tips.join(' ')).toMatch(/đều đều/);
  });

  it('speaking twice as slow as the model lowers rhythm and gives a pace tip', () => {
    const r = compareProsody(voice(statement(200), 1.6), voice(statement(200), 3.4, 8));
    expect(r.pace).toBeGreaterThan(1.8);
    expect(r.tips.join(' ')).toMatch(/chậm hơn mẫu/);
    expect(r.rhythm).toBeLessThan(compareProsody(voice(statement(200)), voice(statement(200))).rhythm);
  });
});

describe('clarity', () => {
  it('contractions, numbers and case do not count as mistakes', () => {
    expect(speechWords("I'm OK, 2 tests.")).toEqual(['i', 'am', 'okay', 'two', 'tests']);
    expect(clarity("I'm testing the deployment at 2.", ['i am testing the deployment at two']).score).toBe(100);
  });

  it('marks the words the recognizer missed, using the best alternative', () => {
    const r = clarity('Let me check the staging logs first.', ['let me check the station locks first', 'let me check the staging lock first']);
    expect(r.words.filter((w) => !w.ok).map((w) => w.text)).toEqual(['logs']);
    expect(r.score).toBe(86);
  });

  it('nothing heard means zero, and tips target Vietnamese learner pitfalls', () => {
    expect(clarity('Thanks for the update.', []).score).toBe(0);
    const tips = pronunciationTips(['three', 'deployed', 'tests', 'sprint']);
    expect(tips).toHaveLength(3);
    expect(tips[0]).toMatch(/th/);
    expect(tips[1]).toMatch(/-ed/);
  });
});

describe('practice lines', () => {
  it('a new player gets day-1 best answers that all have a recorded model voice', () => {
    const l = practiceLines([]);
    expect(l.length).toBeGreaterThanOrEqual(3);
    for (const x of l) expect(x.url).toMatch(/^\.\/audio\/[0-9a-f]{8}\.mp3$/);
  });
});
