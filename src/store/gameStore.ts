import { create } from 'zustand';
import { rollDay, type SlackState } from '../systems/slack';
import { persist } from 'zustand/middleware';
import type { PlayerProfile, RepKind } from '../content/types';
import { DAYS, EVENING, EVENTS, MISSIONS, STAGES, missionById } from '../content';
import { SUBLEVELS, migrateXp, xpToReachLevel } from '../systems/progression';
import { progressOf, reviewCatchUp } from '../systems/missions';
import { newCert } from '../systems/evening';

export type AnswerMode = 'pick' | 'speak' | 'write';
export type Screen = 'title' | 'character' | 'tutorial' | 'email' | 'play' | 'endOfDay' | 'evening';
export type Track = 'elite' | 'mc';
/** Lớp học buổi tối: bài đã học, điểm riêng từng lớp (không tính vào XP thăng chức), tối gần nhất đã đi học */
export interface EveningState {
  done: string[];
  points: Record<Track, number>;
  night: number;
  /** câu trả lời lớp tối đã được tính điểm (mỗi câu chỉ một lần, kể cả khi bỏ dở rồi học lại) */
  earned?: string[];
}
export type GuideSetting = 'auto' | 'on' | 'off';

/** Lịch ôn từ vựng kiểu Leitner: box càng cao thì càng lâu mới hỏi lại (tính theo ngày trong game) */
export interface SrsCard {
  box: number;
  due: number;
}
export const SRS_INTERVALS = [1, 2, 4, 7, 14];

interface DayStats {
  xp: number;
  answers: number;
  firstTry: number;
  translations: number;
  /** câu hỏi đã được điểm hôm nay ("mission:node"): tải lại trang giữa chừng rồi làm lại không được cộng XP lần nữa */
  earned?: string[];
  /** cho bản tin cuối ngày "Today at Sunshine" */
  wrong?: number;
  gossip?: number;
  /** nhánh gossip đã tìm hôm nay (chơi lại ngày vẫn đếm lại được) */
  gossipIds?: string[];
  /** XP luyện thêm (Sổ tay) hôm nay, có trần mỗi ngày */
  practiceXp?: number;
  /** câu luyện nói đã được thưởng hôm nay */
  spoken?: string[];
  slack?: number;
  bugs?: number;
}

const emptyDayStats = (): DayStats => ({ xp: 0, answers: 0, firstTry: 0, translations: 0, earned: [] });

/** Ảnh chụp tiến trình lúc bắt đầu ngày, để "Chơi lại ngày" khôi phục chính xác */
export interface DayStart {
  xp: number;
  stage: number;
  completed: string[];
  vocab: string[];
  srs: Record<string, SrsCard>;
  rep: Record<RepKind, number>;
  totals: { answers: number; firstTry: number; translations: number };
}
const takeDayStart = (s: DayStart): DayStart => ({
  xp: s.xp, stage: s.stage, completed: [...s.completed], vocab: [...s.vocab], srs: { ...s.srs }, rep: { ...s.rep }, totals: { ...s.totals },
});

export interface GameState {
  // tiến trình (được lưu)
  screen: Screen;
  day: number;
  /** Cấp bậc hiện tại (1 = Intern). Tăng khi qua Performance Review */
  stage: number;
  srs: Record<string, SrsCard>;
  /** Đồng hồ ôn tập sau khi hết 50 ngày: chạy theo ngày thật (srsDate = ngày thật lần cuối cập nhật) */
  srsDay?: number;
  srsDate?: string;
  /** Phút trong ngày (09:00 = 540) */
  clock: number;
  xp: number;
  completed: string[];
  vocab: string[];
  rep: Record<RepKind, number>;
  totals: { answers: number; firstTry: number; translations: number };
  dayStats: DayStats;
  settings: { guide: GuideSetting; slowSpeech: boolean; sound: boolean; answerMode?: AnswerMode; /** tiếng nền văn phòng (undefined ở save cũ = bật) */ ambience?: boolean; /** âm lượng tiếng nền 0..100 (undefined = 50) */ ambienceVolume?: number };
  /** undefined ở save cũ */
  dayStart?: DayStart;
  /** nhân vật người chơi tự tạo; null khi chưa tạo */
  profile: PlayerProfile | null;
  eventDay: number;
  eventsToday: number;
  /** Slack tám chuyện (undefined ở save cũ) */
  slack?: SlackState;
  /** các nhánh bí mật Bank–Copter đã phát hiện (id mission) */
  gossip?: string[];

