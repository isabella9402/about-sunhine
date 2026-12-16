import { STAGES } from '../content';

/** Mỗi stage có 3 sub-level (I, II, III). Level tổng: 0..29 */
export const SUBLEVELS = 3;
const ROMAN = ['I', 'II', 'III'];

/** XP cần để đi từ level L lên L+1.
 *  Cân theo nội dung: mỗi stage (5 ngày) cho khoảng 3000–3500 XP nếu chơi tốt, nên "sẵn sàng review"
 *  rơi vào khoảng ngày 3–4 của stage thay vì ngay ngày đầu (xem tests/progression.test.ts). */
export const xpForLevel = (level: number) => 900 + 10 * level;
/** Đường XP cũ (trước khi cân lại), chỉ dùng để chuyển đổi save cũ */
export const legacyXpForLevel = (level: number) => 120 + 40 * level;

/** Chuyển tổng XP của save cũ sang đường XP mới, giữ nguyên level và tỉ lệ tiến độ trong level */
export function migrateXp(oldXp: number, stageCap: number): number {
  const maxLevel = stageCap * SUBLEVELS - 1;
  let level = 0;
  let rest = oldXp;
  while (level < maxLevel && rest >= legacyXpForLevel(level)) rest -= legacyXpForLevel(level++);
  const frac = Math.min(1, rest / legacyXpForLevel(level));
  let base = 0;
  for (let l = 0; l < level; l++) base += xpForLevel(l);
  return base + Math.round(frac * xpForLevel(level));
}

/** Tổng XP cần để đạt tới level L (tính từ 0) */
export const xpToReachLevel = (level: number) => {
  let sum = 0;
  for (let l = 0; l < level; l++) sum += xpForLevel(l);
  return sum;
};

export interface LevelInfo {
  level: number; // 0..29
  stage: number; // 1..10
  sub: number; // 0..2
  title: string;
  title_vi: string;
  label: string; // "Intern II"
  xpInLevel: number;
  xpNeeded: number;
  /** true khi đã ở sub-level cuối của stage: cần Performance Review để lên stage tiếp theo */
  needsReview: boolean;
}

/**
 * Tính level từ tổng XP. Trong bản prototype, việc lên stage mới bị khóa sau sub-level III
 * cho đến khi có Performance Review, nên XP dư chỉ được tích lũy lại.
 */
export function levelFromXp(totalXp: number, stageCap: number): LevelInfo {
  let level = 0;
  let rest = totalXp;
  const maxLevel = stageCap * SUBLEVELS - 1;
  while (level < maxLevel && rest >= xpForLevel(level)) {
    rest -= xpForLevel(level);
    level++;
  }
  const stage = Math.floor(level / SUBLEVELS) + 1;
  const sub = level % SUBLEVELS;
  const def = STAGES[stage - 1];
  const needsReview = level === maxLevel;
  return {
    level,
    stage,
    sub,
    title: def.title,
    title_vi: def.title_vi,
    label: `${def.title} ${ROMAN[sub]}`,
    xpInLevel: needsReview ? Math.min(rest, xpForLevel(level)) : rest,
    xpNeeded: xpForLevel(level),
    needsReview,
  };
}

/** Phân loại câu trả lời theo điểm */
export type Grade = 'great' | 'ok' | 'wrong';
export const gradeOf = (score: number): Grade => (score >= 20 ? 'great' : score >= 8 ? 'ok' : 'wrong');

/**
 * Lớp hướng dẫn tiếng Việt giảm dần theo stage (xem PLAN.md mục 6.0):
 * - always: luôn hiện (Stage 1–2)
 * - on-demand: chỉ hiện khi bấm 💡 (Stage 3–5)
 * - vocab-only: chỉ còn trong sổ từ vựng (Stage 6+)
 */
export type GuideLevel = 'always' | 'on-demand' | 'vocab-only';
export function guideLevelFor(stage: number, setting: 'auto' | 'on' | 'off'): GuideLevel {
  if (setting === 'on') return 'always';
  if (setting === 'off') return 'vocab-only';
  if (stage <= 2) return 'always';
  if (stage <= 5) return 'on-demand';
  return 'vocab-only';
}

/** Mở khóa chế độ trả lời theo level (0 = Intern I) */
export const SPEAK_UNLOCK_LEVEL = 1; // Intern II
export const WRITE_UNLOCK_LEVEL = 2; // Intern III

/** Tên level, ví dụ 1 -> "Intern II" */
export const STAGES_LABEL = (level: number) =>
  `${STAGES[Math.floor(level / SUBLEVELS)].title} ${ROMAN[level % SUBLEVELS]}`;

export type AnswerModeId = 'pick' | 'speak' | 'write';
/** Chế độ trả lời thực tế: không bao giờ trả về chế độ chưa mở khóa (save cũ không có answerMode → 'pick') */
export function resolveAnswerMode(saved: AnswerModeId | undefined, level: number, sttAvailable: boolean): AnswerModeId {
  if (saved === 'speak' && level >= SPEAK_UNLOCK_LEVEL && sttAvailable) return 'speak';
  if (saved === 'write' && level >= WRITE_UNLOCK_LEVEL) return 'write';
  return 'pick';
}
