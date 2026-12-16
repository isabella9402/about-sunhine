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

/** Các cặp người ngồi cùng hàng, cách nhau tối đa `maxDx` ô: những người có thể quay sang tán gẫu với nhau */
export function neighborPairs(seats: readonly P[], maxDx = 2): [number, number][] {
  const out: [number, number][] = [];
  for (let i = 0; i < seats.length; i++)
    for (let j = i + 1; j < seats.length; j++) {
      const a = seats[i];
      const b = seats[j];
      if (a.y === b.y && a.x !== b.x && Math.abs(a.x - b.x) <= maxDx) out.push([i, j]);
    }
  return out;
}

/** Hướng quay mặt từ a sang b (ưu tiên trục dài hơn) */
export function faceToward(a: P, b: P): 'left' | 'right' | 'up' | 'down' {
  const dx = b.x - a.x;
  const dy = b.y - a.y;
  if (Math.abs(dx) >= Math.abs(dy) && dx !== 0) return dx > 0 ? 'right' : 'left';
  return dy > 0 ? 'down' : 'up';
}

export const EXTRA_NAMES = [
  'Nhi', 'Minh', 'Trang', 'Huy', 'Thảo', 'Nam', 'Vy', 'Khoa', 'Mai Anh', 'Tuấn', 'Hà', 'Phúc', 'Quân', 'Ngọc', 'Dũng', 'Lan',
  'Tom', 'Emma', 'Kenji', 'Priya', 'Somchai', 'Nok', 'Lucas', 'Sofia', 'Arjun', 'Yuna', 'Daniel', 'Mei',
];
export const EXTRA_ROLES = ['Dev', 'QA', 'Designer', 'BA', 'PM', 'DevOps', 'Data', 'Mobile Dev'];

/** Số giả ngẫu nhiên xác định (mulberry32) */
export function seededRng(seed: number) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export const hashString = (s: string) => {
  let h = 2166136261;
  for (const ch of s) h = Math.imul(h ^ ch.codePointAt(0)!, 16777619) >>> 0;
  return h;
};

/** Tên + vai trò ngẫu nhiên (nhưng cố định theo seed) cho n đồng nghiệp; tên không trùng nhau khi n ≤ số tên có sẵn */
export function extraNames(seed: number, n: number): { name: string; role: string }[] {
  const rng = seededRng(seed);
  const pool = [...EXTRA_NAMES];
  for (let i = pool.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1));
    [pool[i], pool[j]] = [pool[j], pool[i]];
  }
  return Array.from({ length: n }, (_, i) => ({
    name: pool[i % pool.length] + (i >= pool.length ? ` ${Math.floor(i / pool.length) + 1}` : ''),
    role: EXTRA_ROLES[Math.floor(rng() * EXTRA_ROLES.length)],
  }));
}

/**
 * Chỗ đặt bong bóng thoại (toạ độ thế giới). Bình thường bong bóng nằm trên đầu (đáy ở aboveY);
 * nếu đỉnh bong bóng vướng giới hạn trên (đáy HUD / mép trên màn hình) thì lật xuống dưới chân.
 * Nếu dưới chân cũng không đủ chỗ (thẻ nhiệm vụ / mép dưới màn hình ở `bottom`) thì giữ ở trên,
 * kéo xuống vừa sát giới hạn trên: thà che đầu người nói một chút còn hơn bị cắt mất chữ.
 */
export function bubblePlacement(
  feetY: number,
  aboveY: number,
  bh: number,
  hudBottom: number,
  bottom = Infinity,
): { y: number; flip: boolean } {
  const top = Math.max(0, hudBottom);
  if (aboveY - bh - 3 >= top) return { y: aboveY, flip: false };
  if (feetY + 1 + bh + 3 <= bottom) return { y: feetY + 1, flip: true };
  return { y: top + bh + 3, flip: false };
}

/** Hộp bong bóng đã đặt: tâm x, đáy (mũi nhọn) y, rộng, cao */
export interface BubbleBox { x: number; y: number; bw: number; bh: number }
/** Đẩy bong bóng mới lên trên các bong bóng cũ mà nó đè lên; trả về y (đáy) mới */
export function stackY(x: number, y: number, bw: number, bh: number, older: readonly BubbleBox[]): number {
  return stackBox(x, y, bw, bh, false, older.map((b) => ({ ...b, flip: false })));
}

/**
 * Xếp chồng bong bóng mới tránh mọi bong bóng cũ (cả bong bóng lật xuống dưới chân):
 * bong bóng thường đẩy lên trên, bong bóng lật đẩy xuống dưới. Trả về y (mũi nhọn) mới.
 * Bong bóng thường chiếm [y-bh-3, y]; bong bóng lật chiếm [y, y+bh+3].
 */
export function stackBox(
  x: number,
  y: number,
  bw: number,
  bh: number,
  flip: boolean,
  older: readonly (BubbleBox & { flip: boolean })[],
): number {
  const span = (b: { y: number; bh: number; flip: boolean }) => (b.flip ? [b.y, b.y + b.bh + 3] : [b.y - b.bh - 3, b.y]);
  for (let pass = 0; pass <= older.length; pass++) {
    let moved = false;
    for (const b of older) {
      if (Math.abs(b.x - x) >= (bw + b.bw) / 2 + 1) continue;
      const [t, btm] = span(b);
      const [mt, mb] = span({ y, bh, flip });
      if (mb > t - 1 && mt < btm + 1) {
        y = flip ? btm + 2 : t - 2;
        moved = true;
      }
    }
    if (!moved) break;
  }
  return y;
}
