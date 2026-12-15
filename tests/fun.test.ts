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
