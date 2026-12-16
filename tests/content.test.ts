// Bất biến của nội dung game. Nội dung là hữu hạn nên kiểm tra toàn bộ = chứng minh bằng vét cạn
// (đúng cho đúng bộ dữ liệu đang có; test sẽ đỏ nếu nội dung mới phá bất biến).
import { EXTRAS } from '../src/content/extras';
import { describe, expect, it } from 'vitest';
import { existsSync } from 'node:fs';
import { DAYS, EVENING, EVENTS, MISSIONS, NPCS, STAGES, VOCAB } from '../src/content';
import { NPC_LAYOUT } from '../src/game/map';
import { channelOf, isMainLike, missionsOfDay } from '../src/systems/missions';
import manifest from '../src/content/audio-manifest.json';
import voices from '../src/content/voices.json';
import { audioKey, voiceForSender } from '../src/speech/tts';

const missions = Object.values(MISSIONS);
/** mission thường + sự kiện bất ngờ: cùng luật hội thoại */
const dialogues = [...missions, ...Object.values(EVENTS), ...Object.values(EVENING)];

describe('mission dialogue graphs', () => {
  for (const m of dialogues) {
    describe(m.id, () => {
      const nodes = new Map(m.nodes.map((n) => [n.id, n]));

      it('node ids are unique and start exists', () => {
        expect(nodes.size).toBe(m.nodes.length);
        expect(nodes.has(m.start)).toBe(true);
      });

      it('every choice.next points to an existing node; retry choices stay put', () => {
        for (const n of m.nodes)
          for (const c of n.choices ?? []) {
            if (c.retry) continue;
            expect(c.next, `${n.id}: "${c.text}"`).toBeDefined();
            expect(nodes.has(c.next!), `${n.id} -> ${c.next}`).toBe(true);
          }
      });

      it('non-end nodes have choices, end nodes have none', () => {
        for (const n of m.nodes) {
          if (n.end) expect(n.choices ?? []).toHaveLength(0);
          else expect((n.choices ?? []).length, n.id).toBeGreaterThanOrEqual(2);
        }
      });

      // Lỗi đã sửa: đáp án tốt luôn ở vị trí A. Bất biến liên quan: luôn có đường chơi hoàn hảo.
      it('every choice node has a non-retry "great" answer (score >= 20), so perfect play exists', () => {
        for (const n of m.nodes) if (!n.end) expect(n.choices!.some((c) => !c.retry && c.score >= 20), n.id).toBe(true);
      });

      it('wrong answers that must be retried never award points in data (score < 20)', () => {
        for (const n of m.nodes) for (const c of n.choices ?? []) if (c.retry) expect(c.score, c.text).toBeLessThan(20);
      });

      it('graph is acyclic over non-retry edges, every node is reachable, and every path ends', () => {
        const state = new Map<string, 'visiting' | 'done'>();
        const visit = (id: string): void => {
          const st = state.get(id);
          if (st === 'visiting') throw new Error(`cycle through ${id}`);
          if (st === 'done') return;
          state.set(id, 'visiting');
          const n = nodes.get(id)!;
          if (!n.end) {
            const exits = n.choices!.filter((c) => !c.retry);
            expect(exits.length, `${id} has no way forward`).toBeGreaterThan(0);
            exits.forEach((c) => visit(c.next!));
          }
          state.set(id, 'done');
        };
        visit(m.start);
        expect([...nodes.keys()].filter((id) => !state.has(id)), 'unreachable nodes').toEqual([]);
      });

      it('references: npc, vocab and the NPC is on the map for talk missions', () => {
        expect(NPCS[m.npc], m.npc).toBeDefined();
        for (const v of m.vocab) expect(VOCAB[v], v).toBeDefined();
        if (channelOf(m) === 'talk' && m.kind !== 'evening') expect(NPC_LAYOUT.some((p) => p.id === m.npc)).toBe(true);
        if (channelOf(m) === 'email') expect(m.subject).toBeTruthy();
      });

      it('has Vietnamese translations for every NPC line', () => {
        for (const n of m.nodes) expect(n.npcLine_vi, n.id).toBeTruthy();
      });
    });
  }
});

