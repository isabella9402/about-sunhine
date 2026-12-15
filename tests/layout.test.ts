// Các bất biến ngầm của bố cục văn phòng (trước đây chỉ "trông có vẻ đúng" khi nhìn ảnh chụp)
import { describe, expect, it } from 'vitest';
import { PROPS, T } from '../src/game/art';
import { MAP_W, PROPS_LAYOUT, WALL_ROWS } from '../src/game/map';
import { WALL_DECOR, decorSpan } from '../src/game/wallDecor';

const fp = (p: (typeof PROPS_LAYOUT)[number]) => {
  const out: string[] = [];
  for (let dy = 0; dy < (p.fh ?? 1); dy++) for (let dx = 0; dx < (p.fw ?? 1); dx++) out.push(`${p.x + dx},${p.y + dy}`);
  return out;
};

describe('office layout invariants', () => {
  it('every placed prop has art', () => {
    for (const p of PROPS_LAYOUT) expect(PROPS[p.art], p.art).toBeDefined();
  });

  it('no two solid props claim the same tile', () => {
    const owner = new Map<string, string>();
    const clashes: string[] = [];
    for (const p of PROPS_LAYOUT) {
      if (p.solid === false) continue;
      for (const k of fp(p)) {
        if (owner.has(k)) clashes.push(`${k}: ${owner.get(k)} vs ${p.art}`);
        owner.set(k, p.art);
      }
    }
    expect(clashes).toEqual([]);
  });

  it("a prop's art never spills sideways out of its footprint (no drawing over the neighbour's tile)", () => {
    const spill = PROPS_LAYOUT.filter((p) => PROPS[p.art].w > (p.fw ?? 1) * T).map((p) => `${p.art}@${p.x},${p.y}`);
    expect(spill).toEqual([]);
  });

  it('wall decor is never hidden behind a tall prop standing against the wall', () => {
    // đồ ở hàng sát tường cao hơn phần sàn sẽ vẽ chồng lên tường: phần đó không được che đồ trang trí
    const wallBottom = WALL_ROWS * T;
    const hidden: string[] = [];
    for (const p of PROPS_LAYOUT) {
      if (p.y !== WALL_ROWS) continue;
      const art = PROPS[p.art];
      const top = (p.y + (p.fh ?? 1)) * T - art.h; // pixel y trên cùng của hình
      if (top >= wallBottom - 8) continue; // chỉ chạm chân tường/ốp chân tường, không che gì
      const x0 = p.x * T + Math.round(((p.fw ?? 1) * T - art.w) / 2);
      const x1 = x0 + art.w;
      for (const d of WALL_DECOR) {
        const [a, b] = decorSpan(d);
        if (a < x1 && x0 < b) hidden.push(`${d.kind}@${a}-${b} behind ${p.art}@${p.x}`);
      }
    }
    expect(hidden).toEqual([]);
  });

  it('decor spans fit the wall', () => {
    for (const d of WALL_DECOR) {
      const [a, b] = decorSpan(d);
      expect(a).toBeGreaterThanOrEqual(0);
      expect(b).toBeLessThanOrEqual(MAP_W * T);
    }
  });
});