  // trạng thái tạm (không lưu)
  activeMission: string | null;
  /** NPC đang nói câu "idle" (không có mission) */
  idleNpc: string | null;
  nearNpc: string | null;
  panel: 'none' | 'tasks' | 'notebook' | 'settings' | 'inbox';
  toasts: { id: number; text: string; kind: 'xp' | 'level' | 'info' }[];
  /** sự kiện bất ngờ đang chờ người chơi mở */
  incoming: string | null;
  /** tab đang mở trong Laptop */
  laptopTab: 'work' | 'slack';
  /** Vừa được thăng chức lên stage này: hiện màn ăn mừng (không lưu) */
  ceremony: number | null;
  evening: EveningState;
  /** màn đang ở trước khi vào lớp tối (học xong thì quay lại đó): tổng kết ngày hoặc đang chơi (mở từ Sổ tay) */
  eveningFrom?: Screen;

  // actions
  setScreen: (s: Screen) => void;
  setProfile: (p: PlayerProfile) => void;
  setNearNpc: (id: string | null) => void;
  openNpc: (npcId: string, missionId: string | null) => void;
  closeDialogue: () => void;
  recordAnswer: (score: number, firstTry: boolean, rep?: Partial<Record<RepKind, number>>, key?: string) => number;
  recordTranslation: () => void;
  completeMission: (id: string, bonusXp: number) => void;
  endDay: () => void;
  startNextDay: () => void;
  reviewWord: (id: string, correct: boolean) => void;
  /** Hết game rồi: cho lịch ôn tập chạy tiếp theo ngày thật */
  tickSrs: () => void;
  /** Luyện thêm từ đã học (không đổi lịch ôn): đúng được PRACTICE_XP */
  practiceWord: (correct: boolean, key?: string) => number;
  setPanel: (p: GameState['panel']) => void;
  setSetting: <K extends keyof GameState['settings']>(k: K, v: GameState['settings'][K]) => void;
  toast: (text: string, kind?: 'xp' | 'level' | 'info') => void;
  dismissToast: (id: number) => void;
  resetDay: () => void;
  resetAll: () => void;
  /** Ghi lại tiến trình hiện tại làm mốc đầu ngày */
  markDayStart: () => void;
  offerEvent: (id: string) => void;
  acceptEvent: () => void;
  dismissEvent: () => void;
  setLaptopTab: (t: 'work' | 'slack') => void;
  deliverSlack: (id: string) => void;
  readSlack: (id: string) => void;
  replySlack: (id: string, choice: number) => void;
  findGossip: (missionId: string) => void;
  recordBug: () => void;
  closeCeremony: () => void;
  /** Sau giờ làm: vào lớp học buổi tối với bài id */
  startEvening: (id: string) => void;
}

const initial = {
  screen: 'title' as Screen,
  day: 1,
  stage: 1,
  srs: {} as Record<string, SrsCard>,
  clock: 540,
  xp: 0,
  completed: [] as string[],
  vocab: [] as string[],
  rep: { team: 0, boss: 0, client: 0 },
  totals: { answers: 0, firstTry: 0, translations: 0 },
  dayStats: emptyDayStats(),
  settings: { guide: 'auto' as GuideSetting, slowSpeech: false, sound: true, ambience: true, ambienceVolume: 50 },
  /** đã bật bao nhiêu sự kiện bất ngờ trong ngày eventDay */
  eventDay: 0,
  eventsToday: 0,
  evening: { done: [], points: { elite: 0, mc: 0 }, night: 0 } as EveningState,
};
const initialDayStart = (): DayStart => takeDayStart(initial);
/** Chơi lại ngày: xóa tin Slack hôm nay và câu trả lời đã chọn hôm nay (để ngày chơi lại y như cũ) */
const slackReset = (sl: SlackState): SlackState => {
  const replies = { ...sl.replies };
  for (const id of sl.delivered) delete replies[id];
  return { ...sl, delivered: [], read: [], replies };
};

