// Slack "tám chuyện" giữa giờ: các thread vui trong #random, #food-gang, DM… đến dần trong ngày.
// Không phải bài kiểm tra: mọi câu trả lời đều được, chỉ để đọc tiếng Anh đời thường và học từ lóng văn phòng.
import slackJson from '../content/slack.json';

export interface SlackMsg {
  from: string;
  en: string;
  vi: string;
  reactions?: [string, number][];
}
export interface SlackReply {
  en: string;
  vi: string;
  then: SlackMsg[];
}
export interface SlackThread {
  id: string;
  channel: string;
  dm?: string;
  minStage?: number;
  /** Thread của running gag: chỉ ra đúng ngày này và được ưu tiên gửi trước */
  day?: number;
  slang?: { term: string; en: string; vi: string };
  messages: SlackMsg[];
  replies: SlackReply[];
}
export interface SlackChannel {
  id: string;
  name: string;
  vi: string;
}

export const SLACK_CHANNELS = slackJson.channels as SlackChannel[];
export const SLACK_THREADS = slackJson.threads as unknown as SlackThread[];
export const SLACK_BY_ID: Record<string, SlackThread> = Object.fromEntries(SLACK_THREADS.map((t) => [t.id, t]));

/** Số thread tối đa đến trong một ngày */
export const SLACK_PER_DAY = 6;
/** Thread đầu tiên đến sau bấy nhiêu giây chơi, các thread sau cách nhau trong khoảng này */
export const SLACK_FIRST_S = 25;
export const SLACK_GAP_S: [number, number] = [60, 100];

export interface SlackState {
  /** ngày của danh sách delivered/read */
  day: number;
  /** thread đã đến hôm nay (theo thứ tự) */
  delivered: string[];
  read: string[];
  /** câu trả lời đã chọn (giữ qua các ngày để không lặp lại thread cũ) */
  replies: Record<string, number>;
}

export const emptySlack = (day = 1): SlackState => ({ day, delivered: [], read: [], replies: {} });

export const channelLabel = (t: SlackThread, names: Record<string, string>) =>
  t.channel === 'dm' ? `DM · ${names[t.dm ?? ''] ?? t.dm}` : (SLACK_CHANNELS.find((c) => c.id === t.channel)?.name ?? `#${t.channel}`);

/** Số ngẫu nhiên tất định theo seed (mulberry32) */
function rng(seed: number) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/**
 * Thread tiếp theo sẽ đến: ưu tiên thread chưa từng trả lời, hợp cấp bậc hiện tại,
 * thứ tự xáo theo ngày (chơi lại ngày đó vẫn ra cùng thứ tự). Hết thread mới thì quay vòng thread cũ.
 */
export function nextThread(s: SlackState, day: number, stage: number, pool: SlackThread[] = SLACK_THREADS): SlackThread | null {
  if (s.delivered.length >= SLACK_PER_DAY) return null;
  const ok = pool.filter((t) => (t.minStage ?? 1) <= stage && (t.day === undefined || t.day === day) && !s.delivered.includes(t.id));
  if (!ok.length) return null;
  // running gag hẹn đúng hôm nay: gửi trước
  const gag = ok.find((t) => t.day === day);
  if (gag) return gag;
  const r = rng(day * 7919 + stage);
  const order = ok.map((t) => ({ t, k: r() })).sort((a, b) => a.k - b.k).map((x) => x.t);
  // DM xen kẽ: không để hai DM liền nhau
  const lastDm = s.delivered.length > 0 && pool.find((t) => t.id === s.delivered[s.delivered.length - 1])?.channel === 'dm';
  const fresh = order.filter((t) => s.replies[t.id] === undefined);
  const list = fresh.length ? fresh : order;
  return (lastDm ? list.find((t) => t.channel !== 'dm') : undefined) ?? list[0];
}

/** Đổi sang ngày mới: xóa danh sách hôm nay, giữ lịch sử trả lời */
export const rollDay = (s: SlackState | undefined, day: number): SlackState =>
  !s ? emptySlack(day) : s.day === day ? s : { ...s, day, delivered: [], read: [] };

export const unreadCount = (s: SlackState | undefined, day: number) =>
  !s || s.day !== day ? 0 : s.delivered.filter((id) => !s.read.includes(id) || s.replies[id] === undefined).length;
