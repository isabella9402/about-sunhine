// Bố cục văn phòng (đơn vị: ô 16×16). Sau này có thể thay bằng file Tiled (.tmj) mà không đổi phần còn lại.
import { RUG, SQUADS, type Dir, type FloorKind } from './art';

export { RUG };

export const MAP_W = 40;
export const MAP_H = 29;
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

/** Đồng nghiệp làm nền (không giao task): ngồi ở bàn hoặc đi tuần qua lại */
export interface ExtraPlacement {
  x: number;
  y: number;
  dir: Dir;
  /** đi qua lại giữa x (hoặc y) hiện tại và điểm này */
  walkTo?: { x: number; y: number };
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
  if (y >= 28 && x >= 15 && x <= 18) return 'mat';
  if (x <= 7 && y <= 8) return 'hr';
  if (x >= 32 && y <= 9) return 'ceo';
  if (x >= 32 && y >= 11 && y <= 18) return 'it';
  if (x <= 7 && y >= 10 && y <= 17) return 'lib';
  if (x <= 9 && y >= 19) return 'pantry';
  if (x >= 24 && y >= 20) return 'meeting';
  for (let i = 0; i < SQUADS.length; i++) {
    const q = SQUADS[i];
    if (x >= q.x0 && x <= q.x1 && y >= q.y0 && y <= q.y1) return `squad${i}` as FloorKind;
  }
  if (x >= RUG.x && x < RUG.x + 3 && y >= RUG.y && y < RUG.y + 3) return 'rug';
  if (x >= 11 && x <= 22 && y >= 19 && y <= 23) return 'chill';
  if (x >= 11 && x <= 22 && y >= 24) return 'lobby';
  return 'wood';
}

export const AREAS: Area[] = [
  { name: 'HR', name_vi: 'Phòng nhân sự', x: 0, y: 2, w: 8, h: 7 },
  { name: 'Open Space', name_vi: 'Khu làm việc chung', x: 9, y: 2, w: 22, h: 16 },
  { name: 'CEO Office', name_vi: 'Phòng CEO', x: 32, y: 2, w: 8, h: 8 },
  { name: 'IT Helpdesk', name_vi: 'Hỗ trợ kỹ thuật & phòng server', x: 32, y: 11, w: 8, h: 8 },
  { name: 'Focus Room', name_vi: 'Phòng tập trung & bốt gọi điện', x: 0, y: 10, w: 8, h: 8 },
  { name: 'Pantry', name_vi: 'Phòng ăn uống', x: 0, y: 19, w: 10, h: 9 },
  { name: 'Game Zone', name_vi: 'Khu giải trí', x: 11, y: 19, w: 12, h: 5 },
  { name: 'Lobby', name_vi: 'Sảnh lễ tân', x: 11, y: 24, w: 12, h: 4 },
  { name: 'Meeting Rooms', name_vi: 'Phòng họp', x: 24, y: 20, w: 16, h: 8 },
];

/* ---------- tường & vách ---------- */
const range = (a: number, b: number) => Array.from({ length: b - a + 1 }, (_, i) => a + i);
/** Tường ngang từ x0..x1 ở hàng y, chừa cửa ở các cột `doors` */
const hwall = (art: string, x0: number, x1: number, y: number, doors: number[] = []): PropPlacement[] =>
  range(x0, x1).filter((x) => !doors.includes(x)).map((x) => ({ art, x, y }));
const vwall = (art: string, x: number, y0: number, y1: number, doors: number[] = []): PropPlacement[] =>
  range(y0, y1).filter((y) => !doors.includes(y)).map((y) => ({ art, x, y }));

/* ---------- khu làm việc chung: 2 dãy × 5 cụm bàn ---------- */
const POD_X = [10, 14, 18, 22, 26];
const CHAIR_COLORS = ['chairCoral', 'chairMint', 'chairYellow', 'chairBlue'];
// xếp so le kiểu gạch: dãy giữa lệch 2 ô để không thành "lớp học"
const pods = (deskY: number, chairY: number, xs = POD_X): PropPlacement[] =>
  xs.flatMap((x, i) => [
    { art: 'desk', x, y: deskY, fw: 3 },
    { art: CHAIR_COLORS[i % 4], x, y: chairY },
    { art: CHAIR_COLORS[(i + 1) % 4], x: x + 2, y: chairY },
  ]);

