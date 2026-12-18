// Kiểu dữ liệu cho nội dung game. Nội dung tiếng Anh (học) và tiếng Việt (hướng dẫn) luôn tách riêng:
// các trường kết thúc bằng `_vi` thuộc lớp hướng dẫn, mọi trường khác là nội dung mission tiếng Anh.

export type RepKind = 'team' | 'boss' | 'client';

export interface Choice {
  text: string;
  /** Bản dịch câu trả lời (hiện khi bấm Dịch) */
  text_vi?: string;
  /** Điểm của lựa chọn. >= 20: tốt, 8–19: tạm được, < 8: sai */
  score: number;
  rep?: Partial<Record<RepKind, number>>;
  explain_vi: string;
  /** Câu mẫu tốt hơn (tiếng Anh) khi lựa chọn chưa tối ưu */
  better?: string;
  better_vi?: string;
  /** NPC phản ứng tại chỗ (tiếng Anh, đúng tính cách) khi người chơi chọn câu chưa tốt; NPC đọc bằng giọng của mình */
  react?: string;
  react_vi?: string;
  /** Lớp MC song ngữ: câu tiếng Hàn đi kèm câu trả lời (MC nói tiếng Hàn rồi tiếng Anh) và bản dịch */
  ko?: string;
  ko_vi?: string;
  /** Node tiếp theo. Bỏ trống + retry = ở lại node hiện tại để chọn lại */
  next?: string;
  retry?: boolean;
}

export interface DialogueNode {
  id: string;
  npcLine: string;
  npcLine_vi: string;
  /** Lớp MC song ngữ: câu tiếng Hàn hiện riêng (kịch bản MC, lời VIP...) và bản dịch */
  ko?: string;
  ko_vi?: string;
  ko_chunks?: { ko: string; rr: string; vi: string; note_vi?: string }[];
  guide_vi?: string;
  choices?: Choice[];
  /** Node kết thúc mission */
  end?: boolean;
}

export interface Mission {
  id: string;
  stage: number;
  day: number;
  /** review = Performance Review: hoàn thành sẽ được thăng chức lên stage tiếp theo */
  kind: 'main' | 'side' | 'review' | 'evening';
  /** Lớp học buổi tối: elite = tiếng Anh thượng lưu & EQ, mc = MC song ngữ Hàn–Anh; n = thứ tự bài (1, 2, ...) */
  track?: 'elite' | 'mc';
  n?: number;
  type: 'conversation';
  /** Kênh giao tiếp: nói trực tiếp với NPC trên bản đồ, hoặc tin nhắn trên laptop (mặc định talk) */
  channel?: 'talk' | 'slack' | 'email';
  /** Với email: tiêu đề thư */
  subject?: string;
  title: string;
  title_vi: string;
  npc: string;
  location: string;
  requires?: string[];
  /** sự kiện bất ngờ (day 0): stage cao nhất còn xuất hiện; stage = thấp nhất */
  maxStage?: number;
  vocab: string[];
  xp: number;
  start: string;
  nodes: DialogueNode[];
}

export interface Npc {
  /** ngoại hình office-crew, vd. "Otto_b" (xem src/content/crew.json) */
  look: string;
  id: string;
  name: string;
  role: string;
  accent: string; // BCP-47 cho giọng đọc, ví dụ en-AU
  palette: CharacterPalette;
  /** câu tự giới thiệu ngắn, thể hiện cá tính (hiện trong hộp thoại) */
  tagline: string;
  tagline_vi: string;
  lockedLine: string;
  lockedLine_vi: string;
  doneLine: string;
  doneLine_vi: string;
}

export interface CharacterPalette {
  skin: string;
  hair: string;
  shirt: string;
  pants: string;
  hairStyle: 'short' | 'long' | 'bun' | 'bald' | 'spiky';
  glasses?: boolean;
  /** váy thay cho quần (nhân vật nữ) */
  skirt?: boolean;
  /** trang phục đặc trưng */
  outfit?: 'suit' | 'hoodie' | 'cardigan' | 'vest';
  /** phụ kiện đặc trưng */
  accessory?: 'tie' | 'headphones' | 'beret' | 'headband' | 'lanyard' | 'headset';
  /** màu phụ kiện */
  accent?: string;
  /** nét mặt đặc trưng */
  face?: 'smile' | 'sleepy' | 'boxy' | 'bunny' | 'grin' | 'stern';
}

export interface VocabEntry {
  id: string;
  term: string;
  /** IPA giọng Mỹ (Cambridge Dictionary) */
  ipa: string;
  /** IPA giọng Anh */
  ipa_uk?: string;
  vi: string;
  example: string;
  example_vi?: string;
  /** Cụm từ thường đi kèm */
  collocations?: string[];
}

export interface StageDef {
  stage: number;
  title: string;
  title_vi: string;
  cefr: string;
}

export interface DayDef {
  day: number;
  stage: number;
  title: string;
  title_vi: string;
  missions: string[];
  email: { from: string; subject: string; body: string[]; guide_vi: string };
  next_vi: string;
}

/** Nhân vật người chơi tự tạo ở màn "Tạo nhân vật" */
export interface PlayerProfile {
  name: string;
  gender: 'male' | 'female';
  skin: string;
  hair: string;
  hairStyle: CharacterPalette['hairStyle'];
  shirt: string;
  glasses: boolean;
  accessory?: CharacterPalette['accessory'];
  /** ngoại hình office-crew đã chọn */
  look?: string;
  /** tính cách Gen Z chọn lúc tạo nhân vật: chill | main | chaos | tryhard */
  vibe?: 'chill' | 'main' | 'chaos' | 'tryhard';
}
