// Lịch sinh hoạt của đồng nghiệp: các "điểm đến" trong văn phòng (máy nước, máy in, pantry…)
// và cách chọn việc tiếp theo. Tách khỏi Phaser để kiểm thử được.
import type { Dir } from './art';
import { DELTA, walkable, type Grid } from './grid';
import type { PropPlacement } from './map';
import { findPath, type P } from './pathfinding';

export type PoiKind =
  | 'water' | 'printer' | 'coffee' | 'snack' | 'arcade' | 'pingpong' | 'books' | 'rest'
  | 'whiteboard' | 'foosball' | 'standing' | 'call' | 'selfie' | 'bike';

export const POI_ART: Record<string, PoiKind> = {
  waterCooler: 'water',
  printer: 'printer',
  coffeeCounter: 'coffee',
  vending: 'snack',
  fridge: 'snack',
  arcade: 'arcade',
  pingpong: 'pingpong',
  bookshelf: 'books',
  sofa: 'rest',
  beanbagPink: 'rest',
  beanbagBlue: 'rest',
  beanbagYellow: 'rest',
  armchair: 'rest',
  whiteboard: 'whiteboard',
  foosball: 'foosball',
  standDesk: 'standing',
  booth: 'call',
  helloBoard: 'selfie',
  bikeRack: 'bike',
};

export interface Poi {
  kind: PoiKind;
  /** ô đứng */
  tile: P;
  /** hướng nhìn vào đồ vật */
  face: Dir;
}

/** Phòng CEO là chỗ riêng: đồng nghiệp không tự đi vào */
export const isPrivate = (t: P) => t.x >= 32 && t.y <= 9;

/** Mọi ô đứng cạnh một đồ vật "có việc để làm" */
export function officePois(props: PropPlacement[], g: Grid): Poi[] {
  const out: Poi[] = [];
  const seen = new Set<string>();
  for (const p of props) {
    const kind = POI_ART[p.art];
    if (!kind) continue;
    for (let dy = 0; dy < (p.fh ?? 1); dy++)
      for (let dx = 0; dx < (p.fw ?? 1); dx++)
        for (const [dir, d] of Object.entries(DELTA) as [Dir, P][]) {
          const t = { x: p.x + dx - d.x, y: p.y + dy - d.y };
          const k = `${t.x},${t.y}`;
          if (seen.has(k) || !walkable(g, t.x, t.y) || isPrivate(t)) continue;
          seen.add(k);
          out.push({ kind, tile: t, face: dir });
        }
  }
  return out;
}

/** Ô lối đi kề chỗ ngồi để đứng dậy (ưu tiên phía sau lưng, tức là ngược hướng nhìn bàn) */
export function exitOf(seat: P, face: Dir, g: Grid): P | null {
  const back = DELTA[face];
  const order: P[] = [{ x: -back.x, y: -back.y }, { x: 1, y: 0 }, { x: -1, y: 0 }, { x: 0, y: 1 }, { x: 0, y: -1 }];
  for (const d of order) {
    const t = { x: seat.x + d.x, y: seat.y + d.y };
    if (walkable(g, t.x, t.y) && !isPrivate(t)) return t;
  }
  return null;
}

/** Ô đứng dậy của nhân vật chính: như exitOf nhưng được phép ở trong phòng CEO (Bank, Copter) */
export function npcExit(seat: P, face: Dir, g: Grid): P | null {
  const back = DELTA[face];
  const order: P[] = [{ x: -back.x, y: -back.y }, { x: 1, y: 0 }, { x: -1, y: 0 }, { x: 0, y: 1 }, { x: 0, y: -1 }];
  for (const d of order) {
    const t = { x: seat.x + d.x, y: seat.y + d.y };
    if (walkable(g, t.x, t.y)) return t;
  }
  return null;
}

export type Plan = { kind: 'poi'; poi: Poi } | { kind: 'visit'; who: number } | { kind: 'stroll'; tile: P };

/**
 * Chọn việc tiếp theo cho đồng nghiệp `me`: đi tới một điểm đến chưa ai đứng,
 * hoặc ghé bàn một đồng nghiệp khác đang ngồi để hỏi chuyện.
 */
