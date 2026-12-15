// Pixel art vẽ bằng code (không cần file ảnh). Mọi hàm ở đây là canvas thuần,
// dùng chung cho Phaser (texture bản đồ) và React (chân dung NPC trong hộp thoại).
import type { CharacterPalette } from '../content/types';

export type Ctx = CanvasRenderingContext2D;
export const T = 16; // kích thước 1 ô

const rect = (c: Ctx, x: number, y: number, w: number, h: number, col: string) => {
  c.fillStyle = col;
  c.fillRect(x, y, w, h);
};

/* ------------------------------------------------------------------ */
/* Nhân vật: khung 16×20, 4 hướng × 3 bước                              */
/* ------------------------------------------------------------------ */
export const CHAR_W = 16;
export const CHAR_H = 20;
export type Dir = 'down' | 'left' | 'right' | 'up';
export const DIRS: Dir[] = ['down', 'left', 'right', 'up'];
export const PLAYER_PALETTE: CharacterPalette = {
  skin: '#f1c27d', hair: '#1a1a1a', shirt: '#5b6ee1', pants: '#2d2d44', hairStyle: 'short',
};

function shade(hex: string, amt: number) {
  const n = parseInt(hex.slice(1), 16);
  const f = (v: number) => Math.max(0, Math.min(255, Math.round(v + amt)));
  return `#${[(n >> 16) & 255, (n >> 8) & 255, n & 255].map((v) => f(v).toString(16).padStart(2, '0')).join('')}`;
}

function mix(a: string, b: string, t: number) {
  const pa = parseInt(a.slice(1), 16), pb = parseInt(b.slice(1), 16);
  const ch = (sh: number) => Math.round(((pa >> sh) & 255) * (1 - t) + ((pb >> sh) & 255) * t);
  return `#${[16, 8, 0].map((sh) => ch(sh).toString(16).padStart(2, '0')).join('')}`;
}

