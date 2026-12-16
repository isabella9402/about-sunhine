import { describe, expect, it } from 'vitest';
import fc from 'fast-check';
import { bestMatch, similarity, wordCheck, words } from '../src/systems/answerMatch';
import { reviewWriting } from '../src/systems/writingCoach';
import { EVENING, EVENTS, MISSIONS } from '../src/content';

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
const NODES = [...Object.values(MISSIONS), ...Object.values(EVENTS), ...Object.values(EVENING)].flatMap((m) =>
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

describe('writing coach: verbs that merely end in "-ed"', () => {
  // Bug: "so we don't need another rollback" bị bắt lỗi "don't + quá khứ" và "sửa" thành "haven't need"
  const choices = [{ text: 'We need a plan.', score: 25, explain_vi: '-' }];
  const BASE_ED = ['need', 'feed', 'proceed', 'succeed', 'exceed', 'embed', 'speed', 'shred', 'bleed'];
  const PAST = ['received', 'fixed', 'finished', 'deployed', 'merged', 'tested'];
  const AUX = ["don't", 'do not', "didn't", "doesn't", 'did not', 'will', 'can', 'could', 'should', 'would', 'must'];

  it('never flags or "corrects" an aux + base verb ending in -ed', () => {
    fc.assert(
      fc.property(fc.constantFrom(...AUX), fc.constantFrom(...BASE_ED), fc.constantFrom('We', 'They', 'You'), (aux, verb, who) => {
        const t = `${who} ${aux} ${verb} another rollback.`;
        const r = reviewWriting(t, choices, 'talk');
        expect(r.corrected ?? t, t).toBe(t);
        expect(r.cons.some((c) => /quá khứ|nguyên mẫu/.test(c)), t).toBe(false);
      }),
    );
  });

  it('still catches real past forms after an auxiliary', () => {
    for (const aux of AUX)
      for (const v of PAST) {
        const r = reviewWriting(`We ${aux} ${v} the fix.`, choices, 'talk');
        expect(r.cons.length, `${aux} ${v}`).toBeGreaterThan(0);
      }
  });
});

describe('writing coach: tone', () => {
  const choices = [{ text: 'Could you send me the file?', score: 25, explain_vi: '-' }];
  const rude = (t: string) => reviewWriting(t, choices, 'talk').cons.some((c) => c.includes('ra lệnh'));
  // Bug: "RM will give me my first ticket today" bị chê là ra lệnh
  it('"give me" inside a statement is not an order; at the start of a sentence it is', () => {
    fc.assert(
      fc.property(fc.constantFrom('RM', 'She', 'They', 'My mentor', 'Jin'), fc.constantFrom('will give me', 'can give me', 'gave me', 'might give me'), (who, v) => {
        expect(rude(`${who} ${v} the file today.`)).toBe(false);
      }),
    );
    for (const t of ['Give me the file.', 'OK. Give me the file.', 'Do it now.', 'Whatever, I will fix it.']) expect(rude(t), t).toBe(true);
  });
});
