export interface P {
  x: number;
  y: number;
}

/** BFS trên lưới: trả về danh sách ô (không gồm ô xuất phát) tới ô đích gần nhất trong `goals`. */
export function findPath(
  start: P,
  goals: P[],
  walkable: (x: number, y: number) => boolean,
  w: number,
  h: number,
): P[] | null {
  const key = (x: number, y: number) => y * w + x;
  const goalSet = new Set(goals.map((g) => key(g.x, g.y)));
  if (goalSet.has(key(start.x, start.y))) return [];
  const prev = new Map<number, number>();
  const seen = new Set([key(start.x, start.y)]);
  const queue: P[] = [start];
  const dirs = [
    [0, 1],
    [1, 0],
    [0, -1],
    [-1, 0],
  ];
  while (queue.length) {
    const cur = queue.shift()!;
    for (const [dx, dy] of dirs) {
      const nx = cur.x + dx;
      const ny = cur.y + dy;
      if (nx < 0 || ny < 0 || nx >= w || ny >= h) continue;
      const k = key(nx, ny);
      if (seen.has(k) || !walkable(nx, ny)) continue;
      seen.add(k);
      prev.set(k, key(cur.x, cur.y));
      if (goalSet.has(k)) {
        const path: P[] = [];
        let c = k;
        const s = key(start.x, start.y);
        while (c !== s) {
          path.unshift({ x: c % w, y: Math.floor(c / w) });
          c = prev.get(c)!;
        }
        return path;
      }
      queue.push({ x: nx, y: ny });
    }
  }
  return null;
}
