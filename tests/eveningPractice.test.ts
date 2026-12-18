import { describe, expect, it } from 'vitest';
import { EVENING } from '../src/content';
import { koClarity } from '../src/ui/Speaking';

describe('Korean clarity scorer', () => {
  it('scores by Hangul syllables, ignoring spaces and punctuation', () => {
    expect(koClarity('여러분, 안녕하십니까!', ['여러분 안녕하십니까']).score).toBe(100);
    const half = koClarity('진심으로 환영합니다.', ['진심으로']);
    expect(half.score).toBeGreaterThan(40);
    expect(half.score).toBeLessThan(60);
    expect(half.words.map((w) => w.ok)).toEqual([true, false]);
    expect(koClarity('감사합니다', []).score).toBe(0);
  });
});

describe('MC class Korean chunks', () => {
  it('every chunked sentence is split in order without changing it', () => {
    const bad: string[] = [];
    for (const m of Object.values(EVENING))
      for (const n of m.nodes as { id: string; ko?: string; ko_chunks?: { ko: string; rr: string; vi: string }[] }[]) {
        if (!n.ko_chunks) continue;
        if (n.ko_chunks.map((c) => c.ko).join(' ') !== n.ko!.trim().replace(/\s+/g, ' ')) bad.push(`${m.id}/${n.id}`);
        if (n.ko_chunks.some((c) => !c.rr || !c.vi || /[\u0300-\u036f]/.test(c.rr))) bad.push(`${m.id}/${n.id}: rr/vi`);
      }
    expect(bad).toEqual([]);
  });
});
