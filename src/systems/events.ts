import { EVENTS } from '../content';
import type { Mission } from '../content/types';

/** Tối đa số sự kiện bất ngờ mỗi ngày, và khoảng nghỉ tối thiểu giữa hai sự kiện (ms) */
export const EVENTS_PER_DAY = 2;
export const EVENT_GAP_MS = 60_000;
/** Mỗi lần kiểm tra (12 giây/lần) có xác suất này để bật một sự kiện */
export const EVENT_CHANCE = 0.18;

/** Sự kiện hợp với stage hiện tại và chưa từng làm */
export const eligibleEvents = (stage: number, completed: string[], all: Mission[] = Object.values(EVENTS)) =>
  all.filter((e) => e.stage <= stage && (e.maxStage ?? Infinity) >= stage && !completed.includes(e.id));

export interface EventClock {
  day: number;
  eventDay: number;
  eventsToday: number;
  sinceLast: number;
  roll: number;
}
/** Có bật sự kiện ở lần kiểm tra này không */
export const shouldFire = (c: EventClock) =>
  (c.eventDay !== c.day || c.eventsToday < EVENTS_PER_DAY) && c.sinceLast >= EVENT_GAP_MS && c.roll < EVENT_CHANCE;

export const pickEvent = (pool: Mission[], roll: number): Mission | null => (pool.length ? pool[Math.min(pool.length - 1, Math.floor(roll * pool.length))] : null);
