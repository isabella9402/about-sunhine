import type { PlayerProfile } from '../content/types';
import { DIRS, type Dir } from './art';

/** Nhân vật người chơi kiểu "Chibi viền đậm": vẽ pixel bằng code theo hồ sơ (da, tóc, áo, kính) */
export interface ChibiPal {
  skin: string;
  hair: string;
  shirt: string;
  pants: string;
  hairStyle: 'short' | 'long' | 'bun' | 'bald' | 'spiky';
  female: boolean;
  glasses: boolean;
  accent: string;
}

export const CHIBI = { frameW: 19, frameH: 28, footY: 27, cols: 5 } as const;
/** Khung: cột 0 đứng yên, cột 1–4 bốn bước đi */
export const chibiFrame = (d: Dir, i: number) => (i === 0 ? `${d}-0` : `${d}-w${i - 1}`);
export const CHIBI_WALK = [1, 2, 3, 4];

const OL = '#1d1630';

export function chibiPal(p?: PlayerProfile | null): ChibiPal {
  const female = p?.gender === 'female';
  return {
    skin: p?.skin ?? '#f6dcc4',
    hair: p?.hair ?? '#1a1a1a',
    shirt: p?.shirt ?? '#5b6ee1',
    pants: female ? '#3d3a5c' : '#2d2d44',
    hairStyle: p?.hairStyle ?? (female ? 'long' : 'short'),
    female,
    glasses: !!p?.glasses,
    accent: '#ffcf4a',
  };
}

/** Làm tối (f<1) hoặc sáng (f>1) màu hex */
export const shade = (hex: string, f: number) => {
  const n = parseInt(hex.slice(1, 7), 16);
  const ch = (v: number) => Math.max(0, Math.min(255, Math.round(f < 1 ? v * f : v + (255 - v) * (f - 1))));
  return `rgb(${ch(n >> 16)},${ch((n >> 8) & 255)},${ch(n & 255)})`;
};

type G = CanvasRenderingContext2D;

