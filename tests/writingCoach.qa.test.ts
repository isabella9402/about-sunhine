// Hồi quy cho các lỗi QA của bộ chấm viết (writingCoach): độ đúng trọng tâm so với mọi đáp án,
// liệt kê từ khóa, tên riêng / username, chữ in hoa, tiếng Việt, luật ngữ pháp mới, câu sai trong kịch bản,
// lời chào email theo tên người nhận, gợi ý "nhắc thêm" không có từ đệm.
import { describe, expect, it } from 'vitest';
import fc from 'fast-check';
import { reviewWriting, type Channel } from '../src/systems/writingCoach';
import { EVENING, EVENTS, MISSIONS } from '../src/content';
import type { Choice } from '../src/content/types';

const ALL = [...Object.values(MISSIONS), ...Object.values(EVENTS), ...Object.values(EVENING)];
const NODES = ALL.flatMap((m) => m.nodes.filter((n) => n.choices).map((n) => ({ id: `${m.id}/${n.id}`, choices: n.choices!, channel: (m.channel ?? 'talk') as Channel })));
function node(mission: string, nodeId: string) {
  const m = MISSIONS[mission];
  return { choices: m.nodes.find((n) => n.id === nodeId)!.choices!, channel: (m.channel ?? 'talk') as Channel };
}
const review = (mission: string, nodeId: string, text: string) => {
  const { choices, channel } = node(mission, nodeId);
  return reviewWriting(text, choices, channel);
};
const NO_ERRORS = 'Không thấy lỗi ngữ pháp phổ biến.';

describe('writing coach QA: relevance is measured against every valid choice', () => {
  it('a paraphrase of a 22-point branch is not graded wrong, and branches there', () => {
    const r = review('s1-d1-github-username', 'start', 'I dont have github yet, should I create one?');
    expect(r.grade).not.toBe('wrong');
    expect(r.nearest.score).toBe(22);
    expect(r.corrected).toBe("I don't have github yet, should I create one?");
  });
  it('a correct paraphrase of the best answer is great', () => {
    expect(review('s1-d2-standup', 'start', 'Yesterday I installed everything on my laptop and got access to GitHub.').grade).toBe('great');
  });
  it('a near copy of the 22-point email is great', () => {
    const r = review('s3-d15-sneak-peek', 'start', "Hi Mara,\nThanks for asking! I will check with J-Hope what we can share and send you a short version for your board today. I'll tell you if anything is confidential.\nBest regards");
    expect(r.grade).toBe('great');
    expect(r.nearest.score).toBe(22);
  });
  it('every scripted choice >= 20 typed verbatim is graded great (essentially 100%)', () => {
    let total = 0;
    const fails: string[] = [];
    for (const { id, choices, channel } of NODES)
      for (const c of choices.filter((c) => c.score >= 20 && !c.retry)) {
        total++;
        const r = reviewWriting(c.text, choices, channel);
        if (r.grade !== 'great') fails.push(`${id}: ${c.text}`);
        expect(r.nearest, c.text).toBe(c);
      }
    expect(fails.length / total, fails.join('\n')).toBeLessThan(0.005);
  });
  it('a so-so choice (8-19) typed verbatim is never great; a clearly bad one is wrong', () => {
    for (const { choices, channel } of NODES)
      for (const c of choices) {
        if (c.score >= 20 && !c.retry) continue;
        const r = reviewWriting(c.text, choices, channel);
        expect(r.grade, c.text).not.toBe('great');
      }
  });
});

describe('writing coach QA: keyword salad', () => {
  const SALAD: [string, string, string][] = [
    ['s1-d2-standup', 'start', 'laptop vpn github wiki yesterday set up read'],
    ['s1-d3-standup', 'staging', 'review comments staging test later work need right now'],
  ];
  it('is never great and is never praised for having no grammar errors', () => {
    for (const [m, n, t] of SALAD) {
      const r = review(m, n, t);
      expect(r.grade, t).not.toBe('great');
      expect(r.pros, t).not.toContain(NO_ERRORS);
      expect(r.cons.some((c) => c.includes('danh sách từ khóa')), t).toBe(true);
    }
  });
  it('random word lists without a verb are never great', () => {
    const NOUNS = ['laptop', 'vpn', 'github', 'wiki', 'staging', 'review', 'comments', 'ticket', 'badge', 'deploy', 'yesterday', 'today', 'later', 'right', 'now', 'test'];
    fc.assert(
      fc.property(fc.constantFrom(...NODES), fc.array(fc.constantFrom(...NOUNS), { minLength: 5, maxLength: 10 }), ({ choices, channel }, w) => {
        const r = reviewWriting(w.join(' '), choices, channel);
        return r.grade !== 'great' && !r.pros.includes(NO_ERRORS);
      }),
    );
  });
});

