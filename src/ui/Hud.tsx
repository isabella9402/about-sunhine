import { useGame, formatClock } from '../store/gameStore';
import { levelFromXp } from '../systems/progression';
import { dayDef } from '../systems/missions';
import { NPCS } from '../content';
import { bus } from '../bus';

export default function Hud() {
  const xp = useGame((s) => s.xp);
  const day = useGame((s) => s.day);
  const clock = useGame((s) => s.clock);
  const nearNpc = useGame((s) => s.nearNpc);
  const dialogueOpen = useGame((s) => !!s.activeMission || !!s.idleNpc);
  const setPanel = useGame((s) => s.setPanel);
  const panel = useGame((s) => s.panel);

  const lv = levelFromXp(xp, dayDef(day).stage);
  const pct = Math.min(100, Math.round((lv.xpInLevel / lv.xpNeeded) * 100));

  return (
    <>
      <div className="hud">
        <div className="chip stage-chip">
          <div className="px-font">
            STAGE {lv.stage} · {lv.label.toUpperCase()}
          </div>
          <div className="xpbar" title={`${lv.xpInLevel}/${lv.xpNeeded} XP`}>
            <i style={{ width: `${pct}%` }} />
          </div>
          <div className="xp-text">
            {lv.xpInLevel}/{lv.xpNeeded} XP{lv.needsReview ? ' · Performance Review sắp mở' : ''}
          </div>
        </div>
        <div className="hud-right">
          <div className="chip px-font clock">
            DAY {day} · {formatClock(clock)}
          </div>
          <div className="hud-buttons">
            <button className={`icon-btn ${panel === 'tasks' ? 'on' : ''}`} onClick={() => setPanel('tasks')} aria-label="Tasks">
              📋
            </button>
            <button className={`icon-btn ${panel === 'notebook' ? 'on' : ''}`} onClick={() => setPanel('notebook')} aria-label="Notebook">
              📖
            </button>
            <button className={`icon-btn ${panel === 'settings' ? 'on' : ''}`} onClick={() => setPanel('settings')} aria-label="Settings">
              ⚙️
            </button>
          </div>
        </div>
      </div>

      {nearNpc && !dialogueOpen && panel === 'none' && (
        <button className="talk-btn" onClick={() => bus.emit('talk-request')}>
          💬 Talk to {NPCS[nearNpc].name}
          <span className="key-hint">Space</span>
        </button>
      )}
    </>
  );
}
