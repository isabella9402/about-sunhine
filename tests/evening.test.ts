import { beforeEach, describe, expect, it } from 'vitest';
import { EVENING, EVENING_TRACKS, NPCS } from '../src/content';
import { useGame, type EveningState } from '../src/store/gameStore';
import { CERTS, TRACK_INFO, certsOf, newCert, tonight, wentTonight } from '../src/systems/evening';

const HANGUL = /[가-힣]/;
const empty = (): EveningState => ({ done: [], points: { elite: 0, mc: 0 }, night: 0 });

describe('evening class content', () => {
  for (const track of ['elite', 'mc'] as const) {
    const lessons = EVENING_TRACKS[track];
    it(`${track}: lessons are numbered 1..N without gaps, taught by the track's teacher`, () => {
      expect(lessons.length).toBeGreaterThanOrEqual(CERTS[track][CERTS[track].length - 1].at);
      lessons.forEach((m, i) => {
        expect(m.n, m.id).toBe(i + 1);
        expect(m.kind).toBe('evening');
        expect(m.npc).toBe(TRACK_INFO[track].teacher);
        expect(NPCS[m.npc]).toBeDefined();
      });
    });
  }

  it('every choice is translated; Korean appears only in ko fields, each with a Vietnamese translation', () => {
    for (const m of Object.values(EVENING))
      for (const n of m.nodes) {
        expect(HANGUL.test(n.npcLine), `${m.id}/${n.id} npcLine`).toBe(false);
        if (n.ko) {
          expect(HANGUL.test(n.ko), `${m.id}/${n.id} ko`).toBe(true);
          expect(n.ko_vi, `${m.id}/${n.id} ko_vi`).toBeTruthy();
          expect(HANGUL.test(n.ko_vi!), `${m.id}/${n.id} ko_vi is Vietnamese`).toBe(false);
        }
        for (const c of n.choices ?? []) {
          expect(c.text_vi, `${m.id}/${n.id}: ${c.text}`).toBeTruthy();
          if (c.better) expect(c.better_vi, `${m.id}/${n.id}: ${c.better}`).toBeTruthy();
          for (const t of [c.text, c.better, c.react]) if (t) expect(HANGUL.test(t), `${m.id}: ${t}`).toBe(false);
          if (c.ko) expect(c.ko_vi, `${m.id}/${n.id}: ${c.ko}`).toBeTruthy();
        }
      }
  });

  it('every choice node of the MC class has a Korean line to pair with', () => {
    for (const m of EVENING_TRACKS.mc) for (const n of m.nodes) if (!n.end) expect(n.ko, `${m.id}/${n.id}`).toBeTruthy();
  });
});

describe('evening schedule', () => {
  it('odd days start with the elite class, even days with MC, and a finished class hands over to the other', () => {
    expect(tonight(empty(), 1)?.track).toBe('elite');
    expect(tonight(empty(), 2)?.track).toBe('mc');
    const eliteDone = { ...empty(), done: EVENING_TRACKS.elite.map((m) => m.id) };
    expect(tonight(eliteDone, 1)?.track).toBe('mc');
    const all = { ...empty(), done: Object.keys(EVENING) };
    expect(tonight(all, 3)).toBeNull();
  });

  it('certificates unlock at 4, 8 and 12 lessons, and newCert fires exactly once per threshold', () => {
    let ev = empty();
    const got: string[] = [];
    for (const m of EVENING_TRACKS.elite) {
      const next = { ...ev, done: [...ev.done, m.id] };
      const c = newCert(ev, next, 'elite');
      if (c) got.push(c.name);
      ev = next;
    }
    expect(got).toEqual(CERTS.elite.map((c) => c.name));
    expect(certsOf(ev, 'elite')).toHaveLength(3);
    expect(certsOf(ev, 'mc')).toHaveLength(0);
  });
});

describe('evening store flow', () => {
  beforeEach(() => useGame.getState().resetAll());

  it('a lesson gives class points and vocab, never office XP or clock time, and only once', () => {
    const s0 = useGame.getState();
    const lesson = tonight(s0.evening, s0.day)!.lesson;
    s0.startEvening(lesson.id);
    let s = useGame.getState();
    expect(s.screen).toBe('evening');
    expect(s.activeMission).toBe(lesson.id);
    expect(wentTonight(s.evening, s.day)).toBe(false);
    s.completeMission(lesson.id, 75);
    s.completeMission(lesson.id, 75);
    s = useGame.getState();
    expect(wentTonight(s.evening, s.day)).toBe(true);
    expect(s.xp).toBe(s0.xp);
    expect(s.clock).toBe(s0.clock);
    expect(s.completed).not.toContain(lesson.id);
    expect(s.evening.points.elite).toBe(75);
    expect(s.evening.done).toEqual([lesson.id]);
    for (const v of lesson.vocab) expect(s.vocab).toContain(v);
  });
});

