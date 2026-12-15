import { describe, expect, it } from 'vitest';
import fc from 'fast-check';
import { STAGES } from '../src/content';
import {
  SPEAK_UNLOCK_LEVEL, SUBLEVELS, WRITE_UNLOCK_LEVEL, gradeOf, guideLevelFor, levelFromXp, resolveAnswerMode, xpForLevel, xpToReachLevel,
} from '../src/systems/progression';

describe('levelFromXp: proof by exhaustion', () => {
  // Với mỗi stageCap, vòng lặp dừng ở maxLevel = cap*3-1 khi xp >= xpToReachLevel(maxLevel).
  // Từ ngưỡng đó trở đi, level không đổi và xpInLevel = min(xp - ngưỡng, xpForLevel) bị chặn,
  // nên kiểm tra mọi số nguyên trong [0, ngưỡng + xpForLevel + 50] là đủ để chứng minh cho MỌI xp ≥ 0.
  for (let cap = 1; cap <= STAGES.length; cap++) {
    it(`stage cap ${cap}: monotone, bounded, consistent for every xp`, () => {
      const maxLevel = cap * SUBLEVELS - 1;
      const limit = xpToReachLevel(maxLevel) + xpForLevel(maxLevel) + 50;
      let prev = levelFromXp(0, cap);
      for (let x = 0; x <= limit; x++) {
        const l = levelFromXp(x, cap);
        if (l.level < prev.level) throw new Error(`not monotone at ${x}`);
        if (l.level > maxLevel) throw new Error(`exceeds cap at ${x}`);
        if (l.stage !== Math.floor(l.level / SUBLEVELS) + 1 || l.sub !== l.level % SUBLEVELS) throw new Error(`stage/sub at ${x}`);
        if (xpToReachLevel(l.level) > x) throw new Error(`level too high at ${x}`);
        if (!l.needsReview && x >= xpToReachLevel(l.level + 1)) throw new Error(`level too low at ${x}`);
        if (l.xpInLevel < 0 || l.xpInLevel > l.xpNeeded) throw new Error(`xpInLevel out of range at ${x}`);
        if (!l.needsReview && l.xpInLevel !== x - xpToReachLevel(l.level)) throw new Error(`xpInLevel wrong at ${x}`);
        if (l.needsReview !== (l.level === maxLevel)) throw new Error(`needsReview at ${x}`);
        prev = l;
      }
      // điểm sau ngưỡng: giữ nguyên (phần quy nạp của chứng minh)
      expect(levelFromXp(limit * 1000, cap).level).toBe(maxLevel);
      expect(levelFromXp(limit * 1000, cap).xpInLevel).toBe(xpForLevel(maxLevel));
    });
  }

  // Lỗi đã sửa: sau khi thăng chức, XP dư làm người chơi nhảy thẳng lên "Fresher III".
  it('xpToReachLevel(stage*3) is exactly sub-level I of the next stage', () => {
    for (let s = 1; s < STAGES.length; s++) {
      const l = levelFromXp(xpToReachLevel(s * SUBLEVELS), s + 1);
      expect(l.stage).toBe(s + 1);
      expect(l.sub).toBe(0);
      expect(l.xpInLevel).toBe(0);
    }
  });
});

describe('grading and guide level', () => {
  it('gradeOf partitions scores: >=20 great, 8..19 ok, <8 wrong', () => {
    fc.assert(fc.property(fc.integer({ min: -100, max: 200 }), (s) => gradeOf(s) === (s >= 20 ? 'great' : s >= 8 ? 'ok' : 'wrong')));
  });
  it('guide fades monotonically with stage when on auto', () => {
    const rank = { always: 2, 'on-demand': 1, 'vocab-only': 0 } as const;
    for (let s = 2; s <= STAGES.length; s++) expect(rank[guideLevelFor(s, 'auto')]).toBeLessThanOrEqual(rank[guideLevelFor(s - 1, 'auto')]);
  });
});

describe('resolveAnswerMode', () => {
  it('never returns a locked mode, and old saves without a mode get "pick"', () => {
    fc.assert(
      fc.property(fc.constantFrom(undefined, 'pick', 'speak', 'write'), fc.integer({ min: 0, max: 30 }), fc.boolean(), (saved, level, stt) => {
        const m = resolveAnswerMode(saved as never, level, stt);
        if (m === 'speak') return level >= SPEAK_UNLOCK_LEVEL && stt && saved === 'speak';
        if (m === 'write') return level >= WRITE_UNLOCK_LEVEL && saved === 'write';
        return m === 'pick';
      }),
    );
  });
  it('unlocks are ordered: speaking before writing', () => {
    expect(SPEAK_UNLOCK_LEVEL).toBeLessThan(WRITE_UNLOCK_LEVEL);
  });
});