/** Chỗ ngồi của người chơi ở dãy WEB (ghế), bàn ngay bên dưới: ngồi giữa Jimin (trái) và Jungkook (cùng bàn, bên phải) */
export const PLAYER_DESK = { x: 16, y: 6 };

export const PROPS_LAYOUT: PropPlacement[] = [
  // HR (cửa ra khu làm việc chung ở x=8, y=6..7)
  ...vwall('wallV', 8, 2, 8, [6, 7]),
  ...hwall('wallH', 0, 8, 9),
  { art: 'cabinet', x: 0, y: 2 },
  { art: 'cabinet', x: 1, y: 2 },
  { art: 'plant', x: 7, y: 2 },
  { art: 'counterHR', x: 2, y: 4, fw: 3, counter: true },
  { art: 'sofa', x: 1, y: 7, fw: 2 },
  { art: 'bigPlant', x: 5, y: 7 },
  { art: 'waterCooler', x: 7, y: 5 },

  // Thư viện & phòng gọi điện (cửa ở x=8, y=13..14)
  ...vwall('wallV', 8, 10, 17, [13, 14]),
  ...hwall('wallH', 0, 10, 18),
  { art: 'bookshelf', x: 0, y: 10 },
  { art: 'bookshelf', x: 1, y: 10 },
  { art: 'bookshelf', x: 2, y: 10 },
  { art: 'booth', x: 5, y: 10 },
  { art: 'booth', x: 6, y: 10 },
  { art: 'roundTable', x: 1, y: 13, fw: 2 },
  { art: 'armchair', x: 0, y: 13 },
  { art: 'armchair', x: 3, y: 13 },
  { art: 'beanbagBlue', x: 1, y: 16 },
  { art: 'plantSnake', x: 7, y: 17 },
  // góc làm việc yên tĩnh
  { art: 'standDesk', x: 4, y: 16, fw: 2 },
  { art: 'armchair', x: 6, y: 15 },

  // Khu làm việc chung
  ...pods(3, 4),
  // dãy WEB ngồi quay mặt xuống (đối diện dãy APP), cho bớt cảm giác lớp học
  ...[12, 20, 24].flatMap((x, i) => [
    { art: 'deskFace', x, y: 7, fw: 3 },
    { art: CHAIR_COLORS[(i + 2) % 4], x, y: 6 },
    { art: CHAIR_COLORS[(i + 3) % 4], x: x + 2, y: 6 },
  ]),
  // bàn của người chơi (intern Web Team, Gen Z): ghế gaming, bàn phím RGB, biển neon
  { art: 'deskGenZ', x: PLAYER_DESK.x, y: 7, fw: 3 },
  { art: 'chairGamer', x: PLAYER_DESK.x, y: 6 },
  { art: CHAIR_COLORS[2], x: PLAYER_DESK.x + 2, y: 6 },
  { art: 'neonVibe', x: 15, y: 7 },
  { art: 'signMobile', x: 29, y: 4 },
  { art: 'signWeb', x: 11, y: 7 },
  { art: 'signData', x: 29, y: 15, fw: 2 },
  ...pods(13, 14),
  { art: 'printer', x: 29, y: 2 },
  { art: 'plant', x: 9, y: 2 },
  { art: 'plantSnake', x: 30, y: 2 },
  { art: 'bigPlant', x: 30, y: 8 },
  { art: 'bigPlant', x: 9, y: 11 },
  { art: 'standDesk', x: 28, y: 11, fw: 2 },
  { art: 'waterCooler', x: 30, y: 13 },
  { art: 'bigPlant', x: 30, y: 17 },

  // Phòng CEO (vách kính viền vàng, cửa ở x=31, y=6): chung một phòng, bàn thư ký Copter ở gần cửa,
  // bàn Bank ở sâu bên trong
  ...vwall('glassLuxV', 31, 2, 9, [6]),
  ...hwall('glassLuxH', 31, 39, 10),
  // góc thư ký Copter (gần cửa)
  { art: 'bookshelfLux', x: 32, y: 2 },
  { art: 'espressoBar', x: 33, y: 2, fw: 2 },
  { art: 'secDesk', x: 33, y: 4, fw: 2, counter: true },
  { art: 'chairBoss', x: 34, y: 3 },
  { art: 'armchairLux', x: 32, y: 9 },
  { art: 'armchairLux', x: 33, y: 9 },
  { art: 'bigPlantLux', x: 34, y: 9 },
  { art: 'bigPlantLux', x: 32, y: 7 },
  // khu của Bank
  { art: 'credenza', x: 36, y: 2, fw: 3 },
  { art: 'globe', x: 39, y: 2 },
  { art: 'ceoDeskLux', x: 36, y: 5, fw: 3, counter: true },
  { art: 'chairBoss', x: 37, y: 4 },
  { art: 'plantSnake', x: 39, y: 7 },
  { art: 'coffeeTableLux', x: 36, y: 8, fw: 3 },
  { art: 'sofaLux', x: 36, y: 9, fw: 3 },
  { art: 'floorLamp', x: 39, y: 8 },
  { art: 'bigPlantLux', x: 39, y: 9 },

  // IT Helpdesk & phòng server (cửa ở x=31, y=14..15)
  ...vwall('wallV', 31, 11, 18, [14, 15]),
  ...hwall('wallH', 31, 39, 19),
  { art: 'counterIT', x: 33, y: 13, fw: 4, counter: true },
  { art: 'server', x: 37, y: 11 },
  { art: 'server', x: 38, y: 11 },
  { art: 'server', x: 39, y: 11 },
  { art: 'plant', x: 32, y: 11 },
  { art: 'cabinet', x: 39, y: 16 },
  { art: 'cabinet', x: 39, y: 17 },
  { art: 'standDesk', x: 33, y: 17, fw: 2 },
  // góc huddle/retro của team: bảng retro, bi lắc, chỗ để xe đạp & scooter
  { art: 'whiteboard', x: 12, y: 16, fw: 2 },
  { art: 'beanbagPink', x: 15, y: 17 },
  { art: 'beanbagYellow', x: 16, y: 17 },
  { art: 'foosball', x: 20, y: 16, fw: 2 },
  { art: 'bikeRack', x: 27, y: 17, fw: 2 },
  { art: 'standDesk', x: 23, y: 16, fw: 2 },

  // Phòng ăn uống (cửa ở x=10, y=22..23)
  ...vwall('wallV', 10, 19, 27, [22, 23]),
  { art: 'fridge', x: 0, y: 19 },
  { art: 'vending', x: 1, y: 19 },
  { art: 'coffeeCounter', x: 2, y: 19, fw: 3 },
  { art: 'vending', x: 5, y: 19 },
  { art: 'roundTable', x: 1, y: 22, fw: 2 },
  { art: 'stool', x: 0, y: 22 },
  { art: 'stool', x: 3, y: 22 },
  { art: 'roundTable', x: 6, y: 25, fw: 2 },
  { art: 'stool', x: 5, y: 25 },
  { art: 'stool', x: 8, y: 25 },
  { art: 'sofa', x: 0, y: 27, fw: 2 },
  { art: 'plant', x: 9, y: 19 },
  { art: 'roundTable', x: 6, y: 22, fw: 2 },
  { art: 'stool', x: 5, y: 22 },
  { art: 'stool', x: 8, y: 22 },

  // Khu thư giãn
  { art: 'beanbagPink', x: 12, y: 20 },
  { art: 'beanbagBlue', x: 14, y: 20 },
  { art: 'beanbagYellow', x: 13, y: 22 },
  { art: 'pingpong', x: 16, y: 20, fw: 3, fh: 2 },
  { art: 'arcade', x: 21, y: 20 },
  { art: 'arcade', x: 22, y: 20 },
  { art: 'bigPlant', x: 11, y: 19 },

  // Sảnh lễ tân
  { art: 'receptionDesk', x: 19, y: 25, fw: 4, counter: true },
  { art: 'flagStand', x: 20, y: 27, fw: 2 },
  { art: 'helloBoard', x: 12, y: 24, fw: 3 },
  { art: 'sofa', x: 11, y: 26, fw: 2 },
  { art: 'armchair', x: 13, y: 26 },
  { art: 'bigPlant', x: 19, y: 27 },
  { art: 'plant', x: 22, y: 27 },

  // Phòng họp Sprint (cửa x=23, y=23..24) và phòng Boardroom (cửa từ phòng Sprint, x=32, y=24)
  ...hwall('glassH', 23, 30, 19),
  ...vwall('glassV', 23, 20, 27, [23, 24]),
  ...vwall('glassV', 32, 20, 27, [24]),
  { art: 'screen', x: 26, y: 20, fw: 3 },
  { art: 'meetingTable', x: 25, y: 21, fw: 4, fh: 2 },
  // ghế đặt ở cạnh dưới bàn họp để không bịt kín góc phòng (xem tests/map.test.ts)
  { art: 'stool', x: 25, y: 23 },
  { art: 'stool', x: 26, y: 23 },
  { art: 'stool', x: 28, y: 23 },
  { art: 'plantSnake', x: 31, y: 27 },
  { art: 'sofa', x: 25, y: 26, fw: 2 },
  { art: 'plant', x: 24, y: 27 },
  { art: 'screenBoard', x: 35, y: 20, fw: 3 },
  { art: 'meetingTable', x: 34, y: 22, fw: 4, fh: 2 },
  { art: 'stool', x: 34, y: 24 },
  { art: 'stool', x: 35, y: 24 },
  { art: 'stool', x: 36, y: 24 },
  { art: 'stool', x: 37, y: 24 },
  { art: 'bigPlant', x: 39, y: 27 },
  // tường ngoài phía nam, cửa chính có thảm ở x=15..18
  ...hwall('wallH', 0, 39, 28, [15, 16, 17, 18]),
  { art: 'armchair', x: 34, y: 26 },
  { art: 'armchair', x: 36, y: 26 },
  { art: 'plantSnake', x: 33, y: 27 },
];

