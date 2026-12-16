// Bong bóng thoại không lặp lại nhàm chán; con bug không bao giờ chui vào tường
import { describe, expect, it } from 'vitest';
import fc from 'fast-check';
import { ShuffleBag, bugSpawn, bugStep } from '../src/game/funLogic';
import { buildGrid, walkable } from '../src/game/grid';
import { MAP_H, MAP_W } from '../src/game/map';

const rngFrom = (xs: number[]) => {
  let i = 0;
  return () => xs[i++ % xs.length];
};
const unit = fc.array(fc.double({ min: 0, max: 0.999999, noNaN: true }), { minLength: 1, maxLength: 30 });

describe('ShuffleBag', () => {
  it('each round of n draws is a permutation, and the same item never comes twice in a row', () => {
    fc.assert(
      fc.property(fc.integer({ min: 1, max: 9 }), unit, fc.integer({ min: 1, max: 6 }), (n, rs, rounds) => {
        const items = Array.from({ length: n }, (_, i) => i);
        const bag = new ShuffleBag(items, rngFrom(rs));
        const draws = Array.from({ length: n * rounds }, () => bag.next());
        for (let r = 0; r < rounds; r++) expect([...draws.slice(r * n, r * n + n)].sort((a, b) => a - b)).toEqual(items);
        if (n > 1) for (let k = 1; k < draws.length; k++) expect(draws[k]).not.toBe(draws[k - 1]);
      }),
    );
  });
  it('refuses an empty list (would loop forever / return undefined)', () => {
    expect(() => new ShuffleBag([])).toThrow();
  });
});

describe('the office bug', () => {
  const g = buildGrid();
  const walkables: { x: number; y: number }[] = [];
  for (let y = 0; y < MAP_H; y++) for (let x = 0; x < MAP_W; x++) if (walkable(g, x, y)) walkables.push({ x, y });

  it('every step lands on a walkable tile next to it (exhaustive over all tiles × rng buckets)', () => {
    for (const p of walkables)
      for (const r of [0, 0.26, 0.51, 0.76, 0.999999]) {
        const q = bugStep(g, p, () => r);
        expect(walkable(g, q.x, q.y)).toBe(true);
        expect(Math.abs(q.x - p.x) + Math.abs(q.y - p.y)).toBe(1);
      }
  });

  it('spawns on a walkable tile at least 6 tiles from the player, wherever the player stands', () => {
    fc.assert(
      fc.property(fc.constantFrom(...walkables), fc.double({ min: 0, max: 0.999999, noNaN: true }), (pl, r) => {
        const b = bugSpawn(g, pl, () => r)!;
        expect(walkable(g, b.x, b.y)).toBe(true);
        expect(Math.abs(b.x - pl.x) + Math.abs(b.y - pl.y)).toBeGreaterThanOrEqual(6);
      }),
    );
  });

  it('on a map with no walkable tile the bug simply does not spawn', () => {
    const full = buildGrid([], [], 3, 3);
    full.solid.forEach((row) => row.fill(true));
    expect(bugSpawn(full, { x: 1, y: 1 })).toBeNull();
    expect(bugStep(full, { x: 1, y: 1 })).toEqual({ x: 1, y: 1 });
  });
});

import { faceToward, neighborPairs } from '../src/game/funLogic';
import { EXTRAS } from '../src/game/map';
import banter from '../src/content/banter.json';
import { NPCS } from '../src/content';
import { NPC_LAYOUT } from '../src/game/map';

