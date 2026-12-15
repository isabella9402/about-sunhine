// Pixel art vẽ bằng code: mọi nét vẽ phải nằm trong khung của nó.
// Miền đầu vào hữu hạn nên kiểm tra vét cạn = chứng minh (proof by exhaustion).
// Bug gốc: chữ "SUNSHINE SOFTWARE" rộng 67px trên quầy 64px bị cắt mất.
import { describe, expect, it } from 'vitest';
import {
  CHAR_H, CHAR_W, DIRS, PROPS, T, drawCharacter, drawClock, drawFloorTile, drawKanban, drawNeon, drawPainting,
  drawPoster, drawSign, drawWindow, pixelText, pixelTextWidth, type Ctx,
} from '../src/game/art';
import { MAP_H, MAP_W, floorAt } from '../src/game/map';
import { WALL_DECOR, decorSpan, type Decor } from '../src/game/wallDecor';
import type { CharacterPalette } from '../src/content/types';

interface Box { x0: number; y0: number; x1: number; y1: number }

/** Canvas giả: ghi lại hộp bao của mọi fillRect (có tính translate/scale) */
export function recorder() {
  let m = [1, 0, 0, 1, 0, 0]; // a b c d e f (chỉ translate + scale)
  const stack: number[][] = [];
  const boxes: Box[] = [];
  const ctx = {
    fillStyle: '',
    globalAlpha: 1,
    fillRect(x: number, y: number, w: number, h: number) {
      if (w <= 0 || h <= 0) return;
      const xs = [m[0] * x + m[4], m[0] * (x + w) + m[4]];
      const ys = [m[3] * y + m[5], m[3] * (y + h) + m[5]];
      boxes.push({ x0: Math.min(...xs), x1: Math.max(...xs), y0: Math.min(...ys), y1: Math.max(...ys) });
    },
    save() { stack.push([...m]); },
    restore() { m = stack.pop() ?? [1, 0, 0, 1, 0, 0]; },
    translate(x: number, y: number) { m = [m[0], 0, 0, m[3], m[4] + m[0] * x, m[5] + m[3] * y]; },
    scale(sx: number, sy: number) { m = [m[0] * sx, 0, 0, m[3] * sy, m[4], m[5]]; },
    setTransform(a: number, b: number, c: number, d: number, e: number, f: number) { m = [a, b, c, d, e, f]; },
  };
  return { ctx: ctx as unknown as Ctx, boxes };
}

const outside = (boxes: Box[], w: number, h: number, x = 0, y = 0) =>
  boxes.filter((b) => b.x0 < x || b.y0 < y || b.x1 > x + w || b.y1 > y + h);

describe('art stays inside its canvas (exhaustive)', () => {
  for (const [key, art] of Object.entries(PROPS))
    it(`prop ${key} (${art.w}×${art.h})`, () => {
      const r = recorder();
      art.draw(r.ctx);
      expect(r.boxes.length).toBeGreaterThan(0);
      expect(outside(r.boxes, art.w, art.h)).toEqual([]);
    });

  it('every character look × outfit × accessory × face × direction × step stays inside its 16×20 frame', () => {
    // hình dạng không phụ thuộc màu → vét cạn mọi tổ hợp hình dạng
    const styles: CharacterPalette['hairStyle'][] = ['short', 'long', 'bun', 'bald', 'spiky'];
    const outfits: CharacterPalette['outfit'][] = [undefined, 'suit', 'hoodie', 'cardigan', 'vest'];
    const accs: CharacterPalette['accessory'][] = [undefined, 'tie', 'headphones', 'beret', 'headband', 'lanyard', 'headset'];
    const faces: CharacterPalette['face'][] = [undefined, 'smile', 'sleepy', 'boxy', 'bunny', 'grin', 'stern'];
    let n = 0;
    for (const hairStyle of styles)
      for (const glasses of [false, true])
        for (const skirt of [false, true])
          for (const outfit of outfits)
            for (const accessory of accs)
              for (const face of faces)
                for (const dir of DIRS)
                  for (const step of [0, 1, 2] as const) {
                    const r = recorder();
                    const p: CharacterPalette = { skin: '#f1c27d', hair: '#1a1a1a', shirt: '#5b6ee1', pants: '#2d2d44', hairStyle, glasses, skirt, outfit, accessory, face, accent: '#ffcf4a' };
                    drawCharacter(r.ctx, 0, 0, p, dir, step);
                    const bad = outside(r.boxes, CHAR_W, CHAR_H);
                    if (bad.length) expect(bad, `${hairStyle} g${glasses} s${skirt} ${outfit} ${accessory} ${face} ${dir} ${step}`).toEqual([]);
                    n++;
                  }
    expect(n).toBe(5 * 2 * 2 * 5 * 7 * 7 * 4 * 3);
  });

  it(`every floor tile of the ${MAP_W}×${MAP_H} map stays inside its 16×16 cell`, () => {
    for (let ty = 0; ty < MAP_H; ty++)
      for (let tx = 0; tx < MAP_W; tx++) {
        const r = recorder();
        drawFloorTile(r.ctx, tx * T, ty * T, floorAt(tx, ty), tx, ty);
        expect(outside(r.boxes, T, T, tx * T, ty * T), `${tx},${ty}`).toEqual([]);
      }
  });

  it('pixelTextWidth is exactly the drawn width of any text', () => {
    for (const text of ['I', 'CEO', 'SUNSHINE', 'SHIP IT', 'TEAM UP', 'HR', 'CALL']) {
      const r = recorder();
      pixelText(r.ctx, text, 0, 0, '#000');
      expect(Math.max(...r.boxes.map((b) => b.x1))).toBeLessThanOrEqual(pixelTextWidth(text));
      expect(outside(r.boxes, pixelTextWidth(text), 5)).toEqual([]);
    }
  });
});

const drawDecor = (c: Ctx, d: Decor) => {
  if (d.kind === 'sign') drawSign(c, d.cx, d.text, d.bg, d.fg);
  else if (d.kind === 'neon') drawNeon(c, d.cx, d.text, d.col);
  else if (d.kind === 'poster') drawPoster(c, d.x, d.text, d.bg, d.fg);
  else if (d.kind === 'window') drawWindow(c, d.x, d.w);
  else if (d.kind === 'kanban') drawKanban(c, d.x);
  else if (d.kind === 'painting') drawPainting(c, d.x, d.w);
  else drawClock(c, d.x);
};

describe('wall decor', () => {
  // decorSpan là "hợp đồng" mà test chống chồng lấn dựa vào; ở đây chứng minh nó khớp với hàm vẽ thật
  for (const d of WALL_DECOR)
    it(`decorSpan of ${d.kind}@${'x' in d ? d.x : d.cx} covers everything it draws, and it stays on the 2-row wall`, () => {
      const r = recorder();
      drawDecor(r.ctx, d);
      const [x0, x1] = decorSpan(d);
      expect(outside(r.boxes, x1 - x0, 2 * T, x0, 0)).toEqual([]);
    });
});
