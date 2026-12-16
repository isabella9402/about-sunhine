// Pixel art vẽ bằng code (không cần file ảnh). Mọi hàm ở đây là canvas thuần,
// dùng chung cho Phaser (texture bản đồ) và React (chân dung NPC trong hộp thoại).
import type { CharacterPalette, PlayerProfile } from '../content/types';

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

/** Bảng màu nhân vật người chơi theo hồ sơ đã tạo (chưa tạo thì dùng mặc định) */
export function playerPalette(p?: PlayerProfile | null): CharacterPalette {
  if (!p) return PLAYER_PALETTE;
  return {
    skin: p.skin, hair: p.hair, shirt: p.shirt, hairStyle: p.hairStyle, glasses: p.glasses,
    pants: p.gender === 'female' ? '#3d3d5c' : '#2d2d44', skirt: p.gender === 'female',
    accessory: p.accessory, accent: '#ffcf4a',
  };
}

/** Bảng màu đồng nghiệp làm nền, tạo xác định theo số thứ tự */
export function extraPalette(i: number): CharacterPalette {
  const skins = ['#f1c27d', '#e8b796', '#f3d9c0', '#d9a066', '#c68642', '#f0c8a0'];
  const hairs = ['#1a1a1a', '#3b2314', '#5a3e2b', '#c9a227', '#8e4a2a', '#2b1b17', '#6b6b7b', '#b5651d'];
  const shirts = ['#4d96ff', '#6bcb77', '#ff6b6b', '#ffd93d', '#845ec2', '#ff9671', '#00c9a7', '#c34a36', '#f9f871', '#4b4453'];
  const pants = ['#2d2d44', '#3d3d5c', '#264653', '#4a3f35', '#1f2937'];
  const styles: CharacterPalette['hairStyle'][] = ['short', 'long', 'bun', 'spiky', 'short', 'long', 'bald', 'short'];
  const pick = <X,>(a: X[], k: number) => a[Math.floor(hash(i, k, 77) * a.length)];
  return { skin: pick(skins, 1), hair: pick(hairs, 2), shirt: pick(shirts, 3), pants: pick(pants, 4), hairStyle: pick(styles, 5), glasses: hash(i, 6, 77) < 0.3 };
}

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

/** Vẽ một khung nhân vật chibi (đầu to) tại (ox, oy). Hướng phải = lật hướng trái. */
/** Trang phục & phụ kiện đặc trưng (vẽ theo pha: thân hoặc đầu) */
function signature(r: (x: number, y: number, w: number, h: number, col: string) => void, p: CharacterPalette, dir: Dir, phase: 'body' | 'head') {
  const acc = p.accent ?? '#ffcf4a';
  const accD = shade(acc, -40);
  const ink = '#2a2238';
  const shirtD = shade(p.shirt, -38);
  if (phase === 'body') {
    if (dir === 'down') {
      if (p.outfit === 'suit') r(6, 10, 4, 3, '#f4f0e8'), r(5, 10, 1, 4, shirtD), r(10, 10, 1, 4, shirtD), r(7, 11, 2, 3, acc), r(7, 11, 2, 1, accD);
      if (p.outfit === 'hoodie') r(5, 10, 6, 1, shirtD), r(6, 11, 1, 2, '#fffaf0'), r(9, 11, 1, 2, '#fffaf0'), r(6, 13, 4, 1, shirtD);
      if (p.outfit === 'cardigan') r(7, 10, 2, 5, '#fffaf0'), r(6, 10, 1, 5, shirtD), r(9, 10, 1, 5, shirtD), r(8, 11, 1, 1, ink), r(8, 13, 1, 1, ink);
      if (p.outfit === 'vest') r(3, 10, 1, 3, '#f4f0e8'), r(12, 10, 1, 3, '#f4f0e8'), r(7, 10, 2, 3, '#fffaf0'), r(6, 12, 1, 2, shirtD), r(9, 12, 1, 2, shirtD);
      if (p.accessory === 'tie') r(7, 10, 2, 1, '#fffaf0'), r(7, 11, 2, 3, acc), r(7, 11, 2, 1, accD);
      if (p.accessory === 'lanyard') r(5, 10, 1, 2, acc), r(10, 10, 1, 2, acc), r(6, 12, 4, 1, acc), r(7, 12, 2, 3, '#ffffff'), r(7, 12, 2, 1, accD);
    } else if (dir === 'up') {
      if (p.outfit === 'hoodie') r(5, 10, 6, 2, shirtD), r(6, 10, 4, 1, shade(p.shirt, -55));
      if (p.outfit === 'suit') r(7, 10, 2, 5, shirtD);
    } else {
      if (p.outfit === 'suit' || p.accessory === 'tie') r(5, 11, 1, 3, acc);
      if (p.outfit === 'hoodie') r(8, 10, 3, 2, shirtD);
      if (p.accessory === 'lanyard') r(5, 12, 2, 2, '#ffffff'), r(5, 11, 2, 1, acc);
      if (p.outfit === 'vest') r(7, 11, 2, 3, '#f4f0e8');
    }
    return;
  }
  // phase === 'head'
  const side = dir === 'left';
  switch (p.accessory) {
    case 'headphones':
      if (side) r(5, 0, 6, 1, ink), r(7, 4, 3, 4, ink), r(8, 5, 1, 2, acc);
      else r(4, 0, 8, 1, ink), r(3, 1, 1, 3, ink), r(12, 1, 1, 3, ink), r(2, 4, 2, 4, ink), r(12, 4, 2, 4, ink), r(2, 5, 1, 2, acc), r(13, 5, 1, 2, acc);
      break;
    case 'beret':
      if (side) r(3, 0, 9, 2, acc), r(2, 1, 2, 1, acc), r(4, 0, 4, 1, shade(acc, 30)), r(9, 0, 1, 1, accD);
      else r(3, 0, 10, 2, acc), r(2, 1, 12, 1, acc), r(4, 0, 5, 1, shade(acc, 30)), r(10, 0, 1, 1, accD), r(2, 2, 12, 1, accD);
      break;
    case 'headband':
      if (side) r(3, 3, 10, 1, acc);
      else r(3, 3, 10, 1, acc), r(3, 3, 3, 1, shade(acc, 30));
      break;
    case 'headset':
      if (side) r(8, 5, 2, 2, ink), r(4, 8, 4, 1, ink), r(3, 8, 1, 1, acc);
      else if (dir === 'down') r(12, 5, 2, 2, ink), r(12, 7, 1, 1, ink), r(11, 8, 1, 1, ink), r(9, 8, 2, 1, ink), r(9, 8, 1, 1, acc);
      else r(2, 5, 2, 2, ink);
      break;
  }
}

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
  const shoe = '#3a2e44';
  const shoeL = '#6a5a78';
  const shirtD = shade(p.shirt, -38);
  const shirtL = shade(p.shirt, 30);
  const pantsD = shade(p.pants, -18);
  const hairD = shade(p.hair, -32);
  const hairL = shade(p.hair, 48);
  const skinD = mix(p.skin, '#a0522d', 0.28);
  const skinL = shade(p.skin, 16);
  const eye = '#2a2238';
  const blush = mix(p.skin, '#ff6f86', 0.4);
  const hs = p.hairStyle;

  // bóng
  r(4, 19, 8, 1, 'rgba(30,20,50,0.28)');
  r(5, 18, 6, 1, 'rgba(30,20,50,0.14)');

  if (dir === 'left') {
    // chân bước
    const a = step === 1 ? -1 : step === 2 ? 1 : 0;
    r(6 + a, 15, 2, 3, p.skirt ? p.skin : p.pants);
    r(8 - a, 15, 2, 3, p.skirt ? skinD : pantsD);
    r(5 + a, 18, 3, 1, shoe);
    r(8 - a, 18, 3, 1, shoe);
    r(5 + a, 18, 1, 1, shoeL);
    // thân nghiêng
    r(5, 10, 6, 5, p.shirt);
    r(5, 10, 1, 4, shirtL);
    r(10, 10, 1, 5, shirtD);
    r(5, 14, 6, 1, shirtD);
    const sw = step === 1 ? 1 : step === 2 ? -1 : 0;
    r(7 + sw, 11, 2, 3, shirtD);
    r(7 + sw, 14, 2, 1, p.skin);
    signature(r, p, 'left', 'body');
    if (p.skirt) r(4, 14, 7, 2, p.pants), r(4, 16, 7, 1, pantsD), r(7 + sw, 14, 2, 1, p.skin);
    // đầu
    r(3, 4, 8, 5, p.skin);
    r(4, 3, 6, 7, p.skin);
    r(4, 9, 6, 1, skinD);
    if (hs !== 'bald') {
      r(4, 0, 7, 1, p.hair);
      r(3, 1, 10, 3, p.hair);
      r(8, 4, 5, 4, p.hair);
      r(9, 8, 3, 1, hairD);
      r(3, 4, 2, 1, p.hair); // mái
      r(5, 1, 4, 1, hairL);
      r(11, 3, 2, 4, hairD);
      if (hs === 'spiky') [3, 5, 7, 9].forEach((x) => r(x, -0, 1, 1, hairL));
      if (hs === 'long') r(9, 4, 4, 7, p.hair), r(11, 6, 2, 5, hairD);
      if (hs === 'bun') r(11, 0, 3, 3, hairD);
    } else {
      r(5, 2, 3, 1, skinL);
    }
    r(9, 6, 1, 2, skinD); // tai
    r(4, 6, 2, 2, eye);
    r(4, 6, 1, 1, '#ffffff');
    r(6, 8, 1, 1, blush);
    r(3, 8, 1, 1, skinD);
    if (p.glasses) r(3, 5, 4, 1, '#2d2640'), r(6, 6, 1, 1, '#2d2640');
    signature(r, p, 'left', 'head');
    return;
  }

  // chân (trước/sau)
  const l = step === 1 ? 1 : 0;
  const rr = step === 2 ? 1 : 0;
  const leg = p.skirt ? p.skin : p.pants;
  const legD = p.skirt ? skinD : pantsD;
  r(5, 15, 3, 3 - l, leg);
  r(8, 15, 3, 3 - rr, leg);
  r(7, 15, 1, 3 - l, legD);
  r(10, 15, 1, 3 - rr, legD);
  r(5, 18 - l, 3, 1, shoe);
  r(8, 18 - rr, 3, 1, shoe);
  r(5, 18 - l, 1, 1, shoeL);
  r(8, 18 - rr, 1, 1, shoeL);

  // thân + tay
  r(4, 10, 8, 5, p.shirt);
  r(4, 10, 1, 4, shirtL);
  r(11, 10, 1, 5, shirtD);
  r(4, 14, 8, 1, shirtD);
  if (p.skirt) r(4, 14, 8, 1, p.pants), r(3, 15, 10, 2, p.pants), r(3, 16, 10, 1, pantsD), r(4, 15, 2, 1, shade(p.pants, 22));
  const la = step === 1 ? 1 : 0;
  const ra = step === 2 ? 1 : 0;
  r(3, 10 + ra, 1, 3, shirtD);
  r(12, 10 + la, 1, 3, shirtD);
  r(3, 13 + ra, 1, 1, p.skin);
  r(12, 13 + la, 1, 1, p.skin);
  if (dir === 'down') {
    r(6, 10, 4, 1, shirtL);
    r(7, 10, 2, 1, skinD);
    r(8, 12, 1, 1, shirtD);
  }
  signature(r, p, dir, 'body');

  // đầu 10×10
  r(3, 4, 10, 5, p.skin);
  r(4, 3, 8, 7, p.skin);
  r(4, 9, 8, 1, skinD);

  if (dir === 'up') {
    if (hs !== 'bald') {
      r(4, 0, 8, 1, p.hair);
      r(3, 1, 10, 8, p.hair);
      r(4, 9, 8, 0, p.hair);
      r(5, 1, 4, 1, hairL);
      r(4, 2, 2, 1, hairL);
      r(3, 7, 10, 1, hairD);
      r(4, 8, 8, 1, hairD);
      if (hs === 'spiky') [3, 5, 7, 9, 11].forEach((x) => r(x, 0, 1, 1, p.hair));
      if (hs === 'long') r(3, 8, 10, 3, p.hair), r(3, 10, 10, 1, hairD);
      if (hs === 'bun') r(6, -0, 4, 2, hairD), r(7, 0, 1, 1, hairL);
    } else {
      r(5, 3, 3, 1, skinL);
    }
    r(2, 5, 1, 2, skinD);
    r(13, 5, 1, 2, skinD);
    signature(r, p, 'up', 'head');
    return;
  }

  // mặt trước
  r(11, 4, 1, 5, skinD);
  if (hs !== 'bald') {
    r(4, 0, 8, 1, p.hair);
    r(3, 1, 10, 3, p.hair);
    r(3, 4, 1, 2, p.hair);
    r(12, 4, 1, 2, p.hair);
    r(4, 4, 3, 1, p.hair); // mái
    r(9, 4, 3, 1, hairD);
    r(5, 1, 4, 1, hairL);
    r(4, 2, 1, 1, hairL);
    r(10, 2, 2, 1, hairD);
    if (hs === 'spiky') [3, 5, 7, 9, 11].forEach((x) => r(x, 0, 1, 1, x % 4 === 1 ? hairL : p.hair));
    if (hs === 'long') r(2, 3, 1, 7, p.hair), r(13, 3, 1, 7, hairD), r(3, 6, 1, 4, p.hair), r(12, 6, 1, 4, hairD);
    if (hs === 'bun') r(10, 0, 3, 2, hairD), r(11, 0, 1, 1, hairL);
  } else {
    r(5, 3, 3, 1, skinL);
  }
  // mắt + miệng theo nét mặt đặc trưng
  const lip = mix(p.skin, '#6b2a2a', 0.55);
  const f = p.face;
  if (f === 'smile' || f === 'grin') {
    // mắt cười ^^
    r(5, 7, 1, 1, eye), r(6, 6, 1, 1, eye);
    r(9, 6, 1, 1, eye), r(10, 7, 1, 1, eye);
  } else if (f === 'sleepy') {
    r(5, 7, 2, 1, eye), r(9, 7, 2, 1, eye);
    r(5, 6, 2, 1, skinD), r(9, 6, 2, 1, skinD);
  } else {
    // mắt to kiểu chibi + điểm sáng
    r(5, 6, 2, 2, eye);
    r(9, 6, 2, 2, eye);
    r(5, 6, 1, 1, '#ffffff');
    r(9, 6, 1, 1, '#ffffff');
    if (f === 'stern' && !p.glasses) r(5, 5, 2, 1, hairD), r(9, 5, 2, 1, hairD);
  }
  if (f !== 'stern') r(4, 8, 1, 1, blush), r(11, 8, 1, 1, blush);
  if (f === 'grin') r(6, 8, 4, 1, '#6b2a2a'), r(7, 9, 2, 1, '#ff8fab');
  else if (f === 'boxy') r(6, 8, 4, 2, '#6b2a2a'), r(7, 8, 2, 1, '#ffffff');
  else if (f === 'bunny') r(7, 8, 2, 1, lip), r(7, 9, 2, 1, '#ffffff');
  else if (f === 'smile') r(6, 8, 4, 1, lip);
  else if (f === 'stern') r(7, 8, 2, 1, shade(lip, -20));
  else r(7, 8, 2, 1, lip);
  if (p.glasses) {
    r(4, 5, 8, 1, '#2d2640');
    r(4, 6, 1, 2, '#2d2640');
    r(11, 6, 1, 2, '#2d2640');
    r(7, 6, 2, 1, '#2d2640');
  }
  signature(r, p, 'down', 'head');
}

