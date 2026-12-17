import { useEffect } from 'react';
 
import { useGame, formatClock, srsToday } from '../store/gameStore';
import { levelFromXp } from '../systems/progression';
import { unreadCount } from '../systems/slack';
import { inboxMissions } from '../systems/missions';
import { NPCS } from '../content';
import { bus } from '../bus';
import { PlayerPortrait } from './Portrait';
import { PixelIcon } from './Icons';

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
  const slackUnread = useGame((s) => unreadCount(s.slack, s.day));
  const today = useGame(srsToday);
  const tickSrs = useGame((s) => s.tickSrs);
  useEffect(() => tickSrs(), [tickSrs]);
  const due = vocab.filter((v) => (srs[v]?.due ?? today) <= today).length;

  const stage = useGame((s) => s.stage);
  const profile = useGame((s) => s.profile);
  const lv = levelFromXp(xp, stage);
  const pct = Math.min(100, Math.round((lv.xpInLevel / lv.xpNeeded) * 100));

  return (
    <>
      <div className="hud">
        <div className="player-card">
          <PlayerPortrait profile={profile} size={44} />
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
            <button disabled={dialogueOpen} className={`icon-btn ${panel === 'tasks' ? 'on' : ''}`} onClick={() => setPanel('tasks')} aria-label="Tasks">
              <PixelIcon name="tasks" />
            </button>
            <button
              disabled={dialogueOpen}
              className={`icon-btn ${panel === 'inbox' ? 'on' : ''}`}
              onClick={() => {
                // chỉ có tin tám chuyện mới: mở thẳng tab Slack
                if (panel !== 'inbox') useGame.getState().setLaptopTab(unread === 0 && slackUnread > 0 ? 'slack' : 'work');
                setPanel('inbox');
              }}
              aria-label="Laptop"
            >
              <PixelIcon name="laptop" />
              {unread > 0 ? <span className="badge">{unread}</span> : slackUnread > 0 && <span className="badge pink">{slackUnread}</span>}
            </button>
            <button disabled={dialogueOpen} className={`icon-btn ${panel === 'notebook' ? 'on' : ''}`} onClick={() => setPanel('notebook')} aria-label="Notebook">
              <PixelIcon name="book" />{due > 0 && <span className="badge blue">{Math.min(due, 10)}</span>}
            </button>
            <button disabled={dialogueOpen} className={`icon-btn ${panel === 'settings' ? 'on' : ''}`} onClick={() => setPanel('settings')} aria-label="Settings">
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
