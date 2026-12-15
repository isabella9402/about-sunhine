import { describe, expect, it } from 'vitest';
import fc from 'fast-check';
import { buildGrid, walkable } from '../src/game/grid';
import { EXTRAS, PROPS_LAYOUT } from '../src/game/map';
import { choosePlan, exitOf, isPrivate, officePois, routeTo } from '../src/game/routineLogic';

const g = buildGrid();
const pois = officePois(PROPS_LAYOUT, g);
const seated = EXTRAS.filter((e) => !e.walkTo);

describe('office routine (coworkers walk around)', () => {
  it('there is something to do in every kind of spot', () => {
    expect(new Set(pois.map((p) => p.kind)).size).toBeGreaterThanOrEqual(6);
  });

  it('every spot is a walkable public tile', () => {
    for (const p of pois) {
      expect(walkable(g, p.tile.x, p.tile.y), `${p.kind} ${p.tile.x},${p.tile.y}`).toBe(true);
      expect(isPrivate(p.tile)).toBe(false);
    }
  });

  it('every seated coworker can stand up into the aisle', () => {
    for (const e of seated) expect(exitOf(e, e.dir, g), `${e.x},${e.y}`).not.toBeNull();
  });

  it('from every desk, every spot and every other desk can be reached (and back)', () => {
    const exits = seated.map((e) => exitOf(e, e.dir, g)!);
    for (const a of exits) {
      for (const p of pois) expect(routeTo(a, [p.tile], g), `${a.x},${a.y} → ${p.kind} ${p.tile.x},${p.tile.y}`).not.toBeNull();
      for (const b of exits) expect(routeTo(a, [b], g)).not.toBeNull();
    }
  });

  it('a plan never targets a taken spot and never visits yourself', () => {
    fc.assert(
      fc.property(
        fc.integer({ min: 0, max: 2 ** 31 }),
        fc.integer({ min: 0, max: seated.length - 1 }),
        fc.subarray(pois.map((p) => `${p.tile.x},${p.tile.y}`)),
        fc.subarray(seated.map((_, i) => i)),
        (seed, me, taken, visitable) => {
          let s = seed;
          const rng = () => ((s = (s * 1103515245 + 12345) % 2 ** 31) / 2 ** 31);
          const plan = choosePlan(rng, me, pois, new Set(taken), visitable);
          if (!plan) return taken.length === pois.length && visitable.every((i) => i === me);
          if (plan.kind === 'visit') return plan.who !== me && visitable.includes(plan.who);
          return !taken.includes(`${plan.poi.tile.x},${plan.poi.tile.y}`);
        },
      ),
    );
  });
});
