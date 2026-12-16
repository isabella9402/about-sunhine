import { describe, expect, it } from 'vitest';
import { NPCS } from '../src/content';
import { SLACK_CHANNELS, SLACK_PER_DAY, SLACK_THREADS, emptySlack, nextThread, rollDay, unreadCount } from '../src/systems/slack';

const ROMANCE = /\b(heart|single|boyfriend|husband|couple|dating|in love|love you|kiss|darling|babe|sweetheart)\b/i;
const VI_MARKS = /[àáảãạăằắẳẵặâầấẩẫậđèéẻẽẹêềếểễệìíỉĩịòóỏõọôồốổỗộơờớởỡợùúủũụưừứửữựỳýỷỹỵ̀-̣]/i;
const allMsgs = SLACK_THREADS.flatMap((t) => [...t.messages, ...t.replies.flatMap((r) => r.then)]);
const allEn = [...allMsgs.map((m) => m.en), ...SLACK_THREADS.flatMap((t) => t.replies.map((r) => r.en))];

// Người dùng: "thêm mục nhắn tin slack tám giữa giờ như nhân viên văn phòng thực thụ, make it way more funnier"
describe('Slack chit-chat content', () => {
  it('has plenty of threads across channels and DMs, with unique ids', () => {
    expect(SLACK_THREADS.length).toBeGreaterThanOrEqual(36);
    expect(new Set(SLACK_THREADS.map((t) => t.id)).size).toBe(SLACK_THREADS.length);
    const chans = new Set(SLACK_THREADS.map((t) => t.channel));
    expect(chans.has('dm')).toBe(true);
    expect(chans.size).toBeGreaterThanOrEqual(5);
    for (const t of SLACK_THREADS) if (t.channel !== 'dm') expect(SLACK_CHANNELS.some((c) => c.id === t.channel), t.id).toBe(true);
  });

  it('every sender is a real character (or Slackbot), DMs come from one person', () => {
    for (const t of SLACK_THREADS) {
      for (const m of [...t.messages, ...t.replies.flatMap((r) => r.then)]) expect(m.from === 'slackbot' || !!NPCS[m.from], `${t.id}:${m.from}`).toBe(true);
      if (t.channel === 'dm') {
        expect(NPCS[t.dm!], t.id).toBeDefined();
        for (const m of t.messages) expect([t.dm, 'slackbot']).toContain(m.from);
      }
    }
  });

  it('threads read well: 2-3 replies each with a punchline, short English, Vietnamese translation, no diacritics in English', () => {
    for (const t of SLACK_THREADS) {
      expect(t.messages.length, t.id).toBeGreaterThanOrEqual(1);
      expect(t.replies.length, t.id).toBeGreaterThanOrEqual(2);
      expect(t.replies.length, t.id).toBeLessThanOrEqual(3);
      for (const r of t.replies) expect(r.then.length, t.id).toBeGreaterThanOrEqual(1);
    }
    for (const m of allMsgs) expect(m.vi.length, m.en).toBeGreaterThan(0);
    for (const en of allEn) {
      expect(en.length, en).toBeLessThanOrEqual(140);
      expect(VI_MARKS.test(en.replace(/Tomás/g, '')), en).toBe(false);
    }
  });

  it('the couple stays subtle in Slack too', () => {
    expect(allEn.filter((l) => ROMANCE.test(l))).toEqual([]);
  });
});

describe('Slack feed', () => {
  it('delivers up to the daily cap, never repeats a thread in a day, and prefers threads never answered', () => {
    let s = emptySlack(3);
    const seen: string[] = [];
    for (let i = 0; i < SLACK_PER_DAY + 2; i++) {
      const t = nextThread(s, 3, 7);
      if (!t) break;
      seen.push(t.id);
      s = { ...s, delivered: [...s.delivered, t.id] };
    }
    expect(seen.length).toBe(SLACK_PER_DAY);
    expect(new Set(seen).size).toBe(seen.length);
    // ngày hôm sau: không lặp lại thread đã trả lời
    const replied = Object.fromEntries(seen.map((id) => [id, 0]));
    let s2 = rollDay({ ...s, replies: replied }, 4);
    expect(s2.delivered).toEqual([]);
    for (let i = 0; i < SLACK_PER_DAY; i++) {
      const t = nextThread(s2, 4, 7)!;
      expect(seen).not.toContain(t.id);
      s2 = { ...s2, delivered: [...s2.delivered, t.id] };
    }
  });

  it('respects the stage gate and counts unread threads', () => {
    const s = emptySlack(1);
    for (let d = 1; d < 30; d++) {
      const t = nextThread(s, d, 1);
      if (t) expect(t.minStage ?? 1).toBe(1);
    }
    const one = nextThread(s, 1, 1)!;
    const s1 = { ...s, delivered: [one.id] };
    expect(unreadCount(s1, 1)).toBe(1);
    expect(unreadCount({ ...s1, read: [one.id], replies: { [one.id]: 0 } }, 1)).toBe(0);
    expect(unreadCount(s1, 2)).toBe(0);
  });

  // QA: chơi lại ngày phải ra đúng các thread cũ → bỏ câu trả lời của hôm nay, giữ của những ngày trước
  it('resetDay clears today (incl. today\'s replies) but keeps older reply history', async () => {
    const { useGame } = await import('../src/store/gameStore');
    const [old, today] = SLACK_THREADS;
    useGame.getState().replySlack(old.id, 2);
    useGame.getState().deliverSlack(today.id);
    useGame.getState().replySlack(today.id, 1);
    expect(useGame.getState().slack?.delivered).toContain(today.id);
    useGame.getState().resetDay();
    expect(useGame.getState().slack?.delivered).toEqual([]);
    expect(useGame.getState().slack?.replies[today.id]).toBeUndefined();
    expect(useGame.getState().slack?.replies[old.id]).toBe(2);
  });
});
