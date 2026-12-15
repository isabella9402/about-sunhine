import { describe, expect, it } from 'vitest';
import fc from 'fast-check';
import { EVENTS, MISSIONS, missionById } from '../src/content';
import { EVENTS_PER_DAY, EVENT_GAP_MS, eligibleEvents, pickEvent, shouldFire } from '../src/systems/events';
import type { Mission } from '../src/content/types';

const ev = (id: string, stage: number, maxStage?: number) => ({ id, stage, maxStage }) as Mission;

describe('surprise events', () => {
  it('event ids never collide with mission ids, and use the ev- prefix and day 0', () => {
    for (const e of Object.values(EVENTS)) {
      expect(MISSIONS[e.id], e.id).toBeUndefined();
      expect(e.id.startsWith('ev-'), e.id).toBe(true);
      expect(e.day, e.id).toBe(0);
      expect(e.kind, e.id).toBe('side');
      expect(e.requires ?? [], e.id).toEqual([]);
      expect(e.stage <= (e.maxStage ?? 99), e.id).toBe(true);
      expect(missionById(e.id)).toBe(e);
    }
  });
  it('only events of the current stage range that were not done yet are eligible', () => {
    const pool = [ev('a', 1, 2), ev('b', 3), ev('c', 1)];
    fc.assert(
      fc.property(fc.integer({ min: 1, max: 9 }), fc.subarray(['a', 'b', 'c']), (stage, done) => {
        for (const e of eligibleEvents(stage, done, pool)) {
          expect(e.stage <= stage && (e.maxStage ?? 99) >= stage).toBe(true);
          expect(done).not.toContain(e.id);
        }
      }),
    );
  });
  it('never more than EVENTS_PER_DAY a day, never sooner than the gap, and a new day resets the count', () => {
    fc.assert(
      fc.property(fc.integer({ min: 1, max: 40 }), fc.integer({ min: 0, max: 40 }), fc.integer({ min: 0, max: 5 }), fc.nat(200_000), fc.double({ min: 0, max: 1, noNaN: true }), (day, eventDay, n, since, roll) => {
        const fire = shouldFire({ day, eventDay, eventsToday: n, sinceLast: since, roll });
        if (since < EVENT_GAP_MS) expect(fire).toBe(false);
        if (eventDay === day && n >= EVENTS_PER_DAY) expect(fire).toBe(false);
      }),
    );
    expect(shouldFire({ day: 3, eventDay: 2, eventsToday: 9, sinceLast: EVENT_GAP_MS, roll: 0 })).toBe(true);
  });
  it('picking always returns a member of the pool (or nothing from an empty pool)', () => {
    const pool = [ev('a', 1), ev('b', 1), ev('c', 1)];
    fc.assert(fc.property(fc.double({ min: 0, max: 1, noNaN: true }), (r) => {
      expect(pool).toContain(pickEvent(pool, r));
    }));
    expect(pickEvent([], 0.5)).toBeNull();
  });
});
