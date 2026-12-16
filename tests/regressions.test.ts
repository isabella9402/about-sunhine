// Lỗi đã sửa (vòng Stage 3) → test hồi quy, và vài bất biến ngầm của nội dung (xem INVARIANTS.md).
import { describe, expect, it } from 'vitest';
import fc from 'fast-check';
import { NPC_LAYOUT, PROPS_LAYOUT } from '../src/game/map';
import { buildGrid, walkable } from '../src/game/grid';
import { bubblePlacement } from '../src/game/funLogic';
import { DAYS, MISSIONS, NPCS } from '../src/content';
import crew from '../src/content/crew.json';

describe('chatter bubbles vs the HUD (bug: Bank\'s bubble hidden under the top buttons)', () => {
  const arb = fc.record({
    feet: fc.integer({ min: 0, max: 600 }),
    head: fc.integer({ min: 0, max: 40 }),
    bh: fc.integer({ min: 8, max: 60 }),
    hud: fc.oneof(fc.constant(-Infinity), fc.integer({ min: -50, max: 600 })),
  });
  it('a bubble above the head never reaches into the HUD or past the map top', () => {
    fc.assert(
      fc.property(arb, ({ feet, head, bh, hud }) => {
        const above = feet - head;
        const { y, flip } = bubblePlacement(feet, above, bh, hud);
        if (!flip) {
          expect(y).toBe(above);
          expect(y - bh - 3).toBeGreaterThanOrEqual(Math.max(0, hud));
        }
      }),
      { numRuns: 5000 },
    );
  });
  it('a flipped bubble hangs below the feet, so it never covers its own speaker', () => {
    fc.assert(
      fc.property(arb, ({ feet, head, bh, hud }) => {
        const { y, flip } = bubblePlacement(feet, feet - head, bh, hud);
        if (flip) expect(y).toBe(feet + 1);
      }),
      { numRuns: 5000 },
    );
  });
  it('flips exactly when there is no room above (monotone in the HUD height)', () => {
    fc.assert(
      fc.property(arb, fc.integer({ min: 0, max: 100 }), ({ feet, head, bh, hud }, more) => {
        const a = bubblePlacement(feet, feet - head, bh, hud).flip;
        const b = bubblePlacement(feet, feet - head, bh, (Number.isFinite(hud) ? hud : 0) + more).flip;
        if (a) expect(b).toBe(true);
      }),
    );
  });
});

describe('NPCs stand where real people stand (bug: RM stuck in the middle of the corridor)', () => {
  const g = buildGrid();
  const npcAt = new Set(NPC_LAYOUT.map((n) => `${n.x},${n.y}`));
  const onChair = (x: number, y: number) =>
    PROPS_LAYOUT.some((p) => p.art.startsWith('chair') && x >= p.x && x < p.x + (p.fw ?? 1) && y >= p.y && y < p.y + (p.fh ?? 1));
  it('an NPC is seated, or stands next to something (desk, counter, table, wall), never in open floor', () => {
    for (const n of NPC_LAYOUT) {
      if (onChair(n.x, n.y)) continue;
      const leansOn = [[1, 0], [-1, 0], [0, 1], [0, -1]].some(
        ([dx, dy]) => !npcAt.has(`${n.x + dx},${n.y + dy}`) && !walkable(g, n.x + dx, n.y + dy),
      );
      expect(leansOn, `${n.id} stands in open floor at (${n.x},${n.y})`).toBe(true);
    }
  });
});

describe('characters and looks (bugs: wrong/ugly Bank & Copter, missing sprites)', () => {
  it('every NPC has a sprite look, and no two NPCs share one', () => {
    const looks = Object.values(NPCS).map((n) => n.look);
    for (const l of looks) expect(l in crew.looks, l).toBe(true);
    expect(new Set(looks).size).toBe(looks.length);
  });
  it('Bank and Copter keep their own custom looks', () => {
    expect(NPCS.bank.look).toBe('Bank_x');
    expect(NPCS.copter.look).toBe('Copter_x');
  });
});