/** Vẽ một khung nhân vật tại (ox, oy). Hướng phải = lật hướng trái. */
export function drawCharacter(c: Ctx, ox: number, oy: number, p: CharacterPalette, dir: Dir, step: 0 | 1 | 2) {
  if (dir === 'right') {
    c.save();
    c.translate(ox + CHAR_W, oy);
    c.scale(-1, 1);
    drawCharacter(c, 0, 0, p, 'left', step);
    c.restore();
    return;
  }
  const r = (x: number, y: number, w: number, h: number, col: string) => rect(c, ox + x, oy + y, w, h, col);
  const shoe = '#2a2433';
  const shirtD = shade(p.shirt, -34);
  const shirtL = shade(p.shirt, 28);
  const pantsD = shade(p.pants, -22);
  const hairD = shade(p.hair, -28);
  const hairL = shade(p.hair, 42);
  const skinD = shade(p.skin, -26);
  const eye = '#231d2e';
  const blush = mix(p.skin, '#ff7a8a', 0.35);

  // bóng mềm
  r(5, 18, 6, 2, 'rgba(20,16,40,0.22)');
  r(4, 18, 8, 1, 'rgba(20,16,40,0.16)');

  // chân
  if (dir === 'left') {
    const a = step === 1 ? -1 : step === 2 ? 1 : 0;
    r(6 + a, 14, 2, 4, p.pants);
    r(8 - a, 14, 2, 4, pantsD);
    r(5 + a, 17, 3, 1, shoe);
    r(7 - a, 17, 3, 1, shoe);
  } else {
    const l = step === 1 ? 1 : 0;
    const rr = step === 2 ? 1 : 0;
    r(5, 14, 3, 4 - l, p.pants);
    r(8, 14, 3, 4 - rr, p.pants);
    r(7, 14, 1, 3 - l, pantsD);
    r(10, 14, 1, 3 - rr, pantsD);
    r(5, 17 - l, 3, 1, shoe);
    r(8, 17 - rr, 3, 1, shoe);
  }

  // thân
  r(4, 9, 8, 6, p.shirt);
  r(4, 9, 1, 5, shirtL);
  r(11, 9, 1, 6, shirtD);
  r(4, 14, 8, 1, shirtD);
  if (dir === 'left') {
    const s = step === 1 ? 1 : step === 2 ? -1 : 0;
    r(6 + s, 10, 3, 4, shirtD);
    r(6 + s, 10, 1, 3, p.shirt);
    r(7 + s, 14, 2, 1, p.skin);
  } else {
    r(3, 10, 1, 4, shirtD);
    r(12, 10, 1, 4, shirtD);
    r(3, 14, 1, 1, p.skin);
    r(12, 14, 1, 1, p.skin);
    if (dir === 'down') {
      r(6, 9, 4, 1, shirtL); // cổ áo
      r(7, 9, 2, 1, p.skin);
      r(7, 11, 1, 1, shirtD); // khuy
    }
  }

  // đầu
  r(4, 2, 8, 7, p.skin);
  r(4, 8, 8, 1, skinD); // cằm
  if (dir === 'down') r(11, 3, 1, 5, skinD);

  // tóc
  const hs = p.hairStyle;
  const spikes = (xs: number[]) => xs.forEach((x) => r(x, 0, 1, 1, p.hair));
  if (dir === 'up') {
    if (hs !== 'bald') {
      r(4, 1, 8, 7, p.hair);
      r(5, 1, 3, 1, hairL);
      r(4, 7, 8, 1, hairD);
    } else {
      r(4, 2, 8, 2, skinD);
      r(5, 2, 2, 1, shade(p.skin, 18));
    }
    if (hs === 'long') r(4, 7, 8, 3, p.hair), r(4, 9, 8, 1, hairD);
    if (hs === 'bun') r(6, 0, 4, 2, hairD);
    if (hs === 'spiky') spikes([4, 6, 8, 10]);
  } else if (dir === 'down') {
    if (hs !== 'bald') {
      r(4, 1, 8, 2, p.hair);
      r(4, 3, 1, 2, p.hair);
      r(11, 3, 1, 2, p.hair);
      r(5, 3, 3, 1, p.hair); // mái
      r(5, 1, 3, 1, hairL);
      r(9, 3, 2, 1, hairD);
    } else {
      r(5, 2, 2, 1, shade(p.skin, 18));
    }
    if (hs === 'long') {
      r(3, 2, 1, 8, p.hair);
      r(12, 2, 1, 8, hairD);
      r(4, 5, 1, 4, p.hair);
      r(11, 5, 1, 4, hairD);
    }
    if (hs === 'bun') r(6, 0, 4, 2, hairD), r(7, 0, 1, 1, hairL);
    if (hs === 'spiky') spikes([4, 6, 8, 10]);
    // mặt
    r(6, 5, 1, 2, eye);
    r(9, 5, 1, 2, eye);
    r(6, 5, 1, 1, '#4a4060');
    r(9, 5, 1, 1, '#4a4060');
    r(5, 7, 1, 1, blush);
    r(10, 7, 1, 1, blush);
    r(7, 7, 2, 1, shade(p.skin, -55));
    if (p.glasses) {
      r(5, 4, 3, 1, '#2d2b3a');
      r(8, 4, 3, 1, '#2d2b3a');
      r(5, 5, 1, 1, '#2d2b3a');
      r(10, 5, 1, 1, '#2d2b3a');
      r(7, 5, 2, 1, '#2d2b3a');
    }
  } else {
    // trái
    if (hs !== 'bald') {
      r(4, 1, 8, 2, p.hair);
      r(8, 3, 4, 3, p.hair);
      r(4, 3, 2, 1, p.hair);
      r(6, 1, 3, 1, hairL);
      r(10, 4, 2, 2, hairD);
    }
    if (hs === 'long') r(9, 3, 4, 7, p.hair), r(11, 5, 2, 5, hairD);
    if (hs === 'bun') r(10, 1, 3, 3, hairD);
    if (hs === 'spiky') [5, 7, 9].forEach((x) => r(x, 0, 1, 1, p.hair));
    r(5, 5, 1, 2, eye);
    r(6, 7, 1, 1, blush);
    r(4, 7, 2, 1, shade(p.skin, -55));
    r(8, 6, 1, 1, skinD); // tai
    if (p.glasses) r(4, 4, 4, 1, '#2d2b3a'), r(4, 5, 1, 1, '#2d2b3a');
  }
}

/** Viền tối 1px quanh các pixel đặc trong vùng (x,y,w,h), không lan sang khung bên cạnh. */
export function outlineRegion(c: Ctx, x: number, y: number, w: number, h: number, col = [34, 26, 52, 235]) {
  const img = c.getImageData(x, y, w, h);
  const d = img.data;
  const solid = (i: number, j: number) => i >= 0 && j >= 0 && i < w && j < h && d[(j * w + i) * 4 + 3] > 150;
  const out: number[] = [];
  for (let j = 0; j < h; j++)
    for (let i = 0; i < w; i++) {
      if (solid(i, j)) continue;
      if (solid(i - 1, j) || solid(i + 1, j) || solid(i, j - 1) || solid(i, j + 1)) out.push(j * w + i);
    }
  for (const k of out) d.set(col, k * 4);
  c.putImageData(img, x, y);
}

