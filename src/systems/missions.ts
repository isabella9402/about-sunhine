import { DAYS, MISSIONS, NPCS } from '../content';
import { EXTRAS } from '../content/extras';
import type { Mission } from '../content/types';
import { SUBLEVELS, levelFromXp, xpToReachLevel } from './progression';

export interface ProgressSnapshot {
  day: number;
  completed: string[];
  /** Tổng XP và stage hiện tại: có thì Performance Review chỉ mở khi đã đủ XP (lên sub-level III) */
  xp?: number;
  stage?: number;
}

/** Ảnh chụp tiến độ từ store (đủ trường để khóa Performance Review theo XP) */
export const progressOf = (s: { day: number; completed: string[]; xp: number; stage: number }): ProgressSnapshot => ({
  day: s.day,
  completed: s.completed,
  xp: s.xp,
  stage: s.stage,
});

/** XP còn thiếu để được Performance Review (0 = đủ). Không biết XP thì coi như đủ. */
/** Ngưỡng XP của review = đầu sub-level III trừ một khoảng "châm chước", để người chơi trả lời
 *  tạm ổn (không phải lúc nào cũng hay nhất) vẫn kịp review mà không phải cày luyện thêm cả trăm câu */
export const REVIEW_GRACE = 450;
export const reviewXpTarget = (stage: number) => xpToReachLevel(stage * SUBLEVELS - 1) - REVIEW_GRACE;

export function xpShortForReview(p: ProgressSnapshot): number {
  if (p.xp === undefined || p.stage === undefined) return 0;
  if (levelFromXp(p.xp, p.stage).needsReview) return 0;
  return Math.max(0, reviewXpTarget(p.stage) - p.xp);
}

/** Hôm nay có Performance Review mà chưa đủ XP: luyện thêm được nhân XP để bắt kịp */
export function reviewCatchUp(p: ProgressSnapshot): boolean {
  return missionsOfDay(p.day).some((m) => !p.completed.includes(m.id) && reviewLocked(m, p));
}

/** Ngày mai là Performance Review: còn thiếu bao nhiêu XP (0 = đủ hoặc mai không có review) */
export function xpShortForTomorrowReview(p: ProgressSnapshot): number {
  return missionsOfDay(p.day + 1).some((m) => m.kind === 'review' && m.stage === p.stage) ? xpShortForReview(p) : 0;
}

export const dayDef = (day: number) => DAYS.find((d) => d.day === day) ?? DAYS[DAYS.length - 1];

export const missionsOfDay = (day: number): Mission[] =>
  dayDef(day).missions.map((id) => MISSIONS[id]).filter(Boolean);

const isUnlocked = (m: Mission, completed: string[]) => (m.requires ?? []).every((r) => completed.includes(r));

export const channelOf = (m: Mission) => m.channel ?? 'talk';

/** Chức danh NPC theo tiến trình: người chơi lên Tech Lead (stage 6) thì J-Hope đã lên Engineering Manager */
export const roleOf = (npc: { id: string; role: string }, stage: number) => (npc.id === 'jhope' && stage >= 6 ? 'Engineering Manager' : npc.role);
export const isMainLike = (m: Mission) => m.kind !== 'side';

/** Mission Performance Review của hôm nay đang bị khóa vì chưa đủ XP */
export const reviewLocked = (m: Mission, p: ProgressSnapshot) => m.kind === 'review' && xpShortForReview(p) > 0;

const available = (m: Mission, p: ProgressSnapshot) =>
  !p.completed.includes(m.id) && isUnlocked(m, p.completed) && !reviewLocked(m, p);

/** Mission nói trực tiếp tiếp theo mà NPC này có thể giao (đã mở khóa, chưa làm) */
export function availableMissionFor(npcId: string, p: ProgressSnapshot): Mission | null {
  return missionsOfDay(p.day).find((m) => m.npc === npcId && channelOf(m) === 'talk' && available(m, p)) ?? null;
}

/** Tin nhắn Slack / email đang chờ trả lời trên laptop */
export function inboxMissions(p: ProgressSnapshot): Mission[] {
  return missionsOfDay(p.day).filter((m) => channelOf(m) !== 'talk' && available(m, p));
}