describe('implicit content invariants', () => {
  const ms = Object.values(MISSIONS);
  it('"requires" only points to an existing mission of the same stage, on the same or an earlier day', () => {
    for (const m of ms)
      for (const r of m.requires ?? []) {
        const d = MISSIONS[r];
        expect(d, `${m.id} requires missing ${r}`).toBeTruthy();
        expect(d.stage, `${m.id} → ${r}`).toBe(m.stage);
        expect(d.day, `${m.id} → ${r}`).toBeLessThanOrEqual(m.day);
        expect(d.kind, `${m.id} depends on a side task`).not.toBe('side');
      }
  });
  it('the requires graph has no cycles (every mission can be unlocked)', () => {
    const state = new Map<string, number>();
    const visit = (id: string) => {
      expect(state.get(id), `cycle through ${id}`).not.toBe(1);
      if (state.get(id) === 2) return;
      state.set(id, 1);
      (MISSIONS[id].requires ?? []).forEach(visit);
      state.set(id, 2);
    };
    ms.forEach((m) => visit(m.id));
  });
  it('every day lists exactly its own missions, each once', () => {
    const listed = DAYS.flatMap((d) => d.missions.map((id) => ({ id, day: d.day })));
    expect(new Set(listed.map((l) => l.id)).size).toBe(listed.length);
    for (const l of listed) expect(MISSIONS[l.id]?.day, l.id).toBe(l.day);
    expect(listed.length).toBe(ms.length);
  });
  it('a morning email is signed by a real NPC (or an obvious bot)', () => {
    const names = Object.values(NPCS).map((n) => n.name);
    for (const d of DAYS) {
      const who = d.email.from.replace(/\s*[(<].*$/, '');
      expect(names.includes(who) || /Bot|Jira|Calendar|System/.test(who), `day ${d.day}: ${who}`).toBe(true);
    }
  });
  it('the review of a stage requires something, so it is never the first thing you can do that day', () => {
    for (const m of ms.filter((x) => x.kind === 'review')) expect(m.requires?.length, m.id).toBeGreaterThan(0);
  });
});

describe('background coworkers (user rule: no beards or big curly hair)', async () => {
  const { NOT_FOR_EXTRAS, LOOKS } = await import('../src/game/crew');
  it('the excluded looks exist and are not used by any main character either', () => {
    for (const l of NOT_FOR_EXTRAS) expect(LOOKS).toContain(l);
    for (const n of Object.values(NPCS)) expect(NOT_FOR_EXTRAS, n.id).not.toContain(n.look);
  });
});

describe("Bank flirts with Copter only when they're alone (user rule)", async () => {
  const banter = (await import('../src/content/banter.json')).default;
  const { aloneInCeoSuite, isPrivate } = await import('../src/game/routineLogic');
  it('private skits are only Bank ↔ Copter, alternate speakers and fit a bubble', () => {
    expect(banter.privateChats.length).toBeGreaterThanOrEqual(3);
    for (const c of banter.privateChats) {
      expect([c.a, c.b].sort()).toEqual(['bank', 'copter']);
      c.lines.forEach((l, i) => {
        expect(l.who).toBe(i % 2 ? 'b' : 'a');
        expect(l.en.length).toBeLessThanOrEqual(80);
        expect(l.vi.length).toBeGreaterThan(0);
      });
    }
  });
  it('never "alone" while the player or anyone else is inside the CEO suite', () => {
    const tile = fc.record({ x: fc.integer({ min: 0, max: 39 }), y: fc.integer({ min: 0, max: 27 }) });
    fc.assert(
      fc.property(tile, fc.array(tile, { maxLength: 30 }), (player, others) => {
        const alone = aloneInCeoSuite(player, others);
        expect(alone).toBe(!isPrivate(player) && !others.some(isPrivate));
      }),
      { numRuns: 3000 },
    );
  });
  it('Bank sits in the inner office, Copter guards the outer one (CEO inside, assistant outside)', () => {
    const bank = NPC_LAYOUT.find((n) => n.id === 'bank')!;
    const copter = NPC_LAYOUT.find((n) => n.id === 'copter')!;
    const door = 31;
    expect(isPrivate(bank) && isPrivate(copter)).toBe(true);
    expect(copter.x - door).toBeLessThan(bank.x - door);
  });
});

describe('zoom snaps to whole numbers (bug: pixel art "breaks" after pinch-zoom on phones)', async () => {
  const { snapZoom, clampZoom } = await import('../src/game/camera');
  it('a snapped zoom ≥ 2 is an integer and still inside the allowed range', () => {
    fc.assert(
      fc.property(fc.double({ min: 0.1, max: 20, noNaN: true }), fc.integer({ min: 320, max: 3000 }), fc.integer({ min: 320, max: 2000 }), (z, w, h) => {
        const s = snapZoom(z, w, h);
        if (s >= 2) expect(Number.isInteger(s)).toBe(true);
        expect(clampZoom(s, w, h)).toBe(s);
      }),
      { numRuns: 5000 },
    );
  });
});

describe('vocab split across files (vocab.json + content/vocab/*.json)', async () => {
  const base = (await import('../src/content/vocab.json')).default as { id: string; term: string }[];
  const extra = Object.values(import.meta.glob<{ default: { id: string; term: string }[] }>('../src/content/vocab/*.json', { eager: true })).flatMap((m) => m.default);
  it('no id or term appears twice across all vocab files (parallel writers can clash)', () => {
    const all = [...base, ...extra];
    expect(new Set(all.map((v) => v.id)).size).toBe(all.length);
    expect(new Set(all.map((v) => v.term.toLowerCase())).size).toBe(all.length);
  });
});

import { chibiPal, chibiFrame, CHIBI, CHIBI_WALK } from '../src/game/chibi';
describe('player chibi sprite', () => {
  it('derives a full palette from any profile (old saves without fields included)', () => {
    const p = chibiPal(null);
    expect(p.hairStyle).toBe('short');
    expect(chibiPal({ name: 'A', gender: 'female', skin: '#ffffff', hair: '#000000', hairStyle: 'bun', shirt: '#123456', glasses: true }).female).toBe(true);
  });
  it('walk frames are distinct from the idle frame and fit the sheet', () => {
    expect(CHIBI_WALK.every((i) => i > 0 && i < CHIBI.cols)).toBe(true);
    expect(new Set(CHIBI_WALK.map((i) => chibiFrame('down', i))).size).toBe(CHIBI_WALK.length);
    expect(chibiFrame('left', 0)).toBe('left-0');
  });
});

import { forSpeech } from '../src/speech/tts';
describe('speech text cleanup', () => {
  it('never reads emoji aloud and keeps the words', () => {
    expect(forSpeech('morning 👋 opened it')).toBe('morning, opened it');
    expect(forSpeech('😉 Off the record?')).toBe('Off the record?');
    expect(forSpeech('less work 👍')).toBe('less work');
    expect(forSpeech('thanks! 🚀 go')).toBe('thanks! go');
  });
  it('a line break without punctuation ends the sentence', () => {
    expect(forSpeech('Numbers, not adjectives\nCopter')).toBe('Numbers, not adjectives. Copter');
    expect(forSpeech('Hi,\nCopter')).toBe('Hi, Copter');
  });
});

// Tiếng nền văn phòng: có file xì xào, và không làm vỡ game ở trình duyệt không có Web Audio
describe('office ambience', () => {
  it('ships the murmur loop and is a no-op without AudioContext', async () => {
    const { existsSync } = await import('node:fs');
    expect(existsSync('public/audio/ambience/office-murmur.mp3')).toBe(true);
    const { setAmbience, setAmbienceRoom, setAmbienceVolume } = await import('../src/speech/ambience');
    expect(() => {
      setAmbience(true);
      setAmbienceRoom(0.4);
      setAmbienceVolume(0.8);
      setAmbienceVolume(NaN);
      setAmbience(false);
    }).not.toThrow();
  });
});

// QA1 (bug report): các lỗi chức năng đã sửa
describe('QA1 regressions', () => {
  it('reloading mid-mission and answering again does not farm XP', async () => {
    const { useGame } = await import('../src/store/gameStore');
    const xp0 = useGame.getState().xp;
    useGame.getState().recordAnswer(25, true, undefined, 'm1:n1');
    useGame.getState().recordAnswer(25, true, undefined, 'm1:n1');
    expect(useGame.getState().xp).toBe(xp0 + 25);
    // trả lời sai (0 điểm) rồi chọn lại đúng vẫn được điểm
    useGame.getState().recordAnswer(0, true, undefined, 'm1:n2');
    useGame.getState().recordAnswer(12, false, undefined, 'm1:n2');
    expect(useGame.getState().xp).toBe(xp0 + 37);
  });

  it('nicknames are cut by visible characters, never in the middle of an emoji, and without trailing spaces', async () => {
    const { cleanName, NAME_MAX } = await import('../src/ui/Screens');
    expect(cleanName('abcdefghijklm z')).toBe('abcdefghijklm');
    const e = cleanName('a😀😀😀😀😀😀😀😀😀😀😀😀😀😀😀');
    expect(e.endsWith('😀')).toBe(true);
    expect(Array.from(e).length).toBeLessThanOrEqual(NAME_MAX);
    expect(cleanName('👩‍💻👩‍💻👩‍💻 dev')).toBe('👩‍💻👩‍💻👩‍💻 dev');
  });

  it('Day 1 report-back to the mentor only opens after laptop, VPN and GitHub are done', async () => {
    const { missionById } = await import('../src/content');
    expect(missionById('s1-report-back')!.requires).toEqual(expect.arrayContaining(['s1-hr-laptop', 's1-it-vpn', 's1-d1-github-username']));
    expect(missionById('s1-hr-laptop')!.requires).toContain('s1-meet-mentor');
  });
});

describe('QA2 regressions', () => {
  it('bubbles never leave the visible band: above if it fits, else below if it fits, else pinned under the top limit', async () => {
    const { bubblePlacement } = await import('../src/game/funLogic');
    fc.assert(
      fc.property(
        fc.integer({ min: 0, max: 600 }),
        fc.integer({ min: 10, max: 40 }),
        fc.integer({ min: 8, max: 60 }),
        fc.integer({ min: 0, max: 600 }),
        fc.integer({ min: 0, max: 600 }),
        (feet, head, bh, top, room) => {
          const bottom = top + room;
          const { y, flip } = bubblePlacement(feet, feet - head, bh, top, bottom);
          if (flip) {
            expect(y + bh + 3).toBeLessThanOrEqual(bottom);
            expect(feet - head - bh - 3).toBeLessThan(top); // chỉ lật khi trên đầu không đủ chỗ
          } else expect(y - bh - 3).toBeGreaterThanOrEqual(top);
        },
      ),
      { numRuns: 3000 },
    );
  });

  it('stacked bubbles never overlap, flipped ones included (bug: two-person chats drawn on top of each other)', async () => {
    const { stackBox } = await import('../src/game/funLogic');
    const box = fc.record({
      x: fc.integer({ min: 0, max: 200 }),
      y: fc.integer({ min: 0, max: 300 }),
      bw: fc.integer({ min: 20, max: 90 }),
      bh: fc.integer({ min: 8, max: 30 }),
      flip: fc.boolean(),
    });
    const span = (b: { y: number; bh: number; flip: boolean }) => (b.flip ? [b.y, b.y + b.bh + 3] : [b.y - b.bh - 3, b.y]);
    fc.assert(
      fc.property(fc.array(box, { maxLength: 6 }), (raw) => {
        const placed: (typeof raw)[number][] = [];
        for (const b of raw) placed.push({ ...b, y: stackBox(b.x, b.y, b.bw, b.bh, b.flip, placed) });
        for (let i = 0; i < placed.length; i++)
          for (let j = 0; j < i; j++) {
            const a = placed[i], b = placed[j];
            if (Math.abs(a.x - b.x) >= (a.bw + b.bw) / 2 + 1) continue;
            const [at, ab] = span(a), [bt, bb] = span(b);
            expect(ab <= bt - 1 || at >= bb + 1, JSON.stringify([a, b])).toBe(true);
          }
      }),
      { numRuns: 2000 },
    );
  });

  it('walkers keep their chosen route and do not step straight back (bug: NPCs dithering A-B-A)', async () => {
    const { nextStep } = await import('../src/game/routineLogic');
    const { buildGrid } = await import('../src/game/grid');
    const g = buildGrid();
    const memo = {} as Parameters<typeof nextStep>[4];
    let at = { x: 2, y: 11 };
    const goal = { x: 30, y: 11 };
    const seen: string[] = [];
    for (let i = 0; i < 200 && !(at.x === goal.x && at.y === goal.y); i++) {
      // đám đông thay đổi mỗi bước, nhưng không ai chắn đúng ô kế tiếp
      const avoid = new Set<string>([`${at.x + 3},${at.y + 1}`, `${at.x + 5},${at.y - 1}`]);
      const n = nextStep(at, [goal], g, avoid, memo, 0);
      expect(n).not.toBe(null);
      if (n === 'wait' || !n) continue;
      memo.prev = at;
      seen.push(`${n.x},${n.y}`);
      at = n;
    }
    expect(at).toEqual(goal);
    expect(new Set(seen).size).toBe(seen.length); // không đi lại ô cũ
  });
});
