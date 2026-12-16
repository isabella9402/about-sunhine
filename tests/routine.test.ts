import { describe, expect, it } from 'vitest';
import fc from 'fast-check';
import { buildGrid, walkable } from '../src/game/grid';
import { EXTRAS, PROPS_LAYOUT } from '../src/game/map';
import { choosePlan, exitOf, isPrivate, officePois, routeTo, strollTiles } from '../src/game/routineLogic';
import banter from '../src/content/banter.json';

const g = buildGrid();
const pois = officePois(PROPS_LAYOUT, g);
const seated = EXTRAS.filter((e) => !e.walkTo);

describe('office routine (coworkers walk around)', () => {
  it('there is something to do in every kind of spot', () => {
    expect(new Set(pois.map((p) => p.kind)).size).toBeGreaterThanOrEqual(6);
  });

  // Lỗi đã sửa: đồng nghiệp chỉ đi vài lối quen (máy nước ↔ máy in) nên văn phòng trông đơ
  it('coworkers also stroll to random public tiles, reachable from the start, and every spot kind has lines', () => {
    const strolls = strollTiles(g);
    fc.assert(
      fc.property(fc.array(fc.double({ min: 0, max: 0.999, noNaN: true }), { minLength: 4, maxLength: 4 }), (rs) => {
        let i = 0;
        const plan = choosePlan(() => rs[i++ % rs.length], 0, pois, new Set(), [], strolls);
        if (plan?.kind === 'stroll') {
          expect(walkable(g, plan.tile.x, plan.tile.y)).toBe(true);
          expect(isPrivate(plan.tile)).toBe(false);
        }
      }),
    );
    expect(choosePlan(() => 0.1, 0, pois, new Set(), [], strolls)?.kind).toBe('stroll');
    for (const k of new Set(pois.map((p) => p.kind))) expect((banter.activities as Record<string, unknown[]>)[k]?.length ?? 0, k).toBeGreaterThanOrEqual(2);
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

// Người dùng: "các nhân vật chính không hề di chuyển, chỉ ở đúng 1 khu vực và hầu như không giao tiếp"
describe('main characters walk around and visit each other', () => {
  it('every main character can stand up and reach the office, and every visit skit has a spot to stand', async () => {
    const { NPC_LAYOUT, PLAYER_START } = await import('../src/game/map');
    const { npcExit } = await import('../src/game/routineLogic');
    const { talkSpots } = await import('../src/game/grid');
    const exits = new Map(NPC_LAYOUT.map((n) => [n.id, npcExit(n, n.dir, g)]));
    for (const n of NPC_LAYOUT) {
      const e = exits.get(n.id);
      expect(e, n.id).not.toBeNull();
      expect(routeTo(e!, [PLAYER_START], g), n.id).not.toBeNull();
    }
    expect(banter.npcVisits.length).toBeGreaterThanOrEqual(20);
    const visitors = new Set(banter.npcVisits.map((c) => c.a));
    expect(visitors.size).toBeGreaterThanOrEqual(10);
    for (const c of banter.npcVisits) {
      const host = NPC_LAYOUT.find((n) => n.id === c.b)!;
      const spots = talkSpots(g, host);
      expect(spots.length, c.b).toBeGreaterThan(0);
      expect(spots.some((s) => routeTo(exits.get(c.a)!, [s], g) !== null), `${c.a}->${c.b}`).toBe(true);
    }
  });
});

// Người dùng: "cho người chơi ngồi vào bàn của mình được không?"
describe('player desk', () => {
  it('the gaming chair sits at the player desk, next to a tile reachable from the entrance', async () => {
    const { PLAYER_DESK, PLAYER_START } = await import('../src/game/map');
    expect(PROPS_LAYOUT.some((p) => p.art === 'chairGamer' && p.x === PLAYER_DESK.x && p.y === PLAYER_DESK.y)).toBe(true);
    expect(PROPS_LAYOUT.some((p) => p.art === 'deskGenZ' && p.y === PLAYER_DESK.y + 1 && p.x <= PLAYER_DESK.x && PLAYER_DESK.x < p.x + (p.fw ?? 1))).toBe(true);
    const near = [{ x: 0, y: -1 }, { x: 1, y: 0 }, { x: -1, y: 0 }].map((d) => ({ x: PLAYER_DESK.x + d.x, y: PLAYER_DESK.y + d.y })).filter((t) => walkable(g, t.x, t.y));
    expect(near.some((t) => routeTo(PLAYER_START, [t], g) !== null)).toBe(true);
  });
});
