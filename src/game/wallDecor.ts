// Bố cục đồ trang trí trên tường (tọa độ pixel). Tách ra để kiểm tra không chồng lên nhau.
import { T, pixelTextWidth, worldClocksWidth } from './art';

export type Decor =
  | { kind: 'sign'; cx: number; text: string; bg: string; fg?: string }
  | { kind: 'neon'; cx: number; text: string; col: string }
  | { kind: 'poster'; x: number; text: string; bg: string; fg: string }
  | { kind: 'window'; x: number; w: number }
  | { kind: 'kanban'; x: number }
  | { kind: 'clock'; x: number }
  | { kind: 'worldclocks'; x: number }
  | { kind: 'worldmap'; x: number; w: number }
  | { kind: 'painting'; x: number; w: number };

export const WALL_DECOR: Decor[] = [
  { kind: 'sign', cx: 4 * T, text: 'HR', bg: '#6d5ca3' },
  { kind: 'window', x: 88, w: 32 },
  { kind: 'neon', cx: 168, text: 'SUNSHINE', col: '#ff4d9d' },
  { kind: 'kanban', x: 200 },
  { kind: 'worldclocks', x: 258 },
  { kind: 'poster', x: 334, text: 'SHIP IT', bg: '#2b2d42', fg: '#84dcc6' },
  { kind: 'window', x: 376, w: 32 },
  { kind: 'worldmap', x: 420, w: 52 },
  { kind: 'sign', cx: 503, text: 'CEO', bg: '#c99a2e', fg: '#3a2410' },
  { kind: 'painting', x: 570, w: 36 },
  { kind: 'window', x: 612, w: 24 },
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
      // tính cả quầng sáng 2px mỗi bên
      const w = pixelTextWidth(d.text) + 8;
      const x = Math.round(d.cx - w / 2);
      return [x - 2, x + w + 2];
    }
    case 'poster':
      return [d.x, d.x + pixelTextWidth(d.text) + 6];
    case 'window':
      // tính cả bậu cửa sổ nhô ra 2px mỗi bên
      return [d.x - 2, d.x + d.w + 2];
    case 'kanban':
      return [d.x, d.x + 52];
    case 'clock':
      return [d.x, d.x + 10];
    case 'worldclocks':
      return [d.x, d.x + worldClocksWidth()];
    case 'worldmap':
      return [d.x - 2, d.x + d.w + 2];
    case 'painting':
      return [d.x - 2, d.x + d.w + 2];
  }
}