/** Vẽ một khung. `step` 0 = đứng yên, 1–4 = bước đi. Hướng trái vẽ bằng cách lật hướng phải. */
export function drawChibi(g: G, p: ChibiPal, dir: Dir, step = 0) {
  if (dir === 'left') {
    g.save();
    g.translate(CHIBI.frameW, 0);
    g.scale(-1, 1);
    drawChibi(g, p, 'right', step);
    g.restore();
    return;
  }
  const R = (x: number, y: number, w: number, h: number, c: string) => {
    g.fillStyle = c;
    g.fillRect(x, y, w, h);
  };
  // nhịp bước: chân trái/phải luân phiên, người nhún 1px ở bước 2 và 4
  const leg = step === 1 ? 1 : step === 3 ? -1 : 0;
  const ox = 2;
  const oy = 2 + (step === 2 || step === 4 ? 1 : 0);
  const fy = 2; // chân luôn chạm đất
  const shirtD = shade(p.shirt, 0.8);

  // bóng dưới chân
  g.fillStyle = 'rgba(20,14,40,0.22)';
  g.fillRect(ox + 3, fy + 24, 9, 2);

  if (dir === 'right') {
    // chân: đứng thì khép, bước thì dạng trước-sau
    const lc = p.female ? p.skin : p.pants, lc2 = p.female ? shade(p.skin, 0.9) : shade(p.pants, 0.8);
    if (leg === 0) { R(ox + 5, fy + 21, 6, 4, OL); R(ox + 6, fy + 21, 2, 3, lc); R(ox + 8, fy + 21, 2, 3, lc2); }
    else { R(ox + 4, fy + 21, 8, 3, OL); R(ox + 5, fy + 21, 2, 2, lc); R(ox + 9, fy + 21, 2, 2, lc2); R(ox + 4, fy + 24, 3, 1, OL); R(ox + 9, fy + 24, 3, 1, OL); }
    // thân
    R(ox + 4, oy + 15, 8, 7, OL); R(ox + 5, oy + 15, 6, 6, p.shirt); R(ox + 5, oy + 19, 6, 2, shirtD);
    if (p.female) { R(ox + 4, oy + 20, 8, 3, OL); R(ox + 5, oy + 20, 6, 2, p.pants); }
    // tay vung
    const ay = oy + 16;
    R(ox + 7 + leg, ay, 2, 4, shade(p.shirt, 0.72)); R(ox + 7 + leg, ay + 4, 2, 1, p.skin);
    // đầu
    R(ox, oy + 1, 15, 14, OL); R(ox + 1, oy, 13, 1, OL);
    R(ox + 1, oy + 1, 13, 13, p.skin); R(ox + 1, oy + 12, 13, 2, shade(p.skin, 0.9));
    // tóc: phủ đỉnh và phía sau gáy, mái ngắn phía trước
    if (p.hairStyle !== 'bald') {
      R(ox + 1, oy + 1, 13, 5, p.hair); R(ox + 1, oy + 6, 6, 4, p.hair); R(ox + 1, oy + 10, 4, 2, p.hair);
      R(ox + 11, oy + 6, 3, 1, p.hair); R(ox + 4, oy + 2, 5, 1, shade(p.hair, 1.25));
      if (p.hairStyle === 'spiky') { R(ox + 3, oy - 1, 2, 1, OL); R(ox + 7, oy - 1, 2, 1, OL); R(ox + 11, oy - 1, 2, 1, OL); }
      if (p.hairStyle === 'bun') { R(ox, oy - 2, 6, 4, OL); R(ox + 1, oy - 1, 4, 3, p.hair); }
      if (p.hairStyle === 'long' || p.female) { R(ox - 1, oy + 6, 4, 11, OL); R(ox, oy + 6, 3, 10, p.hair); }
    }
    // tai, mắt, má
    R(ox + 7, oy + 9, 1, 2, shade(p.skin, 0.82));
    R(ox + 10, oy + 8, 2, 3, OL); R(ox + 11, oy + 8, 1, 1, '#fff');
    R(ox + 11, oy + 11, 2, 1, '#ff9aa8');
    if (p.glasses) { R(ox + 9, oy + 7, 4, 1, OL); R(ox + 9, oy + 7, 1, 4, OL); R(ox + 13, oy + 8, 1, 1, OL); }
    return;
  }

  const back = dir === 'up';
  // chân
  const lY = leg > 0 ? -1 : 0, rY = leg < 0 ? -1 : 0;
  if (p.female) {
    R(ox + 5, fy + 21 + lY, 2, 3, p.skin); R(ox + 8, fy + 21 + rY, 2, 3, p.skin);
    R(ox + 4, fy + 21, 1, 3, OL); R(ox + 7, fy + 21, 1, 3, OL); R(ox + 10, fy + 21, 1, 3, OL);
  } else {
    R(ox + 4, fy + 21, 7, 3, OL); R(ox + 5, fy + 21, 2, 2 + lY, p.pants); R(ox + 8, fy + 21, 2, 2 + rY, p.pants);
  }
  R(ox + 4, fy + 24 + lY, 3, 1, OL); R(ox + 8, fy + 24 + rY, 3, 1, OL);
  // thân
  R(ox + 3, oy + 15, 9, 7, OL); R(ox + 4, oy + 15, 7, 6, p.shirt); R(ox + 4, oy + 19, 7, 2, shirtD);
  if (p.female) { R(ox + 3, oy + 20, 9, 3, OL); R(ox + 4, oy + 20, 7, 2, p.pants); }
  if (!back) {
    R(ox + 6, oy + 15, 3, 1, shade(p.shirt, 1.35)); // cổ áo
    R(ox + 7, oy + 16, 1, 2, p.accent); R(ox + 6, oy + 18, 3, 2, '#fff'); R(ox + 6, oy + 18, 3, 1, p.accent); // thẻ nhân viên
  }
  // tay vung nhẹ
  R(ox + 2, oy + 16 + lY, 1, 4, OL); R(ox + 12, oy + 16 + rY, 1, 4, OL);
  R(ox + 2, oy + 19 + lY, 1, 1, p.skin); R(ox + 12, oy + 19 + rY, 1, 1, p.skin);
  // đầu
  R(ox, oy + 1, 15, 14, OL); R(ox + 1, oy, 13, 1, OL);
  R(ox + 1, oy + 1, 13, 13, p.skin); R(ox + 1, oy + 12, 13, 2, shade(p.skin, 0.9));
  const long = p.hairStyle === 'long' || p.female;
  if (p.hairStyle !== 'bald') {
    if (p.hairStyle === 'spiky') { R(ox + 2, oy - 1, 2, 1, OL); R(ox + 6, oy - 1, 3, 1, OL); R(ox + 11, oy - 1, 2, 1, OL); }
    if (p.hairStyle === 'bun') { R(ox + 4, oy - 3, 7, 4, OL); R(ox + 5, oy - 2, 5, 3, p.hair); R(ox + 6, oy - 2, 2, 1, shade(p.hair, 1.25)); }
    if (back) {
      R(ox + 1, oy + 1, 13, long ? 13 : 10, p.hair);
      R(ox + 4, oy + 2, 5, 1, shade(p.hair, 1.25));
    } else {
      R(ox + 1, oy + 1, 13, 5, p.hair); R(ox + 1, oy + 6, 2, 3, p.hair); R(ox + 12, oy + 6, 2, 3, p.hair);
      R(ox + 4, oy + 6, 3, 1, p.hair); R(ox + 3, oy + 2, 4, 1, shade(p.hair, 1.25));
    }
    if (long) { R(ox - 1, oy + 6, 3, 11, OL); R(ox, oy + 6, 2, 10, p.hair); R(ox + 13, oy + 6, 3, 11, OL); R(ox + 13, oy + 6, 2, 10, p.hair); }
  }
  if (back) return;
  // mặt
  for (const ex of [ox + 4, ox + 9]) { R(ex, oy + 8, 2, 3, OL); R(ex, oy + 8, 1, 1, '#fff'); }
  R(ox + 3, oy + 11, 2, 1, '#ff9aa8'); R(ox + 10, oy + 11, 2, 1, '#ff9aa8');
  R(ox + 7, oy + 12, 1, 1, shade(p.skin, 0.6));
  if (p.glasses) { R(ox + 3, oy + 7, 4, 1, OL); R(ox + 8, oy + 7, 4, 1, OL); R(ox + 3, oy + 7, 1, 4, OL); R(ox + 11, oy + 7, 1, 4, OL); R(ox + 7, oy + 8, 1, 1, OL); }
}

/** Cả bảng sprite: hàng = hướng (down, left, right, up), cột = đứng yên + 4 bước */
export function chibiSheet(p: ChibiPal): HTMLCanvasElement {
  const c = document.createElement('canvas');
  c.width = CHIBI.frameW * CHIBI.cols;
  c.height = CHIBI.frameH * DIRS.length;
  const g = c.getContext('2d')!;
  DIRS.forEach((d, r) => {
    for (let i = 0; i < CHIBI.cols; i++) {
      g.save();
      g.translate(i * CHIBI.frameW, r * CHIBI.frameH);
      drawChibi(g, p, d, i);
      g.restore();
    }
  });
  return c;
}