export const NPC_LAYOUT: NpcPlacement[] = [
  { id: 'rm', x: 12, y: 4, dir: 'up' },
  { id: 'jin', x: 3, y: 3, dir: 'down' },
  { id: 'suga', x: 35, y: 12, dir: 'down' },
  { id: 'jhope', x: 5, y: 20, dir: 'up' },
  { id: 'jimin', x: 14, y: 6, dir: 'down' },
  { id: 'v', x: 12, y: 6, dir: 'down' },
  { id: 'jungkook', x: 18, y: 6, dir: 'down' },
  { id: 'bank', x: 37, y: 4, dir: 'down' },
  { id: 'copter', x: 34, y: 3, dir: 'down' },
  { id: 'tomas', x: 28, y: 4, dir: 'up' },
  { id: 'linh', x: 22, y: 4, dir: 'up' },
  { id: 'daniel', x: 26, y: 6, dir: 'down' },
  { id: 'hana', x: 24, y: 14, dir: 'up' },
  { id: 'mara', x: 38, y: 22, dir: 'left' },
];

/** Đồng nghiệp làm nền cho văn phòng đông vui (không nói chuyện được) */
export const EXTRAS: ExtraPlacement[] = [
  { x: 10, y: 4, dir: 'up' },
  { x: 18, y: 4, dir: 'up' },
  { x: 24, y: 6, dir: 'down' },
  { x: 20, y: 6, dir: 'down' },
  { x: 22, y: 6, dir: 'down' },
  { x: 12, y: 14, dir: 'up' },
  { x: 14, y: 14, dir: 'up' },
  { x: 20, y: 14, dir: 'up' },
  { x: 26, y: 14, dir: 'up' },
  { x: 35, y: 24, dir: 'up' },
  { x: 37, y: 24, dir: 'up' },
  { x: 26, y: 23, dir: 'up' },
  // đi tuần
  { x: 10, y: 11, dir: 'right', walkTo: { x: 26, y: 11 } },
  { x: 12, y: 18, dir: 'right', walkTo: { x: 22, y: 18 } },
  { x: 10, y: 5, dir: 'right', walkTo: { x: 28, y: 5 } },
  { x: 4, y: 20, dir: 'right', walkTo: { x: 4, y: 26 } },
];

export const PLAYER_START = { x: 16, y: 26, dir: 'up' as Dir };