describe('coworkers talking to each other', () => {
  const pt = fc.record({ x: fc.integer({ min: 0, max: 39 }), y: fc.integer({ min: 0, max: 27 }) });

  it('neighborPairs: same row, distinct seats, within reach, no duplicates or self-pairs', () => {
    fc.assert(
      fc.property(fc.array(pt, { maxLength: 20 }), fc.integer({ min: 1, max: 4 }), (seats, maxDx) => {
        const ps = neighborPairs(seats, maxDx);
        const keys = new Set<string>();
        for (const [i, j] of ps) {
          expect(i).toBeLessThan(j);
          expect(seats[i].y).toBe(seats[j].y);
          const dx = Math.abs(seats[i].x - seats[j].x);
          expect(dx).toBeGreaterThan(0);
          expect(dx).toBeLessThanOrEqual(maxDx);
          expect(keys.has(`${i},${j}`)).toBe(false);
          keys.add(`${i},${j}`);
        }
        // đầy đủ: mọi cặp thỏa điều kiện đều được liệt kê
        let expected = 0;
        for (let i = 0; i < seats.length; i++)
          for (let j = i + 1; j < seats.length; j++)
            if (seats[i].y === seats[j].y && seats[i].x !== seats[j].x && Math.abs(seats[i].x - seats[j].x) <= maxDx) expected++;
        expect(ps.length).toBe(expected);
      }),
    );
  });

  it('the real office has coworkers who sit close enough to chat', () => {
    const seated = EXTRAS.filter((e) => !e.walkTo);
    expect(neighborPairs(seated).length).toBeGreaterThan(0);
  });

  it('faceToward points from a to b along the dominant axis (and is consistent both ways)', () => {
    const opposite = { left: 'right', right: 'left', up: 'down', down: 'up' } as const;
    fc.assert(
      fc.property(pt, pt, (a, b) => {
        fc.pre(a.x !== b.x || a.y !== b.y);
        const d = faceToward(a, b);
        const dx = b.x - a.x;
        const dy = b.y - a.y;
        if (d === 'right') expect(dx).toBeGreaterThan(0);
        if (d === 'left') expect(dx).toBeLessThan(0);
        if (d === 'down') expect(dy).toBeGreaterThan(0);
        if (d === 'up') expect(dy).toBeLessThan(0);
        if (Math.abs(dx) !== Math.abs(dy)) expect(faceToward(b, a)).toBe(opposite[d]);
      }),
    );
  });

  it('NPC skits: both NPCs exist on the map, lines alternate speakers and fit a bubble', () => {
    for (const c of [...banter.npcChats, ...banter.npcVisits]) {
      for (const id of [c.a, c.b]) {
        expect(NPCS[id], id).toBeDefined();
        expect(NPC_LAYOUT.some((n) => n.id === id), id).toBe(true);
      }
      expect(c.lines.length).toBeGreaterThanOrEqual(2);
      c.lines.forEach((l, k) => {
        expect(l.who).toBe(k % 2 ? 'b' : 'a');
        expect(l.en.length).toBeLessThanOrEqual(80);
        expect(l.vi.length).toBeGreaterThan(0);
      });
    }
    for (const chat of banter.chats) {
      expect(chat).toHaveLength(2);
      for (const l of chat) expect(l.en.length).toBeLessThanOrEqual(80);
    }
  });
});

import { EXTRA_NAMES, extraNames } from '../src/game/funLogic';
import { NPCS as ALL_NPCS } from '../src/content';

describe('random coworker names', () => {
  it('names are unique, deterministic per seed, and never clash with a main character', () => {
    const main = new Set(Object.values(ALL_NPCS).map((n) => n.name.toLowerCase()));
    fc.assert(
      fc.property(fc.integer(), fc.integer({ min: 0, max: 80 }), (seed, n) => {
        const a = extraNames(seed, n);
        expect(a).toHaveLength(n);
        expect(new Set(a.map((x) => x.name)).size).toBe(n);
        expect(extraNames(seed, n)).toEqual(a);
        for (const x of a) expect(main.has(x.name.toLowerCase())).toBe(false);
      }),
    );
  });
  it('the office has enough names for everyone', () => {
    expect(EXTRA_NAMES.length).toBeGreaterThanOrEqual(EXTRAS.length);
  });
});

// Lỗi đã sửa: bong bóng của các nhân vật đứng gần nhau đè lên nhau
describe('speech bubbles never overlap', () => {
  it('a new bubble is pushed above every older bubble it would cover', async () => {
    const { stackY } = await import('../src/game/funLogic');
    const box = fc.record({ x: fc.integer({ min: 0, max: 600 }), y: fc.integer({ min: 40, max: 400 }), bw: fc.integer({ min: 20, max: 100 }), bh: fc.integer({ min: 8, max: 30 }) });
    fc.assert(
      fc.property(fc.array(box, { maxLength: 5 }), box, (raw, me) => {
        // các bong bóng cũ đã được xếp không chồng nhau
        const older: typeof raw = [];
        for (const b of raw) older.push({ ...b, y: stackY(b.x, b.y, b.bw, b.bh, older) });
        const y = stackY(me.x, me.y, me.bw, me.bh, older);
        for (const b of older) {
          const h = Math.abs(b.x - me.x) < (me.bw + b.bw) / 2 + 1;
          const v = y > b.y - b.bh - 3 - 1 && y - me.bh - 3 < b.y + 1;
          expect(h && v).toBe(false);
        }
      }),
    );
  });
});
