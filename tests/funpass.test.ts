// Vòng "phản ánh hết ý kiến QA": thăng chức cần đủ XP, phản ứng của NPC, màn thăng chức, bản tin cuối ngày, đồ chơi trên bàn.
import { describe, expect, it } from 'vitest';
import fc from 'fast-check';
import { DAYS, MISSIONS, NPCS, STAGES } from '../src/content';
import { EXTRAS, VIBES } from '../src/content/extras';
import { availableMissionFor, idleLine, missionMaxXp, nextHint, reviewXpTarget, xpShortForReview, xpShortForTomorrowReview } from '../src/systems/missions';

import { SUBLEVELS, xpToReachLevel } from '../src/systems/progression';
import { buildRecap } from '../src/systems/recap';
import { nextThread, emptySlack, SLACK_THREADS } from '../src/systems/slack';
import { PRACTICE_XP, practiceXpOf, useGame } from '../src/store/gameStore';

const VI = /[ăâđêôơưàảãạấầẩẫậắằẳẵặèẻẽẹếềểễệìỉĩịòỏõọốồổỗộớờởỡợùủũụứừửữựỳỷỹỵ]/i;
const reviews = Object.values(MISSIONS).filter((m) => m.kind === 'review');

describe('Performance Review needs enough XP (user: "bắt buộc đủ XP mới được thăng chức")', () => {
  it('the review mission stays locked until the player reaches sub-level III, then opens', () => {
    for (const m of reviews) {
      const day = DAYS.find((d) => d.missions.includes(m.id))!.day;
      const completed = DAYS.find((d) => d.day === day)!.missions.filter((id) => id !== m.id);
      const need = reviewXpTarget(m.stage);
      expect(need).toBeLessThan(xpToReachLevel(m.stage * SUBLEVELS - 1));
      const base = xpToReachLevel((m.stage - 1) * SUBLEVELS);
      const short = { day, completed, xp: base + 10, stage: m.stage };
      expect(availableMissionFor(m.npc, short)?.id, m.id).not.toBe(m.id);
      expect(xpShortForReview(short)).toBe(need - base - 10);
      expect(nextHint(short)).toContain(`${need - base - 10} XP`);
      const ready = { ...short, xp: need };
      expect(xpShortForReview(ready)).toBe(0);
      expect(availableMissionFor(m.npc, ready)?.id, m.id).toBe(m.id);
    }
  });
  it('without XP info (old callers) nothing is locked', () => {
    for (const m of reviews) expect(xpShortForReview({ day: m.day, completed: [] })).toBe(0);
  });
  it('practice in the notebook gives XP so a short player can always catch up', () => {
    useGame.getState().resetAll();
    const before = useGame.getState().xp;
    useGame.getState().practiceWord(true);
    useGame.getState().practiceWord(false);
    expect(useGame.getState().xp).toBe(before + 3);
  });
});

describe('promotion ceremony', () => {
  it('completing a review shows the ceremony for the new stage, and every stage has its content', () => {
    for (let st = 2; st <= Math.min(8, STAGES.length); st++) {
      const p = EXTRAS.promotion[String(st)];
      expect(p, `stage ${st}`).toBeDefined();
      expect(p.slack.length).toBeGreaterThanOrEqual(3);
      for (const m of p.slack) {
        expect(NPCS[m.from], m.from).toBeDefined();
        expect(VI.test(m.en), m.en).toBe(false);
        expect(m.vi.length).toBeGreaterThan(0);
      }
    }
    useGame.getState().resetAll();
    const r = reviews.find((m) => m.stage === 1)!;
    useGame.setState({ stage: 1, xp: xpToReachLevel(2) });
    useGame.getState().completeMission(r.id, r.xp);
    expect(useGame.getState().stage).toBe(2);
    expect(useGame.getState().ceremony).toBe(2);
    useGame.getState().closeCeremony();
    expect(useGame.getState().ceremony).toBe(null);
  });
});

describe('NPC reactions to weak answers', () => {
  const choices = Object.values(MISSIONS).flatMap((m) => m.nodes.flatMap((n) => (n.choices ?? []).map((c) => ({ m, c }))));
  it('reactions are English (no Vietnamese marks), short, translated, and only on non-great answers', () => {
    for (const { m, c } of choices) {
      if (!c.react) continue;
      expect(c.score, `${m.id}: ${c.react}`).toBeLessThan(20);
      expect(VI.test(c.react.replace(/Tomás/g, '')), c.react).toBe(false);
      expect(c.react.length, c.react).toBeLessThanOrEqual(140);
      expect(c.react_vi, c.react).toBeTruthy();
    }
  });
});

describe('task cards show the XP you can really earn', () => {
  it('max XP is at least the completion bonus plus one good answer', () => {
    for (const m of Object.values(MISSIONS)) expect(missionMaxXp(m), m.id).toBeGreaterThanOrEqual(m.xp + 20);
  });
});