describe('days and stages', () => {
  it('days are 1..N without gaps and each has at least one main task', () => {
    expect(DAYS.map((d) => d.day)).toEqual(DAYS.map((_, i) => i + 1));
    for (const d of DAYS) expect(missionsOfDay(d.day).filter(isMainLike).length, `day ${d.day}`).toBeGreaterThan(0);
  });
  it('every mission belongs to an existing day and a valid stage', () => {
    for (const m of missions) {
      expect(DAYS.some((d) => d.day === m.day), m.id).toBe(true);
      expect(m.stage >= 1 && m.stage <= STAGES.length).toBe(true);
    }
  });
  it('the last day of each stage with content holds exactly one performance review of that stage', () => {
    const stagesWithContent = [...new Set(missions.map((m) => m.stage))];
    for (const s of stagesWithContent) {
      const reviews = missions.filter((m) => m.kind === 'review' && m.stage === s);
      expect(reviews, `stage ${s}`).toHaveLength(1);
      const lastDay = Math.max(...missions.filter((m) => m.stage === s).map((m) => m.day));
      expect(reviews[0].day).toBe(lastDay);
    }
  });
  it('every vocab entry is taught by some mission (no orphan words)', () => {
    const taught = new Set(dialogues.flatMap((m) => m.vocab));
    expect(Object.keys(VOCAB).filter((id) => !taught.has(id))).toEqual([]);
  });
});

describe('vocabulary entries', () => {
  // IPA: chỉ ký tự IPA hợp lệ (bắt lỗi gõ nhầm chữ thường như "r" kiểu Anh, "g" sai mã...)
  const IPA_CHARS = /^\/[a-zæɑɒɔəɚɜɝɪʊʌθðʃʒŋɡˈˌː.\s̬]+\/$/u;
  for (const v of Object.values(VOCAB)) {
    it(`${v.id}: US + UK IPA, collocations, example with Vietnamese subtitle`, () => {
      expect(v.ipa, 'ipa US').toMatch(IPA_CHARS);
      expect(v.ipa_uk, 'ipa UK').toMatch(IPA_CHARS);
      // giọng Anh không có âm r sau nguyên âm và không dùng ký hiệu chỉ có ở giọng Mỹ
      expect(v.ipa_uk).not.toMatch(/[ɚɝ̬]/u);
      expect(v.ipa).not.toMatch(/[ɒ]/u);
      expect(v.collocations?.length ?? 0).toBeGreaterThanOrEqual(1);
      expect(v.example_vi).toBeTruthy();
      expect(v.vi).toBeTruthy();
    });
  }
});

