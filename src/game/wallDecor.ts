// Bố cục đồ trang trí trên tường (tọa độ pixel). Tách ra để kiểm tra không chồng lên nhau.
import { T, pixelTextWidth } from './art';

export type Decor =
  | { kind: 'sign'; cx: number; text: string; bg: string; fg?: string }
  | { kind: 'neon'; cx: number; text: string; col: string }
  | { kind: 'poster'; x: number; text: string; bg: string; fg: string }
  | { kind: 'window'; x: number; w: number }
  | { kind: 'kanban'; x: number }
  | { kind: 'clock'; x: number };

export const WALL_DECOR: Decor[] = [
  { kind: 'sign', cx: 3 * T, text: 'HR', bg: '#6d5ca3' },
  { kind: 'window', x: 60, w: 32 },
  { kind: 'neon', cx: 8 * T + 12, text: 'SUNSHINE', col: '#ff4d9d' },
  { kind: 'kanban', x: 10 * T },
  { kind: 'clock', x: 14 * T + 2 },
  { kind: 'window', x: 15 * T, w: 36 },
  { kind: 'poster', x: 278, text: 'SHIP IT', bg: '#2b2d42', fg: '#84dcc6' },
  { kind: 'sign', cx: 21 * T + 6, text: 'IT HELPDESK', bg: '#2a6fdb' },
];

/** Khoảng pixel [x0, x1) mà món đồ chiếm theo chiều ngang (khớp với hàm vẽ trong art.ts) */
export function decorSpan(d: Decor): [number, number] {
  switch (d.kind) {
    case 'sign': {
      const w = pixelTextWidth(d.text) + 6;
      const x = Math.round(d.cx - w / 2);
      return [x, x + w];
    }
    case 'neon': {
      const w = pixelTextWidth(d.text) + 8;
      const x = Math.round(d.cx - w / 2);
      return [x, x + w];
    }
    case 'poster':
      return [d.x, d.x + pixelTextWidth(d.text) + 6];
    case 'window':
      return [d.x - 1, d.x + d.w + 1];
    case 'kanban':
      return [d.x, d.x + 52];
    case 'clock':
      return [d.x, d.x + 10];
  }
}
