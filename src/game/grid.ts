// Lưới va chạm của văn phòng, tách khỏi Phaser để kiểm thử được.
import type { Dir } from './art';
import { MAP_H, MAP_W, NPC_LAYOUT, PROPS_LAYOUT, WALL_ROWS, type NpcPlacement, type PropPlacement } from './map';
import type { P } from './pathfinding';

export const DELTA: Record<Dir, P> = { down: { x: 0, y: 1 }, up: { x: 0, y: -1 }, left: { x: -1, y: 0 }, right: { x: 1, y: 0 } };

export interface Grid {
  w: number;
  h: number;
  solid: boolean[][];
  /** ô quầy: nói chuyện qua được với NPC đứng phía sau */
  counter: boolean[][];
  npcAt: Map<string, string>;
}

export function buildGrid(props: PropPlacement[] = PROPS_LAYOUT, npcs: NpcPlacement[] = NPC_LAYOUT, w = MAP_W, h = MAP_H): Grid {
  const solid = Array.from({ length: h }, (_, y) => Array.from({ length: w }, () => y < WALL_ROWS));
  const counter = Array.from({ length: h }, () => Array.from({ length: w }, () => false));
  for (const p of props) {
    if (p.solid === false) continue;
    for (let dy = 0; dy < (p.fh ?? 1); dy++)
      for (let dx = 0; dx < (p.fw ?? 1); dx++) {
        solid[p.y + dy][p.x + dx] = true;
        if (p.counter) counter[p.y + dy][p.x + dx] = true;
      }
  }
  const npcAt = new Map<string, string>();
  for (const n of npcs) {
    npcAt.set(`${n.x},${n.y}`, n.id);
    solid[n.y][n.x] = true;
  }
  return { w, h, solid, counter, npcAt };
}

export const walkable = (g: Grid, x: number, y: number) => x >= 0 && y >= 0 && x < g.w && y < g.h && !g.solid[y][x];

/** Các ô mà từ đó có thể nói chuyện với NPC (kề bên, hoặc cách một ô quầy) */
export function talkSpots(g: Grid, n: P): P[] {
  const spots: P[] = [];
  for (const d of Object.values(DELTA)) {
    const a = { x: n.x + d.x, y: n.y + d.y };
    if (walkable(g, a.x, a.y)) spots.push(a);
    else if (g.counter[a.y]?.[a.x]) {
      const b = { x: n.x + d.x * 2, y: n.y + d.y * 2 };
      if (walkable(g, b.x, b.y)) spots.push(b);
    }
  }
  return spots;
}

export const canTalkFrom = (g: Grid, t: P, n: P) => talkSpots(g, n).some((s) => s.x === t.x && s.y === t.y);