describe('voice clips', () => {
  const have = new Set(manifest as string[]);
  const npcVoice = voices.npc as Record<string, string>;
  const spoken: [string, string, string][] = [];
  for (const m of dialogues)
    for (const n of m.nodes) {
      spoken.push([npcVoice[m.npc], n.npcLine, `${m.id}/${n.id}`]);
      for (const c of n.choices ?? []) {
        spoken.push([voices.player, c.text, `${m.id}/${n.id} choice`]);
        if (c.better) spoken.push([voices.player, c.better, `${m.id}/${n.id} better`]);
        if (c.react) spoken.push([npcVoice[m.npc], c.react, `${m.id}/${n.id} react`]);
      }
    }
  for (const n of Object.values(NPCS)) {
    spoken.push([npcVoice[n.id], n.lockedLine, `${n.id} locked`]);
    spoken.push([npcVoice[n.id], n.doneLine, `${n.id} done`]);
  }
  // người phụ trách review nói khi người chơi chưa đủ XP
  for (const m of dialogues) if (m.kind === 'review') spoken.push([npcVoice[m.npc], EXTRAS.reviewWait.en, `${m.id} review wait`]);
  for (const v of Object.values(VOCAB)) {
    spoken.push([voices.narrator, v.term, v.id], [voices.narrator, v.example, v.id]);
    for (const c of v.collocations ?? []) spoken.push([voices.narrator, c, v.id]);
  }
  for (const d of DAYS) spoken.push([voiceForSender(d.email.from, Object.values(NPCS)), d.email.body.join(' '), `day ${d.day} email`]);

  it('every NPC has a voice and every voice has a blend recipe', () => {
    for (const id of Object.keys(NPCS)) expect(npcVoice[id], id).toBeDefined();
    const blends = voices.blends as Record<string, Record<string, number>>;
    for (const v of [...Object.values(npcVoice), voices.player, voices.narrator]) {
      expect(blends[v], v).toBeDefined();
      const total = Object.values(blends[v]).reduce((a, b) => a + b, 0);
      expect(total).toBeCloseTo(1, 6);
    }
  });

  it('every line the game can speak has a pre-generated clip (otherwise it falls back to the robotic voice)', () => {
    const missing = spoken.filter(([v, t]) => !have.has(audioKey(v, t))).map(([, t, where]) => `${where}: ${t}`);
    expect(missing).toEqual([]);
  });

  it('manifest has no stale entries and every entry has its mp3 file', () => {
    const needed = new Set(spoken.map(([v, t]) => audioKey(v, t)));
    expect([...have].filter((k) => !needed.has(k)), 'stale').toEqual([]);
    expect([...have].filter((k) => !existsSync(`public/audio/${k}.mp3`)), 'missing files').toEqual([]);
  });
});

// Lỗi đã sửa: câu thoại tiếng Anh lẫn tiếng Việt ("Anh ơi, Grab đây, cà phê tới rồi!"), giọng đọc tiếng Anh đọc sai
describe('English text stays English', () => {
  const VI = /[ăâđêôơưàảãạấầẩẫậắằẳẵặèẻẽẹếềểễệìỉĩịòỏõọốồổỗộớờởỡợùủũụứừửữựỳỷỹỵ]/i;
  const isViKey = (k: string) => k.endsWith('vi') || ['hint', 'guide', 'explain', 'feedback', 'note', 'tip'].includes(k);
  const scan = (o: unknown, path: string, out: string[]) => {
    if (Array.isArray(o)) o.forEach((v, i) => scan(v, `${path}/${i}`, out));
    else if (o && typeof o === 'object') for (const [k, v] of Object.entries(o)) !isViKey(k) && scan(v, `${path}/${k}`, out);
    else if (typeof o === 'string' && VI.test(o.replace(/pâté|café/gi, ''))) out.push(`${path}: ${o.slice(0, 60)}`);
  };
  it('no Vietnamese diacritics in English dialogue, choices, emails or vocab examples', () => {
    const out: string[] = [];
    for (const d of dialogues) scan(d, d.id, out);
    scan(DAYS, 'days', out);
    scan(VOCAB, 'vocab', out);
    expect(out).toEqual([]);
  });
});

// Lỗi đã sửa: 97% câu hỏi có đáp án đúng là câu dài nhất (đoán theo độ dài là trúng)
describe('answers cannot be guessed by length', () => {
  it('the best answer is the longest in at most half the questions, and never 1.2x longer than all others', () => {
    let qs = 0, longest = 0;
    const tells: string[] = [];
    for (const d of dialogues)
      for (const n of d.nodes) {
        const cs = n.choices ?? [];
        if (cs.length < 2) continue;
        qs++;
        const best = cs.reduce((b, c, i) => (c.score > cs[b].score ? i : b), 0);
        const other = Math.max(...cs.filter((_, i) => i !== best).map((c) => c.text.length));
        if (cs[best].text.length >= other) longest++;
        if (cs[best].text.length >= other * 1.2) tells.push(`${d.id}/${n.id}`);
      }
    expect(tells).toEqual([]);
    expect(longest / qs).toBeLessThan(0.5);
  });
});