/**
 * Viền 1px quanh các pixel đặc trong vùng (x,y,w,h), không lan sang khung bên cạnh.
 * Kiểu "sel-out": màu viền = màu pixel kề bên pha tối, trông mềm và chuyên nghiệp hơn viền đen.
 */
export function outlineRegion(c: Ctx, x: number, y: number, w: number, h: number, dark = 0.72) {
  const img = c.getImageData(x, y, w, h);
  const d = img.data;
  const solid = (i: number, j: number) => i >= 0 && j >= 0 && i < w && j < h && d[(j * w + i) * 4 + 3] > 150;
  const out: [number, number][] = [];
  for (let j = 0; j < h; j++)
    for (let i = 0; i < w; i++) {
      if (solid(i, j)) continue;
      // ưu tiên lấy màu pixel bên trên/dưới (thường là mặt chính của vật)
      const nb = [[i, j + 1], [i, j - 1], [i - 1, j], [i + 1, j]].find(([a, b]) => solid(a, b));
      if (nb) out.push([j * w + i, (nb[1] * w + nb[0]) * 4]);
    }
  const ink = [30, 20, 48];
  for (const [k, src] of out) {
    d[k * 4] = Math.round(d[src] * (1 - dark) + ink[0] * dark);
    d[k * 4 + 1] = Math.round(d[src + 1] * (1 - dark) + ink[1] * dark);
    d[k * 4 + 2] = Math.round(d[src + 2] * (1 - dark) + ink[2] * dark);
    d[k * 4 + 3] = 255;
  }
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
  '0': '111101101101111', '1': '010110010010111', '2': '110001010100111', '3': '110001010001110',
  '4': '101101111001001', '5': '111100110001110', '6': '011100111101111', '7': '111001010010010',
  '8': '111101111101111', '9': '111101111001110', ':': '000010000010000',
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
export type FloorKind = 'wood' | 'hr' | 'it' | 'pantry' | 'meeting' | 'mat' | 'rug' | 'chill' | 'ceo' | 'lib' | 'lobby' | 'squad0' | 'squad1' | 'squad2';
/** Thảm tròn ở khu thư giãn (3×3 ô), góc trên-trái */
/** Thảm màu theo squad dưới mỗi dãy bàn (khu làm việc chung) */
export const SQUADS = [
  { name: 'APP', x0: 10, x1: 28, y0: 3, y1: 4, col: '#ffd3c4', edge: '#e5957f' },
  { name: 'WEB', x0: 12, x1: 26, y0: 6, y1: 7, col: '#9ee6cf', edge: '#4fb894' },
  { name: 'DATA', x0: 10, x1: 28, y0: 13, y1: 14, col: '#ffe7a3', edge: '#e0b44a' },
];
export const RUG = { x: 12, y: 20 };

/** Nhiễu xác định theo tọa độ (0..1), để mỗi ô sàn hơi khác nhau mà lần nào vẽ cũng giống nhau. */
export function hash(x: number, y: number, s = 0) {
  let h = (Math.imul(x, 374761393) + Math.imul(y, 668265263) + Math.imul(s, 1442695040)) | 0;
  h = Math.imul(h ^ (h >>> 13), 1274126177);
  return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
}

/** Thảm có sợi: màu nền + chấm sáng/tối rải ngẫu nhiên */
function carpet(c: Ctx, x: number, y: number, gx: number, gy: number, base: string, s: number) {
  rect(c, x, y, T, T, base);
  const lo = shade(base, -12);
  const hi = shade(base, 12);
  for (let j = 0; j < T; j++)
    for (let i = 0; i < T; i++) {
      const h = hash(gx + i, gy + j, s);
      if (h < 0.1) rect(c, x + i, y + j, 1, 1, hi);
      else if (h > 0.9) rect(c, x + i, y + j, 1, 1, lo);
    }
}

export function drawFloorTile(c: Ctx, x: number, y: number, kind: FloorKind, tx: number, ty: number) {
  const r = (dx: number, dy: number, w: number, h: number, col: string) => rect(c, x + dx, y + dy, w, h, col);
  const gx = tx * T;
  const gy = ty * T;
  switch (kind) {
    case 'wood': {
      // ván gỗ sồi: 4 hàng ván/ô, mối nối so le, mỗi tấm một tông, có vân
      const tones = ['#e8c99a', '#e2c08f', '#ecd0a4', '#dfba88'];
      for (let k = 0; k < 4; k++) {
        const row = ty * 4 + k;
        const off = Math.floor(hash(0, row, 1) * 40);
        for (let i = 0; i < T; i++) {
          const g = gx + i + off;
          const plank = Math.floor(g / 40);
          const col = tones[Math.floor(hash(plank, row, 2) * tones.length)];
          const seam = g % 40 === 0;
          r(i, k * 4, 1, 3, seam ? '#c49a66' : col);
          r(i, k * 4 + 3, 1, 1, '#cfa874');
          if (!seam && hash(g, row, 3) < 0.07) r(i, k * 4 + 1, 1, 1, shade(col, -14));
          if (!seam && hash(g, row, 4) < 0.05) r(i, k * 4, 1, 1, shade(col, 10));
        }
      }
      break;
    }
    case 'hr':
      carpet(c, x, y, gx, gy, '#c9bdf0', 1);
      break;
    case 'it': {
      // thảm tấm 16×16, các tấm xoay vân khác nhau
      carpet(c, x, y, gx, gy, (tx + ty) % 2 ? '#69bdb9' : '#63b5b1', 2);
      r(0, 0, T, 1, 'rgba(30,60,70,.18)');
      r(0, 0, 1, T, 'rgba(30,60,70,.18)');
      break;
    }
    case 'pantry': {
      // đá terrazzo, ron gạch mảnh
      r(0, 0, T, T, '#f3efe6');
      const chips = ['#efb8b3', '#a8dccd', '#f1d68f', '#bcd1f2', '#d6d0c2', '#d6d0c2'];
      for (let k = 0; k < 5; k++) {
        const px = Math.floor(hash(tx, ty, k * 3) * 14) + 1;
        const py = Math.floor(hash(tx, ty, k * 3 + 1) * 14) + 1;
        const col = chips[Math.floor(hash(tx, ty, k * 3 + 2) * chips.length)];
        r(px, py, k % 3 ? 1 : 2, 1, col);
      }
      r(0, 15, T, 1, '#ddd6c7');
      r(15, 0, 1, T, '#ddd6c7');
      r(0, 0, T, 1, '#fbf9f4');
      break;
    }
    case 'meeting':
      carpet(c, x, y, gx, gy, '#7fbf8a', 3);
      break;
    case 'chill': {
      const a = (Math.floor(tx / 1) + ty) % 2 === 0;
      carpet(c, x, y, gx, gy, a ? '#ddd7ff' : '#d3ccfb', 4);
      break;
    }
    case 'squad0':
    case 'squad1':
    case 'squad2': {
      const q = SQUADS[+kind.slice(5)];
      carpet(c, x, y, gx, gy, q.col, 9);
      if (ty === q.y0) r(0, 0, T, 1, q.edge), r(0, 1, T, 1, '#fffaf2');
      if (ty === q.y1) r(0, 15, T, 1, q.edge), r(0, 14, T, 1, '#fffaf2');
      if (tx === q.x0) r(0, 0, 1, T, q.edge), r(1, 0, 1, T, '#fffaf2');
      if (tx === q.x1) r(15, 0, 1, T, q.edge), r(14, 0, 1, T, '#fffaf2');
      break;
    }
    case 'rug': {
      // thảm nhiều màu 3×3 ô: viền trắng, hoạ tiết kim cương
      const lx = tx - RUG.x;
      const ly = ty - RUG.y;
      carpet(c, x, y, gx, gy, '#ff9fb6', 5);
      const top = ly === 0;
      const bot = ly === 2;
      const lef = lx === 0;
      const rig = lx === 2;
      if (top) r(0, 1, T, 2, '#fff4f7'), r(0, 0, T, 1, '#e07a95');
      if (bot) r(0, 13, T, 2, '#fff4f7'), r(0, 15, T, 1, '#e07a95');
      if (lef) r(1, 0, 2, T, '#fff4f7'), r(0, 0, 1, T, '#e07a95');
      if (rig) r(13, 0, 2, T, '#fff4f7'), r(15, 0, 1, T, '#e07a95');
      if (!top && !bot && !lef && !rig) {
        r(6, 3, 4, 10, '#ffd166');
        r(3, 6, 10, 4, '#ffd166');
        r(7, 5, 2, 6, '#84dcc6');
        r(5, 7, 6, 2, '#84dcc6');
      } else {
        r(7, 7, 2, 2, '#ffd166');
      }
      break;
    }
    case 'ceo': {
      // phòng CEO (chung cho Bank & Copter): sàn gỗ sồi sáng xương cá + thảm hình học hiện đại
      const dark = ['#c9a27a', '#bf9670', '#d1ac84'];
      for (let j = 0; j < T; j += 4)
        for (let i = 0; i < T; i += 8) {
          const k = (i / 8 + j / 4 + tx + ty) % 2;
          const col = dark[Math.floor(hash(gx + i, gy + j, 12) * 3)];
          if (k) r(i, j, 8, 4, col), r(i, j + 3, 8, 1, '#a07a56');
          else r(i, j, 8, 4, shade(col, 8)), r(i + 7, j, 1, 4, '#a07a56');
        }
      const RX = 36, RY = 6, W = 48, H = 64;
      if (tx >= RX && tx < RX + W / T && ty >= RY && ty < RY + H / T) {
        // thảm hiện đại: viền xám nhạt, nền xanh than, sọc chéo teal + mảng vàng mù tạt
        for (let j = 0; j < T; j++)
          for (let i = 0; i < T; i++) {
            const u = gx + i - RX * T, v = gy + j - RY * T;
            const d = Math.min(u, v, W - 1 - u, H - 1 - v);
            const du = Math.abs(((u + 4) % 12) - 6), dv = Math.abs(((v + 4) % 12) - 6);
            let col: string;
            if (d === 0) col = '#9aa3b5';
            else if (d <= 2) col = '#e6e8ef';
            else if (d === 5) col = '#5fc9a8';
            else if (d === 7) col = '#e0b44a';
            else if (d > 9 && du + dv <= 2) col = du + dv === 0 ? '#e0b44a' : '#5fc9a8';
            else col = '#2c3c6e';
            r(i, j, 1, 1, col);
          }
      }
      break;
    }
    case 'lib':
      carpet(c, x, y, gx, gy, (tx + ty) % 2 ? '#d9a77a' : '#d3a074', 14);
      break;
    case 'lobby': {
      // đá mài bóng, ô lớn 2×2 có vệt phản chiếu
      r(0, 0, T, T, (Math.floor(tx / 2) + Math.floor(ty / 2)) % 2 ? '#e9e6f2' : '#f3f1f8');
      if (tx % 2 === 0) r(0, 0, 1, T, '#d6d2e4');
      if (ty % 2 === 0) r(0, 0, T, 1, '#d6d2e4');
      if (hash(tx, ty, 15) < 0.4) for (let k = 0; k < 4; k++) r(3 + k, 10 - k, 1, 1, '#ffffff');
      break;
    }
    case 'mat':
      r(0, 0, T, T, '#3b3550');
      r(0, 0, T, 1, '#2a253b');
      r(0, 15, T, 1, '#2a253b');
      for (let i = 1; i < T; i += 2) r(i, 3, 1, 10, '#463f5e');
      r(0, 7, T, 2, '#5fd3b0');
      break;
  }
}

/** Tường phía trên (2 hàng ô = 32px): gờ trần, sơn tường, nẹp gỗ, ốp chân tường, len chân */
export function drawWall(c: Ctx, widthTiles: number) {
  const w = widthTiles * T;
  rect(c, 0, 0, w, 32, '#f7f2e8');
  // vân sơn rất nhẹ
  for (let x = 0; x < w; x++) if (hash(x, 0, 9) < 0.18) rect(c, x, 5 + Math.floor(hash(x, 1, 9) * 14), 1, 1, '#efe8da');
  rect(c, 0, 0, w, 3, '#3b3254');
  rect(c, 0, 3, w, 1, '#5a5078');
  rect(c, 0, 4, w, 1, '#ece4d4');
  // nẹp gỗ
  rect(c, 0, 21, w, 1, '#e0ad73');
  rect(c, 0, 22, w, 1, '#c8925a');
  rect(c, 0, 23, w, 1, '#9b6a3e');
  // ốp tường xanh bạc hà có ô panel
  rect(c, 0, 24, w, 6, '#8fd6c8');
  for (let x = 0; x < w; x += 16) {
    rect(c, x + 2, 25, 12, 4, '#7fc8ba');
    rect(c, x + 2, 25, 12, 1, '#6fb6a8');
    rect(c, x + 2, 28, 12, 1, '#a6e3d7');
  }
  rect(c, 0, 30, w, 2, '#4a3f63');
  rect(c, 0, 30, w, 1, '#62567f');
}

export function drawWindow(c: Ctx, x: number, w: number) {
  // khung nhôm
  rect(c, x - 1, 5, w + 2, 18, '#5b6788');
  rect(c, x, 6, w, 16, '#7ec8f2');
  // bầu trời buổi sáng (gradient theo hàng)
  const sky = ['#7cc4f0', '#8ccdf2', '#9dd5f4', '#aedcf5', '#bfe3f6', '#cfe9f6', '#ddeef4', '#e9f2f0'];
  sky.forEach((col, i) => rect(c, x, 6 + i * 2, w, 2, col));
  // mây
  rect(c, x + 4, 9, 7, 2, '#ffffff');
  rect(c, x + 6, 8, 4, 1, '#ffffff');
  rect(c, x + w - 12, 11, 6, 1, '#f4fbff');
  // nhà cao tầng
  for (let i = 0; i < w; i += 5) {
    const h = 5 + Math.floor(hash(x + i, 3, 7) * 8);
    const col = hash(x + i, 4, 7) < 0.5 ? '#6f86b8' : '#5d73a6';
    const bw = Math.min(4, w - i); // tòa cuối không được lòi ra ngoài khung
    rect(c, x + i, 22 - h, bw, h, col);
    rect(c, x + i, 22 - h, 1, h, shade(col, 18));
    if (bw >= 3) for (let k = 22 - h + 2; k < 21; k += 2) if (hash(x + i, k, 8) < 0.6) rect(c, x + i + 2, k, 1, 1, '#d8ecff');
  }
  // phản chiếu kính chéo
  c.fillStyle = 'rgba(255,255,255,0.35)';
  for (let k = 0; k < 6; k++) c.fillRect(x + 3 + k, 18 - k * 2, 1, 2);
  for (let k = 0; k < 4; k++) c.fillRect(x + w - 8 + k, 15 - k * 2, 1, 2);
  // song cửa
  rect(c, x + Math.floor(w / 2) - 1, 6, 2, 16, '#5b6788');
  rect(c, x + Math.floor(w / 2) - 1, 6, 1, 16, '#7a87a8');
  // bệ cửa
  rect(c, x - 2, 22, w + 4, 2, '#ffffff');
  rect(c, x - 2, 24, w + 4, 1, '#cfc6b3');
}

export function drawKanban(c: Ctx, x: number) {
  rect(c, x, 5, 52, 21, '#6b7590');
  rect(c, x, 5, 52, 1, '#8b95ad');
  rect(c, x + 1, 6, 50, 19, '#fbfbfd');
  rect(c, x + 1, 24, 50, 1, '#e3e5ec');
  pixelText(c, 'TODO', x + 2, 7, '#8a8fa3');
  pixelText(c, 'WIP', x + 21, 7, '#8a8fa3');
  pixelText(c, 'DONE', x + 37, 7, '#8a8fa3');
  rect(c, x + 17, 7, 1, 17, '#dadde6');
  rect(c, x + 35, 7, 1, 17, '#dadde6');
  const notes: [string, number, number][] = [
    ['#ffd166', 3, 14], ['#ffd166', 9, 19], ['#ff8fa3', 3, 19], ['#ff8fa3', 20, 14],
    ['#9cc2ff', 26, 19], ['#7fdcc0', 38, 14], ['#7fdcc0', 44, 14], ['#7fdcc0', 38, 19],
  ];
  notes.forEach(([col, dx, dy]) => {
    rect(c, x + dx, dy, 5, 4, col);
    rect(c, x + dx, dy + 3, 5, 1, shade(col, -30));
    rect(c, x + dx + 1, dy + 1, 3, 1, shade(col, -55));
  });
  // bút lông ở khay
  rect(c, x + 40, 25, 6, 1, '#e63946');
  rect(c, x + 30, 25, 5, 1, '#3a86ff');
}

export function drawSign(c: Ctx, cx: number, text: string, bg: string, fg = '#fff') {
  const w = pixelTextWidth(text) + 6;
  const x = Math.round(cx - w / 2);
  rect(c, x, 8, w, 11, shade(bg, -45));
  rect(c, x + 1, 8, w - 2, 9, bg);
  rect(c, x + 1, 8, w - 2, 1, shade(bg, 35));
  rect(c, x + 1, 17, w - 2, 1, shade(bg, -20));
  pixelText(c, text, x + 3, 12, shade(bg, -50));
  pixelText(c, text, x + 3, 11, fg);
  rect(c, x + 2, 6, 1, 2, '#9a93ad');
  rect(c, x + w - 3, 6, 1, 2, '#9a93ad');
}

/** Biển đèn neon phát sáng */
export function drawNeon(c: Ctx, cx: number, text: string, col: string) {
  const w = pixelTextWidth(text) + 8;
  const x = Math.round(cx - w / 2);
  // quầng sáng lên tường
  c.fillStyle = col;
  c.globalAlpha = 0.12;
  c.fillRect(x - 2, 4, w + 4, 19);
  c.globalAlpha = 1;
  rect(c, x, 6, w, 15, '#231d3a');
  rect(c, x, 6, w, 1, '#3a3158');
  c.fillStyle = col;
  c.globalAlpha = 0.18;
  c.fillRect(x + 1, 7, w - 2, 13);
  c.globalAlpha = 0.45;
  pixelText(c, text, x + 3, 10, col);
  pixelText(c, text, x + 5, 10, col);
  pixelText(c, text, x + 4, 9, col);
  pixelText(c, text, x + 4, 11, col);
  c.globalAlpha = 1;
  pixelText(c, text, x + 4, 10, '#fff4fa');
}

/** Poster nhỏ */
export function drawPoster(c: Ctx, x: number, text: string, bg: string, fg: string) {
  const w = pixelTextWidth(text) + 6;
  rect(c, x, 7, w, 14, shade(bg, -40));
  rect(c, x + 1, 8, w - 2, 12, bg);
  rect(c, x + 1, 8, w - 2, 1, shade(bg, 25));
  // tia sáng trang trí
  rect(c, x + 2, 17, w - 4, 1, shade(fg, -40));
  pixelText(c, text, x + 3, 11, fg);
  rect(c, x + Math.floor(w / 2) - 1, 6, 2, 2, '#e63946');
}

/** Tranh sơn dầu khung mạ vàng (phòng CEO) */
export function drawPainting(c: Ctx, x: number, w: number) {
  rect(c, x - 2, 4, w + 4, 19, '#a87a1e');
  rect(c, x - 1, 5, w + 2, 17, '#e0b44a');
  rect(c, x - 2, 4, w + 4, 1, '#ffe08a');
  // hoàng hôn trên núi, phong cách trừu tượng
  const sky = ['#2a2f5e', '#4a3f7a', '#8a4f8a', '#d9706a', '#f4a261', '#ffd166'];
  sky.forEach((col, i) => rect(c, x, 6 + i * 2, w, 2, col));
  rect(c, x + w - 10, 13, 5, 3, '#fff0b0');
  for (let i = 0; i < w; i++) {
    const hgt = Math.round(4 + 3 * Math.sin(i / 4) + 2 * Math.sin(i / 1.7));
    rect(c, x + i, 21 - hgt, 1, hgt, i % 7 < 3 ? '#3a2f5e' : '#2a2448');
  }
  rect(c, x, 19, w, 2, '#1e1a38');
  // đèn rọi tranh
  rect(c, x + Math.floor(w / 2) - 4, 2, 8, 2, '#c99a2e');
  c.fillStyle = 'rgba(255, 230, 160, 0.12)';
  c.fillRect(x - 2, 4, w + 4, 8);
}

export function drawClock(c: Ctx, x: number) {
  rect(c, x + 2, 6, 6, 1, '#3b3254');
  rect(c, x + 1, 7, 8, 10, '#3b3254');
  rect(c, x, 8, 10, 8, '#3b3254');
  rect(c, x + 2, 16, 6, 1, '#3b3254');
  rect(c, x + 2, 8, 6, 8, '#ffffff');
  rect(c, x + 1, 9, 8, 6, '#ffffff');
  rect(c, x + 2, 15, 6, 1, '#e3dff0');
  rect(c, x + 5, 8, 1, 1, '#9a93ad');
  rect(c, x + 5, 15, 1, 1, '#9a93ad');
  rect(c, x + 5, 9, 1, 4, '#2a2238');
  rect(c, x + 5, 12, 3, 1, '#e63946');
}


/** Hàng đồng hồ múi giờ của các văn phòng/khách hàng toàn cầu */
export const WORLD_CITIES: [string, number][] = [['HCM', 0], ['SEL', 2], ['TYO', 2], ['LDN', -7], ['NYC', -12]];
export function drawWorldClocks(c: Ctx, x: number) {
  WORLD_CITIES.forEach(([city, off], i) => {
    const cx = x + i * 14;
    drawClock(c, cx + 2);
    // kim giờ xoay theo múi giờ (8 hướng)
    const h = ((((9 + off) % 12) + 12) % 12);
    const dirs: [number, number][] = [[0, -1], [1, -1], [1, 0], [1, 1], [0, 1], [-1, 1], [-1, 0], [-1, -1]];
    const [dx, dy] = dirs[Math.round(h / 1.5) % 8];
    rect(c, cx + 7 + dx, 12 + dy, 1, 1, '#2a2238');
    rect(c, cx + 7 + dx * 2, 12 + dy * 2, 1, 1, '#2a2238');
    pixelText(c, city, cx + 1, 18, i === 0 ? '#e63946' : '#3b3254');
  });
}
export const worldClocksWidth = () => WORLD_CITIES.length * 14;

/** Bản đồ thế giới có ghim các văn phòng và đường bay nối về HCM */
export function drawWorldMap(c: Ctx, x: number, w: number) {
  rect(c, x - 2, 4, w + 4, 19, '#2a2448');
  rect(c, x, 6, w, 15, '#1f3a5f');
  for (let i = 0; i < w; i += 4) rect(c, x + i, 6, 1, 15, 'rgba(255,255,255,.06)');
  const land = '#5fc9a8';
  const blob = (bx: number, by: number, bw: number, bh: number) => {
    for (let j = 0; j < bh; j++)
      for (let i = 0; i < bw; i++)
        if (hash(x + bx + i, by + j, 77) < 0.8 || (i > 0 && j > 0 && i < bw - 1 && j < bh - 1)) rect(c, x + bx + i, 6 + by + j, 1, 1, land);
  };
  const sx = w / 48;
  blob(Math.round(3 * sx), 2, Math.round(9 * sx), 5); // Bắc Mỹ
  blob(Math.round(9 * sx), 8, Math.round(4 * sx), 6); // Nam Mỹ
  blob(Math.round(19 * sx), 2, Math.round(6 * sx), 4); // châu Âu
  blob(Math.round(20 * sx), 7, Math.round(6 * sx), 6); // châu Phi
  blob(Math.round(26 * sx), 1, Math.round(14 * sx), 7); // châu Á
  blob(Math.round(38 * sx), 10, Math.round(6 * sx), 3); // Úc
  const pins: [number, number, string][] = [[34, 6, '#ffd166'], [6, 4, '#ff6f91'], [21, 3, '#ff6f91'], [38, 4, '#ff6f91'], [40, 11, '#ff6f91']];
  const [hx, hy] = [Math.round(pins[0][0] * sx), pins[0][1]];
  for (const [px0, py, col] of pins.slice(1)) {
    const px = Math.round(px0 * sx);
    const n = Math.max(Math.abs(px - hx), Math.abs(py - hy));
    for (let k = 1; k < n; k += 2) rect(c, x + Math.round(hx + ((px - hx) * k) / n), 6 + Math.round(hy + ((py - hy) * k) / n) - 1, 1, 1, 'rgba(255,255,255,.55)');
    rect(c, x + px, 6 + py, 1, 1, col);
  }
  rect(c, x + hx - 1, 6 + hy - 1, 3, 3, '#ffd166');
  rect(c, x + hx, 6 + hy, 1, 1, '#e63946');
}

/* ------------------------------------------------------------------ */
/* Đồ vật (góc nhìn 3/4: mặt trên sáng, mặt trước tối; viền tự thêm sau) */
/* ------------------------------------------------------------------ */
export interface PropArt {
  w: number;
  h: number;
  draw: (c: Ctx) => void;
  /** không thêm viền (đồ trong suốt) */
  noOutline?: boolean;
}

/** Khối 3/4: mặt trên (top) cao th px, mặt trước cao fh px */
function block(c: Ctx, x: number, y: number, w: number, th: number, fh: number, topCol: string, frontCol: string) {
  rect(c, x, y, w, th, topCol);
  rect(c, x, y, w, 1, shade(topCol, 22));
  rect(c, x, y + th - 1, w, 1, shade(topCol, -10));
  rect(c, x, y + th, w, fh, frontCol);
  rect(c, x, y + th, w, 1, shade(frontCol, -22));
  rect(c, x, y + th + fh - 1, w, 1, shade(frontCol, -30));
}

function chairArt(col: string): PropArt {
  const d = shade(col, -35);
  const l = shade(col, 35);
  return {
    w: 12,
    h: 13,
    draw: (c) => {
      // chân sao + bánh xe
      rect(c, 5, 10, 2, 2, '#4a4458');
      rect(c, 1, 11, 10, 1, '#4a4458');
      rect(c, 1, 12, 2, 1, '#2a2438');
      rect(c, 9, 12, 2, 1, '#2a2438');
      rect(c, 5, 12, 2, 1, '#2a2438');
      // tựa lưng bo tròn
      rect(c, 2, 0, 8, 1, col);
      rect(c, 1, 1, 10, 5, col);
      rect(c, 2, 1, 6, 1, l);
      rect(c, 2, 2, 1, 3, l);
      rect(c, 10, 2, 1, 4, d);
      // đệm ngồi
      rect(c, 0, 6, 12, 2, l);
      rect(c, 0, 8, 12, 2, d);
      rect(c, 1, 6, 4, 1, shade(col, 55));
    },
  };
}

function beanbag(col: string): PropArt {
  const d = shade(col, -40);
  const l = shade(col, 30);
  return {
    w: 16,
    h: 14,
    draw: (c) => {
      rect(c, 3, 2, 10, 1, col);
      rect(c, 2, 3, 12, 9, col);
      rect(c, 1, 6, 14, 6, col);
      rect(c, 3, 12, 10, 1, d);
      rect(c, 1, 10, 14, 2, d);
      rect(c, 4, 3, 6, 2, l);
      rect(c, 3, 5, 2, 2, l);
      rect(c, 5, 4, 2, 1, shade(col, 60));
      // nếp lõm chỗ ngồi
      rect(c, 6, 6, 5, 2, shade(col, -15));
      rect(c, 6, 8, 5, 1, shade(col, 12));
    },
  };
}

/** Màn hình viền mỏng hiển thị code có tô màu cú pháp */
const monitor = (c: Ctx, x: number, y: number, seed = 0) => {
  rect(c, x, y, 14, 10, '#2b2638');
  rect(c, x + 1, y + 1, 12, 8, '#1d2440');
  const cols = ['#7ee8fa', '#ffd166', '#ff8fab', '#84dcc6', '#b69cff'];
  for (let k = 0; k < 4; k++) {
    const ind = k === 0 || k === 3 ? 0 : 2;
    const len = 3 + Math.floor(hash(seed, k, 11) * 6);
    rect(c, x + 2 + ind, y + 2 + k * 2 - (k > 2 ? 1 : 0), Math.min(len, 10 - ind), 1, cols[(seed + k) % cols.length]);
  }
  rect(c, x + 1, y + 1, 12, 1, '#2c3760');
  rect(c, x + 12, y + 2, 1, 1, 'rgba(255,255,255,.35)');
  rect(c, x + 6, y + 10, 2, 2, '#4a4458');
  rect(c, x + 4, y + 12, 6, 1, '#3a3448');
};

const mug = (c: Ctx, x: number, y: number, col: string) => {
  rect(c, x, y, 3, 3, col);
  rect(c, x, y, 3, 1, shade(col, 25));
  rect(c, x + 1, y, 1, 1, '#6b3e1f');
  rect(c, x + 3, y + 1, 1, 1, col);
};

const keyboard = (c: Ctx, x: number, y: number) => {
  rect(c, x, y, 12, 4, '#cfd2dc');
  rect(c, x, y, 12, 1, '#eef0f5');
  rect(c, x, y + 3, 12, 1, '#a5a9b8');
  for (let i = 1; i < 11; i += 2) rect(c, x + i, y + 1, 1, 1, '#a5a9b8');
  rect(c, x + 3, y + 2, 6, 1, '#b8bcc9');
};

const leafCluster = (c: Ctx, cx: number, cy: number, rad: number, seed: number) => {
  const greens = ['#2f7d46', '#3f9d55', '#55b765', '#78cf7a'];
  for (let j = -rad; j <= rad; j++)
    for (let i = -rad; i <= rad; i++) {
      const dd = i * i + j * j;
      if (dd > rad * rad + 1) continue;
      const n = hash(cx + i, cy + j, seed);
      if (dd > rad * rad - rad && n < 0.35) continue;
      // sáng ở trên-trái, tối ở dưới-phải
      const light = -i - j * 1.3 + n * 3;
      const k = light > 2.5 ? 3 : light > 0 ? 2 : light > -2.5 ? 1 : 0;
      rect(c, cx + i, cy + j, 1, 1, greens[k]);
    }
};

const pot = (c: Ctx, x: number, y: number, w: number, h: number, col: string) => {
  rect(c, x, y, w, 2, shade(col, 20));
  rect(c, x + 1, y + 2, w - 2, h - 2, col);
  rect(c, x + 1, y + 2, 1, h - 3, shade(col, 25));
  rect(c, x + w - 2, y + 2, 1, h - 2, shade(col, -25));
  rect(c, x + 1, y + 1, w - 2, 1, '#5a3d2b'); // đất
};

/** Biển squad cắm cọc ở đầu dãy bàn */
function teamSign(text: string, col: string): PropArt {
  const tw = pixelTextWidth(text);
  const w = Math.max(16, tw + 4);
  return {
    w, h: 24,
    draw: (c) => {
      rect(c, 0, 0, w, 11, shade(col, -35));
      rect(c, 1, 1, w - 2, 9, col);
      rect(c, 1, 1, w - 2, 1, shade(col, 30));
      pixelText(c, text, Math.round((w - tw) / 2), 3, '#ffffff');
      rect(c, Math.floor(w / 2) - 1, 11, 2, 11, '#6a6478');
      rect(c, Math.floor(w / 2) - 3, 22, 6, 2, '#4a4458');
    },
  };
}

function screenArt(label: string, col: string): PropArt {
  return {
    w: 48, h: 20,
    draw: (c) => {
      rect(c, 2, 0, 44, 16, '#2a2438');
      rect(c, 3, 1, 42, 13, '#1d2d55');
      rect(c, 3, 1, 42, 1, '#2c4074');
      pixelText(c, label, 6, 3, col);
      // biểu đồ burndown
      const hs = [9, 8, 7, 7, 5, 4, 3];
      hs.forEach((h, i) => rect(c, 6 + i * 5, 13 - h + 2, 3, h - 2, i % 2 ? '#84dcc6' : '#5fc9a8'));
      rect(c, 40, 4, 3, 1, '#ff8fab');
      rect(c, 3, 13, 42, 1, '#14203f');
      rect(c, 21, 16, 6, 2, '#4a4458');
      rect(c, 17, 18, 14, 2, '#3a3448');
    },
  };
}

export const PROPS: Record<string, PropArt> = {
  desk: {
    w: 48, h: 28,
    draw: (c) => {
      block(c, 0, 11, 48, 12, 3, '#d7a46c', '#9c6a3f');
      // vân gỗ mặt bàn
      for (let i = 0; i < 48; i++) if (hash(i, 5, 21) < 0.12) rect(c, i, 13 + Math.floor(hash(i, 6, 21) * 8), 2, 1, '#c99460');
      // hộc kéo + chân bàn
      rect(c, 20, 23, 8, 3, '#8a5c35');
      rect(c, 23, 24, 2, 1, '#e0c08a');
      rect(c, 1, 26, 2, 2, '#5e3f25');
      rect(c, 45, 26, 2, 2, '#5e3f25');
      monitor(c, 4, 1, 1);
      monitor(c, 30, 1, 3);
      keyboard(c, 5, 16);
      keyboard(c, 31, 16);
      rect(c, 19, 17, 2, 3, '#e8e8ee'); // chuột
      rect(c, 19, 17, 2, 1, '#ffffff');
      mug(c, 22, 14, '#ffffff');
      // giấy note + cây mọng nước nhỏ
      rect(c, 26, 18, 3, 3, '#ffe58a');
      rect(c, 26, 20, 3, 1, '#e9c85c');
      rect(c, 45, 13, 2, 1, '#55b765');
      rect(c, 44, 14, 3, 2, '#c97b4a');
    },
  },
  /** Bàn của người chơi (Gen Z) ở dãy WEB: nửa trái là chỗ của bạn (bàn phím RGB, trà sữa, gấu capybara,
   *  màn hình dán sticker), nửa phải là chỗ của Daniel như bàn thường */
  deskGenZ: {
    w: 48, h: 30,
    draw: (c) => {
      block(c, 0, 6, 48, 12, 3, '#d7a46c', '#9c6a3f');
      for (let i = 24; i < 48; i++) if (hash(i, 7, 23) < 0.12) rect(c, i, 8 + Math.floor(hash(i, 8, 23) * 8), 2, 1, '#c99460');
      // thảm bàn tím pastel
      rect(c, 1, 7, 22, 8, '#b9a6ff');
      rect(c, 1, 7, 22, 1, '#d4c8ff');
      rect(c, 1, 14, 22, 1, '#9886e0');
      // bàn phím cơ RGB
      rect(c, 4, 8, 13, 4, '#2a2438');
      const rgb = ['#ff4d6d', '#ff9f1c', '#ffe14d', '#4dff88', '#4dd2ff', '#8a6bff', '#ff5fd2'];
      for (let i = 0; i < 6; i++) {
        rect(c, 5 + i * 2, 9, 1, 1, rgb[i]);
        rect(c, 6 + i * 2, 10, 1, 1, rgb[(i + 2) % 7]);
      }
      // chuột + đế sạc tai nghe
      rect(c, 18, 10, 2, 3, '#f2f2f6');
      rect(c, 18, 10, 2, 1, '#ff5fd2');
      // ly trà sữa trân châu
      rect(c, 20, 1, 1, 4, '#ff5fa2');
      rect(c, 19, 4, 4, 1, '#f8f8ff');
      rect(c, 19, 5, 4, 6, '#e8c9a0');
      rect(c, 19, 5, 1, 6, '#f3dcbc');
      rect(c, 20, 9, 1, 1, '#3a2418');
      rect(c, 21, 10, 1, 1, '#3a2418');
      rect(c, 19, 10, 1, 1, '#3a2418');
      // gấu capybara đội quả quýt
      rect(c, 0, 3, 6, 5, '#b07a4f');
      rect(c, 1, 2, 4, 1, '#b07a4f');
      rect(c, 1, 3, 4, 1, '#c99268');
      rect(c, 2, 1, 2, 1, '#ff9b2e');
      rect(c, 3, 0, 1, 1, '#4caf50');
      rect(c, 1, 5, 1, 1, '#2a1a10');
      rect(c, 4, 5, 1, 1, '#2a1a10');
      rect(c, 2, 6, 2, 1, '#8a5a35');
      // lưng màn hình dán sticker + dải LED
      rect(c, 4, 12, 14, 9, '#3a3448');
      rect(c, 5, 13, 12, 7, '#4a4458');
      rect(c, 6, 14, 3, 2, '#ff8fab');
      rect(c, 10, 15, 2, 2, '#7ff5e6');
      rect(c, 13, 14, 3, 2, '#ffe14d');
      rect(c, 7, 17, 2, 2, '#8a6bff');
      rect(c, 12, 18, 3, 1, '#4dff88');
      rect(c, 4, 20, 14, 1, '#ff5fd2');
      rect(c, 10, 21, 2, 2, '#3a3448');
      // nửa của Daniel: bàn phím, cốc, lưng màn hình
      keyboard(c, 31, 7);
      mug(c, 26, 8, '#7aa6ff');
      rect(c, 30, 12, 14, 9, '#3a3448');
      rect(c, 31, 13, 12, 7, '#4a4458');
      rect(c, 35, 15, 4, 3, '#5a5468');
      rect(c, 36, 21, 2, 2, '#3a3448');
      rect(c, 1, 21, 2, 2, '#5e3f25');
      rect(c, 45, 21, 2, 2, '#5e3f25');
    },
  },
  /** Ghế gaming hồng-tím có tựa đầu */
  chairGamer: {
    w: 12, h: 15,
    draw: (c) => {
      rect(c, 5, 12, 2, 2, '#4a4458');
      rect(c, 1, 13, 10, 1, '#4a4458');
      rect(c, 1, 14, 2, 1, '#2a2438');
      rect(c, 9, 14, 2, 1, '#2a2438');
      rect(c, 5, 14, 2, 1, '#2a2438');
      rect(c, 3, 0, 6, 2, '#2a2438');
      rect(c, 4, 0, 4, 1, '#ff5fd2');
      rect(c, 1, 2, 10, 6, '#2a2438');
      rect(c, 2, 2, 2, 6, '#ff5fd2');
      rect(c, 8, 2, 2, 6, '#ff5fd2');
      rect(c, 5, 3, 2, 3, '#8a6bff');
      rect(c, 0, 8, 12, 2, '#3a3448');
      rect(c, 0, 10, 12, 2, '#221c30');
      rect(c, 1, 8, 4, 1, '#ff8fe0');
    },
  },
  /** Biển neon đứng cạnh bàn người chơi */
  neonVibe: {
    // gọn trong một ô: đứng ở khe giữa bàn Jimin và bàn của bạn
    w: 16, h: 26,
    draw: (c) => {
      rect(c, 0, 0, 16, 11, '#1e1638');
      rect(c, 1, 1, 14, 9, '#2a1f4a');
      pixelText(c, 'VIBE', 1, 3, '#ff5fd2');
      rect(c, 2, 8, 12, 1, '#7ff5e6');
      rect(c, 7, 11, 2, 12, '#6a6478');
      rect(c, 4, 23, 8, 3, '#4a4458');
    },
  },
  deskFace: {
    w: 48, h: 28,
    draw: (c) => {
      // bàn quay mặt xuống: người ngồi phía trên, ta thấy lưng màn hình
      block(c, 0, 4, 48, 12, 3, '#d7a46c', '#9c6a3f');
      for (let i = 0; i < 48; i++) if (hash(i, 7, 22) < 0.12) rect(c, i, 6 + Math.floor(hash(i, 8, 22) * 8), 2, 1, '#c99460');
      keyboard(c, 5, 5);
      keyboard(c, 31, 5);
      mug(c, 22, 6, '#ff8fab');
      for (const mx of [4, 30]) {
        rect(c, mx, 10, 14, 9, '#3a3448');
        rect(c, mx + 1, 11, 12, 7, '#4a4458');
        rect(c, mx + 5, 13, 4, 3, '#5a5468');
        rect(c, mx + 6, 19, 2, 2, '#3a3448');
      }
      rect(c, 26, 12, 3, 3, '#ffe58a');
      rect(c, 1, 19, 2, 2, '#5e3f25');
      rect(c, 45, 19, 2, 2, '#5e3f25');
      rect(c, 20, 19, 8, 3, '#8a5c35');
    },
  },
  chair: chairArt('#4a4a6a'),
  chairCoral: chairArt('#e9735a'),
  chairMint: chairArt('#33a99a'),
  chairYellow: chairArt('#eab84c'),
  beanbagPink: beanbag('#ff8fab'),
  beanbagBlue: beanbag('#7aa6ff'),
  beanbagYellow: beanbag('#ffcf5c'),
  pingpong: {
    w: 48, h: 30,
    draw: (c) => {
      block(c, 1, 3, 46, 19, 3, '#2f8ad8', '#1b5c99');
      rect(c, 2, 4, 44, 1, '#ffffff');
      rect(c, 2, 20, 44, 1, '#ffffff');
      rect(c, 2, 4, 1, 17, '#ffffff');
      rect(c, 45, 4, 1, 17, '#ffffff');
      rect(c, 2, 12, 44, 1, 'rgba(255,255,255,.7)');
      // lưới
      rect(c, 23, 1, 2, 24, '#f2f2f6');
      rect(c, 23, 1, 2, 1, '#9aa0b0');
      for (let k = 3; k < 23; k += 2) rect(c, 24, k, 1, 1, '#c5c9d6');
      rect(c, 3, 25, 3, 5, '#3a3448');
      rect(c, 42, 25, 3, 5, '#3a3448');
      // vợt + bóng
      rect(c, 9, 7, 5, 5, '#e63946');
      rect(c, 10, 7, 3, 1, '#ff6b74');
      rect(c, 11, 12, 1, 3, '#8a5a32');
      rect(c, 34, 14, 5, 5, '#e63946');
      rect(c, 35, 14, 3, 1, '#ff6b74');
      rect(c, 36, 19, 1, 3, '#8a5a32');
      rect(c, 30, 8, 2, 2, '#ffffff');
      rect(c, 30, 10, 2, 1, 'rgba(0,0,0,.2)');
    },
  },
  arcade: {
    w: 16, h: 28,
    draw: (c) => {
      rect(c, 1, 0, 14, 28, '#6a2fb8');
      rect(c, 1, 0, 1, 28, '#8b55d6');
      rect(c, 14, 0, 1, 28, '#4a1d8a');
      rect(c, 2, 1, 12, 4, '#ff4d6d');
      rect(c, 2, 1, 12, 1, '#ff8098');
      pixelText(c, 'GO', 5, 1, '#ffffff');
      rect(c, 2, 6, 12, 9, '#141024');
      rect(c, 3, 7, 10, 7, '#0fd9c0');
      rect(c, 3, 7, 10, 1, '#7ff5e6');
      rect(c, 5, 9, 2, 2, '#ffd166');
      rect(c, 9, 11, 3, 1, '#ff4d6d');
      rect(c, 7, 12, 1, 1, '#ffffff');
      // bàn phím điều khiển nghiêng
      rect(c, 0, 16, 16, 4, '#8b55d6');
      rect(c, 0, 16, 16, 1, '#a77ae6');
      rect(c, 3, 17, 2, 2, '#ffd166');
      rect(c, 3, 17, 1, 1, '#fff0b3');
      rect(c, 9, 17, 2, 2, '#ff4d6d');
      rect(c, 12, 18, 2, 1, '#0fd9c0');
      rect(c, 2, 21, 12, 5, '#4a1d8a');
      rect(c, 6, 23, 4, 1, '#ffd166');
      rect(c, 1, 26, 14, 2, '#36145f');
    },
  },
  standDesk: {
    w: 32, h: 26,
    draw: (c) => {
      block(c, 0, 10, 32, 5, 2, '#f8f8fb', '#cfd2dc');
      rect(c, 5, 17, 2, 8, '#5a5468');
      rect(c, 25, 17, 2, 8, '#5a5468');
      rect(c, 5, 17, 1, 8, '#7a7488');
      rect(c, 3, 25, 6, 1, '#3a3448');
      rect(c, 23, 25, 6, 1, '#3a3448');
      monitor(c, 9, 0, 2);
      // laptop + cốc
      rect(c, 2, 11, 6, 3, '#9aa0b0');
      rect(c, 2, 11, 6, 1, '#c5c9d6');
      mug(c, 26, 11, '#84dcc6');
    },
  },
  bigPlant: {
    w: 16, h: 30,
    draw: (c) => {
      // thân
      rect(c, 7, 12, 2, 11, '#4f7a3a');
      rect(c, 7, 12, 1, 11, '#6a9a4c');
      leafCluster(c, 5, 6, 4, 1);
      leafCluster(c, 11, 4, 4, 2);
      leafCluster(c, 4, 14, 3, 3);
      leafCluster(c, 12, 13, 3, 4);
      leafCluster(c, 8, 9, 3, 5);
      pot(c, 3, 21, 10, 9, '#f4f0e8');
      rect(c, 4, 26, 8, 1, '#ff8fab');
    },
  },
  counterHR: {
    w: 48, h: 24,
    draw: (c) => {
      block(c, 0, 8, 48, 8, 8, '#f6efe4', '#8e7cc3');
      // sọc trang trí mặt trước
      rect(c, 0, 19, 48, 1, '#a898d6');
      rect(c, 0, 22, 48, 1, '#7464a8');
      // màn hình quay vào trong (mặt sau)
      rect(c, 26, 0, 14, 10, '#3a3448');
      rect(c, 27, 1, 12, 7, '#4a4458');
      rect(c, 27, 1, 12, 1, '#5a5468');
      rect(c, 32, 10, 2, 1, '#3a3448');
      // giấy tờ, bút, hộp danh thiếp
      rect(c, 5, 10, 10, 5, '#ffffff');
      rect(c, 6, 11, 7, 1, '#b8bcc9');
      rect(c, 6, 13, 5, 1, '#b8bcc9');
      rect(c, 13, 10, 1, 4, '#3a86ff');
      rect(c, 18, 11, 4, 3, '#e63946');
      rect(c, 18, 11, 4, 1, '#ff6b74');
      rect(c, 42, 10, 3, 4, '#55b765');
      rect(c, 42, 13, 3, 2, '#c97b4a');
    },
  },
  counterIT: {
    w: 64, h: 24,
    draw: (c) => {
      block(c, 0, 8, 64, 8, 8, '#e6edf5', '#3a86ff');
      rect(c, 0, 19, 64, 1, '#5c9dff');
      rect(c, 0, 22, 64, 1, '#2a6fdb');
      rect(c, 8, 0, 14, 10, '#3a3448');
      rect(c, 9, 1, 12, 7, '#4a4458');
      rect(c, 9, 1, 12, 1, '#5a5468');
      rect(c, 14, 10, 2, 1, '#3a3448');
      // laptop đang sửa, mở nắp
      rect(c, 36, 8, 14, 6, '#5a5468');
      rect(c, 37, 9, 12, 4, '#4fc3f7');
      rect(c, 38, 10, 6, 1, '#b3e5fc');
      rect(c, 35, 14, 16, 2, '#9aa0b0');
      rect(c, 35, 14, 16, 1, '#c5c9d6');
      // hộp linh kiện, cáp
      rect(c, 54, 9, 7, 6, '#c8a165');
      rect(c, 54, 9, 7, 1, '#e0c08a');
      rect(c, 57, 9, 1, 6, '#a88145');
      rect(c, 25, 13, 8, 1, '#2a2438');
      rect(c, 32, 11, 1, 3, '#2a2438');
      rect(c, 26, 11, 3, 2, '#ffd166');
    },
  },
  coffeeCounter: {
    w: 48, h: 26,
    draw: (c) => {
      block(c, 0, 10, 48, 8, 8, '#f0ebe3', '#7a5a4a');
      // cánh tủ
      for (let i = 2; i < 46; i += 11) {
        rect(c, i, 19, 9, 6, '#8d6a58');
        rect(c, i + 7, 21, 1, 2, '#e0c08a');
      }
      // máy pha cà phê
      rect(c, 4, 0, 12, 14, '#3e3a4a');
      rect(c, 4, 0, 12, 1, '#5a5468');
      rect(c, 5, 2, 10, 4, '#8fd0ff');
      rect(c, 5, 2, 10, 1, '#c8e8ff');
      rect(c, 6, 7, 2, 2, '#e53935');
      rect(c, 9, 7, 2, 2, '#66bb6a');
      rect(c, 7, 10, 6, 1, '#2a2438');
      mug(c, 8, 11, '#ffffff');
      // bình nước
      rect(c, 22, 1, 8, 12, '#d9f3fb');
      rect(c, 22, 1, 1, 12, '#ffffff');
      rect(c, 22, 6, 8, 7, '#a8def2');
      rect(c, 23, 0, 6, 2, '#3a86ff');
      // cốc + đĩa bánh
      mug(c, 34, 11, '#ffd166');
      rect(c, 39, 13, 6, 2, '#ffffff');
      rect(c, 40, 12, 4, 1, '#e9a65a');
    },
  },
  fridge: {
    w: 16, h: 30,
    draw: (c) => {
      rect(c, 1, 0, 14, 3, '#f2f5f8');
      rect(c, 1, 3, 14, 26, '#d8dfe6');
      rect(c, 1, 3, 1, 26, '#eef2f6');
      rect(c, 14, 3, 1, 26, '#b4bec9');
      rect(c, 1, 12, 14, 1, '#9aa6b3');
      rect(c, 12, 5, 1, 5, '#7a8796');
      rect(c, 12, 15, 1, 8, '#7a8796');
      // nam châm + ảnh
      rect(c, 3, 5, 3, 3, '#ffd166');
      rect(c, 6, 16, 4, 3, '#ffffff');
      rect(c, 7, 17, 2, 1, '#84dcc6');
      rect(c, 3, 21, 2, 2, '#ff8fab');
      rect(c, 2, 29, 12, 1, '#7a8796');
    },
  },
  vending: {
    w: 16, h: 30,
    draw: (c) => {
      rect(c, 1, 0, 14, 29, '#e63946');
      rect(c, 1, 0, 14, 1, '#ff6b74');
      rect(c, 1, 0, 1, 29, '#ff6b74');
      rect(c, 14, 0, 1, 29, '#b02532');
      rect(c, 2, 2, 9, 18, '#1d2d4f');
      for (let i = 0; i < 4; i++) {
        rect(c, 3, 3 + i * 4, 2, 3, ['#ffd166', '#84dcc6', '#f4a261', '#a0c4ff'][i]);
        rect(c, 6, 3 + i * 4, 2, 3, ['#84dcc6', '#f28482', '#ffd166', '#f4a261'][i]);
        rect(c, 9, 3 + i * 4, 1, 3, ['#ff8fab', '#ffd166', '#84dcc6', '#ffffff'][i]);
        rect(c, 2, 6 + i * 4, 9, 1, '#34466e');
      }
      rect(c, 2, 2, 2, 18, 'rgba(255,255,255,.12)');
      rect(c, 12, 4, 2, 6, '#2a2438');
      rect(c, 12, 11, 2, 1, '#84dcc6');
      rect(c, 3, 22, 8, 3, '#2a2438');
      rect(c, 2, 29, 12, 1, '#7a1a24');
    },
  },
  server: {
    w: 16, h: 30,
    draw: (c) => {
      rect(c, 1, 0, 14, 3, '#4a5560');
      rect(c, 1, 3, 14, 26, '#263238');
      rect(c, 1, 3, 1, 26, '#37474f');
      for (let i = 0; i < 6; i++) {
        rect(c, 3, 4 + i * 4, 10, 3, '#37474f');
        rect(c, 3, 4 + i * 4, 10, 1, '#455a64');
        rect(c, 4, 5 + i * 4, 1, 1, i % 2 ? '#66ff99' : '#29b6f6');
        rect(c, 6, 5 + i * 4, 1, 1, i % 3 ? '#66ff99' : '#ffa726');
        rect(c, 9, 5 + i * 4, 3, 1, '#1c252b');
      }
      rect(c, 2, 29, 12, 1, '#11181c');
    },
  },
  plant: {
    w: 16, h: 22,
    draw: (c) => {
      leafCluster(c, 8, 7, 5, 6);
      leafCluster(c, 4, 4, 3, 7);
      leafCluster(c, 11, 3, 3, 8);
      pot(c, 4, 14, 8, 8, '#d9784a');
      rect(c, 5, 18, 6, 1, '#b85f36');
    },
  },
  cabinet: {
    w: 16, h: 26,
    draw: (c) => {
      rect(c, 1, 0, 14, 3, '#b0bcc8');
      rect(c, 1, 3, 14, 22, '#8494a5');
      rect(c, 1, 3, 1, 22, '#9aa9b9');
      rect(c, 14, 3, 1, 22, '#6a7a8c');
      [4, 11, 18].forEach((y) => {
        rect(c, 2, y, 12, 6, '#9aa9b9');
        rect(c, 2, y + 5, 12, 1, '#6a7a8c');
        rect(c, 6, y + 2, 4, 1, '#4a5868');
        rect(c, 7, y + 1, 2, 1, '#ffffff');
      });
      rect(c, 4, 0, 5, 1, '#ffd166'); // hộp hồ sơ trên nóc
      rect(c, 2, 25, 12, 1, '#4a5868');
    },
  },
  printer: {
    w: 16, h: 20,
    draw: (c) => {
      rect(c, 3, 1, 10, 5, '#ffffff');
      rect(c, 4, 2, 8, 1, '#d5d8e2');
      block(c, 1, 5, 14, 4, 9, '#f2f3f7', '#d0d3dd');
      rect(c, 3, 13, 10, 2, '#4a4458');
      rect(c, 4, 13, 8, 1, '#ffffff');
      rect(c, 11, 6, 2, 1, '#66bb6a');
      rect(c, 8, 6, 2, 1, '#3a86ff');
    },
  },
  meetingTable: {
    w: 64, h: 32,
    draw: (c) => {
      block(c, 0, 4, 64, 22, 4, '#f5f2ec', '#b9a58c');
      rect(c, 2, 6, 60, 1, '#ffffff');
      // laptop mở
      [[8, 9], [44, 15]].forEach(([x, y]) => {
        rect(c, x, y, 11, 6, '#5a5468');
        rect(c, x + 1, y + 1, 9, 4, '#4fc3f7');
        rect(c, x + 2, y + 2, 4, 1, '#b3e5fc');
        rect(c, x - 1, y + 6, 13, 2, '#c5c9d6');
      });
      // tài liệu, cốc, bút
      rect(c, 28, 11, 8, 7, '#ffffff');
      rect(c, 29, 12, 6, 1, '#b8bcc9');
      rect(c, 29, 14, 4, 1, '#b8bcc9');
      rect(c, 29, 16, 5, 1, '#b8bcc9');
      mug(c, 24, 19, '#ffd166');
      mug(c, 38, 8, '#ff8fab');
      rect(c, 52, 9, 4, 1, '#3a86ff');
      rect(c, 3, 30, 4, 2, '#7a6650');
      rect(c, 57, 30, 4, 2, '#7a6650');
    },
  },
  screen: screenArt('SPRINT', '#ffd166'),
  screenBoard: screenArt('BOARD', '#7ee8fa'),

  roundTable: {
    w: 32, h: 20,
    draw: (c) => {
      rect(c, 4, 1, 24, 1, '#efe7e2');
      rect(c, 2, 2, 28, 10, '#e2d6cf');
      rect(c, 0, 4, 32, 6, '#e2d6cf');
      rect(c, 4, 2, 20, 1, '#f6f0ec');
      rect(c, 0, 10, 32, 2, '#b8a49a');
      rect(c, 3, 12, 26, 1, '#9c877c');
      rect(c, 14, 13, 4, 5, '#7a6458');
      rect(c, 10, 18, 12, 2, '#5e4a40');
      mug(c, 8, 5, '#ffffff');
      rect(c, 19, 5, 6, 3, '#ffffff');
      rect(c, 20, 4, 4, 2, '#f4a261');
    },
  },
  chairBlue: chairArt('#5b8def'),
  wallH: {
    w: 16, h: 20,
    draw: (c) => {
      // tường ngăn phòng: mặt trên tối + mặt tường sáng + ốp chân
      rect(c, 0, 0, 16, 4, '#5a5078');
      rect(c, 0, 0, 16, 1, '#7a6f9a');
      rect(c, 0, 4, 16, 9, '#f4eee2');
      rect(c, 0, 4, 16, 1, '#e4dccb');
      rect(c, 0, 13, 16, 1, '#c8925a');
      rect(c, 0, 14, 16, 4, '#8fd6c8');
      rect(c, 2, 15, 12, 2, '#7fc8ba');
      rect(c, 0, 18, 16, 2, '#4a3f63');
    },
  },
  wallV: {
    w: 16, h: 20,
    draw: (c) => {
      rect(c, 5, 0, 6, 20, '#5a5078');
      rect(c, 5, 0, 1, 20, '#7a6f9a');
      rect(c, 10, 0, 1, 20, '#463d63');
    },
  },
  bookshelf: {
    w: 16, h: 30,
    draw: (c) => {
      rect(c, 0, 0, 16, 3, '#b07a4c');
      rect(c, 0, 3, 16, 27, '#8a5a35');
      rect(c, 0, 3, 1, 27, '#a06c42');
      const books = ['#e63946', '#3a86ff', '#ffd166', '#84dcc6', '#9b5de5', '#f4a261', '#ff8fab', '#ffffff'];
      [4, 11, 18].forEach((y, row) => {
        rect(c, 1, y, 14, 6, '#5a3820');
        let x = 2;
        while (x < 14) {
          const w = 1 + Math.floor(hash(x, row, 41) * 2);
          const h = 4 + Math.floor(hash(x, row, 42) * 2);
          const col = books[Math.floor(hash(x, row, 43) * books.length)];
          rect(c, x, y + 6 - h, w, h, col);
          rect(c, x, y + 6 - h, w, 1, shade(col, 30));
          x += w + (hash(x, row, 44) < 0.2 ? 1 : 0);
        }
        rect(c, 1, y + 6, 14, 1, '#b07a4c');
      });
      rect(c, 3, 25, 4, 4, '#55b765');
      rect(c, 3, 27, 4, 2, '#c97b4a');
      rect(c, 10, 26, 4, 3, '#e9e4dc');
    },
  },
  booth: {
    w: 16, h: 30,
    draw: (c) => {
      // bốt gọi điện cách âm
      rect(c, 0, 0, 16, 3, '#3a3448');
      rect(c, 0, 3, 16, 26, '#4a4458');
      c.fillStyle = 'rgba(160, 215, 255, 0.55)';
      c.fillRect(2, 4, 12, 20);
      rect(c, 2, 4, 12, 1, '#c8e8ff');
      c.fillStyle = 'rgba(255,255,255,.5)';
      for (let k = 0; k < 6; k++) c.fillRect(4 + k, 16 - k * 2, 1, 2);
      rect(c, 5, 18, 6, 2, '#ffd166');
      rect(c, 12, 12, 1, 4, '#2a2438');
      rect(c, 3, 25, 10, 2, '#5a5468');
      pixelText(c, 'CALL', 1, 0, '#84dcc6');
    },
  },
  armchair: {
    w: 14, h: 14,
    draw: (c) => {
      rect(c, 2, 0, 10, 6, '#e9735a');
      rect(c, 3, 1, 6, 1, '#ff9a80');
      rect(c, 0, 3, 3, 9, '#c9583f');
      rect(c, 11, 3, 3, 9, '#c9583f');
      rect(c, 3, 6, 8, 4, '#f08a70');
      rect(c, 3, 10, 8, 2, '#c9583f');
      rect(c, 1, 12, 2, 2, '#5e3f25');
      rect(c, 11, 12, 2, 2, '#5e3f25');
    },
  },
  waterCooler: {
    w: 12, h: 26,
    draw: (c) => {
      rect(c, 3, 0, 6, 1, '#7fc8f0');
      rect(c, 2, 1, 8, 9, '#a8def2');
      rect(c, 2, 1, 2, 9, '#d9f3fb');
      rect(c, 2, 6, 8, 4, '#7fc8f0');
      rect(c, 1, 10, 10, 15, '#eef0f5');
      rect(c, 1, 10, 10, 1, '#ffffff');
      rect(c, 10, 11, 1, 14, '#c5c9d6');
      rect(c, 3, 13, 2, 2, '#3a86ff');
      rect(c, 7, 13, 2, 2, '#e63946');
      rect(c, 3, 17, 6, 1, '#9aa0b0');
      rect(c, 1, 25, 10, 1, '#9aa0b0');
    },
  },
  receptionDesk: {
    w: 64, h: 24,
    draw: (c) => {
      block(c, 0, 8, 64, 6, 10, '#f6f2ff', '#ffcf4a');
      rect(c, 0, 17, 64, 1, '#ffe08a');
      rect(c, 0, 22, 64, 1, '#e8a317');
      pixelText(c, 'SUNSHINE', 16, 18, '#7a4a10');
      rect(c, 6, 0, 14, 10, '#3a3448');
      rect(c, 7, 1, 12, 7, '#4a4458');
      rect(c, 12, 10, 2, 1, '#3a3448');
      rect(c, 40, 2, 8, 9, '#ffffff');
      rect(c, 41, 3, 6, 6, '#ff8fab');
      rect(c, 43, 1, 2, 2, '#55b765');
      rect(c, 52, 9, 6, 3, '#ffffff');
      rect(c, 53, 10, 4, 1, '#b8bcc9');
    },
  },
  secDesk: {
    w: 32, h: 24,
    draw: (c) => {
      block(c, 0, 9, 32, 8, 6, '#f6f2ec', '#c99a2e');
      rect(c, 0, 19, 32, 1, '#e0b44a');
      // màn hình quay về phía thư ký, lịch để bàn, điện thoại, sổ tay
      rect(c, 8, 0, 14, 10, '#2b2638');
      rect(c, 9, 1, 12, 7, '#3a3448');
      rect(c, 14, 10, 2, 1, '#2b2638');
      rect(c, 2, 10, 5, 5, '#ffffff');
      rect(c, 2, 10, 5, 1, '#e63946');
      rect(c, 3, 12, 3, 1, '#b8bcc9');
      rect(c, 24, 11, 5, 3, '#3a3448');
      rect(c, 24, 11, 5, 1, '#5a5468');
      rect(c, 17, 12, 4, 3, '#ff8fab');
      rect(c, 17, 12, 4, 1, '#ffb3c6');
      rect(c, 28, 4, 3, 2, '#ff6f91');
      rect(c, 29, 6, 1, 4, '#55b765');
      rect(c, 28, 10, 3, 2, '#e9e4dc');
    },
  },
  chairBoss: {
    w: 14, h: 16,
    draw: (c) => {
      // ghế da cao cấp lưng cao của CEO
      rect(c, 3, 0, 8, 1, '#3a3448');
      rect(c, 2, 1, 10, 9, '#2c2638');
      rect(c, 3, 1, 3, 1, '#5a5070');
      rect(c, 3, 2, 1, 6, '#4a4260');
      for (let k = 3; k < 9; k += 3) rect(c, 4, k, 6, 1, '#231e30');
      rect(c, 0, 9, 14, 3, '#3a3448');
      rect(c, 1, 9, 5, 1, '#5a5070');
      rect(c, 0, 12, 14, 1, '#1e1a2a');
      rect(c, 6, 13, 2, 1, '#6a6478');
      rect(c, 1, 14, 12, 1, '#4a4458');
      rect(c, 1, 15, 2, 1, '#2a2438');
      rect(c, 11, 15, 2, 1, '#2a2438');
      rect(c, 6, 15, 2, 1, '#2a2438');
    },
  },
  ceoDesk: {
    w: 32, h: 26,
    draw: (c) => {
      block(c, 0, 10, 32, 8, 7, '#7a4a2e', '#5a3420');
      for (let i = 0; i < 32; i++) if (hash(i, 9, 31) < 0.15) rect(c, i, 12 + Math.floor(hash(i, 10, 31) * 5), 2, 1, '#6a3e26');
      // biển tên CEO mạ vàng
      rect(c, 10, 19, 12, 5, '#c99a2e');
      rect(c, 10, 19, 12, 1, '#ffe08a');
      pixelText(c, 'CEO', 11, 20, '#3a2410');
      rect(c, 1, 25, 3, 1, '#3a2214');
      rect(c, 28, 25, 3, 1, '#3a2214');
      // mặt sau màn hình (quay về phía CEO)
      rect(c, 9, 1, 14, 10, '#2b2638');
      rect(c, 10, 2, 12, 7, '#3a3448');
      rect(c, 15, 4, 2, 2, '#5a5070');
      rect(c, 15, 11, 2, 1, '#2b2638');
      // đèn bàn, cốc cà phê, cây nhỏ
      rect(c, 2, 4, 5, 2, '#ffd166');
      rect(c, 3, 3, 3, 1, '#ffe39a');
      rect(c, 4, 6, 1, 6, '#c99a2e');
      rect(c, 3, 12, 3, 1, '#c99a2e');
      mug(c, 25, 12, '#ffffff');
      rect(c, 27, 6, 3, 2, '#55b765');
      rect(c, 26, 5, 2, 2, '#78cf7a');
      rect(c, 27, 8, 3, 3, '#e9e4dc');
    },
  },
  stool: {
    w: 10, h: 10,
    draw: (c) => {
      rect(c, 2, 0, 6, 1, '#ff7096');
      rect(c, 1, 1, 8, 4, '#ef476f');
      rect(c, 2, 1, 4, 1, '#ff9ab4');
      rect(c, 1, 4, 8, 1, '#c22f55');
      rect(c, 4, 5, 2, 4, '#5a5468');
      rect(c, 2, 9, 6, 1, '#3a3448');
    },
  },
  /* ---------------------- Phòng CEO cao cấp ---------------------- */
  ceoDeskLux: {
    w: 48, h: 26,
    draw: (c) => {
      // mặt bàn gỗ óc chó bóng + viền vàng, mặt trước ốp da + nẹp vàng
      block(c, 0, 10, 48, 8, 7, '#6e3f26', '#3a2216');
      rect(c, 0, 10, 48, 1, '#e0b44a');
      for (let i = 0; i < 48; i++) if (hash(i, 9, 33) < 0.14) rect(c, i, 12 + Math.floor(hash(i, 10, 33) * 5), 3, 1, '#7d4a2e');
      rect(c, 2, 12, 12, 1, 'rgba(255,255,255,.18)');
      rect(c, 0, 18, 48, 1, '#c99a2e');
      rect(c, 0, 24, 48, 1, '#c99a2e');
      for (const px of [3, 15, 31, 43]) rect(c, px, 19, 2, 5, '#4a2c1c');
      // biển tên mạ vàng
      rect(c, 17, 19, 14, 5, '#e0b44a');
      rect(c, 17, 19, 14, 1, '#fff0b0');
      pixelText(c, 'CEO', 19, 20, '#3a2410');
      rect(c, 1, 25, 3, 1, '#c99a2e');
      rect(c, 44, 25, 3, 1, '#c99a2e');
      // hai màn hình (mặt sau)
      for (const mx of [12, 24]) {
        rect(c, mx, 1, 13, 10, '#1e1a28');
        rect(c, mx + 1, 2, 11, 7, '#2b2638');
        rect(c, mx + 5, 11, 3, 1, '#c5c9d6');
      }
      // đèn bàn vàng, bộ bút, cốc sứ, tượng nhỏ
      rect(c, 2, 3, 6, 3, '#1f3a2e');
      rect(c, 2, 3, 6, 1, '#2f5a46');
      rect(c, 4, 6, 1, 6, '#e0b44a');
      rect(c, 3, 12, 3, 1, '#e0b44a');
      rect(c, 40, 13, 5, 2, '#2b2638');
      rect(c, 41, 11, 1, 2, '#e0b44a');
      rect(c, 43, 10, 1, 3, '#e0b44a');
      mug(c, 8, 13, '#ffffff');
      rect(c, 40, 5, 4, 1, '#e0b44a');
      rect(c, 41, 6, 2, 4, '#ffd166');
      rect(c, 40, 10, 4, 1, '#3a2410');
    },
  },
  credenza: {
    w: 48, h: 22,
    draw: (c) => {
      block(c, 0, 8, 48, 4, 10, '#6e3f26', '#4a2c1c');
      rect(c, 0, 8, 48, 1, '#e0b44a');
      for (let k = 0; k < 4; k++) {
        rect(c, 1 + k * 12, 13, 10, 7, '#5a3420');
        rect(c, 1 + k * 12, 13, 10, 1, '#7d4a2e');
        rect(c, 5 + k * 12, 16, 2, 1, '#e0b44a');
      }
      rect(c, 2, 22 - 1, 2, 1, '#c99a2e');
      rect(c, 44, 21, 2, 1, '#c99a2e');
      // bình gốm, sách nằm, tượng vàng, khung ảnh
      rect(c, 4, 0, 4, 2, '#2f7d46');
      rect(c, 3, 1, 2, 2, '#55b765');
      rect(c, 4, 3, 4, 6, '#f4f0e8');
      rect(c, 5, 3, 1, 5, '#ffffff');
      rect(c, 4, 6, 4, 1, '#3d4475');
      rect(c, 14, 5, 10, 2, '#7a2633');
      rect(c, 15, 3, 8, 2, '#22305a');
      rect(c, 16, 1, 6, 2, '#e9e4dc');
      rect(c, 30, 2, 3, 4, '#e0b44a');
      rect(c, 29, 1, 5, 1, '#ffe08a');
      rect(c, 30, 6, 3, 2, '#3a2410');
      rect(c, 38, 1, 7, 7, '#c99a2e');
      rect(c, 39, 2, 5, 5, '#84b6e0');
      rect(c, 39, 5, 5, 2, '#55b765');
    },
  },
  bookshelfLux: {
    w: 16, h: 30,
    draw: (c) => {
      rect(c, 0, 0, 16, 3, '#4a2c1c');
      rect(c, 0, 0, 16, 1, '#e0b44a');
      rect(c, 0, 3, 16, 27, '#3a2216');
      rect(c, 0, 3, 1, 27, '#5a3420');
      rect(c, 15, 3, 1, 27, '#c99a2e');
      const books = ['#7a2633', '#22305a', '#1f3a2e', '#e9e4dc', '#5a3420'];
      [4, 11, 18].forEach((y, row) => {
        rect(c, 1, y, 14, 6, '#24140c');
        let x = 2;
        const stop = row === 1 ? 8 : 14;
        while (x < stop) {
          const w = 1 + Math.floor(hash(x, row, 51) * 2);
          const col = books[Math.floor(hash(x, row, 53) * books.length)];
          rect(c, x, y + 1, w, 5, col);
          rect(c, x, y + 2, w, 1, '#e0b44a');
          x += w;
        }
        if (row === 1) {
          rect(c, 10, y + 2, 3, 4, '#e0b44a');
          rect(c, 9, y + 1, 5, 1, '#ffe08a');
        }
        rect(c, 1, y + 6, 14, 1, '#c99a2e');
      });
      rect(c, 2, 25, 12, 4, '#4a2c1c');
      rect(c, 7, 26, 2, 1, '#e0b44a');
    },
  },
  trophyCase: {
    w: 16, h: 30,
    draw: (c) => {
      rect(c, 0, 0, 16, 30, '#2b2638');
      rect(c, 0, 0, 16, 1, '#e0b44a');
      c.fillStyle = 'rgba(255, 230, 170, 0.22)';
      c.fillRect(2, 2, 12, 22);
      [8, 16, 24].forEach((y) => rect(c, 2, y, 12, 1, '#c99a2e'));
      // cúp & huy chương
      const cup = (x: number, y: number) => {
        rect(c, x, y, 4, 2, '#ffd166');
        rect(c, x, y, 4, 1, '#fff0b0');
        rect(c, x + 1, y + 2, 2, 2, '#e0b44a');
        rect(c, x, y + 4, 4, 1, '#3a2410');
      };
      cup(3, 3); cup(9, 3);
      rect(c, 6, 10, 4, 6, '#e9e4dc');
      rect(c, 7, 11, 2, 2, '#e0b44a');
      cup(4, 19);
      rect(c, 10, 19, 3, 5, '#c5ced8');
      c.fillStyle = 'rgba(255,255,255,.4)';
      for (let k = 0; k < 4; k++) c.fillRect(11 - k, 5 + k * 3, 1, 2);
      rect(c, 0, 25, 16, 5, '#3a3448');
      rect(c, 7, 27, 2, 1, '#e0b44a');
    },
  },
  espressoBar: {
    w: 32, h: 24,
    draw: (c) => {
      block(c, 0, 9, 32, 5, 9, '#f2eee8', '#3a2216');
      for (let i = 0; i < 32; i += 5) rect(c, i, 10 + (i % 3), Math.min(3, 32 - i), 1, '#d8d2ca');
      rect(c, 0, 14, 32, 1, '#e0b44a');
      rect(c, 4, 17, 2, 1, '#e0b44a');
      rect(c, 20, 17, 2, 1, '#e0b44a');
      // máy espresso chrome
      rect(c, 3, 0, 12, 10, '#9aa0b0');
      rect(c, 3, 0, 12, 1, '#e6ebf0');
      rect(c, 4, 2, 10, 2, '#c5c9d6');
      rect(c, 6, 5, 2, 3, '#2b2638');
      rect(c, 11, 5, 2, 3, '#2b2638');
      rect(c, 5, 8, 8, 1, '#5a5468');
      rect(c, 13, 1, 1, 1, '#ff6f91');
      // tách sứ & bình hoa
      mug(c, 18, 10, '#ffffff');
      mug(c, 23, 11, '#ffffff');
      rect(c, 27, 3, 3, 3, '#ff8fab');
      rect(c, 28, 6, 1, 3, '#55b765');
      rect(c, 27, 8, 3, 2, '#e9e4dc');
      rect(c, 1, 23, 2, 1, '#3a2214');
      rect(c, 29, 23, 2, 1, '#3a2214');
    },
  },
  globe: {
    w: 12, h: 20,
    draw: (c) => {
      for (let j = -5; j <= 5; j++)
        for (let i = -5; i <= 5; i++)
          if (i * i + j * j <= 26) rect(c, 6 + i, 6 + j, 1, 1, hash(i, j, 61) < 0.4 ? '#78a85a' : i + j < -2 ? '#7fb6e0' : '#4f86ad');
      rect(c, 4, 2, 2, 1, 'rgba(255,255,255,.6)');
      rect(c, 0, 5, 1, 4, '#e0b44a');
      rect(c, 1, 0, 1, 1, '#e0b44a');
      rect(c, 6, 12, 1, 4, '#c99a2e');
      rect(c, 3, 16, 7, 1, '#e0b44a');
      rect(c, 2, 17, 9, 3, '#4a2c1c');
      rect(c, 2, 17, 9, 1, '#6e3f26');
    },
  },
  floorLamp: {
    w: 10, h: 30,
    draw: (c) => {
      rect(c, 1, 0, 8, 1, '#fff6dc');
      rect(c, 0, 1, 10, 6, '#f4e6c4');
      rect(c, 0, 1, 2, 6, '#fff6dc');
      rect(c, 0, 6, 10, 1, '#d9c69c');
      rect(c, 4, 7, 2, 1, '#ffe08a');
      rect(c, 4, 8, 1, 19, '#e0b44a');
      rect(c, 5, 8, 1, 19, '#a87a1e');
      rect(c, 1, 27, 8, 2, '#e0b44a');
      rect(c, 2, 29, 6, 1, '#a87a1e');
    },
  },
  sculpture: {
    w: 12, h: 26,
    draw: (c) => {
      // tượng vàng trừu tượng trên bệ đá cẩm thạch
      rect(c, 5, 0, 3, 3, '#ffd166');
      rect(c, 3, 3, 3, 4, '#e0b44a');
      rect(c, 6, 4, 3, 5, '#ffd166');
      rect(c, 4, 7, 3, 3, '#c99a2e');
      rect(c, 5, 0, 1, 2, '#fff0b0');
      rect(c, 3, 10, 6, 1, '#3a2410');
      rect(c, 1, 11, 10, 2, '#ffffff');
      rect(c, 2, 13, 8, 11, '#ece8e2');
      rect(c, 2, 13, 2, 11, '#ffffff');
      rect(c, 9, 13, 1, 11, '#c8c2ba');
      rect(c, 5, 16, 3, 1, '#d0cac2');
      rect(c, 4, 19, 1, 3, '#d8d2ca');
      rect(c, 1, 24, 10, 2, '#c8c2ba');
    },
  },
  coffeeTableLux: {
    w: 40, h: 14,
    draw: (c) => {
      // mặt kính viền vàng, chân vàng
      c.fillStyle = 'rgba(200, 230, 255, 0.55)';
      c.fillRect(1, 1, 38, 6);
      rect(c, 0, 0, 40, 1, '#ffe08a');
      rect(c, 0, 7, 40, 1, '#c99a2e');
      rect(c, 0, 0, 1, 8, '#e0b44a');
      rect(c, 39, 0, 1, 8, '#e0b44a');
      rect(c, 2, 8, 1, 6, '#c99a2e');
      rect(c, 37, 8, 1, 6, '#c99a2e');
      rect(c, 3, 12, 34, 1, 'rgba(201,154,46,.6)');
      // tạp chí, bình hoa, khay
      rect(c, 6, 2, 8, 4, '#7a2633');
      rect(c, 7, 3, 6, 1, '#e9e4dc');
      rect(c, 24, 3, 3, 3, '#f4f0e8');
      rect(c, 23, 1, 2, 2, '#ff8fab');
      rect(c, 26, 0, 2, 2, '#ffd166');
      rect(c, 30, 3, 6, 2, '#2b2638');
    },
  },
  sofaLux: {
    w: 48, h: 18,
    draw: (c) => {
      // chesterfield da cognac, nút chần
      const L = '#8a4a2a', D = '#6a3420', H = '#a8623a';
      rect(c, 2, 1, 44, 7, L);
      rect(c, 3, 1, 42, 1, H);
      for (let i = 5; i < 44; i += 4) for (let j = 3; j < 7; j += 3) rect(c, i + (j % 2), j, 1, 1, D);
      rect(c, 0, 7, 48, 7, '#9a5532');
      for (let k = 0; k < 3; k++) {
        rect(c, 4 + k * 14, 8, 12, 1, H);
        if (k) rect(c, 3 + k * 14, 8, 1, 6, D);
      }
      rect(c, 0, 2, 4, 13, D);
      rect(c, 44, 2, 4, 13, D);
      rect(c, 0, 2, 4, 1, H);
      rect(c, 44, 2, 4, 1, H);
      for (let j = 4; j < 14; j += 3) rect(c, 1, j, 1, 1, '#4a2216'), rect(c, 46, j, 1, 1, '#4a2216');
      rect(c, 0, 14, 48, 2, '#4a2216');
      rect(c, 6, 3, 7, 5, '#22305a');
      rect(c, 6, 3, 7, 1, '#3d4475');
      rect(c, 35, 3, 7, 5, '#c99a2e');
      rect(c, 35, 3, 7, 1, '#ffe08a');
      rect(c, 2, 16, 2, 2, '#e0b44a');
      rect(c, 44, 16, 2, 2, '#e0b44a');
    },
  },
  armchairLux: {
    w: 14, h: 16,
    draw: (c) => {
      const L = '#8a4a2a', D = '#6a3420', H = '#a8623a';
      rect(c, 2, 0, 10, 7, L);
      rect(c, 3, 0, 8, 1, H);
      rect(c, 5, 3, 1, 1, D);
      rect(c, 8, 3, 1, 1, D);
      rect(c, 0, 3, 3, 10, D);
      rect(c, 11, 3, 3, 10, D);
      rect(c, 0, 3, 3, 1, H);
      rect(c, 11, 3, 3, 1, H);
      rect(c, 3, 7, 8, 4, '#9a5532');
      rect(c, 3, 7, 8, 1, H);
      rect(c, 3, 11, 8, 2, D);
      rect(c, 1, 13, 2, 3, '#e0b44a');
      rect(c, 11, 13, 2, 3, '#e0b44a');
    },
  },
  bigPlantLux: {
    w: 16, h: 30,
    draw: (c) => {
      rect(c, 7, 12, 2, 11, '#4f7a3a');
      leafCluster(c, 5, 6, 4, 7);
      leafCluster(c, 11, 4, 4, 8);
      leafCluster(c, 4, 14, 3, 9);
      leafCluster(c, 12, 13, 3, 10);
      leafCluster(c, 8, 9, 3, 11);
      pot(c, 3, 21, 10, 9, '#2b2638');
      rect(c, 3, 21, 10, 1, '#ffe08a');
      rect(c, 4, 26, 8, 1, '#e0b44a');
    },
  },
  glassLuxH: {
    w: 16, h: 18,
    noOutline: true,
    draw: (c) => {
      c.fillStyle = 'rgba(150, 190, 230, 0.36)';
      c.fillRect(0, 2, 16, 14);
      rect(c, 0, 0, 16, 2, '#c99a2e');
      rect(c, 0, 0, 16, 1, '#ffe08a');
      rect(c, 0, 16, 16, 2, '#3a2216');
      rect(c, 0, 16, 16, 1, '#c99a2e');
      rect(c, 7, 2, 1, 14, 'rgba(201,154,46,.7)');
      c.fillStyle = 'rgba(255,255,255,.5)';
      for (let k = 0; k < 4; k++) c.fillRect(2 + k, 12 - k * 2, 1, 2);
      c.fillRect(11, 6, 1, 3);
    },
  },
  glassLuxV: {
    w: 16, h: 18,
    noOutline: true,
    draw: (c) => {
      c.fillStyle = 'rgba(150, 190, 230, 0.42)';
      c.fillRect(6, 0, 4, 18);
      rect(c, 6, 0, 1, 18, '#ffe08a');
      rect(c, 9, 0, 1, 18, '#a87a1e');
    },
  },
  glassH: {
    w: 16, h: 18,
    noOutline: true,
    draw: (c) => {
      c.fillStyle = 'rgba(170, 220, 255, 0.32)';
      c.fillRect(0, 2, 16, 14);
      rect(c, 0, 0, 16, 2, '#c5ced8');
      rect(c, 0, 0, 16, 1, '#e6ebf0');
      rect(c, 0, 16, 16, 2, '#8f9cab');
      c.fillStyle = 'rgba(255,255,255,.55)';
      for (let k = 0; k < 5; k++) c.fillRect(3 + k, 12 - k * 2, 1, 2);
      c.fillRect(11, 6, 1, 2);
    },
  },
  glassV: {
    w: 16, h: 18,
    noOutline: true,
    draw: (c) => {
      c.fillStyle = 'rgba(170, 220, 255, 0.4)';
      c.fillRect(6, 0, 4, 18);
      rect(c, 6, 0, 1, 18, '#c5ced8');
      rect(c, 9, 0, 1, 18, '#8f9cab');
    },
  },
  signMobile: teamSign('APP', '#e5806b'),
  signWeb: teamSign('WEB', '#3fa886'),
  signData: teamSign('DATA', '#d49a1e'),
  plantSnake: {
    w: 16, h: 24,
    draw: (c) => {
      // lưỡi hổ: lá dựng đứng, viền vàng
      const leaves: [number, number][] = [[4, 6], [6, 1], [8, 3], [10, 0], [12, 5]];
      leaves.forEach(([lx, top], i) => {
        rect(c, lx, top, 2, 16 - top, i % 2 ? '#3f9d55' : '#2f7d46');
        rect(c, lx, top + 2, 1, 14 - top, '#78cf7a');
        rect(c, lx + 1, top, 1, 1, '#d9e27a');
      });
      pot(c, 3, 15, 11, 9, '#f4f1ea');
      rect(c, 4, 19, 9, 1, '#5fc9a8');
    },
  },
  whiteboard: {
    w: 32, h: 30,
    draw: (c) => {
      // bảng trắng trên chân có bánh xe: sticky note retro + biểu đồ burndown
      rect(c, 0, 0, 32, 20, '#9aa3b5');
      rect(c, 1, 1, 30, 18, '#ffffff');
      rect(c, 1, 1, 30, 1, '#eef1f7');
      pixelText(c, 'RETRO', 3, 3, '#3b6fd8');
      const notes = ['#ffd166', '#ff8fab', '#84dcc6', '#b69cff', '#ffd166', '#7ee8fa'];
      notes.forEach((col, i) => rect(c, 3 + (i % 3) * 5, 10 + Math.floor(i / 3) * 4, 4, 3, col));
      for (let i = 0; i < 6; i++) rect(c, 24 + i, 9 + Math.floor(i * 1.1), 1, 1, '#e63946');
      rect(c, 23, 16, 7, 1, '#3b3254');
      rect(c, 23, 9, 1, 8, '#3b3254');
      rect(c, 2, 19, 28, 2, '#7a8296');
      rect(c, 5, 21, 2, 7, '#7a8296');
      rect(c, 25, 21, 2, 7, '#7a8296');
      rect(c, 2, 28, 8, 1, '#4a4458');
      rect(c, 22, 28, 8, 1, '#4a4458');
      rect(c, 2, 29, 2, 1, '#2a2438');
      rect(c, 8, 29, 2, 1, '#2a2438');
      rect(c, 22, 29, 2, 1, '#2a2438');
      rect(c, 28, 29, 2, 1, '#2a2438');
    },
  },
  foosball: {
    w: 32, h: 20,
    draw: (c) => {
      block(c, 0, 2, 32, 11, 4, '#3f9d55', '#2b5d8a');
      rect(c, 1, 3, 30, 1, '#55b765');
      rect(c, 15, 3, 1, 9, '#ffffff');
      rect(c, 0, 6, 1, 3, '#ffffff');
      rect(c, 31, 6, 1, 3, '#ffffff');
      for (let k = 0; k < 4; k++) {
        const rx = 5 + k * 7;
        rect(c, rx, 0, 1, 15, '#c9ced8');
        for (let j = 0; j < 3; j++) rect(c, rx - 1, 4 + j * 3, 3, 2, k % 2 ? '#e63946' : '#ffd166');
      }
      rect(c, 17, 7, 2, 2, '#ffffff');
      rect(c, 2, 17, 3, 3, '#1e3a5c');
      rect(c, 27, 17, 3, 3, '#1e3a5c');
    },
  },
  bikeRack: {
    w: 32, h: 18,
    draw: (c) => {
      // xe đạp gấp + xe scooter điện của dân công nghệ
      const wheel = (cx: number, cy: number) => {
        for (let a = 0; a < 16; a++) rect(c, cx + Math.round(Math.cos((a * Math.PI) / 8) * 4), cy + Math.round(Math.sin((a * Math.PI) / 8) * 4), 1, 1, '#2a2438');
        rect(c, cx, cy, 1, 1, '#9aa3b5');
      };
      wheel(5, 12);
      wheel(16, 12);
      rect(c, 5, 8, 11, 1, '#ff6f91');
      rect(c, 9, 5, 1, 7, '#ff6f91');
      rect(c, 7, 4, 4, 1, '#2a2438');
      rect(c, 15, 4, 1, 8, '#ff6f91');
      rect(c, 14, 3, 3, 1, '#2a2438');
      rect(c, 21, 15, 10, 2, '#4a4458');
      rect(c, 22, 14, 8, 1, '#7ee8fa');
      rect(c, 29, 2, 1, 13, '#4a4458');
      rect(c, 27, 1, 5, 1, '#2a2438');
      rect(c, 21, 16, 2, 2, '#2a2438');
      rect(c, 29, 16, 2, 2, '#2a2438');
    },
  },
  flagStand: {
    w: 32, h: 22,
    draw: (c) => {
      // bàn trưng bày cờ các nước khách hàng / chi nhánh
      block(c, 0, 12, 32, 5, 4, '#f4f1ea', '#c9c1b2');
      const flags: ((x: number, y: number) => void)[] = [
        (x, y) => { rect(c, x, y, 5, 4, '#da251d'); rect(c, x + 2, y + 1, 1, 2, '#ffde00'); rect(c, x + 1, y + 2, 3, 1, '#ffde00'); },
        (x, y) => { rect(c, x, y, 5, 4, '#ffffff'); rect(c, x + 2, y + 1, 2, 2, '#bc002d'); },
        (x, y) => { rect(c, x, y, 5, 4, '#ffffff'); rect(c, x + 2, y + 1, 1, 1, '#cd2e3a'); rect(c, x + 2, y + 2, 1, 1, '#0047a0'); },
        (x, y) => { for (let j = 0; j < 4; j++) rect(c, x, y + j, 5, 1, j % 2 ? '#ffffff' : '#b22234'); rect(c, x, y, 2, 2, '#3c3b6e'); },
        (x, y) => { rect(c, x, y, 5, 2, '#ef3340'); rect(c, x, y + 2, 5, 2, '#ffffff'); rect(c, x, y, 1, 1, '#ffffff'); },
        (x, y) => { rect(c, x, y, 5, 4, '#012169'); rect(c, x + 2, y, 1, 4, '#c8102e'); rect(c, x, y + 1, 5, 1, '#c8102e'); },
      ];
      flags.forEach((f, i) => {
        const fx = 1 + i * 5;
        rect(c, fx, 3 + (i % 2), 1, 10 - (i % 2), '#7a6a4a');
        f(fx + 1, 3 + (i % 2));
      });
    },
  },
  helloBoard: {
    w: 48, h: 30,
    draw: (c) => {
      // bảng neon chào khách bằng nhiều thứ tiếng
      rect(c, 0, 0, 48, 26, '#231d3a');
      rect(c, 1, 1, 46, 24, '#2c2450');
      const lines: [string, string][] = [['HELLO', '#ff4d9d'], ['XIN CHAO', '#ffd166'], ['ANNYEONG', '#7ee8fa'], ['KONNICHIWA', '#84dcc6']];
      lines.forEach(([t, col], i) => {
        const tx = Math.round((48 - pixelTextWidth(t)) / 2);
        c.globalAlpha = 0.35;
        pixelText(c, t, tx, 3 + i * 6 - 1, col);
        c.globalAlpha = 1;
        pixelText(c, t, tx, 3 + i * 6, col);
      });
      rect(c, 6, 26, 2, 4, '#4a4458');
      rect(c, 40, 26, 2, 4, '#4a4458');
    },
  },
  sofa: {
    w: 32, h: 18,
    draw: (c) => {
      rect(c, 2, 1, 28, 7, '#4f86ad');
      rect(c, 3, 2, 26, 1, '#6aa0c6');
      rect(c, 0, 7, 32, 7, '#5b95bf');
      rect(c, 4, 8, 11, 1, '#7ab0d6');
      rect(c, 17, 8, 11, 1, '#7ab0d6');
      rect(c, 15, 8, 2, 6, '#4f86ad');
      rect(c, 0, 3, 4, 12, '#3f7398');
      rect(c, 28, 3, 4, 12, '#3f7398');
      rect(c, 0, 3, 4, 1, '#5b95bf');
      rect(c, 28, 3, 4, 1, '#5b95bf');
      rect(c, 0, 14, 32, 2, '#2f5a7a');
      rect(c, 6, 4, 6, 4, '#ffd166'); // gối
      rect(c, 6, 4, 6, 1, '#ffe39a');
      rect(c, 2, 16, 2, 2, '#3a3448');
      rect(c, 28, 16, 2, 2, '#3a3448');
    },
  },
};

/* ------------------------------------------------------------------ */
/* Biểu tượng trên đầu NPC                                              */
/* ------------------------------------------------------------------ */
/** Nhãn "YOU" lơ lửng trên chỗ ngồi của người chơi */
export function drawYouTag(c: Ctx) {
  rect(c, 1, 0, 17, 9, '#ff5fd2');
  rect(c, 0, 1, 19, 7, '#ff5fd2');
  rect(c, 1, 1, 17, 7, '#8a3bd6');
  rect(c, 2, 1, 15, 1, '#a35ff0');
  pixelText(c, 'YOU', 4, 2, '#ffffff');
  rect(c, 8, 9, 3, 1, '#ff5fd2');
  rect(c, 9, 10, 1, 1, '#ff5fd2');
}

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
