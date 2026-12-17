// Bản tin cuối ngày "Today at Sunshine": vài dòng tin vui về ngày hôm nay, chọn theo số liệu thật của người chơi.
import { EXTRAS, vibeOf, type Line } from '../content/extras';

export interface RecapStats {
  answers: number;
  firstTry?: number;
  wrong?: number;
  slack?: number;
  /** số task qua Slack DM đã làm hôm nay (không phải tán gẫu nhưng vẫn là có dùng Slack) */
  slackDms?: number;
  gossip?: number;
  bugs?: number;
}
export interface Recap {
  title: string;
  headline: Line;
  lines: Line[];
}

const rng = (seed: number) => () => {
  seed = (seed + 0x6d2b79f5) | 0;
  let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
  t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
  return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
};

const fill = (s: string, name: string, n = 0) => s.replace(/\{name\}/g, name).replace(/\{n\}/g, String(n));

/** Cùng ngày + cùng số liệu thì ra cùng bản tin (mở lại màn cuối ngày không bị đổi chữ) */
export function buildRecap(day: number, name: string, vibe: string | undefined, st: RecapStats): Recap {
  const r = rng(day * 9973 + (st.wrong ?? 0) * 31 + (st.slack ?? 0) * 7);
  const pick = <T,>(a: T[]) => a[Math.floor(r() * a.length)];
  const L = (l: Line, n = 0): Line => ({ en: fill(l.en, name, n), vi: fill(l.vi, name, n) });
  const R = EXTRAS.recap;
  const lines: Line[] = [];
  // save cũ chưa có bộ đếm wrong: ước lượng bằng số câu không đúng ngay lần đầu
  const wrong = st.wrong ?? Math.max(0, st.answers - (st.firstTry ?? st.answers));
  if (st.answers > 0) lines.push(wrong === 0 ? L(pick(R.perfect)) : L(pick(R.wrong), wrong));
  if ((st.slack ?? 0) > 0) lines.push(L(pick(R.slack), st.slack));
  else if (!st.slackDms) lines.push(L(pick(R.noSlack)));
  if ((st.gossip ?? 0) > 0) lines.push(L(pick(R.gossip), st.gossip));
  if ((st.bugs ?? 0) > 0) lines.push(L(pick(R.bugs), st.bugs));
  // tin văn phòng và tiêu đề xoay vòng theo ngày: hết một lượt mới lặp lại (không bốc ngẫu nhiên trùng hoài)
  const o = R.office;
  const start = (day * 2) % o.length;
  for (let i = 0; i < Math.min(2, o.length); i++) lines.push(L(o[(start + i) % o.length]));
  const v = vibeOf(vibe);
  const titles = [v.recap, ...(v.recaps ?? [])];
  return { title: fill(titles[day % titles.length], name), headline: L(R.headline[(day * 5) % R.headline.length]), lines };
}