describe('Today at Sunshine recap', () => {
  it('picks lines that match the day (perfect vs wrong, slack vs none) and fills placeholders', () => {
    fc.assert(
      fc.property(
        fc.integer({ min: 1, max: 35 }),
        fc.constantFrom(...VIBES.map((v) => v.id)),
        fc.record({ answers: fc.integer({ min: 0, max: 30 }), wrong: fc.integer({ min: 0, max: 5 }), slack: fc.integer({ min: 0, max: 6 }), gossip: fc.integer({ min: 0, max: 2 }), bugs: fc.integer({ min: 0, max: 4 }) }),
        (day, vibe, st) => {
          const r = buildRecap(day, 'Linh', vibe, st);
          expect(buildRecap(day, 'Linh', vibe, st)).toEqual(r); // ổn định khi mở lại
          const all = [r.title, r.headline.en, r.headline.vi, ...r.lines.flatMap((l) => [l.en, l.vi])].join(' ');
          expect(all).not.toMatch(/\{name\}|\{n\}/);
          const en = r.lines.map((l) => l.en);
          if (st.answers > 0) expect(en.some((e) => [...EXTRAS.recap.perfect, ...EXTRAS.recap.wrong].some((l) => l.en.replace(/\{n\}/g, String(st.wrong)).replace(/\{name\}/g, 'Linh') === e))).toBe(true);
          if (st.answers > 0 && st.wrong === 0) expect(EXTRAS.recap.wrong.some((l) => en.includes(l.en.replace(/\{n\}/g, '0')))).toBe(false);
        },
      ),
      { numRuns: 300 },
    );
  });
  it('end-of-day counters: wrong answers, gossip and bugs are counted', () => {
    useGame.getState().resetAll();
    useGame.getState().recordAnswer(3, true, undefined, 'x:a');
    useGame.getState().recordAnswer(25, true, undefined, 'x:b');
    // câu gossip: được 0 điểm (recordAnswer) rồi mở nhánh gossip, không tính là câu sai
    useGame.getState().recordAnswer(0, true, undefined, 'x:c');
    useGame.getState().findGossip('s1-d3-design');
    useGame.getState().recordBug();
    const d = useGame.getState().dayStats;
    expect([d.wrong, d.gossip, d.bugs]).toEqual([1, 1, 1]);
  });
});

describe('running gags arrive on their day', () => {
  it('a day-pinned Slack thread is delivered first on that day and never on other days', () => {
    const pinned = SLACK_THREADS.filter((t) => t.day !== undefined);
    expect(pinned.length).toBeGreaterThanOrEqual(4);
    for (const t of pinned) {
      expect(nextThread(emptySlack(t.day!), t.day!, 7)?.day).toBe(t.day);
      for (const d of [1, 2, 3, 20, 35].filter((x) => x !== t.day)) {
        let s = emptySlack(d);
        for (let i = 0; i < 6; i++) {
          const n = nextThread(s, d, 7);
          if (!n) break;
          expect(n.id).not.toBe(t.id);
          s = { ...s, delivered: [...s.delivered, n.id] };
        }
      }
    }
  });
});

describe('desk toys and vibes', () => {
  it('every vibe has sit lines and a recap title; desk pools are filled', () => {
    expect(VIBES.map((v) => v.id).sort()).toEqual(['chaos', 'chill', 'main', 'tryhard']);
    for (const v of VIBES) expect(v.sit.length).toBeGreaterThanOrEqual(4);
    for (const k of ['capybara', 'boba', 'bobaEmpty', 'neon'] as const) {
      expect(EXTRAS.desk[k].length).toBeGreaterThanOrEqual(3);
      for (const l of EXTRAS.desk[k]) expect(VI.test(l.en), l.en).toBe(false);
    }
  });
});