/** Spritesheet 3 cột (bước) × 4 hàng (hướng), có viền */
export function drawCharacterSheet(c: Ctx, p: CharacterPalette) {
  DIRS.forEach((d, row) => {
    ([0, 1, 2] as const).forEach((s) => {
      drawCharacter(c, s * CHAR_W, row * CHAR_H, p, d, s);
      outlineRegion(c, s * CHAR_W, row * CHAR_H, CHAR_W, CHAR_H);
    });
  });
}

/* ------------------------------------------------------------------ */
/* Font pixel 3×5 cho biển hiệu                                         */
/* ------------------------------------------------------------------ */
const FONT: Record<string, string> = {
  A: '010101111101101', B: '110101110101110', C: '011100100100011', D: '110101101101110',
  E: '111100110100111', F: '111100110100100', G: '011100101101011', H: '101101111101101',
  I: '111010010010111', K: '101101110101101', L: '100100100100111', M: '101111111101101',
  N: '110101101101101', O: '010101101101010', P: '110101110100100', Q: '010101101110011',
  R: '110101110101101', S: '011100010001110', T: '111010010010010', U: '101101101101111',
  W: '101101111111101', Y: '101101010010010', ' ': '000000000000000',
  J: '001001001101010', V: '101101101101010', X: '101101010101101', Z: '111001010100111',
  '.': '000000000000010', '-': '000000111000000', '!': '010010010000010',
};
export function pixelText(c: Ctx, text: string, x: number, y: number, col: string) {
  [...text.toUpperCase()].forEach((ch, i) => {
    const g = FONT[ch] ?? FONT[' '];
    for (let k = 0; k < 15; k++) if (g[k] === '1') rect(c, x + i * 4 + (k % 3), y + Math.floor(k / 3), 1, 1, col);
  });
}
export const pixelTextWidth = (text: string) => text.length * 4 - 1;

/* ------------------------------------------------------------------ */
/* Sàn và tường                                                         */
/* ------------------------------------------------------------------ */
export type FloorKind = 'wood' | 'hr' | 'it' | 'pantry' | 'meeting' | 'mat' | 'rug' | 'chill';

export function drawFloorTile(c: Ctx, x: number, y: number, kind: FloorKind, tx: number, ty: number) {
  const r = (dx: number, dy: number, w: number, h: number, col: string) => rect(c, x + dx, y + dy, w, h, col);
  const alt = (tx + ty) % 2 === 0;
  switch (kind) {
    case 'wood': {
      // sàn gỗ sồi sáng màu
      r(0, 0, T, T, alt ? '#e9cfa3' : '#e3c89b');
      r(0, 7, T, 1, '#d4b583');
      r(0, 15, T, 1, '#d4b583');
      r((tx * 7) % 16, 0, 1, 7, '#d4b583');
      r((tx * 7 + 9) % 16, 8, 1, 7, '#d4b583');
      break;
    }
    case 'hr':
      r(0, 0, T, T, '#c7b8f0');
      if (alt) r(3, 3, 2, 2, '#d6caf6');
      else r(10, 9, 2, 2, '#b6a5e6');
      break;
    case 'it':
      // thảm ô vuông màu xanh ngọc
      r(0, 0, T, T, alt ? '#6fc3c0' : '#62b6b3');
      r(0, 0, T, 1, '#86d3d0');
      r(0, 0, 1, T, '#86d3d0');
      break;
    case 'pantry': {
      // đá terrazzo có đốm màu
      r(0, 0, T, T, '#f4f1ea');
      const dots: [number, number, string][] = [[3, 4, '#f28482'], [11, 2, '#84dcc6'], [7, 10, '#ffd166'], [13, 12, '#a0c4ff'], [2, 13, '#cdb4db']];
      dots.forEach(([dx, dy, col], i) => {
        if ((tx * 3 + ty * 5 + i) % 3 !== 0) r(dx, dy, 2, 1, col);
      });
      break;
    }
    case 'meeting':
      r(0, 0, T, T, '#7cc47f');
      if (alt) r(7, 7, 2, 2, '#8fd492');
      break;
    case 'chill':
      r(0, 0, T, T, alt ? '#d9d4ff' : '#cfc9fb');
      break;
    case 'rug': {
      // thảm cầu vồng ở khu thư giãn
      const cols = ['#ff8fab', '#ffd166', '#84dcc6', '#a0c4ff'];
      r(0, 0, T, T, cols[(tx + ty) % 4]);
      r(0, 0, T, 2, 'rgba(255,255,255,.35)');
      break;
    }
    case 'mat':
      r(0, 0, T, T, '#2b2d42');
      r(1, 1, 14, 14, '#3d405b');
      r(0, 7, T, 2, '#84dcc6');
      break;
  }
}

