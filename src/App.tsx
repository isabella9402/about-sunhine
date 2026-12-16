import Ceremony from './ui/Ceremony';
import { useEffect, useRef } from 'react';
import PhaserGame from './game/PhaserGame';
import Hud from './ui/Hud';
import Dialogue from './ui/Dialogue';
import { EveningScreen } from './ui/Evening';
import TaskPanel from './ui/TaskPanel';
import Notebook from './ui/Notebook';
import Settings from './ui/Settings';
import Inbox from './ui/Inbox';
import EventTicker from './ui/EventTicker';
import { CharacterScreen, EndOfDay, MorningEmail, TitleScreen, Tutorial } from './ui/Screens';
import { useGame } from './store/gameStore';
import { useSlackFeed } from './ui/useSlackFeed';
import { availableMissionFor, channelOf, missionsOfDay, progressOf, xpShortForTomorrowReview } from './systems/missions';
import { levelFromXp, SPEAK_UNLOCK_LEVEL, WRITE_UNLOCK_LEVEL } from './systems/progression';
import { bus } from './bus';
import { setAmbience, setAmbienceVolume } from './speech/ambience';

export default function App() {
  const screen = useGame((s) => s.screen);
  const panel = useGame((s) => s.panel);
  const dialogueOpen = useGame((s) => !!s.activeMission || !!s.idleNpc);
  const toasts = useGame((s) => s.toasts);
  const ceremonyOpen = useGame((s) => s.ceremony != null);

  // NPC được chọn trên bản đồ → mở mission hoặc câu thoại idle
  useEffect(
    () =>
      bus.on('interact', (npcId) => {
        const s = useGame.getState();
        const m = availableMissionFor(npcId as string, progressOf(s));
        s.openNpc(npcId as string, m?.id ?? null);
      }),
    [],
  );

  // tiếng nền văn phòng chỉ khi đang ở trong văn phòng
  const ambience = useGame((s) => s.settings.ambience !== false);
  const ambienceVolume = useGame((s) => s.settings.ambienceVolume ?? 50);
  useEffect(() => setAmbienceVolume(ambienceVolume / 100), [ambienceVolume]);
  useEffect(() => setAmbience(ambience && (screen === 'play' || screen === 'email')), [ambience, screen]);
  useSlackFeed();

  // Cổng debug cho test tự động (chỉ ở bản dev)
  // Esc đóng bảng đang mở (task, laptop, sổ tay, cài đặt) trên máy tính
  useEffect(() => {
    if (panel === 'none' || dialogueOpen) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') useGame.getState().setPanel(panel);
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [panel, dialogueOpen]);

  useEffect(() => {
    if (import.meta.env.DEV) Object.assign(window, { __game: useGame, __missions: { missionsOfDay, channelOf } });
  }, []);

  // hôm trước ngày review mà XP còn thiếu: nhắc sớm để còn làm side task, khỏi tới ngày review mới biết
  const day = useGame((s) => s.day);
  const warnedDay = useRef(0);
  useEffect(() => {
    if (screen !== 'play' || warnedDay.current === day) return;
    const st = useGame.getState();
    const short = xpShortForTomorrowReview(progressOf(st));
    warnedDay.current = day;
    if (short > 0) st.toast(`📋 Mai là Performance Review! Hồ sơ còn thiếu ~${short} XP. Hôm nay làm thêm side task nhé.`, 'info');
  }, [screen, day]);

  // thông báo lên cấp
  const xp = useGame((s) => s.xp);
  const stage = useGame((s) => s.stage);
  const lastLevel = useRef<number | null>(null);
  useEffect(() => {
    const lv = levelFromXp(xp, stage);
    if (lastLevel.current !== null && lv.level > lastLevel.current) {
      useGame.getState().toast(`⬆️ LEVEL UP! ${lv.label}`, 'level');
      if (lastLevel.current < SPEAK_UNLOCK_LEVEL && lv.level >= SPEAK_UNLOCK_LEVEL)
        useGame.getState().toast('🎤 Mở khóa: trả lời bằng giọng nói để luyện nói!', 'info');
      if (lastLevel.current < WRITE_UNLOCK_LEVEL && lv.level >= WRITE_UNLOCK_LEVEL)
        useGame.getState().toast('⌨️ Mở khóa: tự viết câu trả lời để luyện phản xạ!', 'info');
    }
    lastLevel.current = lv.level;
  }, [xp, stage]);

  return (
    <div className="app">
      <PhaserGame />

      {screen === 'play' && (
        <>
          {/* bấm vào chỗ trống ngoài bảng (task, laptop, sổ tay, cài đặt) là đóng bảng */}
          {panel !== 'none' && !dialogueOpen && (
            <div className="panel-backdrop" aria-hidden onClick={() => useGame.getState().setPanel(panel)} />
          )}
          <Hud />
          <EventTicker />
          {!dialogueOpen && panel === 'none' && (
            <div className="bottom-left">
              <TaskPanel compact />
            </div>
          )}
          {panel !== 'none' && !dialogueOpen && (
            <div className="panel-wrap">
              {panel === 'tasks' && <TaskPanel />}
              {panel === 'notebook' && <Notebook />}
              {panel === 'settings' && <Settings />}
              {panel === 'inbox' && <Inbox />}
            </div>
          )}
          {dialogueOpen && (
            <div className="dialog-wrap">
              <Dialogue />
            </div>
          )}
        </>
      )}

      {screen === 'play' && <Ceremony />}
      {screen === 'title' && <TitleScreen />}
      {screen === 'character' && <CharacterScreen />}
      {screen === 'tutorial' && <Tutorial />}
      {screen === 'email' && <MorningEmail />}
      {screen === 'endOfDay' && <EndOfDay />}
      {screen === 'evening' && <EveningScreen />}

      <div className="toasts">
        {(screen === 'play' || screen === 'endOfDay' || screen === 'evening') && !ceremonyOpen && toasts.map((t) => (
          <div key={t.id} className={`toast ${t.kind}`}>
            {t.text}
          </div>
        ))}
      </div>
    </div>
  );
}
