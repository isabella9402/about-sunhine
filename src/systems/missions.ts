import { DAYS, MISSIONS, NPCS } from '../content';
import type { Mission } from '../content/types';

export interface ProgressSnapshot {
  day: number;
  completed: string[];
}

export const dayDef = (day: number) => DAYS.find((d) => d.day === day) ?? DAYS[DAYS.length - 1];

export const missionsOfDay = (day: number): Mission[] =>
  dayDef(day).missions.map((id) => MISSIONS[id]).filter(Boolean);

const isUnlocked = (m: Mission, completed: string[]) => (m.requires ?? []).every((r) => completed.includes(r));

/** Mission tiếp theo mà NPC này có thể giao (đã mở khóa, chưa làm) */
export function availableMissionFor(npcId: string, p: ProgressSnapshot): Mission | null {
  return (
    missionsOfDay(p.day).find((m) => m.npc === npcId && !p.completed.includes(m.id) && isUnlocked(m, p.completed)) ??
    null
  );
}

export type NpcStatus = 'main' | 'side' | 'idle';

export function npcStatus(npcId: string, p: ProgressSnapshot): NpcStatus {
  const m = availableMissionFor(npcId, p);
  return m ? m.kind : 'idle';
}

/** Câu thoại khi NPC không có mission: "chưa tới lúc" hoặc "đã xong" */
export function idleLine(npcId: string, p: ProgressSnapshot) {
  const npc = NPCS[npcId];
  const pending = missionsOfDay(p.day).some((m) => m.npc === npcId && !p.completed.includes(m.id));
  return pending
    ? { en: npc.lockedLine, vi: npc.lockedLine_vi }
    : { en: npc.doneLine, vi: npc.doneLine_vi };
}

/** Ngày kết thúc khi mọi mission chính đã xong */
export function isDayComplete(p: ProgressSnapshot): boolean {
  return missionsOfDay(p.day)
    .filter((m) => m.kind === 'main')
    .every((m) => p.completed.includes(m.id));
}

/** Gợi ý tiếng Việt: nên làm gì tiếp theo */
export function nextHint(p: ProgressSnapshot): string | null {
  const next = missionsOfDay(p.day).find(
    (m) => m.kind === 'main' && !p.completed.includes(m.id) && isUnlocked(m, p.completed),
  );
  if (!next) return null;
  return `Tìm ${NPCS[next.npc].name} (${NPCS[next.npc].role}) để: ${next.title_vi.toLowerCase()}`;
}