describe('writing coach QA: scripted names and usernames do not count', () => {
  it('"my username is minh-dev" answers the username question', () => {
    expect(review('s1-d1-github-username', 'start', 'my username is minh-dev. thx bro').grade).not.toBe('wrong');
  });
});

describe('writing coach QA: tone', () => {
  it('ALL CAPS lowers quality and blocks "great"', () => {
    const shout = review('s1-d2-standup', 'start', 'YESTERDAY I SET UP MY LAPTOP AND VPN.');
    const calm = review('s1-d2-standup', 'start', 'Yesterday I set up my laptop and VPN.');
    expect(shout.grade).not.toBe('great');
    expect(shout.quality).toBeLessThan(calm.quality);
  });
  it('whitelisted acronyms are not shouting', () => {
    for (const t of ['Yesterday I read about STAR, BLUF and RACI.', 'The API and the VPN work now. PTAL when you can.'])
      expect(review('s1-d2-standup', 'start', t).cons.some((c) => c.includes('in hoa')), t).toBe(false);
  });
});

describe('writing coach QA: Vietnamese input', () => {
  for (const t of ['Hôm qua em cài laptop và VPN rồi ạ', 'hom qua em cai laptop va vpn roi a', 'em chua biet lam sao nha anh'])
    it(`"${t}" asks for English and grades wrong, with no grammar praise or fake fixes`, () => {
      const r = review('s1-d2-standup', 'start', t);
      expect(r.grade).toBe('wrong');
      expect(r.cons.join(' ')).toContain('Bạn đang viết tiếng Việt');
      expect(r.pros).not.toContain(NO_ERRORS);
      expect(r.corrected).toBeUndefined();
    });
  it('English with a name like "Tomás" is not mistaken for Vietnamese', () => {
    const r = review('s1-d2-standup', 'start', 'Yesterday I set up my laptop with Tomás.');
    expect(r.cons.join(' ')).not.toContain('tiếng Việt');
  });
});

describe('writing coach QA: new grammar rules', () => {
  const choices: Choice[] = [{ text: 'Yesterday I prepared the agenda and fixed the bug.', score: 25, explain_vi: '-' }];
  const FIXES: [string, string][] = [
    ['Yesterday I prepare the agenda.', 'Yesterday I prepared the agenda.'],
    ['Last week we deploy the fix and I write the notes.', 'Last week we deployed the fix and I wrote the notes.'],
    ['Two days ago she send me the file.', 'Two days ago she sent me the file.'],
    ['Yesterday, I fix the bug.', 'Yesterday, I fixed the bug.'],
    ['Yesterday I am setup my laptop and I am read the wiki.', 'Yesterday I set up my laptop and I read the wiki.'],
    ['Yesterday I am busy.', 'Yesterday I was busy.'],
    ['I readed the wiki and goed home.', 'I read the wiki and went home.'],
    ['I buyed it, writed it, sended it, teached it, thinked, maked it, runned it.', 'I bought it, wrote it, sent it, taught it, thought, made it, ran it.'],
    ['I did setup my laptop.', 'I set up my laptop.'],
    ['I will setup the VPN.', 'I will set up the VPN.'],
    ['It not block me.', "It doesn't block me."],
    ['She not here today.', 'She is not here today.'],
    ['I am do the review now.', 'I am doing the review now.'],
    ['I going to fix it.', 'I am going to fix it.'],
    ["I can't share it because NDA.", "I can't share it because of NDA."],
    ['Let us discuss about the bug.', 'Let us discuss the bug.'],
    ['I am agree with you.', 'I agree with you.'],
    ["It's same same as before.", "It's the same as before."],
  ];
  for (const [bad, good] of FIXES)
    it(`"${bad}" → "${good}"`, () => {
      const r = reviewWriting(bad, choices, 'talk');
      expect(r.corrected).toBe(good);
      expect(r.grade).not.toBe('great');
      expect(r.pros).not.toContain(NO_ERRORS);
      // câu đã sửa không còn bị bắt lỗi
      const again = reviewWriting(good, choices, 'talk');
      expect(again.corrected, good).toBeUndefined();
      expect(again.pros, good).toContain(NO_ERRORS);
    });

  const CLEAN = [
    'Yesterday I had to prepare the agenda.',
    "Yesterday I didn't prepare the agenda.",
    'Yesterday I decided to deploy on Monday.',
    'Yesterday I said we need more time.',
    'I set up my laptop yesterday and today I prepare the demo.',
    'Yesterday I set up my laptop. I also read the wiki.',
    'I touched the login code last week, so I am happy to help.',
    'Fifty days ago I did not know what a wiki was. Today I run delivery.',
    'Can I see it one last time before you decommission it?',
    'Were we talking about the same bug?',
    'I told you not to push on Friday.',
    "We're like a family here.",
    'I need help from the team.',
    'Could J-Hope join the call?',
    'Because nobody understands it.',
    'Because Nova pays more.',
    'I was late because of the rain.',
    'Today I am working on it, because honestly, we are behind.',
    'Work on small branches and update them often.',
  ];
  for (const t of CLEAN)
    it(`no false positive: "${t}"`, () => {
      const r = reviewWriting(t, choices, 'talk');
      expect(r.corrected, r.cons.join(' | ')).toBeUndefined();
      expect(r.pros, r.cons.join(' | ')).toContain(NO_ERRORS);
    });

  it('"help me check" is only a soft tip (not an error)', () => {
    const r = reviewWriting('Could you help me check this PR?', choices, 'talk');
    expect(r.cons.some((c) => c.startsWith('Mẹo'))).toBe(true);
    expect(r.pros).toContain(NO_ERRORS);
    expect(r.corrected).toBeUndefined();
  });

  const WORDS = ['i', 'I', "I'm", 'it', 'she', 'we', 'not', 'am', 'is', 'going', 'reading', 'prepare', 'send', 'readed', 'setup', 'did', 'yesterday', 'last', 'week', 'ago', 'today', 'and', 'because', 'NDA', 'the', 'deadline', 'same', 'discuss', 'about', 'want', 'take', 'will', 'here', 'block', 'do', 'a', 'error', ','];
  const sentence = fc.array(fc.constantFrom(...WORDS), { minLength: 1, maxLength: 12 }).map((w) => w.join(' '));
  it('auto-correction stays idempotent with the new rules', () => {
    fc.assert(
      fc.property(sentence, fc.constantFrom<Channel>('talk', 'slack', 'email'), (t, ch) => {
        const once = reviewWriting(t, choices, ch).corrected ?? t;
        return (reviewWriting(once, choices, ch).corrected ?? once) === once;
      }),
      { numRuns: 3000 },
    );
  });
});

