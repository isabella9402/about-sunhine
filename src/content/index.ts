import type { DayDef, Mission, Npc, StageDef, VocabEntry } from './types';
import npcsJson from './npcs.json';
import vocabJson from './vocab.json';
import stagesJson from './stages.json';
import daysJson from './days.json';

// Mọi file mission trong content/missions/** được nạp tự động: thêm nội dung chỉ cần thêm file JSON.
const missionModules = import.meta.glob<{ default: Mission }>('./missions/**/*.json', { eager: true });

export const MISSIONS: Record<string, Mission> = Object.fromEntries(
  Object.values(missionModules).map((m) => [m.default.id, m.default]),
);
// Sự kiện bất ngờ: cùng định dạng mission (day 0), bật ra ngẫu nhiên khi đang đi lại trong văn phòng
const eventModules = import.meta.glob<{ default: Mission }>('./events/*.json', { eager: true });
export const EVENTS: Record<string, Mission> = Object.fromEntries(Object.values(eventModules).map((m) => [m.default.id, m.default]));
// Lớp học buổi tối (sau giờ làm): cùng định dạng mission, kind 'evening', track + n = lớp và thứ tự bài
const eveningModules = import.meta.glob<{ default: Mission }>('./evening/**/*.json', { eager: true });
export const EVENING: Record<string, Mission> = Object.fromEntries(Object.values(eveningModules).map((m) => [m.default.id, m.default]));
/** Bài của từng lớp, theo thứ tự */
export const EVENING_TRACKS: Record<'elite' | 'mc', Mission[]> = {
  elite: Object.values(EVENING).filter((m) => m.track === 'elite').sort((a, b) => (a.n ?? 0) - (b.n ?? 0)),
  mc: Object.values(EVENING).filter((m) => m.track === 'mc').sort((a, b) => (a.n ?? 0) - (b.n ?? 0)),
};
/** Mission thường, sự kiện, hoặc bài lớp tối */
export const missionById = (id: string): Mission | undefined => MISSIONS[id] ?? EVENTS[id] ?? EVENING[id];
export const NPCS: Record<string, Npc> = Object.fromEntries((npcsJson as Npc[]).map((n) => [n.id, n]));
// Từ vựng: vocab.json + mọi file trong content/vocab/*.json (mỗi stage có thể thêm file riêng)
const vocabModules = import.meta.glob<{ default: VocabEntry[] }>('./vocab/*.json', { eager: true });
export const VOCAB: Record<string, VocabEntry> = Object.fromEntries(
  [...(vocabJson as VocabEntry[]), ...Object.values(vocabModules).flatMap((m) => m.default)].map((v) => [v.id, v]),
);
export const STAGES = stagesJson as StageDef[];
// Mission có `day` nhưng chưa được liệt kê trong days.json thì tự gắn vào cuối ngày đó (stand-up đứng đầu ngày)
const KIND_ORDER = { main: 0, side: 1, review: 2, evening: 3 } as const;
export const DAYS = (daysJson as DayDef[]).map((d) => {
  const extra = Object.values(MISSIONS)
    .filter((m) => m.day === d.day && !d.missions.includes(m.id))
    .sort((a, b) => KIND_ORDER[a.kind] - KIND_ORDER[b.kind] || a.id.localeCompare(b.id));
  const standup = extra.filter((m) => m.id.includes('standup')).map((m) => m.id);
  return { ...d, missions: [...standup, ...d.missions, ...extra.filter((m) => !m.id.includes('standup')).map((m) => m.id)] };
});

// Kiểm tra nhanh tính toàn vẹn nội dung khi chạy dev.
if (import.meta.env.DEV) {
  for (const m of Object.values(MISSIONS)) {
    const ids = new Set(m.nodes.map((n) => n.id));
    if (!NPCS[m.npc]) console.warn(`[content] ${m.id}: unknown npc ${m.npc}`);
    if (!ids.has(m.start)) console.warn(`[content] ${m.id}: missing start node`);
    for (const v of m.vocab) if (!VOCAB[v]) console.warn(`[content] ${m.id}: unknown vocab ${v}`);
    for (const n of m.nodes)
      for (const c of n.choices ?? [])
        if (!c.retry && (!c.next || !ids.has(c.next))) console.warn(`[content] ${m.id}/${n.id}: bad next "${c.next}"`);
  }
}
