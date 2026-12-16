// @vitest-environment jsdom
import { beforeEach, describe, expect, it, vi } from 'vitest';
import fc from 'fast-check';
import { levelFromXp, migrateXp } from '../src/systems/progression';
import { useGame, SRS_INTERVALS } from '../src/store/gameStore';
import { DAYS, MISSIONS, STAGES, VOCAB } from '../src/content';

vi.useFakeTimers(); // toast dùng setTimeout

const fresh = (day = 1, stage = 1, xp = 0) => {
  useGame.getState().resetAll();
  const before = Object.values(MISSIONS).filter((m) => m.day < day);
  useGame.setState({
    day, stage, xp, screen: 'play',
    completed: before.map((m) => m.id),
    vocab: [...new Set(before.flatMap((m) => m.vocab))],
  });
  // ngày mới bắt đầu như thật
  if (day > 1) {
    useGame.setState({ day: day - 1 });
    useGame.getState().startNextDay();
  } else useGame.getState().markDayStart(); // như lúc bắt đầu game với số XP này
};
const snap = () => {
  const s = useGame.getState();
  return { xp: s.xp, stage: s.stage, completed: [...s.completed].sort(), vocab: [...s.vocab].sort(), srs: s.srs, rep: s.rep, totals: s.totals };
};

const action = (day: number) => {
  const ms = Object.values(MISSIONS).filter((m) => m.day === day).map((m) => m.id);
  return fc.oneof(
    fc.record({ t: fc.constant('answer' as const), score: fc.integer({ min: 0, max: 30 }), first: fc.boolean(), team: fc.integer({ min: 0, max: 3 }) }),
    fc.record({ t: fc.constant('complete' as const), id: fc.constantFrom(...ms) }),
    fc.record({ t: fc.constant('review' as const), id: fc.constantFrom(...Object.keys(VOCAB)), ok: fc.boolean() }),
    fc.record({ t: fc.constant('translate' as const) }),
  );
};
const run = (a: { t: string; [k: string]: unknown }) => {
  const g = useGame.getState();
  if (a.t === 'answer') g.recordAnswer(a.score as number, a.first as boolean, { team: a.team as number });
  else if (a.t === 'complete') g.completeMission(a.id as string, MISSIONS[a.id as string].xp);
  else if (a.t === 'review') g.reviewWord(a.id as string, a.ok as boolean);
  else g.recordTranslation();
};

beforeEach(() => fresh());

describe('completeMission', () => {
  it('is idempotent: completing the same mission twice never pays XP twice', () => {
    fc.assert(fc.property(fc.constantFrom(...Object.keys(MISSIONS)), fc.integer({ min: 0, max: 400 }), (id, xp) => {
      const m = MISSIONS[id];
      fresh(m.day, m.stage, xp);
      useGame.getState().completeMission(id, m.xp);
      const once = snap();
      useGame.getState().completeMission(id, m.xp);
      expect(snap()).toEqual(once);
    }));
  });

  // Lỗi đã sửa: XP dư sau thăng chức làm người chơi thành "Fresher III" ngay.
  it('passing a performance review always lands on sub-level I of the next stage, whatever XP you had', () => {
    const reviews = Object.values(MISSIONS).filter((m) => m.kind === 'review' && m.stage < STAGES.length);
    fc.assert(fc.property(fc.constantFrom(...reviews), fc.integer({ min: 0, max: 5000 }), (m, xp) => {
      fresh(m.day, m.stage, xp);
      useGame.getState().completeMission(m.id, m.xp);
      const s = useGame.getState();
      const l = levelFromXp(s.xp, s.stage);
      expect(s.stage).toBe(m.stage + 1);
      expect(l.label).toBe(`${STAGES[m.stage].title} I`);
    }));
  });
});

describe('resetDay ("Chơi lại ngày")', () => {
  it('restores exactly the state at the start of the day, for any sequence of actions', () => {
    fc.assert(
      fc.property(fc.constantFrom(...DAYS.map((d) => d.day)), fc.integer({ min: 0, max: 400 }), (day, xp) => fc.sample(fc.array(action(day), { maxLength: 15 }), 1).every((acts) => {
        fresh(day, 1, xp);
        const start = snap();
        acts.forEach(run);
        useGame.getState().resetDay();
        expect(snap()).toEqual(start);
        return true;
      })),
      { numRuns: 300 },
    );
  });
});

describe('spaced repetition', () => {
  it('box stays in range, correct moves up one (capped), wrong resets, due = day + interval', () => {
    fc.assert(fc.property(fc.array(fc.boolean(), { maxLength: 20 }), fc.integer({ min: 1, max: 5 }), (answers, day) => {
      fresh();
      useGame.setState({ day });
      let box = 0;
      for (const ok of answers) {
        useGame.getState().reviewWord('mentor', ok);
        box = ok ? Math.min(box + 1, SRS_INTERVALS.length - 1) : 0;
        const card = useGame.getState().srs.mentor;
        expect(card.box).toBe(box);
        expect(card.due).toBe(day + SRS_INTERVALS[box]);
      }
    }));
  });
});

describe('day progression', () => {
  it('startNextDay never goes past the last day with content', () => {
    fresh(DAYS.length);
    useGame.getState().startNextDay();
    expect(useGame.getState().day).toBe(DAYS.length);
  });
});

describe('save file & player profile', () => {
  const SCREENS = ['title', 'character', 'tutorial', 'email', 'play', 'endOfDay'] as const;
  const profile = { name: 'Mai', gender: 'female' as const, skin: '#f1c27d', hair: '#1a1a1a', hairStyle: 'long' as const, shirt: '#ff6f91', glasses: false };

  it('a reload never reopens a half-finished form: only title/email/play/endOfDay are ever saved', () => {
    const partialize = useGame.persist.getOptions().partialize!;
    for (const screen of SCREENS) {
      const saved = partialize({ ...useGame.getState(), screen }) as { screen: string };
      expect(['title', 'email', 'play', 'endOfDay']).toContain(saved.screen);
      if (screen === 'character') expect(saved.screen).toBe('title');
    }
  });

  it('the profile survives any sequence of actions, "replay day" and "reset all"', () => {
    fc.assert(
      fc.property(fc.array(action(1), { maxLength: 15 }), fc.boolean(), (acts, all) => {
        fresh();
        useGame.getState().setProfile(profile);
        acts.forEach(run);
        if (all) useGame.getState().resetAll();
        else useGame.getState().resetDay();
        expect(useGame.getState().profile).toEqual(profile);
      }),
      { numRuns: 60 },
    );
  });

  it('an old save without a profile loads with profile = null (so the game asks to create one), progress intact', async () => {
    useGame.setState({ profile: null });
    localStorage.setItem('office-quest-save-v1', JSON.stringify({ state: { day: 3, xp: 200, screen: 'play' }, version: 0 }));
    await useGame.persist.rehydrate();
    const s = useGame.getState();
    expect(s.profile).toBeNull();
    expect(s.day).toBe(3);
    // save cũ dùng đường XP cũ: 200 XP = Intern II (80/160) → đổi sang đường mới, giữ nguyên level & tỉ lệ
    expect(s.xp).toBe(migrateXp(200, 1));
    expect(levelFromXp(s.xp, 1).label).toBe('Intern II');
    localStorage.clear();
  });
});
