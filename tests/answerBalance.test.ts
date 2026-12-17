// Chống "đoán đáp án theo độ dài": đáp án hay nhất không được hay là câu dài nhất (hay ngắn nhất) một cách có quy luật.
import { describe, expect, it } from 'vitest';
import { EVENING, MISSIONS } from '../src/content';
import type { Mission } from '../src/content/types';

const groups = new Map<string, Mission[]>();
for (const m of Object.values(MISSIONS)) {
  const k = `stage ${m.stage}`;
  groups.set(k, [...(groups.get(k) ?? []), m]);
}
for (const m of Object.values(EVENING)) {
  const k = `evening ${m.track}`;
  groups.set(k, [...(groups.get(k) ?? []), m]);
}

function stats(ms: Mission[]) {
  let multi = 0, longest = 0, shortest = 0, two = 0, twoShorter = 0;
  const tooLong: string[] = [];
  for (const m of ms)
    for (const n of m.nodes) {
      const cs = n.choices ?? [];
      if (cs.length < 2) continue;
      const top = Math.max(...cs.map((c) => c.score));
      const bests = cs.filter((c) => c.score === top);
      if (bests.length !== 1) continue;
      const best = bests[0];
      const rivals = cs.filter((c) => c !== best);
      const L = best.text.length;
      const maxR = Math.max(...rivals.map((c) => c.text.length));
      const minR = Math.min(...rivals.map((c) => c.text.length));
      if (L >= 1.2 * maxR && L - maxR > 15) tooLong.push(`${m.id}/${n.id}`);
      if (cs.length === 2) {
        two++;
        if (L < maxR) twoShorter++;
      } else {
        multi++;
        if (L > maxR) longest++;
        if (L < minR) shortest++;
      }
    }
  return { multi, longest: longest / (multi || 1), shortest: shortest / (multi || 1), two, twoShorter: twoShorter / (two || 1), tooLong };
}

describe('answer length does not give the best answer away', () => {
  for (const [k, ms] of [...groups].sort()) {
    it(k, () => {
      const s = stats(ms);
      if (s.multi >= 10) {
        expect(s.longest, `${k}: best is the longest too often`).toBeLessThanOrEqual(0.45);
        expect(s.shortest, `${k}: best is almost never the shortest`).toBeGreaterThanOrEqual(0.12);
      }
      if (s.two >= 10) {
        expect(s.twoShorter, `${k}: 2-choice best is the shorter too often`).toBeLessThanOrEqual(0.75);
        expect(s.twoShorter, `${k}: 2-choice best is the longer too often`).toBeGreaterThanOrEqual(0.25);
      }
      expect(s.tooLong, `${k}: best answer much longer than every rival`).toEqual([]);
    });
  }
});