export type NpcStatus = 'main' | 'side' | 'idle';

export function npcStatus(npcId: string, p: ProgressSnapshot): NpcStatus {
  const m = availableMissionFor(npcId, p);
  return m ? (m.kind === 'side' ? 'side' : 'main') : 'idle';
}

/** Câu thoại khi NPC không có mission: "chưa tới lúc" hoặc "đã xong" */
export function idleLine(npcId: string, p: ProgressSnapshot) {
  const npc = NPCS[npcId];
  const pending = missionsOfDay(p.day).some(
    (m) => m.npc === npcId && channelOf(m) === 'talk' && !p.completed.includes(m.id),
  );
  const lockedReview = missionsOfDay(p.day).some((m) => m.npc === npcId && !p.completed.includes(m.id) && reviewLocked(m, p));
  if (lockedReview)
    return EXTRAS.reviewWait;
  return pending
    ? { en: npc.lockedLine, vi: npc.lockedLine_vi }
    : { en: npc.doneLine, vi: npc.doneLine_vi };
}

/** Ngày kết thúc khi mọi mission chính đã xong */
export function isDayComplete(p: ProgressSnapshot): boolean {
  return missionsOfDay(p.day)
    .filter(isMainLike)
    .every((m) => p.completed.includes(m.id));
}

/** Task chính (Main / Review) làm được ngay bây giờ: thẻ task, gợi ý và mũi tên chỉ đường cùng dựa vào đây */
export function nextMainMission(p: ProgressSnapshot): Mission | null {
  return missionsOfDay(p.day).find((m) => isMainLike(m) && available(m, p)) ?? null;
}

/** NPC cần tới gặp trực tiếp cho task chính tiếp theo (null nếu task đó nằm trên laptop hoặc đã hết task) */
export function navTargetNpc(p: ProgressSnapshot): string | null {
  const m = nextMainMission(p);
  return m && channelOf(m) === 'talk' ? m.npc : null;
}

/** Task nói trực tiếp còn làm được (chưa xong, đã mở khóa): hiện nút "Đi tới" */
export const canGoTo = (m: Mission, p: ProgressSnapshot) => channelOf(m) === 'talk' && available(m, p);

/** Gợi ý tiếng Việt: nên làm gì tiếp theo */
export function nextHint(p: ProgressSnapshot): string | null {
  const next = nextMainMission(p);
  if (!next) {
    const review = missionsOfDay(p.day).find((m) => m.kind === 'review' && !p.completed.includes(m.id) && isUnlocked(m, p.completed));
    if (review && reviewLocked(review, p))
      return `⭐ Cần thêm ${xpShortForReview(p)} XP để được Performance Review. Làm side task, hoặc vào 📖 Sổ tay › Luyện thêm (hôm nay được x3 XP mỗi câu đúng).`;
    return null;
  }
  const npc = NPCS[next.npc];
  if (channelOf(next) !== 'talk')
    return `Mở 💻 Laptop: ${channelOf(next) === 'slack' ? 'tin nhắn Slack' : 'email'} từ ${npc.name} (${next.title_vi.toLowerCase()})`;
  return `Tìm ${npc.name} (${roleOf(npc, p.stage ?? 1)}) để: ${next.title_vi.toLowerCase()}`;
}

export const hasNextDay = (day: number) => DAYS.some((d) => d.day === day + 1);

/** XP tối đa của một mission: điểm câu trả lời tốt nhất trên đường đi chính + thưởng hoàn thành
 *  (thẻ task trước đây chỉ ghi phần thưởng, nên "+30 XP" mà cả ngày được hơn nghìn XP) */
export function missionMaxXp(m: Mission): number {
  const byId = new Map(m.nodes.map((n) => [n.id, n]));
  let total = m.xp;
  let node = byId.get(m.start);
  const seen = new Set<string>();
  while (node && !seen.has(node.id) && node.choices?.length) {
    seen.add(node.id);
    const best = node.choices.filter((c) => !c.retry).sort((a, b) => b.score - a.score)[0];
    if (!best) break;
    total += best.score;
    node = best.next ? byId.get(best.next) : undefined;
  }
  return total;
}