/** Tường phía trên (2 hàng ô) */
export function drawWall(c: Ctx, widthTiles: number) {
  const w = widthTiles * T;
  // tường trắng hiện đại, sọc màu chạy ngang, chân tường xanh mint
  rect(c, 0, 0, w, 32, '#fbfaf7');
  rect(c, 0, 0, w, 3, '#2b2d42');
  rect(c, 0, 3, w, 1, '#4a4e69');
  rect(c, 0, 25, w, 1, '#ff8fab');
  rect(c, 0, 26, w, 1, '#ffd166');
  rect(c, 0, 27, w, 3, '#84dcc6');
  rect(c, 0, 30, w, 2, '#5aa9a5');
}

export function drawWindow(c: Ctx, x: number, w: number) {
  rect(c, x, 6, w, 18, '#2b3a67');
  rect(c, x + 1, 7, w - 2, 16, '#ff9e7a');
  rect(c, x + 1, 7, w - 2, 7, '#ffc49b');
  rect(c, x + 3, 9, 3, 1, '#fff3e0');
  for (let i = 0; i < w - 4; i += 5) {
    const h = 4 + ((i * 7 + x) % 9);
    rect(c, x + 2 + i, 23 - h, 4, h, '#3b3f6b');
    if (h > 6) rect(c, x + 3 + i, 23 - h + 2, 1, 1, '#ffe08a');
  }
  rect(c, x + Math.floor(w / 2) - 1, 6, 2, 18, '#2b3a67');
  rect(c, x - 1, 24, w + 2, 2, '#cfc3ad');
}

export function drawKanban(c: Ctx, x: number) {
  rect(c, x, 5, 52, 21, '#4a4a4a');
  rect(c, x + 1, 6, 50, 19, '#f6f6f6');
  pixelText(c, 'TODO', x + 1, 7, '#888');
  pixelText(c, 'WIP', x + 21, 7, '#888');
  pixelText(c, 'DONE', x + 37, 7, '#888');
  rect(c, x + 17, 6, 1, 19, '#ccc');
  rect(c, x + 35, 6, 1, 19, '#ccc');
  const notes: [string, number, number][] = [
    ['#ffd166', 3, 14], ['#ffd166', 9, 19], ['#f28482', 3, 19], ['#f28482', 20, 14],
    ['#a0c4ff', 26, 19], ['#84dcc6', 38, 14], ['#84dcc6', 44, 14], ['#84dcc6', 38, 19],
  ];
  notes.forEach(([col, dx, dy]) => rect(c, x + dx, dy, 5, 4, col));
}

export function drawSign(c: Ctx, cx: number, text: string, bg: string, fg = '#fff') {
  const w = pixelTextWidth(text) + 6;
  const x = Math.round(cx - w / 2);
  rect(c, x, 8, w, 11, shade(bg, -40));
  rect(c, x + 1, 9, w - 2, 9, bg);
  pixelText(c, text, x + 3, 11, fg);
}

/** Biển đèn neon phát sáng */
export function drawNeon(c: Ctx, cx: number, text: string, col: string) {
  const w = pixelTextWidth(text) + 8;
  const x = Math.round(cx - w / 2);
  rect(c, x, 6, w, 15, '#1b1f3a');
  c.fillStyle = col;
  c.globalAlpha = 0.25;
  c.fillRect(x + 1, 7, w - 2, 13);
  c.globalAlpha = 1;
  // chữ sáng + quầng
  pixelText(c, text, x + 4, 11, shade(col, -60));
  pixelText(c, text, x + 4, 10, col);
  pixelText(c, text, x + 4, 10, '#fff');
  c.globalAlpha = 0.6;
  pixelText(c, text, x + 5, 10, col);
  c.globalAlpha = 1;
}

/** Poster nhỏ */
export function drawPoster(c: Ctx, x: number, text: string, bg: string, fg: string) {
  const w = pixelTextWidth(text) + 6;
  rect(c, x, 7, w, 13, shade(bg, -50));
  rect(c, x + 1, 8, w - 2, 11, bg);
  pixelText(c, text, x + 3, 11, fg);
  rect(c, x + w / 2 - 1, 5, 2, 2, '#888');
}

