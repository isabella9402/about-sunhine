import { describe, expect, it } from 'vitest';
import fc from 'fast-check';
import { findPath, type P } from '../src/game/pathfinding';

/** Khoảng cách BFS tham chiếu (cài đặt độc lập) */
function refDist(grid: boolean[][], s: P, goals: P[]) {
  const h = grid.length;
  const w = grid[0].length;
  const dist = Array.from({ length: h }, () => Array(w).fill(Infinity));
  dist[s.y][s.x] = 0;
  const q = [s];
  for (let i = 0; i < q.length; i++) {
    const c = q[i];
    for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
      const x = c.x + dx;
      const y = c.y + dy;
      if (x >= 0 && y >= 0 && x < w && y < h && grid[y][x] && dist[y][x] === Infinity) {
        dist[y][x] = dist[c.y][c.x] + 1;
        q.push({ x, y });
      }
    }
  }
  return Math.min(...goals.map((g) => dist[g.y][g.x]));
}

const world = fc
  .record({ w: fc.integer({ min: 1, max: 9 }), h: fc.integer({ min: 1, max: 9 }) })
  .chain(({ w, h }) =>
    fc.record({
      grid: fc.array(fc.array(fc.boolean(), { minLength: w, maxLength: w }), { minLength: h, maxLength: h }),
      start: fc.record({ x: fc.nat(w - 1), y: fc.nat(h - 1) }),
      goals: fc.array(fc.record({ x: fc.nat(w - 1), y: fc.nat(h - 1) }), { minLength: 1, maxLength: 4 }),
    }),
  );

describe('findPath (BFS) properties', () => {
  it('returns a valid shortest path to a goal, or null exactly when no goal is reachable', () => {
    fc.assert(
      fc.property(world, ({ grid, start, goals }) => {
        const w = grid[0].length;
        const h = grid.length;
        grid[start.y][start.x] = true; // người chơi luôn đứng trên ô đi được
        const path = findPath(start, goals, (x, y) => grid[y][x], w, h);
        const best = refDist(grid, start, goals.filter((g) => grid[g.y][g.x] || (g.x === start.x && g.y === start.y)));
        if (path === null) return best === Infinity;
        // hợp lệ: từng bước kề nhau, đi trên ô trống, kết thúc ở một đích
        let prev = start;
        for (const p of path) {
          if (Math.abs(p.x - prev.x) + Math.abs(p.y - prev.y) !== 1) return false;
          if (!grid[p.y][p.x]) return false;
          prev = p;
        }
        if (!goals.some((g) => g.x === prev.x && g.y === prev.y)) return false;
        // ngắn nhất
        return path.length === best;
      }),
      { numRuns: 3000 },
    );
  });

  it('path never includes the start tile', () => {
    fc.assert(
      fc.property(world, ({ grid, start, goals }) => {
        grid[start.y][start.x] = true;
        const path = findPath(start, goals, (x, y) => grid[y][x], grid[0].length, grid.length) ?? [];
        return path.every((p) => !(p.x === start.x && p.y === start.y));
      }),
    );
  });
});