export function choosePlan(
  rng: () => number,
  me: number,
  pois: Poi[],
  taken: Set<string>,
  visitable: number[],
  strollTiles: P[] = [],
): Plan | null {
  // thỉnh thoảng chỉ đi dạo một vòng tới chỗ ngẫu nhiên, để không lặp mãi vài lối quen
  if (strollTiles.length && rng() < 0.22) {
    const t = strollTiles[Math.floor(rng() * strollTiles.length)];
    if (!taken.has(`${t.x},${t.y}`)) return { kind: 'stroll', tile: t };
  }
  const free = pois.filter((p) => !taken.has(`${p.tile.x},${p.tile.y}`));
  const others = visitable.filter((i) => i !== me);
  if (others.length && (rng() < 0.3 || !free.length)) return { kind: 'visit', who: others[Math.floor(rng() * others.length)] };
  if (!free.length) return null;
  // chọn loại trước rồi mới chọn chỗ, để máy nước (nhiều ô) không át máy in (ít ô)
  const kinds = [...new Set(free.map((p) => p.kind))];
  const kind = kinds[Math.floor(rng() * kinds.length)];
  const spots = free.filter((p) => p.kind === kind);
  return { kind: 'poi', poi: spots[Math.floor(rng() * spots.length)] };
}

/** Đường đi trên lưới (không tính ô xuất phát), tránh các ô `avoid` */
export function routeTo(from: P, goals: P[], g: Grid, avoid: Set<string> = new Set()): P[] | null {
  return findPath(from, goals, (x, y) => walkable(g, x, y) && !avoid.has(`${x},${y}`), g.w, g.h);
}

/** Đường đi đã chọn của một người (để không đổi ý mỗi bước) */
export interface RouteMemo {
  route?: P[];
  for?: string;
  /** ô vừa rời: không quay đầu bước ngược lại ngay */
  prev?: P;
}

/**
 * Bước tiếp theo khi đi tới goals. Bám theo đường đã chọn chừng nào ô kế tiếp còn trống
 * (không tính lại đường mỗi bước theo đám đông thay đổi, vốn làm nhân vật đi tới đi lui);
 * chỉ tìm đường mới khi bị chắn. Đường mới mà bắt quay ngược về ô vừa rời thì đứng chờ
 * ('wait') vài lần trước đã. null: không có đường.
 */
export function nextStep(from: P, goals: P[], g: Grid, avoid: Set<string>, memo: RouteMemo, tries: number): P | 'wait' | null {
  const gk = goals.map((q) => `${q.x},${q.y}`).join(';');
  const free = (q: P) => walkable(g, q.x, q.y) && !avoid.has(`${q.x},${q.y}`);
  if (memo.for === gk && memo.route?.length) {
    const n = memo.route[0];
    if (Math.abs(n.x - from.x) + Math.abs(n.y - from.y) === 1 && free(n)) {
      memo.route = memo.route.slice(1);
      return n;
    }
  }
  const sameTrip = memo.for === gk;
  memo.route = undefined;
  const path = routeTo(from, goals, g, avoid);
  if (!path || !path.length) return null;
  if (sameTrip && memo.prev && path[0].x === memo.prev.x && path[0].y === memo.prev.y && tries < 2) return 'wait';
  memo.route = path.slice(1);
  memo.for = gk;
  return path[0];
}

/** Bank và Copter chỉ có hai người trong dãy phòng CEO: người chơi và mọi người khác đều ở ngoài */
export const aloneInCeoSuite = (player: P, others: readonly P[]) => !isPrivate(player) && others.every((o) => !isPrivate(o));

/** Các ô lối đi công cộng (không phải phòng CEO) để đi dạo */
export function strollTiles(g: Grid): P[] {
  const out: P[] = [];
  for (let y = 0; y < g.h; y++) for (let x = 0; x < g.w; x++) if (walkable(g, x, y) && !isPrivate({ x, y })) out.push({ x, y });
  return out;
}
