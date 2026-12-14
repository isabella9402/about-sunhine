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
export const NPCS: Record<string, Npc> = Object.fromEntries((npcsJson as Npc[]).map((n) => [n.id, n]));
export const VOCAB: Record<string, VocabEntry> = Object.fromEntries((vocabJson as VocabEntry[]).map((v) => [v.id, v]));
export const STAGES = stagesJson as StageDef[];
export const DAYS = daysJson as DayDef[];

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
