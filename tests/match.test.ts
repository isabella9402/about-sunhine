import { describe, expect, it } from 'vitest';
import fc from 'fast-check';
import { bestMatch, similarity, wordCheck, words } from '../src/systems/answerMatch';
import { reviewWriting } from '../src/systems/writingCoach';
import { MISSIONS } from '../src/content';

const WORDS = ['i', "I'm", 'the', 'fix', 'is', 'ready', 'thanks', 'laptop', 'badge', 'not', 'yet', 'where', 'can', 'get', 'them', 'RM', 'J-Hope', '12', 'okay', "don't", 'VPN', 'please', 'yesterday', 'set', 'up', 'Friday', 'a', 'error', 'will', 'reading', 'want', 'take'];
const sentence = fc.array(fc.constantFrom(...WORDS), { minLength: 1, maxLength: 12 }).map((w) => w.join(' '));
const anyText = fc.oneof(sentence, fc.string({ maxLength: 40 }));

describe('similarity', () => {
  it('is in [0, 1] and symmetric', () => {
    fc.assert(fc.property(anyText, anyText, (a, b) => {
      const s = similarity(a, b);
      return s >= 0 && s <= 1 + 1e-12 && Math.abs(s - similarity(b, a)) < 1e-12;
    }));
  });
  it('a sentence is perfectly similar to itself (when it has any words)', () => {
    fc.assert(fc.property(anyText, (a) => (words(a).length === 0 ? similarity(a, a) === 0 : Math.abs(similarity(a, a) - 1) < 1e-12)));
  });
  it('ignores case and punctuation', () => {
    fc.assert(fc.property(sentence, (a) => Math.abs(similarity(a, a.toUpperCase().replace(/ /g, ', ') + '!') - 1) < 1e-12));
  });
});

describe('bestMatch', () => {
  it('returns the argmax over options (index -1 only when nothing overlaps)', () => {
    fc.assert(fc.property(fc.array(sentence, { minLength: 1, maxLength: 4 }), fc.array(sentence, { minLength: 1, maxLength: 3 }), (inputs, options) => {
      const m = bestMatch(inputs, options);
      const all = inputs.flatMap((t) => options.map((o) => similarity(t, o)));
      const max = Math.max(...all);
      if (max === 0) return m.index === -1;
      return Math.abs(m.sim - max) < 1e-12 && Math.abs(similarity(m.input, options[m.index]) - max) < 1e-12;
    }));
  });
});

describe('wordCheck (pronunciation)', () => {
  it('accuracy is in [0,1]; hearing the exact sentence scores 100%', () => {
    fc.assert(fc.property(sentence, anyText, (expected, heard) => {
      const a = wordCheck(expected, heard).accuracy;
      return a >= 0 && a <= 1 && wordCheck(expected, expected).accuracy === 1;
    }));
  });
  it('marks reproduce the original sentence exactly (display never loses text)', () => {
    fc.assert(fc.property(fc.string({ maxLength: 60 }), anyText, (expected, heard) => wordCheck(expected, heard).marks.map((m) => m.t).join('') === expected));
  });
});

// Mọi nút có lựa chọn trong game, để chạy bộ chấm viết trên dữ liệu thật
const NODES = Object.values(MISSIONS).flatMap((m) =>
  m.nodes.filter((n) => n.choices).map((n) => ({ choices: n.choices!, channel: (m.channel ?? 'talk') as 'talk' | 'slack' | 'email' })),
);
const node = fc.constantFrom(...NODES);

describe('writing coach', () => {
  it('always returns a grade, quality in [0,1], at least one strength, and a suggestion from the script', () => {
    fc.assert(fc.property(node, anyText, ({ choices, channel }, text) => {
      const r = reviewWriting(text, choices, channel);
      return r.quality >= 0 && r.quality <= 1 && r.pros.length > 0 && choices.some((c) => c.text === r.suggestion) && choices.includes(r.nearest);
    }));
  });

  it('auto-correction is idempotent: correcting the corrected sentence changes nothing', () => {
    fc.assert(fc.property(node, sentence, ({ choices, channel }, text) => {
      const once = reviewWriting(text, choices, channel).corrected ?? text;
      const twice = reviewWriting(once, choices, channel).corrected ?? once;
      return twice === once;
    }), { numRuns: 2000 });
  });

  it('a corrected sentence has no grammar complaints left', () => {
    fc.assert(fc.property(node, sentence, ({ choices, channel }, text) => {
      const r = reviewWriting(text, choices, channel);
      if (!r.corrected) return true;
      const again = reviewWriting(r.corrected, choices, channel);
      return again.corrected === undefined;
    }), { numRuns: 2000 });
  });

  it('typing the best scripted answer is graded "great" with no complaints, on every node of the game', () => {
    for (const { choices, channel } of NODES) {
      const great = choices.reduce((b, c) => (c.score > b.score ? c : b));
      const r = reviewWriting(great.text, choices, channel);
      expect(r.grade, great.text).toBe('great');
      expect(r.cons, great.text).toEqual([]);
    }
  });

  it('typing a scripted wrong (retry) answer is never graded "great", on every node of the game', () => {
    for (const { choices, channel } of NODES)
      for (const c of choices.filter((c) => c.retry)) expect(reviewWriting(c.text, choices, channel).grade, c.text).not.toBe('great');
  });
});
