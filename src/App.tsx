import { useEffect, useRef } from 'react';
import PhaserGame from './game/PhaserGame';
import Hud from './ui/Hud';
import Dialogue from './ui/Dialogue';
import TaskPanel from './ui/TaskPanel';
import Notebook from './ui/Notebook';
import Settings from './ui/Settings';
import { EndOfDay, MorningEmail, TitleScreen, Tutorial } from './ui/Screens';
import { useGame } from './store/gameStore';
import { availableMissionFor, dayDef } from './systems/missions';
import { levelFromXp } from './systems/progression';
import { bus } from './bus';

export default function App() {
  const screen = useGame((s) => s.screen);
  const panel = useGame((s) => s.panel);
  const dialogueOpen = useGame((s) => !!s.activeMission || !!s.idleNpc);
  const toasts = useGame((s) => s.toasts);

  // NPC được chọn trên bản đồ → mở mission hoặc câu thoại idle
  useEffect(
    () =>
      bus.on('interact', (npcId) => {
        const s = useGame.getState();
        const m = availableMissionFor(npcId as string, { day: s.day, completed: s.completed });
        s.openNpc(npcId as string, m?.id ?? null);
      }),
    [],
  );

  // thông báo lên cấp
  const xp = useGame((s) => s.xp);
  const day = useGame((s) => s.day);
  const lastLevel = useRef<number | null>(null);
  useEffect(() => {
    const lv = levelFromXp(xp, dayDef(day).stage);
    if (lastLevel.current !== null && lv.level > lastLevel.current) {
      useGame.getState().toast(`⬆️ LEVEL UP! ${lv.label}`, 'level');
    }
    lastLevel.current = lv.level;
  }, [xp, day]);

  return (
    <div className="app">
      <PhaserGame />

      {screen === 'play' && (
        <>
          <Hud />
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
            </div>
          )}
          {dialogueOpen && (
            <div className="dialog-wrap">
              <Dialogue />
            </div>
          )}
        </>
      )}

      {screen === 'title' && <TitleScreen />}
      {screen === 'tutorial' && <Tutorial />}
      {screen === 'email' && <MorningEmail />}
      {screen === 'endOfDay' && <EndOfDay />}

      <div className="toasts">
        {toasts.map((t) => (
          <div key={t.id} className={`toast ${t.kind}`}>
            {t.text}
          </div>
        ))}
      </div>
    </div>
  );
}
