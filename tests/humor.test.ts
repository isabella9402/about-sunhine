// Nội dung hài: câu đùa nền + quy tắc "cặp đôi Bank–Copter chỉ lộ ra khi có người flirt"
import { describe, expect, it } from 'vitest';
import banter from '../src/content/banter.json';
import { EVENING, EVENTS, MISSIONS, NPCS } from '../src/content';

const ROMANCE = /\b(heart|single|boyfriend|husband|couple|dating|in love|love you|kiss|darling|babe|sweetheart)\b/i;
const FLIRT_BAIT = /single|hot\b|looking|😉|cute|date\b/i;
const BUBBLE_MAX = 80;

describe('banter (speech bubbles)', () => {
  it('every speaker is a real NPC and every NPC has at least 3 lines', () => {
    for (const id of Object.keys(banter.npc)) expect(NPCS[id], id).toBeDefined();
    for (const id of Object.keys(NPCS)) expect((banter.npc as Record<string, unknown[]>)[id]?.length ?? 0, id).toBeGreaterThanOrEqual(3);
  });

  it(`every line has English + Vietnamese, fits a bubble (≤ ${BUBBLE_MAX} chars) and is not duplicated`, () => {
    const all = [...Object.values(banter.npc).flat(), ...banter.extras];
    const seen = new Set<string>();
    for (const l of all) {
      expect(l.en.length, l.en).toBeLessThanOrEqual(BUBBLE_MAX);
      expect(l.vi.trim().length, l.en).toBeGreaterThan(0);
      expect(seen.has(l.en), l.en).toBe(false);
      seen.add(l.en);
    }
    expect(banter.squash.length).toBeGreaterThanOrEqual(3);
  });
});

describe('the couple stays subtle (user rule)', () => {
  it('ambient lines (banter, locked/done lines) never reveal the relationship', () => {
    const lines = [
      ...Object.values(banter.npc).flat().map((l) => l.en),
      ...banter.extras.map((l) => l.en),
      ...banter.chats.flat().map((l) => l.en),
      ...Object.values(banter.activities).flat(2).map((l) => (l as { en: string }).en),
      ...banter.npcChats.flatMap((c) => c.lines.map((l) => l.en)),
      ...banter.npcVisits.flatMap((c) => c.lines.map((l) => l.en)),
      ...Object.values(NPCS).flatMap((n) => [n.lockedLine, n.doneLine]),
    ];
    expect(lines.filter((l) => ROMANCE.test(l))).toEqual([]);
  });

  it('in missions, a line about the relationship is only reachable by flirting first', () => {
    const bad: string[] = [];
    let checked = 0;
    for (const m of [...Object.values(MISSIONS), ...Object.values(EVENTS), ...Object.values(EVENING)]) {
      for (const n of m.nodes) {
        if (!ROMANCE.test(n.npcLine)) continue;
        checked++;
        const incoming = m.nodes.flatMap((p) => (p.choices ?? []).filter((c) => c.next === n.id && p.id !== n.id));
        const ok = n.id !== m.start && incoming.length > 0 && incoming.every((c) => FLIRT_BAIT.test(c.text));
        if (!ok) bad.push(`${m.id}/${n.id}`);
      }
    }
    expect(bad).toEqual([]);
    expect(checked, 'the rule must not hold vacuously').toBeGreaterThanOrEqual(2);
  });
});
