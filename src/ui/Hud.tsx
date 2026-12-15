import { useMemo } from 'react';
import { useGame, formatClock } from '../store/gameStore';
import { levelFromXp } from '../systems/progression';
import { inboxMissions } from '../systems/missions';
import { NPCS } from '../content';
import { bus } from '../bus';
import Portrait from './Portrait';
import { PixelIcon } from './Icons';
import { playerPalette } from '../game/art';

export default function Hud() {
  const xp = useGame((s) => s.xp);
  const day = useGame((s) => s.day);
  const clock = useGame((s) => s.clock);
  const nearNpc = useGame((s) => s.nearNpc);
  const dialogueOpen = useGame((s) => !!s.activeMission || !!s.idleNpc);
  const setPanel = useGame((s) => s.setPanel);
  const panel = useGame((s) => s.panel);
  const completed = useGame((s) => s.completed);
  const vocab = useGame((s) => s.vocab);
  const srs = useGame((s) => s.srs);
  const unread = inboxMissions({ day, completed }).length;
  const due = vocab.filter((v) => (srs[v]?.due ?? day) <= day).length;

  const stage = useGame((s) => s.stage);
  const profile = useGame((s) => s.profile);
  const palette = useMemo(() => playerPalette(profile), [profile]);
  const lv = levelFromXp(xp, stage);
  const pct = Math.min(100, Math.round((lv.xpInLevel / lv.xpNeeded) * 100));

  return (
    <>
      <div className="hud">
        <div className="player-card">
          <Portrait palette={palette} size={44} />
          <div className="pc-info">
            <div className="pc-rank px-font">
              {profile && <span className="pc-name">{profile.name} · </span>}
              {lv.label.toUpperCase()}
            </div>
            <div className="pc-meta">
              <span className="pc-stage">Stage {lv.stage} · </span><b>Day {day}</b> · {formatClock(clock)}
            </div>
            <div className="xpbar" title={`${lv.xpInLevel}/${lv.xpNeeded} XP`}>
              <i style={{ width: `${pct}%` }} />
              <span>
                {lv.xpInLevel}/{lv.xpNeeded} XP
              </span>
            </div>
            {lv.needsReview && <div className="pc-review">⭐ Sẵn sàng Performance Review</div>}
          </div>
        </div>
        <div className="hud-right">
          <div className="hud-buttons">
            <button className="icon-btn" onClick={() => bus.emit('map-overview')} aria-label="Map overview" title="Xem toàn cảnh">
              <PixelIcon name="map" />
            </button>
            <button className={`icon-btn ${panel === 'tasks' ? 'on' : ''}`} onClick={() => setPanel('tasks')} aria-label="Tasks">
              <PixelIcon name="tasks" />
            </button>
            <button className={`icon-btn ${panel === 'inbox' ? 'on' : ''}`} onClick={() => setPanel('inbox')} aria-label="Laptop">
              <PixelIcon name="laptop" />{unread > 0 && <span className="badge">{unread}</span>}
            </button>
            <button className={`icon-btn ${panel === 'notebook' ? 'on' : ''}`} onClick={() => setPanel('notebook')} aria-label="Notebook">
              <PixelIcon name="book" />{due > 0 && <span className="badge blue">{due}</span>}
            </button>
            <button className={`icon-btn ${panel === 'settings' ? 'on' : ''}`} onClick={() => setPanel('settings')} aria-label="Settings">
              <PixelIcon name="gear" />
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
