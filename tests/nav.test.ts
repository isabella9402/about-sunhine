import { describe, expect, it } from 'vitest';
import { DAYS, MISSIONS, NPCS } from '../src/content';
import { canGoTo, channelOf, missionsOfDay, navTargetNpc, nextHint, nextMainMission } from '../src/systems/missions';

// Chỉ đường: mũi tên ngoài màn hình và nút "🧭 Đi tới" dựa trên cùng task chính mà gợi ý 💡 nhắc tới.
describe('navigation target', () => {
  it('day 1 starts by pointing at the NPC the hint tells you to find', () => {
    const p = { day: DAYS[0].day, completed: [] as string[] };
    const m = nextMainMission(p);
    expect(m).not.toBeNull();
    if (channelOf(m!) === 'talk') {
      expect(navTargetNpc(p)).toBe(m!.npc);
      expect(nextHint(p)).toContain(NPCS[m!.npc].name);
    } else {
      expect(navTargetNpc(p)).toBeNull();
    }
  });

  it('every day: the target is always a real NPC with a talk mission that can be started now', () => {
    for (const d of DAYS) {
      const completed: string[] = [];
      // đi hết ngày theo thứ tự task chính, kiểm tra mục tiêu ở từng bước
      for (let guard = 0; guard < 50; guard++) {
        const p = { day: d.day, completed };
        const m = nextMainMission(p);
        if (!m) break;
        const t = navTargetNpc(p);
        if (channelOf(m) === 'talk') {
          expect(t).toBe(m.npc);
          expect(NPCS[t!]).toBeDefined();
          expect(canGoTo(m, p)).toBe(true);
        } else expect(t).toBeNull();
        completed.push(m.id);
      }
    }
  });

  it('"Đi tới" is offered only for talk missions that are unlocked and not done', () => {
    const day = DAYS[0].day;
    for (const m of missionsOfDay(day)) {
      const locked = (m.requires ?? []).length > 0;
      expect(canGoTo(m, { day, completed: [] })).toBe(channelOf(m) === 'talk' && !locked);
      expect(canGoTo(m, { day, completed: [m.id, ...(m.requires ?? [])] })).toBe(false);
    }
    expect(Object.keys(MISSIONS).length).toBeGreaterThan(0);
  });
});
