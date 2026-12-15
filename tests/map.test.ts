// Bất biến bản đồ, kiểm tra vét cạn trên toàn bộ ô của bản đồ (hiện 40×28) (chứng minh cho bố cục hiện tại).
import { describe, expect, it } from 'vitest';
import { EXTRAS, MAP_H, MAP_W, NPC_LAYOUT, PLAYER_START, PROPS_LAYOUT, WALL_ROWS } from '../src/game/map';
import { PROPS, T } from '../src/game/art';
import { buildGrid, canTalkFrom, talkSpots, walkable } from '../src/game/grid';
import { findPath } from '../src/game/pathfinding';
import { WALL_DECOR, decorSpan } from '../src/game/wallDecor';
import { NPCS } from '../src/content';

const g = buildGrid();

/** Mọi ô đi được tới từ vị trí xuất phát */
function reachable() {
  const seen = new Set<string>([`${PLAYER_START.x},${PLAYER_START.y}`]);
  const q = [PLAYER_START];
  while (q.length) {
    const c = q.shift()!;
    for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
      const n = { x: c.x + dx, y: c.y + dy };
      if (walkable(g, n.x, n.y) && !seen.has(`${n.x},${n.y}`)) {
        seen.add(`${n.x},${n.y}`);
        q.push(n);
      }
    }
  }
  return seen;
}

describe('office map', () => {
  it('every prop and NPC lies inside the map, below the wall', () => {
    for (const p of PROPS_LAYOUT) {
      expect(PROPS[p.art], p.art).toBeDefined();
      expect(p.x >= 0 && p.x + (p.fw ?? 1) <= MAP_W, `${p.art}@${p.x}`).toBe(true);
      expect(p.y >= WALL_ROWS && p.y + (p.fh ?? 1) <= MAP_H, `${p.art}@${p.y}`).toBe(true);
    }
    for (const n of NPC_LAYOUT) expect(n.x >= 0 && n.x < MAP_W && n.y >= WALL_ROWS && n.y < MAP_H).toBe(true);
  });

  it('an NPC only shares its tile with a chair (sitting at a desk), no two NPCs share a tile, every NPC exists', () => {
    for (const n of NPC_LAYOUT) {
      const under = PROPS_LAYOUT.filter((p) => n.x >= p.x && n.x < p.x + (p.fw ?? 1) && n.y >= p.y && n.y < p.y + (p.fh ?? 1));
      expect(under.every((p) => p.art.startsWith('chair')), `${n.id} stands on ${under.map((p) => p.art)}`).toBe(true);
      expect(NPCS[n.id], n.id).toBeDefined();
    }
    expect(new Set(NPC_LAYOUT.map((n) => `${n.x},${n.y}`)).size).toBe(NPC_LAYOUT.length);
  });

  it('player starts on a walkable tile', () => {
    expect(walkable(g, PLAYER_START.x, PLAYER_START.y)).toBe(true);
  });

  // Lỗi đã sửa: cái ghế chặn cửa phòng họp nên không vào được để nói chuyện với Copter.
  it('every NPC can be talked to from a tile reachable from the start', () => {
    const r = reachable();
    for (const n of NPC_LAYOUT) {
      const spots = talkSpots(g, n).filter((s) => r.has(`${s.x},${s.y}`));
      expect(spots.length, `${n.id} is unreachable`).toBeGreaterThan(0);
      expect(findPath(PLAYER_START, spots, (x, y) => walkable(g, x, y), MAP_W, MAP_H), n.id).not.toBeNull();
    }
  });

  it('every walkable tile is reachable from the start (no sealed-off pockets)', () => {
    const r = reachable();
    const pockets: string[] = [];
    for (let y = 0; y < MAP_H; y++) for (let x = 0; x < MAP_W; x++) if (walkable(g, x, y) && !r.has(`${x},${y}`)) pockets.push(`${x},${y}`);
    expect(pockets).toEqual([]);
  });

  it('counter talk spots are exactly two tiles away across a counter tile', () => {
    for (const n of NPC_LAYOUT)
      for (const s of talkSpots(g, n)) {
        const d = Math.abs(s.x - n.x) + Math.abs(s.y - n.y);
        expect([1, 2]).toContain(d);
        if (d === 2) expect(g.counter[(s.y + n.y) / 2][(s.x + n.x) / 2]).toBe(true);
        expect(canTalkFrom(g, s, n)).toBe(true);
      }
  });

  // Lỗi đã sửa: chữ trên tường chồng lên nhau (DOING đè DONE, SUNSHINE đè cửa sổ, SHIP IT đè IT HELPDESK).
  it('wall decorations stay inside the wall and never overlap', () => {
    const spans = WALL_DECOR.map((d) => ({ d, s: decorSpan(d) })).sort((a, b) => a.s[0] - b.s[0]);
    for (const { d, s } of spans) expect(s[0] >= 0 && s[1] <= MAP_W * T, JSON.stringify(d)).toBe(true);
    for (let i = 1; i < spans.length; i++)
      expect(spans[i].s[0], `${JSON.stringify(spans[i - 1].d)} overlaps ${JSON.stringify(spans[i].d)}`).toBeGreaterThanOrEqual(spans[i - 1].s[1]);
  });

  it('background coworkers sit on a chair/stool, never on an NPC; walkers only cross walkable tiles', () => {
    const npcTiles = new Set(NPC_LAYOUT.map((n) => `${n.x},${n.y}`));
    for (const e of EXTRAS) {
      if (!e.walkTo) {
        const under = PROPS_LAYOUT.filter((p) => e.x >= p.x && e.x < p.x + (p.fw ?? 1) && e.y >= p.y && e.y < p.y + (p.fh ?? 1));
        expect(under.length === 1 && /^(chair|stool)/.test(under[0].art), `extra@${e.x},${e.y} on ${under.map((p) => p.art)}`).toBe(true);
        expect(npcTiles.has(`${e.x},${e.y}`)).toBe(false);
        continue;
      }
      expect(e.x === e.walkTo.x || e.y === e.walkTo.y).toBe(true);
      const n = Math.max(Math.abs(e.walkTo.x - e.x), Math.abs(e.walkTo.y - e.y));
      for (let k = 0; k <= n; k++) {
        const x = e.x + Math.sign(e.walkTo.x - e.x) * k;
        const y = e.y + Math.sign(e.walkTo.y - e.y) * k;
        expect(walkable(g, x, y), `walker crosses ${x},${y}`).toBe(true);
      }
    }
  });
});
