import { create } from 'zustand';
import { persist } from 'zustand/middleware';
import type { RepKind } from '../content/types';
import { MISSIONS } from '../content';

export type Screen = 'title' | 'tutorial' | 'email' | 'play' | 'endOfDay';
export type GuideSetting = 'auto' | 'on' | 'off';

interface DayStats {
  xp: number;
  answers: number;
  firstTry: number;
  translations: number;
}

const emptyDayStats = (): DayStats => ({ xp: 0, answers: 0, firstTry: 0, translations: 0 });

export interface GameState {
  // tiến trình (được lưu)
  screen: Screen;
  day: number;
  /** Phút trong ngày (09:00 = 540) */
  clock: number;
  xp: number;
  completed: string[];
  vocab: string[];
  rep: Record<RepKind, number>;
  totals: { answers: number; firstTry: number; translations: number };
  dayStats: DayStats;
  settings: { guide: GuideSetting; slowSpeech: boolean; sound: boolean };

  // trạng thái tạm (không lưu)
  activeMission: string | null;
  /** NPC đang nói câu "idle" (không có mission) */
  idleNpc: string | null;
  nearNpc: string | null;
  panel: 'none' | 'tasks' | 'notebook' | 'settings';
  toasts: { id: number; text: string; kind: 'xp' | 'level' | 'info' }[];

  // actions
  setScreen: (s: Screen) => void;
  setNearNpc: (id: string | null) => void;
  openNpc: (npcId: string, missionId: string | null) => void;
  closeDialogue: () => void;
  recordAnswer: (score: number, firstTry: boolean, rep?: Partial<Record<RepKind, number>>) => void;
  recordTranslation: () => void;
  completeMission: (id: string, bonusXp: number) => void;
  endDay: () => void;
  setPanel: (p: GameState['panel']) => void;
  setSetting: <K extends keyof GameState['settings']>(k: K, v: GameState['settings'][K]) => void;
  toast: (text: string, kind?: 'xp' | 'level' | 'info') => void;
  dismissToast: (id: number) => void;
  resetDay: () => void;
  resetAll: () => void;
}

const initial = {
  screen: 'title' as Screen,
  day: 1,
  clock: 540,
  xp: 0,
  completed: [] as string[],
  vocab: [] as string[],
  rep: { team: 0, boss: 0, client: 0 },
  totals: { answers: 0, firstTry: 0, translations: 0 },
  dayStats: emptyDayStats(),
  settings: { guide: 'auto' as GuideSetting, slowSpeech: false, sound: true },
};

let toastId = 1;

export const useGame = create<GameState>()(
  persist(
    (set, get) => ({
      ...initial,
      activeMission: null,
      idleNpc: null,
      nearNpc: null,
      panel: 'none',
      toasts: [],

      setScreen: (screen) => set({ screen }),
      setNearNpc: (nearNpc) => set({ nearNpc }),
      openNpc: (npcId, missionId) => set(missionId ? { activeMission: missionId, panel: 'none' } : { idleNpc: npcId, panel: 'none' }),
      closeDialogue: () => set({ activeMission: null, idleNpc: null }),

      recordAnswer: (score, firstTry, rep) =>
        set((s) => {
          const correct = firstTry && score >= 20;
          const newRep = { ...s.rep };
          for (const [k, v] of Object.entries(rep ?? {})) newRep[k as RepKind] += v ?? 0;
          return {
            xp: s.xp + score,
            rep: newRep,
            totals: { ...s.totals, answers: s.totals.answers + 1, firstTry: s.totals.firstTry + (correct ? 1 : 0) },
            dayStats: {
              ...s.dayStats,
              xp: s.dayStats.xp + score,
              answers: s.dayStats.answers + 1,
              firstTry: s.dayStats.firstTry + (correct ? 1 : 0),
            },
          };
        }),

      recordTranslation: () =>
        set((s) => ({
          totals: { ...s.totals, translations: s.totals.translations + 1 },
          dayStats: { ...s.dayStats, translations: s.dayStats.translations + 1 },
        })),

      completeMission: (id, bonusXp) => {
        const m = MISSIONS[id];
        set((s) => ({
          completed: s.completed.includes(id) ? s.completed : [...s.completed, id],
          vocab: [...new Set([...s.vocab, ...m.vocab])],
          xp: s.xp + bonusXp,
          dayStats: { ...s.dayStats, xp: s.dayStats.xp + bonusXp },
          clock: Math.min(s.clock + 75, 17 * 60),
        }));
        get().toast(`✅ ${m.title}  +${bonusXp} XP`, 'xp');
      },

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
          const dayMissions = Object.values(MISSIONS).filter((m) => m.day === s.day).map((m) => m.id);
          return {
            completed: s.completed.filter((id) => !dayMissions.includes(id)),
            xp: Math.max(0, s.xp - s.dayStats.xp),
            dayStats: emptyDayStats(),
            clock: 540,
            screen: 'email',
            activeMission: null,
            idleNpc: null,
          };
        }),
      resetAll: () => set({ ...initial, settings: get().settings, activeMission: null, idleNpc: null, panel: 'none' }),
    }),
    {
      name: 'office-quest-save-v1',
      partialize: (s) => ({
        screen: s.screen === 'play' || s.screen === 'endOfDay' ? s.screen : s.screen === 'title' ? 'title' : 'email',
        day: s.day,
        clock: s.clock,
        xp: s.xp,
        completed: s.completed,
        vocab: s.vocab,
        rep: s.rep,
        totals: s.totals,
        dayStats: s.dayStats,
        settings: s.settings,
      }),
    },
  ),
);

export const formatClock = (min: number) =>
  `${String(Math.floor(min / 60)).padStart(2, '0')}:${String(min % 60).padStart(2, '0')}`;