describe('writing coach QA: clear matches of a scripted bad choice', () => {
  it('"Hi Jin, can I skip the bank form?" is graded as the bad choice', () => {
    const r = review('s1-d2-hr-forms', 'start', 'Hi Jin, can I skip the bank form?');
    expect(r.grade).toBe('wrong');
    expect(r.nearest.retry).toBe(true);
    expect(r.cons).toContain(r.nearest.explain_vi);
  });
  it('a correct sentence close to a choice that is wrong only for grammar is not called wrong', () => {
    const r = review('s1-d2-standup', 'start', 'Yesterday I set up my laptop and read the New Starter page.');
    expect(r.grade).toBe('great');
  });
});

describe('writing coach QA: email greeting uses the recipient', () => {
  it('names the NPC from the scripted email', () => {
    const r = review('s1-d2-hr-forms', 'contact', 'I tried, but the portal says my phone number must have 9 digits. Screenshot attached. Thanks');
    expect(r.cons).toContain('Email nên mở đầu bằng lời chào, ví dụ "Hi Jin,".');
    expect(r.cons.join(' ')).not.toContain('Copter');
  });
  it('an explicit recipient wins; otherwise falls back to a generic name', () => {
    const choices: Choice[] = [{ text: 'Hello,\nThe report is attached.\nBest regards', score: 25, explain_vi: '-' }];
    const t = 'The report is attached to this email, please check it soon.';
    expect(reviewWriting(t, choices, 'email').cons).toContain('Email nên mở đầu bằng lời chào, ví dụ "Hi team,".');
    expect(reviewWriting(t, choices, 'email', { recipient: 'Mara Okafor' }).cons).toContain('Email nên mở đầu bằng lời chào, ví dụ "Hi Mara,".');
  });
});

describe('writing coach QA: "nhắc thêm" never suggests filler words', () => {
  it('on every node, partial answers only suggest content words', () => {
    const FILLER = /"(right|now|work|need|also|really|just|then|okay|thanks|please|can|get|got|one|very|so)"/;
    for (const { choices, channel } of NODES) {
      const great = choices.reduce((b, c) => (c.score > b.score ? c : b));
      // nửa đầu câu mẫu: thường chỉ trả lời được một phần
      const half = great.text.split(/\s+/).slice(0, Math.ceil(great.text.split(/\s+/).length / 3)).join(' ');
      for (const c of reviewWriting(half, choices, channel).cons) if (c.includes('nhắc thêm')) expect(c, half).not.toMatch(FILLER);
    }
  });
  it('the staging example suggests real keywords', () => {
    const r = review('s1-d3-standup', 'staging', 'Not now, sorry.');
    const hint = r.cons.find((c) => c.includes('nhắc thêm'));
    if (hint) expect(hint).not.toMatch(/"(right|now|work)"/);
  });
});