let toastId = 1;

/** XP mỗi câu đúng khi luyện thêm trong sổ tay (ít hơn ôn tập đúng lịch: 5) */
/** "Hôm nay" của lịch ôn tập: ngày trong game, hoặc đồng hồ ngày thật khi đã chơi hết */
export const srsToday = (s: { day: number; srsDay?: number }) => Math.max(s.day, s.srsDay ?? 0);
const localDate = () => {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
};

export const PRACTICE_XP = 3;
/** Trần XP luyện thêm mỗi ngày (khi không phải đang gỡ thiếu XP cho Review) */
export const PRACTICE_CAP = 60;
/** ngày review mà chưa đủ XP: luyện thêm được gấp ba để bắt kịp */
export const practiceXpOf = (s: { day: number; completed: string[]; xp: number; stage: number }) =>
  reviewCatchUp(progressOf(s)) ? PRACTICE_XP * 3 : PRACTICE_XP;

export const useGame = create<GameState>()(
  persist(
    (set, get) => ({
      ...initial,
      dayStart: initialDayStart(),
      profile: null,
      activeMission: null,
      idleNpc: null,
      nearNpc: null,
      panel: 'none',
      laptopTab: 'work',
      ceremony: null,
      toasts: [],
      incoming: null,
      offerEvent: (id) => set((s) => ({ incoming: id, eventsToday: s.eventDay === s.day ? s.eventsToday + 1 : 1, eventDay: s.day })),
      acceptEvent: () => set((s) => (s.incoming ? { activeMission: s.incoming, incoming: null, panel: 'none' } : {})),
      dismissEvent: () => set({ incoming: null }),

      setScreen: (screen) => set({ screen }),
      setProfile: (profile) => set({ profile }),
      setNearNpc: (nearNpc) => set({ nearNpc }),
      openNpc: (npcId, missionId) => set(missionId ? { activeMission: missionId, panel: 'none' } : { idleNpc: npcId, panel: 'none' }),
      closeDialogue: () => set({ activeMission: null, idleNpc: null }),

      recordAnswer: (score, firstTry, rep, key) => {
        // trả về số điểm thật sự được cộng (0 nếu câu này đã tính điểm rồi), để giao diện không hiện "+XP" ảo
        let credited = 0;
        set((s) => {
          const earned = s.dayStats.earned ?? [];
          // câu này đã được điểm hôm nay rồi: không cộng lại (chống "farm" XP bằng cách tải lại trang)
          if (key && earned.includes(key)) return {};
          // câu trả lời trong lớp tối: cộng điểm lớp tối, không cộng XP công ty / thống kê ngày
          const lesson = key ? EVENING[key.split(':')[0]] : undefined;
          if (lesson) {
            const track = lesson.track ?? 'elite';
            const evEarned = s.evening.earned ?? [];
            if (evEarned.includes(key!) || s.evening.done.includes(lesson.id)) return {};
            credited = score;
            return {
              evening: {
                ...s.evening,
                points: { ...s.evening.points, [track]: s.evening.points[track] + score },
                earned: score > 0 ? [...evEarned, key!] : evEarned,
              },
            };
          }
          const correct = firstTry && score >= 20;
          const newRep = { ...s.rep };
          for (const [k, v] of Object.entries(rep ?? {})) newRep[k as RepKind] += v ?? 0;
          credited = score;
          return {
            xp: s.xp + score,
            rep: newRep,
            totals: { ...s.totals, answers: s.totals.answers + 1, firstTry: s.totals.firstTry + (correct ? 1 : 0) },
            dayStats: {
              ...s.dayStats,
              xp: s.dayStats.xp + score,
              answers: s.dayStats.answers + 1,
              firstTry: s.dayStats.firstTry + (correct ? 1 : 0),
              earned: key && score > 0 ? [...earned, key] : earned,
              wrong: (s.dayStats.wrong ?? 0) + (score < 8 ? 1 : 0),
            },
          };
        });
        return credited;
      },

      recordTranslation: () =>
        set((s) => (s.activeMission && EVENING[s.activeMission] ? {} : {
          totals: { ...s.totals, translations: s.totals.translations + 1 },
          dayStats: { ...s.dayStats, translations: s.dayStats.translations + 1 },
        })),

      completeMission: (id, bonusXp) => {
        const m = missionById(id)!;
        if (EVENING[id]) {
          // lớp tối: điểm riêng của lớp, thêm từ vựng vào sổ, không đổi giờ / XP công ty
          const ev = get().evening;
          if (ev.done.includes(id)) return;
          const track = m.track ?? 'elite';
          set((s) => {
            const srs = { ...s.srs };
            m.vocab.forEach((v, i) => { if (!srs[v]) srs[v] = { box: 0, due: s.day + 1 + (i % 3) }; }); // rải từ mới ra 3 ngày cho đỡ dồn
            return {
              evening: { ...s.evening, night: s.day, done: [...s.evening.done, id], points: { ...s.evening.points, [track]: s.evening.points[track] + bonusXp } },
              vocab: [...new Set([...s.vocab, ...m.vocab])],
              srs,
            };
          });
          get().toast(`🌙 Xong bài: ${m.title} · thưởng +${bonusXp} điểm`, 'xp');
          const cert = newCert(ev, get().evening, track);
          if (cert) get().toast(`🎓 Chứng chỉ mới: ${cert.name} (${cert.name_vi})`, 'level');
          return;
        }
        const isEvent = !!EVENTS[id];
        // đã xong rồi thì không cộng thưởng lần nữa (ví dụ bấm hai lần)
        if (get().completed.includes(id)) return;
        const promoted = m.kind === 'review' && get().stage === m.stage && m.stage < STAGES.length;
        set((s) => {
          const srs = { ...s.srs };
          m.vocab.forEach((v, i) => { if (!srs[v]) srs[v] = { box: 0, due: s.day + 1 + (i % 3) }; }); // rải từ mới ra 3 ngày cho đỡ dồn
          return {
            completed: s.completed.includes(id) ? s.completed : [...s.completed, id],
            vocab: [...new Set([...s.vocab, ...m.vocab])],
            srs,
            // Thăng chức: bắt đầu lại từ sub-level I của stage mới (XP dư của stage cũ không được cộng dồn)
            xp: promoted ? xpToReachLevel(m.stage * SUBLEVELS) : s.xp + bonusXp,
            dayStats: { ...s.dayStats, xp: s.dayStats.xp + bonusXp },
            clock: Math.min(s.clock + (isEvent ? 20 : 75), 17 * 60),
            stage: promoted ? s.stage + 1 : s.stage,
            // buổi review của stage cuối: không lên chức nữa, mà là màn kết thúc game (ceremony = số stage + 1)
            ceremony: promoted ? m.stage + 1 : m.kind === 'review' && m.stage === STAGES.length && s.stage === m.stage ? STAGES.length + 1 : s.ceremony,
          };
        });
        get().toast(`✅ ${m.title}  +${bonusXp} XP`, 'xp');
        // thăng chức: màn Ceremony đã chúc mừng, không bắn thêm toast trùng
      },

      startNextDay: () =>
        set((s) =>
          DAYS.some((d) => d.day === s.day + 1)
            ? { day: s.day + 1, clock: 540, dayStats: emptyDayStats(), screen: 'email', panel: 'none', dayStart: takeDayStart(s) }
            : {},
        ),

      practiceWord: (correct, key) => {
        const s = get();
        if (!correct) return 0;
        const spoken = s.dayStats.spoken ?? [];
        if (key && spoken.includes(key)) return 0;
        const catchUp = reviewCatchUp(progressOf(s));
        const used = s.dayStats.practiceXp ?? 0;
        // trần mỗi ngày để không "cày" XP bằng quiz; đang thiếu XP cho Review thì bỏ trần (không thì kẹt ngày)
        const gain = catchUp ? practiceXpOf(s) : Math.min(practiceXpOf(s), Math.max(0, PRACTICE_CAP - used));
        if (!gain) return 0;
        set({
          xp: s.xp + gain,
          dayStats: { ...s.dayStats, xp: s.dayStats.xp + gain, practiceXp: used + gain, spoken: key ? [...spoken, key] : spoken },
        });
        return gain;
      },

      reviewWord: (id, correct) =>
        set((s) => {
          const today = srsToday(s);
          const card = s.srs[id] ?? { box: 0, due: today };
          const box = correct ? Math.min(card.box + 1, SRS_INTERVALS.length - 1) : 0;
          const gain = correct ? 5 : 0;
          return {
            srs: { ...s.srs, [id]: { box, due: today + SRS_INTERVALS[box] } },
            xp: s.xp + gain,
            dayStats: { ...s.dayStats, xp: s.dayStats.xp + gain },
          };
        }),

      tickSrs: () =>
        set((s) => {
          if (DAYS.some((d) => d.day === s.day + 1)) return {}; // còn ngày chơi: lịch theo ngày trong game
          const today = localDate();
          if (!s.srsDate) return { srsDate: today, srsDay: srsToday(s) };
          const gap = Math.round((Date.parse(today) - Date.parse(s.srsDate)) / 86400000);
          return gap > 0 ? { srsDate: today, srsDay: srsToday(s) + gap } : {};
        }),

      endDay: () => set({ screen: 'endOfDay', clock: 17 * 60 + 30, activeMission: null, idleNpc: null }),
      setPanel: (panel) => set((s) => ({ panel: s.panel === panel ? 'none' : panel })),
      setSetting: (k, v) => set((s) => ({ settings: { ...s.settings, [k]: v } })),

      toast: (text, kind = 'info') => {
        const id = toastId++;
        set((s) => ({ toasts: [...s.toasts, { id, text, kind }] }));
        setTimeout(() => get().dismissToast(id), 2800);
      },
      dismissToast: (id) => set((s) => ({ toasts: s.toasts.filter((t) => t.id !== id) })),

      /** Chơi lại ngày hiện tại: bỏ tiến trình của các mission trong ngày nhưng giữ cài đặt */
      resetDay: () =>
        set((s) => {
          if (s.dayStart) {
            // lớp tối không thuộc ngày làm việc: giữ lại từ vựng của các bài đã học
            const r = takeDayStart(s.dayStart);
            for (const id of s.evening.done) {
              for (const v of EVENING[id]?.vocab ?? []) {
                if (!r.vocab.includes(v)) r.vocab.push(v);
                if (!r.srs[v]) r.srs[v] = s.srs[v] ?? { box: 0, due: s.day + 1 };
              }
            }
            return {
              ...r,
              dayStats: emptyDayStats(),
              clock: 540,
              screen: 'email',
              activeMission: null,
              idleNpc: null,
              slack: s.slack && slackReset(s.slack),
              eventsToday: 0,
              incoming: null,
            };
          }
          // save cũ chưa có mốc đầu ngày: hoàn tác gần đúng như trước
          const dayMissions = Object.values(MISSIONS).filter((m) => m.day === s.day);
          const ids = dayMissions.map((m) => m.id);
          const undoPromotion = dayMissions.some((m) => m.kind === 'review' && s.completed.includes(m.id));
          return {
            completed: s.completed.filter((id) => !ids.includes(id)),
            stage: undoPromotion ? Math.max(1, s.stage - 1) : s.stage,
            xp: Math.max(0, s.xp - s.dayStats.xp),
            dayStats: emptyDayStats(),
            clock: 540,
            screen: 'email',
            activeMission: null,
            idleNpc: null,
            slack: s.slack && slackReset(s.slack),
            eventsToday: 0,
            incoming: null,
          };
        }),
      resetAll: () => set({ ...initial, slack: undefined, gossip: undefined, srsDay: undefined, srsDate: undefined, incoming: null, dayStart: initialDayStart(), settings: get().settings, profile: get().profile, activeMission: null, idleNpc: null, panel: 'none' }),
      setLaptopTab: (laptopTab) => set({ laptopTab }),
      findGossip: (id) =>
        set((s) => {
          // câu gossip được 0 điểm nhưng không phải câu sai: trả lại lượt "wrong" mà recordAnswer vừa đếm
          const ds = { ...s.dayStats, wrong: Math.max(0, (s.dayStats.wrong ?? 0) - 1) };
          const today = ds.gossipIds ?? [];
          if (!today.includes(id)) Object.assign(ds, { gossipIds: [...today, id], gossip: (ds.gossip ?? 0) + 1 });
          return { gossip: s.gossip?.includes(id) ? s.gossip : [...(s.gossip ?? []), id], dayStats: ds };
        }),
      recordBug: () => set((s) => ({ dayStats: { ...s.dayStats, bugs: (s.dayStats.bugs ?? 0) + 1 } })),
      closeCeremony: () => set({ ceremony: null }),
      // tối nay chỉ tính là đã học khi học xong bài (bấm "Để sau" giữa chừng thì vẫn học lại được)
      startEvening: (id) =>
        set((s) => ({ screen: 'evening', eveningFrom: s.screen === 'evening' ? s.eveningFrom : s.screen, activeMission: id, idleNpc: null, panel: 'none' })),
      deliverSlack: (id) =>
        set((s) => {
          const cur = rollDay(s.slack, s.day);
          return cur.delivered.includes(id) ? {} : { slack: { ...cur, delivered: [...cur.delivered, id] } };
        }),
      readSlack: (id) =>
        set((s) => {
          const cur = rollDay(s.slack, s.day);
          return cur.read.includes(id) ? {} : { slack: { ...cur, read: [...cur.read, id] } };
        }),
      replySlack: (id, choice) =>
        set((s) => {
          const cur = rollDay(s.slack, s.day);
          return {
            slack: { ...cur, replies: { ...cur.replies, [id]: choice } },
            dayStats: { ...s.dayStats, slack: (s.dayStats.slack ?? 0) + 1 },
          };
        }),
      markDayStart: () => set((s) => ({ dayStart: takeDayStart(s) })),
    }),
    {
      name: 'office-quest-save-v1',
      version: 2,
      // v2: đường XP mới (xpForLevel) — đổi XP của save cũ để giữ nguyên level
      migrate: (persisted, version) => {
        const p = persisted as Partial<GameState> & { dayStart?: { xp: number; stage: number } | null };
        if (version < 2 && p) {
          const cap = p.stage ?? 1;
          if (typeof p.xp === 'number') p.xp = migrateXp(p.xp, cap);
          if (p.dayStart && typeof p.dayStart.xp === 'number') p.dayStart = { ...p.dayStart, xp: migrateXp(p.dayStart.xp, p.dayStart.stage ?? cap) };
          // save cũ không có mốc đầu ngày: để null (không để mốc "người chơi mới" mặc định ghi đè),
          // "Chơi lại ngày này" sẽ dùng cách hoàn tác cũ thay vì xóa sạch tiến trình
          else (p as { dayStart?: unknown }).dayStart = null;
        }
        return p as never;
      },
      partialize: (s) => ({
        screen: s.screen === 'play' || s.screen === 'endOfDay' ? s.screen : s.screen === 'evening' ? (s.eveningFrom === 'play' ? 'play' : 'endOfDay') : s.screen === 'title' || s.screen === 'character' ? 'title' : 'email',
        day: s.day,
        stage: s.stage,
        srs: s.srs,
        srsDay: s.srsDay,
        srsDate: s.srsDate,
        clock: s.clock,
        xp: s.xp,
        completed: s.completed,
        vocab: s.vocab,
        rep: s.rep,
        totals: s.totals,
        dayStats: s.dayStats,
        settings: s.settings,
        eventDay: s.eventDay,
        eventsToday: s.eventsToday,
        dayStart: s.dayStart,
        profile: s.profile,
        slack: s.slack,
        gossip: s.gossip,
        evening: s.evening,
      }),
    },
  ),
);

export const formatClock = (min: number) =>
  `${String(Math.floor(min / 60)).padStart(2, '0')}:${String(min % 60).padStart(2, '0')}`;
