// Bố cục văn phòng (đơn vị: ô 16×16). Sau này có thể thay bằng file Tiled (.tmj) mà không đổi phần còn lại.
import type { Dir, FloorKind } from './art';

export const MAP_W = 24;
export const MAP_H = 17;
export const WALL_ROWS = 2;

export interface PropPlacement {
  art: string;
  x: number;
  y: number;
  fw?: number;
  fh?: number;
  /** Mặc định true */
  solid?: boolean;
  /** Quầy: có thể nói chuyện qua nó với NPC đứng phía sau */
  counter?: boolean;
}

export interface NpcPlacement {
  id: string;
  x: number;
  y: number;
  dir: Dir;
}

export interface Area {
  name: string;
  name_vi: string;
  x: number;
  y: number;
  w: number;
  h: number;
}

export function floorAt(x: number, y: number): FloorKind {
  if (y >= 16 && x >= 10 && x <= 13) return 'mat';
  if (x <= 5 && y <= 7) return 'hr';
  if (x >= 18 && y <= 7) return 'it';
  if (x <= 6 && y >= 10) return 'pantry';
  if (x >= 18 && y >= 11) return 'meeting';
  if (x >= 7 && x <= 9 && y >= 11 && y <= 13) return 'rug';
  if (x >= 7 && x <= 16 && y >= 11 && y <= 13) return 'chill';
  return 'wood';
}

export const AREAS: Area[] = [
  { name: 'HR', name_vi: 'Phòng nhân sự', x: 0, y: 2, w: 6, h: 6 },
  { name: 'IT Helpdesk', name_vi: 'Hỗ trợ kỹ thuật', x: 18, y: 2, w: 6, h: 6 },
  { name: 'Open Space', name_vi: 'Khu làm việc chung', x: 6, y: 2, w: 12, h: 8 },
  { name: 'Pantry', name_vi: 'Phòng ăn uống', x: 0, y: 10, w: 7, h: 7 },
  { name: 'Meeting Room', name_vi: 'Phòng họp', x: 18, y: 11, w: 6, h: 6 },
  { name: 'Chill Zone', name_vi: 'Khu thư giãn', x: 7, y: 10, w: 10, h: 7 },
];

export const PROPS_LAYOUT: PropPlacement[] = [
  // HR
  { art: 'cabinet', x: 0, y: 2 },
  { art: 'cabinet', x: 1, y: 2 },
  { art: 'plant', x: 5, y: 2 },
  { art: 'counterHR', x: 1, y: 4, fw: 3, counter: true },
  { art: 'plant', x: 0, y: 7 },
  { art: 'sofa', x: 2, y: 7, fw: 2 },
  { art: 'bigPlant', x: 4, y: 7 },

  // Open space
  { art: 'plant', x: 6, y: 2 },
  { art: 'printer', x: 16, y: 2 },
  { art: 'plant', x: 17, y: 2 },
  { art: 'desk', x: 7, y: 3, fw: 3 },
  { art: 'desk', x: 12, y: 3, fw: 3 },
  { art: 'desk', x: 7, y: 7, fw: 3 },
  { art: 'desk', x: 12, y: 7, fw: 3 },
  { art: 'chairCoral', x: 7, y: 4 },
  { art: 'chairMint', x: 9, y: 4 },
  { art: 'chairYellow', x: 12, y: 4 },
  { art: 'chairCoral', x: 14, y: 4 },
  { art: 'chairMint', x: 7, y: 8 },
  { art: 'chairYellow', x: 9, y: 8 },
  { art: 'chairCoral', x: 12, y: 8 },
  { art: 'chairMint', x: 14, y: 8 },
  // góc CEO của Bank
  { art: 'ceoDesk', x: 16, y: 5, fw: 2, counter: true },
  { art: 'chairBoss', x: 16, y: 4 },
  { art: 'bigPlant', x: 17, y: 8 },

  // IT Helpdesk
  { art: 'plant', x: 18, y: 2 },
  { art: 'server', x: 22, y: 2 },
  { art: 'server', x: 23, y: 2 },
  { art: 'counterIT', x: 19, y: 4, fw: 4, counter: true },
  { art: 'cabinet', x: 23, y: 6 },
  { art: 'cabinet', x: 23, y: 7 },
  { art: 'plant', x: 18, y: 7 },

  // Pantry
  { art: 'fridge', x: 0, y: 10 },
  { art: 'vending', x: 1, y: 10 },
  { art: 'coffeeCounter', x: 2, y: 10, fw: 3 },
  { art: 'roundTable', x: 1, y: 13, fw: 2 },
  { art: 'stool', x: 0, y: 13 },
  { art: 'stool', x: 3, y: 13 },
  { art: 'sofa', x: 0, y: 16, fw: 2 },
  { art: 'plant', x: 6, y: 16 },

  // Chill zone: bóng bàn, ghế lười, máy game
  { art: 'beanbagPink', x: 7, y: 11 },
  { art: 'beanbagBlue', x: 9, y: 11 },
  { art: 'beanbagYellow', x: 8, y: 13 },
  { art: 'pingpong', x: 11, y: 11, fw: 3, fh: 2 },
  { art: 'arcade', x: 16, y: 11 },
  { art: 'bigPlant', x: 8, y: 15 },
  { art: 'bigPlant', x: 15, y: 15 },

  // Meeting room (vách kính, cửa ở (17,13))
  ...[17, 18, 19, 20, 21, 22, 23].map((x) => ({ art: 'glassH', x, y: 10 })),
  ...[11, 12, 14, 15, 16].map((y) => ({ art: 'glassV', x: 17, y })),
  { art: 'screen', x: 20, y: 11, fw: 3 },
  { art: 'meetingTable', x: 19, y: 12, fw: 4, fh: 2 },
  // ghế đặt ở cạnh dưới bàn họp để không bịt kín góc phòng (xem tests/map.test.ts)
  { art: 'stool', x: 19, y: 14 },
  { art: 'stool', x: 20, y: 14 },
  { art: 'stool', x: 22, y: 14 },
];

export const NPC_LAYOUT: NpcPlacement[] = [
  { id: 'rm', x: 10, y: 3, dir: 'down' },
  { id: 'jin', x: 2, y: 3, dir: 'down' },
  { id: 'suga', x: 20, y: 3, dir: 'down' },
  { id: 'jhope', x: 4, y: 12, dir: 'left' },
  { id: 'jimin', x: 12, y: 4, dir: 'up' },
  { id: 'v', x: 9, y: 8, dir: 'up' },
  { id: 'jungkook', x: 14, y: 8, dir: 'up' },
  { id: 'bank', x: 16, y: 4, dir: 'down' },
  { id: 'copter', x: 21, y: 14, dir: 'up' },
];

export const PLAYER_START = { x: 11, y: 15, dir: 'up' as Dir };