export function drawClock(c: Ctx, x: number) {
  rect(c, x + 1, 7, 8, 10, '#333');
  rect(c, x, 8, 10, 8, '#333');
  rect(c, x + 1, 8, 8, 8, '#fff');
  rect(c, x + 2, 9, 6, 6, '#fff');
  rect(c, x + 4, 9, 1, 4, '#222');
  rect(c, x + 5, 12, 2, 1, '#222');
}

/* ------------------------------------------------------------------ */
/* Đồ vật                                                               */
/* ------------------------------------------------------------------ */
export interface PropArt {
  w: number;
  h: number;
  draw: (c: Ctx) => void;
}

function chairArt(col: string): PropArt {
  return {
    w: 12,
    h: 12,
    draw: (c) => {
      rect(c, 1, 0, 10, 6, col);
      rect(c, 2, 1, 8, 2, shade(col, 30));
      rect(c, 0, 6, 12, 4, shade(col, -25));
      rect(c, 1, 10, 2, 2, '#222');
      rect(c, 9, 10, 2, 2, '#222');
    },
  };
}

function beanbag(col: string): PropArt {
  return {
    w: 16,
    h: 14,
    draw: (c) => {
      rect(c, 2, 3, 12, 10, col);
      rect(c, 1, 6, 14, 6, col);
      rect(c, 4, 1, 8, 3, shade(col, 20));
      rect(c, 3, 5, 4, 2, shade(col, 40));
      rect(c, 2, 12, 12, 2, shade(col, -40));
    },
  };
}

const monitor = (c: Ctx, x: number, y: number, on = true) => {
  rect(c, x, y, 14, 10, '#222');
  rect(c, x + 1, y + 1, 12, 7, on ? '#4fc3f7' : '#37474f');
  if (on) {
    rect(c, x + 2, y + 2, 6, 1, '#b3e5fc');
    rect(c, x + 2, y + 4, 8, 1, '#81d4fa');
    rect(c, x + 2, y + 6, 4, 1, '#81d4fa');
  }
  rect(c, x + 6, y + 10, 2, 2, '#333');
  rect(c, x + 4, y + 12, 6, 1, '#333');
};

