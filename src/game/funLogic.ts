// Logic thuần cho bong bóng thoại & con bug (không phụ thuộc Phaser)
import { DELTA, walkable, type Grid } from './grid';
import type { P } from './pathfinding';

/**
 * "Túi xáo trộn": rút hết mọi phần tử theo thứ tự ngẫu nhiên rồi mới xáo lại,
 * và không bao giờ rút trùng hai lần liền nhau (kể cả ở chỗ nối giữa hai lượt).
 */
export class ShuffleBag<T> {
  private bag: T[] = [];
  private last: T | undefined;
  constructor(
    private readonly items: readonly T[],
    private readonly rng: () => number = Math.random,
  ) {
    if (items.length === 0) throw new Error('ShuffleBag needs at least one item');
  }
  next(): T {
    if (this.bag.length === 0) {
      this.bag = [...this.items];
      for (let i = this.bag.length - 1; i > 0; i--) {
        const j = Math.floor(this.rng() * (i + 1));
        [this.bag[i], this.bag[j]] = [this.bag[j], this.bag[i]];
      }
      // phần tử rút ra trước tiên nằm ở cuối mảng: nếu trùng với lần trước thì đổi chỗ
      if (this.bag.length > 1 && this.bag[this.bag.length - 1] === this.last) [this.bag[0], this.bag[this.bag.length - 1]] = [this.bag[this.bag.length - 1], this.bag[0]];
    }
    this.last = this.bag.pop()!;
    return this.last;
  }
}

/** Bước đi tiếp theo của con bug: một ô kề đi được, hoặc đứng yên nếu bị kẹt */
export function bugStep(g: Grid, at: P, rng: () => number = Math.random): P {
  const options = Object.values(DELTA)
    .map((d) => ({ x: at.x + d.x, y: at.y + d.y }))
    .filter((p) => walkable(g, p.x, p.y));
  if (options.length === 0) return at;
  return options[Math.floor(rng() * options.length) % options.length];
}

/** Chỗ xuất hiện của con bug: ô đi được, cách người chơi ít nhất `minDist` ô (nếu còn chỗ như vậy) */
export function bugSpawn(g: Grid, avoid: P, rng: () => number = Math.random, minDist = 6): P | null {
  const all: P[] = [];
  for (let y = 0; y < g.h; y++) for (let x = 0; x < g.w; x++) if (walkable(g, x, y)) all.push({ x, y });
  const far = all.filter((p) => Math.abs(p.x - avoid.x) + Math.abs(p.y - avoid.y) >= minDist);
  const pool = far.length ? far : all;
  if (!pool.length) return null;
  return pool[Math.floor(rng() * pool.length) % pool.length];
}
