// Nhân vật dùng sprite "office-crew" (xuất bằng scripts/build_crew.py từ repo asset riêng tư).
import meta from '../content/crew.json';
import type { Dir } from './art';

export type Look = keyof typeof meta.looks;
export const CREW = meta;
export const LOOKS = Object.keys(meta.looks) as Look[];
/** thu nhỏ sprite gốc cho vừa ô 16px; vẽ mịn (LINEAR) nên không vỡ nét khi camera phóng to */
export const CREW_SCALE = 0.42;
/** chiều cao nhân vật trên bản đồ (từ chân lên đỉnh đầu), dùng để đặt bảng tên / bong bóng */
export const SPRITE_H = Math.round(meta.footY * CREW_SCALE);
export const crewUrl = (look: string) => `${import.meta.env.BASE_URL}sprites/crew/${look}.png`;
export const isLook = (s: unknown): s is Look => typeof s === 'string' && s in meta.looks;
export const bodyOf = (look: Look) => meta.looks[look].body as 'M' | 'F';

/** Cột trong ảnh: 0 = đứng yên, 1..8 = 8 bước đi. Khung "-1"/"-2" là 2 tư thế bước dài. */
export const WALK_COLS = [1, 2, 3, 4, 5, 6, 7, 8];
export function crewFrames(): { name: string; x: number; y: number }[] {
  const out: { name: string; x: number; y: number }[] = [];
  meta.rows.forEach((d, r) => {
    const y = r * meta.frameH;
    out.push({ name: `${d}-0`, x: 0, y }, { name: `${d}-1`, x: 3 * meta.frameW, y }, { name: `${d}-2`, x: 7 * meta.frameW, y });
    WALK_COLS.forEach((c, i) => out.push({ name: `${d}-w${i}`, x: c * meta.frameW, y }));
  });
  return out;
}
export const walkFrames = (d: Dir) => WALK_COLS.map((_, i) => `${d}-w${i}`);

/** Ngoại hình mặc định cho người chơi theo giới tính */
export const defaultLook = (gender: 'male' | 'female'): Look => (gender === 'female' ? 'Lia_a' : 'Theo_c');

/** Ngoại hình có râu quai nón / tóc xoăn to (vẽ liền khối, không đổi màu được): không dùng cho nhân viên phụ */
export const NOT_FOR_EXTRAS: readonly string[] = [
  'Hugo_a', 'Hugo_b', 'Hugo_c', 'Sam_a', 'Sam_b', 'Sam_c',
  // áo đen/xám tối chìm trên sàn: dùng bản áo sáng màu (scripts/crew_bright.py) thay thế
  'Jade_b', 'Theo_c_v',
];