export const PROPS: Record<string, PropArt> = {
  desk: {
    w: 48, h: 28,
    draw: (c) => {
      rect(c, 0, 12, 48, 12, '#b98250');
      rect(c, 0, 12, 48, 1, '#d39c66');
      rect(c, 0, 24, 48, 4, '#7a5230');
      rect(c, 2, 24, 2, 4, '#5e3f25');
      rect(c, 44, 24, 2, 4, '#5e3f25');
      monitor(c, 4, 1);
      monitor(c, 30, 1);
      rect(c, 4, 17, 14, 4, '#d0d0d0');
      rect(c, 5, 18, 12, 1, '#efefef');
      rect(c, 30, 17, 14, 4, '#d0d0d0');
      rect(c, 31, 18, 12, 1, '#efefef');
      rect(c, 21, 15, 4, 4, '#fff');
      rect(c, 22, 16, 2, 2, '#6b3e1f');
      rect(c, 25, 18, 3, 2, '#e0e0e0');
    },
  },
  chair: chairArt('#3d3d5c'),
  chairCoral: chairArt('#e76f51'),
  chairMint: chairArt('#2a9d8f'),
  chairYellow: chairArt('#e9b949'),
  beanbagPink: beanbag('#ff8fab'),
  beanbagBlue: beanbag('#7aa6ff'),
  beanbagYellow: beanbag('#ffd166'),
  pingpong: {
    w: 48, h: 30,
    draw: (c) => {
      rect(c, 2, 4, 44, 20, '#1d6fb8');
      rect(c, 3, 5, 42, 18, '#2a85d6');
      rect(c, 3, 13, 42, 1, '#fff');
      rect(c, 23, 2, 2, 24, '#eee');
      rect(c, 22, 2, 4, 1, '#999');
      rect(c, 4, 24, 3, 6, '#333');
      rect(c, 41, 24, 3, 6, '#333');
      rect(c, 10, 8, 4, 4, '#e63946');
      rect(c, 12, 12, 1, 3, '#7a4b2a');
      rect(c, 34, 15, 4, 4, '#e63946');
      rect(c, 35, 19, 1, 3, '#7a4b2a');
      rect(c, 30, 8, 2, 2, '#fff');
    },
  },
  arcade: {
    w: 16, h: 28,
    draw: (c) => {
      rect(c, 1, 0, 14, 28, '#5a189a');
      rect(c, 2, 1, 12, 4, '#ff4d6d');
      pixelText(c, 'GO', 4, 1, '#fff');
      rect(c, 2, 6, 12, 9, '#111');
      rect(c, 3, 7, 10, 7, '#00f5d4');
      rect(c, 5, 9, 2, 2, '#ffd166');
      rect(c, 9, 11, 2, 1, '#ff4d6d');
      rect(c, 1, 16, 14, 4, '#7b2cbf');
      rect(c, 4, 17, 2, 2, '#ffd166');
      rect(c, 9, 17, 2, 2, '#ff4d6d');
      rect(c, 11, 18, 2, 1, '#00f5d4');
      rect(c, 1, 26, 14, 2, '#3c096c');
    },
  },
  standDesk: {
    w: 32, h: 26,
    draw: (c) => {
      rect(c, 0, 10, 32, 5, '#f5f5f5');
      rect(c, 0, 10, 32, 1, '#fff');
      rect(c, 0, 15, 32, 1, '#cfcfcf');
      rect(c, 5, 16, 2, 10, '#555');
      rect(c, 25, 16, 2, 10, '#555');
      rect(c, 3, 25, 6, 1, '#333');
      rect(c, 23, 25, 6, 1, '#333');
      monitor(c, 9, 0);
      rect(c, 3, 11, 4, 2, '#e76f51');
      rect(c, 26, 11, 3, 3, '#84dcc6');
    },
  },
  bigPlant: {
    w: 16, h: 30,
    draw: (c) => {
      rect(c, 3, 22, 10, 8, '#f4f1ea');
      rect(c, 3, 22, 10, 1, '#fff');
      rect(c, 4, 26, 8, 1, '#ff8fab');
      rect(c, 7, 10, 2, 12, '#2e6b37');
      rect(c, 1, 4, 7, 6, '#3a9d4f');
      rect(c, 8, 0, 7, 7, '#4caf50');
      rect(c, 0, 12, 7, 5, '#43a047');
      rect(c, 9, 11, 7, 6, '#3a9d4f');
      rect(c, 3, 6, 1, 3, '#1f5e2b');
      rect(c, 11, 2, 1, 4, '#2e7d32');
    },
  },
  counterHR: {
    w: 48, h: 24,
    draw: (c) => {
      rect(c, 0, 8, 48, 10, '#f0e6d8');
      rect(c, 0, 8, 48, 1, '#fff');
      rect(c, 0, 18, 48, 6, '#8e7cc3');
      rect(c, 0, 18, 48, 1, '#6d5ca3');
      // màn hình quay về phía nhân viên (mặt sau)
      rect(c, 26, 0, 14, 10, '#2a2a2a');
      rect(c, 27, 1, 12, 7, '#3a3a3a');
      rect(c, 6, 11, 10, 6, '#fff');
      rect(c, 7, 12, 8, 1, '#999');
      rect(c, 7, 14, 6, 1, '#999');
      rect(c, 18, 12, 4, 4, '#e63946');
    },
  },
  counterIT: {
    w: 64, h: 24,
    draw: (c) => {
      rect(c, 0, 8, 64, 10, '#dfe7ef');
      rect(c, 0, 8, 64, 1, '#fff');
      rect(c, 0, 18, 64, 6, '#3a86ff');
      rect(c, 0, 18, 64, 1, '#2a6fdb');
      rect(c, 8, 0, 14, 10, '#2a2a2a');
      rect(c, 9, 1, 12, 7, '#3a3a3a');
      // laptop đang sửa
      rect(c, 36, 9, 14, 6, '#555');
      rect(c, 37, 10, 12, 4, '#4fc3f7');
      rect(c, 36, 15, 14, 2, '#888');
      // dây cáp, hộp
      rect(c, 54, 10, 6, 6, '#c8a165');
      rect(c, 54, 10, 6, 1, '#e0c08a');
      rect(c, 26, 14, 6, 1, '#222');
      rect(c, 31, 12, 1, 3, '#222');
    },
  },
  coffeeCounter: {
    w: 48, h: 26,
    draw: (c) => {
      rect(c, 0, 10, 48, 10, '#a1887f');
      rect(c, 0, 10, 48, 1, '#bcaaa4');
      rect(c, 0, 20, 48, 6, '#6d4c41');
      rect(c, 3, 22, 18, 1, '#5d4037');
      rect(c, 26, 22, 18, 1, '#5d4037');
      // máy pha cà phê
      rect(c, 4, 0, 12, 13, '#424242');
      rect(c, 5, 1, 10, 4, '#90caf9');
      rect(c, 6, 7, 2, 2, '#e53935');
      rect(c, 9, 7, 2, 2, '#66bb6a');
      rect(c, 7, 10, 6, 2, '#222');
      // bình nước + cốc
      rect(c, 22, 2, 8, 11, '#e0f7fa');
      rect(c, 23, 0, 6, 3, '#4fc3f7');
      rect(c, 34, 8, 4, 4, '#fff');
      rect(c, 35, 9, 2, 2, '#6b3e1f');
      rect(c, 40, 8, 4, 4, '#ffd166');
    },
  },
  fridge: {
    w: 16, h: 30,
    draw: (c) => {
      rect(c, 1, 0, 14, 28, '#cfd8dc');
      rect(c, 1, 0, 14, 1, '#eceff1');
      rect(c, 1, 11, 14, 1, '#90a4ae');
      rect(c, 12, 4, 1, 5, '#78909c');
      rect(c, 12, 14, 1, 8, '#78909c');
      rect(c, 3, 3, 3, 3, '#ffd166');
      rect(c, 6, 15, 3, 3, '#f28482');
      rect(c, 1, 28, 14, 2, 'rgba(0,0,0,.2)');
    },
  },
  vending: {
    w: 16, h: 30,
    draw: (c) => {
      rect(c, 1, 0, 14, 28, '#e63946');
      rect(c, 2, 2, 9, 18, '#1d3557');
      for (let i = 0; i < 4; i++) {
        rect(c, 3, 3 + i * 4, 2, 3, ['#ffd166', '#84dcc6', '#f4a261', '#a0c4ff'][i]);
        rect(c, 7, 3 + i * 4, 2, 3, ['#84dcc6', '#f28482', '#ffd166', '#f4a261'][i]);
      }
      rect(c, 12, 4, 2, 6, '#333');
      rect(c, 3, 22, 8, 3, '#222');
      rect(c, 1, 28, 14, 2, 'rgba(0,0,0,.2)');
    },
  },
  server: {
    w: 16, h: 30,
    draw: (c) => {
      rect(c, 1, 0, 14, 28, '#263238');
      rect(c, 1, 0, 14, 1, '#455a64');
      for (let i = 0; i < 6; i++) {
        rect(c, 3, 3 + i * 4, 10, 3, '#37474f');
        rect(c, 4, 4 + i * 4, 1, 1, i % 2 ? '#66bb6a' : '#29b6f6');
        rect(c, 6, 4 + i * 4, 1, 1, i % 3 ? '#66bb6a' : '#ffa726');
      }
      rect(c, 1, 28, 14, 2, 'rgba(0,0,0,.25)');
    },
  },
  plant: {
    w: 16, h: 22,
    draw: (c) => {
      rect(c, 4, 14, 8, 7, '#b5651d');
      rect(c, 4, 14, 8, 1, '#d27d2d');
      rect(c, 5, 21, 6, 1, '#8a4b14');
      rect(c, 2, 6, 12, 8, '#3a7d44');
      rect(c, 4, 2, 8, 6, '#4caf50');
      rect(c, 6, 0, 4, 3, '#66bb6a');
      rect(c, 3, 8, 2, 2, '#66bb6a');
      rect(c, 10, 4, 2, 2, '#81c784');
      rect(c, 11, 10, 2, 2, '#2e6b37');
    },
  },
  cabinet: {
    w: 16, h: 26,
    draw: (c) => {
      rect(c, 1, 0, 14, 24, '#78909c');
      rect(c, 1, 0, 14, 1, '#90a4ae');
      [2, 10, 18].forEach((y) => {
        rect(c, 2, y, 12, 6, '#90a4ae');
        rect(c, 6, y + 2, 4, 1, '#455a64');
      });
      rect(c, 1, 24, 14, 2, 'rgba(0,0,0,.2)');
    },
  },
  printer: {
    w: 16, h: 20,
    draw: (c) => {
      rect(c, 1, 6, 14, 12, '#eceff1');
      rect(c, 1, 6, 14, 1, '#fff');
      rect(c, 3, 2, 10, 5, '#fff');
      rect(c, 3, 13, 10, 2, '#455a64');
      rect(c, 11, 8, 2, 1, '#66bb6a');
      rect(c, 1, 18, 14, 2, 'rgba(0,0,0,.2)');
    },
  },
  meetingTable: {
    w: 64, h: 32,
    draw: (c) => {
      rect(c, 0, 4, 64, 24, '#eeeeee');
      rect(c, 0, 4, 64, 1, '#fff');
      rect(c, 0, 28, 64, 4, '#bdbdbd');
      rect(c, 8, 10, 10, 7, '#555');
      rect(c, 9, 11, 8, 4, '#4fc3f7');
      rect(c, 44, 16, 10, 7, '#555');
      rect(c, 45, 17, 8, 4, '#4fc3f7');
      rect(c, 28, 12, 8, 6, '#fff');
      rect(c, 29, 13, 6, 1, '#999');
      rect(c, 29, 15, 4, 1, '#999');
      rect(c, 24, 20, 3, 3, '#ffd166');
    },
  },
  screen: {
    w: 48, h: 20,
    draw: (c) => {
      rect(c, 2, 0, 44, 16, '#222');
      rect(c, 3, 1, 42, 13, '#1d3557');
      pixelText(c, 'SPRINT', 6, 3, '#ffd166');
      rect(c, 6, 10, 10, 2, '#84dcc6');
      rect(c, 18, 9, 8, 3, '#84dcc6');
      rect(c, 28, 7, 6, 5, '#84dcc6');
      rect(c, 36, 5, 6, 7, '#84dcc6');
      rect(c, 22, 16, 4, 4, '#333');
    },
  },
  roundTable: {
    w: 32, h: 20,
    draw: (c) => {
      rect(c, 2, 2, 28, 12, '#d7ccc8');
      rect(c, 0, 4, 32, 8, '#d7ccc8');
      rect(c, 4, 3, 24, 1, '#efebe9');
      rect(c, 14, 14, 4, 5, '#8d6e63');
      rect(c, 8, 6, 3, 3, '#fff');
      rect(c, 20, 7, 3, 3, '#f4a261');
    },
  },
  stool: {
    w: 10, h: 10,
    draw: (c) => {
      rect(c, 1, 0, 8, 6, '#ef476f');
      rect(c, 2, 1, 6, 1, '#ff7096');
      rect(c, 4, 6, 2, 4, '#555');
    },
  },
  glassH: {
    w: 16, h: 18,
    draw: (c) => {
      c.fillStyle = 'rgba(170, 220, 255, 0.35)';
      c.fillRect(0, 2, 16, 14);
      rect(c, 0, 0, 16, 2, '#b0bec5');
      rect(c, 0, 16, 16, 2, '#90a4ae');
      rect(c, 3, 4, 1, 6, 'rgba(255,255,255,.7)');
      rect(c, 5, 4, 1, 3, 'rgba(255,255,255,.7)');
    },
  },
  glassV: {
    w: 16, h: 18,
    draw: (c) => {
      c.fillStyle = 'rgba(170, 220, 255, 0.4)';
      c.fillRect(6, 0, 4, 18);
      rect(c, 6, 0, 1, 18, '#b0bec5');
      rect(c, 9, 0, 1, 18, '#90a4ae');
    },
  },
  sofa: {
    w: 32, h: 18,
    draw: (c) => {
      rect(c, 0, 2, 32, 8, '#457b9d');
      rect(c, 0, 8, 32, 8, '#5b93b5');
      rect(c, 0, 2, 4, 14, '#3a6683');
      rect(c, 28, 2, 4, 14, '#3a6683');
      rect(c, 15, 9, 1, 6, '#457b9d');
      rect(c, 2, 16, 28, 2, 'rgba(0,0,0,.2)');
    },
  },
};

/* ------------------------------------------------------------------ */
/* Biểu tượng trên đầu NPC                                              */
/* ------------------------------------------------------------------ */
export function drawMarker(c: Ctx, kind: 'main' | 'side') {
  // khung 10×12
  const bg = kind === 'main' ? '#ffd166' : '#a0c4ff';
  rect(c, 1, 0, 8, 9, '#1b1f3a');
  rect(c, 0, 1, 10, 7, '#1b1f3a');
  rect(c, 1, 1, 8, 7, bg);
  rect(c, 4, 9, 2, 2, '#1b1f3a');
  if (kind === 'main') {
    rect(c, 4, 2, 2, 3, '#1b1f3a');
    rect(c, 4, 6, 2, 1, '#1b1f3a');
  } else {
    rect(c, 2, 4, 1, 1, '#1b1f3a');
    rect(c, 4, 4, 2, 1, '#1b1f3a');
    rect(c, 7, 4, 1, 1, '#1b1f3a');
  }
}