describe('Korean voice clips', () => {
  it('every Korean line of the MC class has a pre-generated Korean clip', async () => {
    const { default: koManifest } = await import('../src/content/audio-ko-manifest.json');
    const { audioKey } = await import('../src/speech/tts');
    const { existsSync } = await import('node:fs');
    const have = new Set(koManifest as string[]);
    const missing: string[] = [];
    for (const m of Object.values(EVENING))
      for (const n of m.nodes)
        for (const t of [n.ko, ...(n.choices ?? []).map((c) => c.ko)]) {
          if (!t) continue;
          const k = audioKey('ko', t);
          if (!have.has(k) || !existsSync(`public/audio/ko/${k}.mp3`)) missing.push(`${m.id}: ${t}`);
        }
    const { default: deck } = await import('../src/content/ko-deck.json');
    for (const c of deck) {
      const k = audioKey('ko', c.ko);
      if (!have.has(k) || !existsSync(`public/audio/ko/${k}.mp3`)) missing.push(`deck: ${c.ko}`);
    }
    expect(missing).toEqual([]);
  });
});

describe('evening answers', () => {
  beforeEach(() => useGame.getState().resetAll());
  it('answer points in a lesson go to the class, not to office XP or the day recap', () => {
    const s0 = useGame.getState();
    const lesson = EVENING_TRACKS.mc[0];
    s0.recordAnswer(25, true, undefined, `${lesson.id}:start`);
    const s = useGame.getState();
    expect(s.xp).toBe(s0.xp);
    expect(s.dayStats).toEqual(s0.dayStats);
    expect(s.evening.points.mc).toBe(25);
  });
});

describe('evening QA fixes', () => {
  beforeEach(() => useGame.getState().resetAll());

  it('re-answering a question after closing a lesson early scores nothing more', () => {
    const lesson = EVENING_TRACKS.elite[0];
    const key = `${lesson.id}:start`;
    useGame.getState().recordAnswer(25, true, undefined, key);
    useGame.getState().recordAnswer(25, true, undefined, key);
    expect(useGame.getState().evening.points.elite).toBe(25);
  });

  it('translating during a lesson does not count in the office recap', () => {
    const lesson = EVENING_TRACKS.elite[0];
    useGame.getState().startEvening(lesson.id);
    useGame.getState().recordTranslation();
    const s = useGame.getState();
    expect(s.dayStats.translations).toBe(0);
    expect(s.totals.translations).toBe(0);
  });

  it('replaying the day keeps the vocabulary of evening lessons already taken', () => {
    useGame.getState().markDayStart();
    const lesson = EVENING_TRACKS.elite[0];
    useGame.getState().completeMission(lesson.id, 50);
    useGame.getState().resetDay();
    const s = useGame.getState();
    expect(s.evening.done).toContain(lesson.id);
    for (const v of lesson.vocab) {
      expect(s.vocab).toContain(v);
      expect(s.srs[v]).toBeTruthy();
    }
  });

  it('late saves can catch up: more than one lesson a night when lessons outnumber nights left', () => {
    const ev = (done: number, night: number): EveningState => ({ ...empty(), done: Object.keys(EVENING).slice(0, done), night });
    expect(wentTonight(ev(1, 3), 3)).toBe(true);
    expect(wentTonight(ev(1, 50), 50)).toBe(false);
    expect(wentTonight(ev(5, 40), 40)).toBe(false);
    expect(wentTonight(ev(20, 40), 40)).toBe(true);
  });
});

describe('evening class anytime (Notebook › Lớp tối)', () => {
  beforeEach(() => useGame.getState().resetAll());
  it('starting a lesson from play remembers to come back to play, any lesson, more than one a day', () => {
    useGame.getState().setScreen('play');
    const pick = EVENING_TRACKS.mc[5];
    useGame.getState().startEvening(pick.id);
    expect(useGame.getState().eveningFrom).toBe('play');
    useGame.getState().completeMission(pick.id, 40);
    useGame.getState().setScreen('play');
    const second = EVENING_TRACKS.elite[2];
    useGame.getState().startEvening(second.id);
    useGame.getState().completeMission(second.id, 40);
    const s = useGame.getState();
    expect(s.evening.done).toEqual([pick.id, second.id]);
    expect(s.evening.points).toEqual({ elite: 40, mc: 40 });
  });
});
