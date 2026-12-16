// Nội dung vui thêm: màn thăng chức, đồ trên bàn, "vibe" của người chơi, bản tin cuối ngày.
import raw from './extras.json';

export interface Line {
  en: string;
  vi: string;
}
export type VibeId = 'chill' | 'main' | 'chaos' | 'tryhard';
export interface Vibe {
  id: VibeId;
  label: string;
  label_vi: string;
  desc_vi: string;
  emoji: string;
  sit: Line[];
  recap: string;
  /** thêm tiêu đề bản tin để đổi theo ngày */
  recaps?: string[];
}
export interface Promotion {
  card: string;
  card_vi: string;
  perk: Line;
  slack: (Line & { from: string })[];
}
export interface Extras {
  promotion: Record<string, Promotion>;
  desk: { capybara: Line[]; boba: Line[]; bobaEmpty: Line[]; neon: Line[] };
  vibes: Vibe[];
  /** màn kết thúc sau buổi review cuối cùng (ngày 50) */
  ending: { title: string; lines: (Line & { from: string })[] };
  /** người phụ trách review nói khi người chơi chưa đủ XP */
  reviewWait: Line;
  recap: {
    headline: Line[];
    perfect: Line[];
    wrong: Line[];
    slack: Line[];
    noSlack: Line[];
    gossip: Line[];
    bugs: Line[];
    office: Line[];
  };
}

export const EXTRAS = raw as unknown as Extras;
export const VIBES = EXTRAS.vibes;
export const vibeOf = (id?: string) => VIBES.find((v) => v.id === id) ?? VIBES[0];
/** Màu neon trên bàn theo vibe */
export const VIBE_COLOR: Record<VibeId, number> = { chill: 0x7ff5e6, main: 0xffd25f, chaos: 0xff5fd2, tryhard: 0x6b9bff };