describe('QA round 2 regressions', () => {
  const dayOf = (id: string) => DAYS.find((d) => d.missions.includes(id))!.day;
  it('on a locked review day the reviewer explains why, and practice gives x3 XP', () => {
    for (const m of reviews) {
      const day = dayOf(m.id);
      const base = xpToReachLevel((m.stage - 1) * SUBLEVELS);
      const p = { day, completed: [], xp: base, stage: m.stage };
      expect(idleLine(m.npc, p)).toEqual(EXTRAS.reviewWait);
      expect(practiceXpOf(p)).toBe(PRACTICE_XP * 3);
      expect(practiceXpOf({ ...p, xp: reviewXpTarget(m.stage) })).toBe(PRACTICE_XP);
      // hôm trước: báo trước số XP còn thiếu
      expect(xpShortForTomorrowReview({ ...p, day: day - 1 })).toBe(reviewXpTarget(m.stage) - base);
      expect(xpShortForTomorrowReview({ ...p, day: day - 2 })).toBe(0);
    }
  });
  it('replaying a day counts the gossip again and gossip is never a wrong answer', () => {
    useGame.getState().resetAll();
    useGame.getState().markDayStart();
    useGame.getState().recordAnswer(0, true, undefined, 'x:g');
    useGame.getState().findGossip('s1-d3-design');
    useGame.getState().resetDay();
    useGame.getState().recordAnswer(0, true, undefined, 'x:g');
    useGame.getState().findGossip('s1-d3-design');
    const d = useGame.getState().dayStats;
    expect([d.wrong, d.gossip]).toEqual([0, 1]);
  });
  it('an old save without the wrong counter does not get a "perfect day" recap', () => {
    const old = buildRecap(4, 'Linh', 'chill', { answers: 4, firstTry: 2 });
    const perfect = new Set(EXTRAS.recap.perfect.map((l) => l.en.replace('{name}', 'Linh')));
    expect(perfect.has(old.lines[0].en)).toBe(false);
  });
  it('recap office lines and vibe titles rotate day by day instead of repeating', () => {
    const seen = new Set<string>();
    const titles = new Set<string>();
    for (let day = 1; day <= 9; day++) {
      const r = buildRecap(day, 'Linh', 'main', { answers: 0 });
      r.lines.slice(-2).forEach((l) => seen.add(l.en));
      titles.add(r.title);
    }
    expect(seen.size).toBe(18);
    expect(titles.size).toBeGreaterThanOrEqual(5);
  });
  it('no retry reaction repeats the "Try again" button text', () => {
    for (const m of Object.values(MISSIONS))
      for (const n of m.nodes)
        for (const c of n.choices ?? []) if (c.react) expect(c.react, m.id).not.toMatch(/(^|[.!?…,]\s*)(try|choose|pick) (that |it )?again[.?!]*\W*$|[.!?] Again[.?!]+\W*$/i);
  });
});

describe('running gags have a third beat and a finale', () => {
  const pinnedDays = (prefix: string) => new Set(SLACK_THREADS.filter((t) => t.id.startsWith(prefix) && t.day !== undefined).map((t) => t.day!));
  it('printer, mirror and plant gags each have at least 3 pinned days', () => {
    for (const gag of ['sl-gag-printer-', 'sl-gag-mirror-', 'sl-gag-plant-']) expect(pinnedDays(gag).size, gag).toBeGreaterThanOrEqual(3);
  });
  it('day 35 (launch day) has a pinned finale thread that pays off all three gags', () => {
    const finale = SLACK_THREADS.filter((t) => t.day === 35);
    expect(finale.length).toBe(1);
    expect(nextThread(emptySlack(35), 35, 7)?.id).toBe(finale[0].id);
    const text = finale[0].messages.map((m) => m.en).join(' ');
    expect(text).toMatch(/printer/i);
    expect(text).toMatch(/mirror/i);
    expect(text).toMatch(/Gerald/);
  });
  it('no day has more than one pinned thread', () => {
    const days = SLACK_THREADS.filter((t) => t.day !== undefined).map((t) => t.day);
    expect(new Set(days).size).toBe(days.length);
  });
});

describe('stages 8-10 integrity', () => {
  it('no vocab id is defined in two files (the loader would silently keep only one)', async () => {
    const { readFileSync, readdirSync } = await import('node:fs');
    const files = ['src/content/vocab.json', ...readdirSync('src/content/vocab').map((f) => `src/content/vocab/${f}`)];
    const seen = new Map<string, string>();
    const dup: string[] = [];
    for (const f of files)
      for (const v of JSON.parse(readFileSync(f, 'utf8')) as { id: string }[]) {
        if (seen.has(v.id)) dup.push(`${v.id}: ${seen.get(v.id)} + ${f}`);
        seen.set(v.id, f);
      }
    expect(dup).toEqual([]);
  });
  it('the game runs to day 50 and the last stage ends with a finale, not a promotion', () => {
    expect(Math.max(...DAYS.map((d) => d.day))).toBe(50);
    expect(STAGES.length).toBe(10);
    const finalReview = reviews.find((m) => m.stage === 10)!;
    expect(finalReview).toBeTruthy();
    useGame.getState().resetAll();
    useGame.setState({ stage: 10, day: finalReview.day, completed: DAYS.find((d) => d.day === finalReview.day)!.missions.filter((id) => id !== finalReview.id) });
    useGame.getState().completeMission(finalReview.id, 0);
    expect(useGame.getState().stage).toBe(10);
    expect(useGame.getState().ceremony).toBe(11);
    expect(EXTRAS.ending.lines.length).toBeGreaterThanOrEqual(5);
  });
  it('every choice in every mission has a Vietnamese translation', () => {
    const missing: string[] = [];
    for (const m of [...Object.values(MISSIONS)])
      for (const n of m.nodes)
        for (const c of n.choices ?? []) {
          if (!c.text_vi) missing.push(`${m.id}/${n.id}`);
          if (c.better && !c.better_vi) missing.push(`${m.id}/${n.id} better`);
        }
    expect(missing).toEqual([]);
  });
});
