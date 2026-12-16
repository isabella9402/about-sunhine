import { useEffect, useRef } from 'react';
import { useGame } from '../store/gameStore';
import { NPCS, missionById } from '../content';
import { channelOf } from '../systems/missions';
import { eligibleEvents, pickEvent, shouldFire } from '../systems/events';

const HIDE_MS = 25_000;

/** Bật sự kiện bất ngờ ngẫu nhiên khi người chơi đang rảnh, hiện thông báo để mở */
export default function EventTicker() {
  const incoming = useGame((s) => s.incoming);
  const busy = useGame((s) => s.screen !== 'play' || !!s.activeMission || !!s.idleNpc || s.panel !== 'none');
  const last = useRef(Date.now());

  useEffect(() => {
    const t = setInterval(() => {
      const s = useGame.getState();
      // ngày đầu để người chơi làm quen, chưa có sự kiện
      if (document.hidden || s.day < 2 || s.screen !== 'play' || s.activeMission || s.idleNpc || s.panel !== 'none' || s.incoming) return;
      if (!shouldFire({ day: s.day, eventDay: s.eventDay, eventsToday: s.eventsToday, sinceLast: Date.now() - last.current, roll: Math.random() })) return;
      const e = pickEvent(eligibleEvents(s.stage, s.completed), Math.random());
      if (!e) return;
      last.current = Date.now();
      s.offerEvent(e.id);
    }, 12_000);
    return () => clearInterval(t);
  }, []);

  // tự ẩn nếu người chơi không mở
  useEffect(() => {
    if (!incoming) return;
    const t = setTimeout(() => useGame.getState().dismissEvent(), HIDE_MS);
    return () => clearTimeout(t);
  }, [incoming]);

  const m = incoming ? missionById(incoming) : undefined;
  if (!m || busy) return null;
  const npc = NPCS[m.npc];
  const ch = channelOf(m);
  const icon = ch === 'slack' ? '💬' : ch === 'email' ? '📧' : '🚶';
  const first = m.nodes.find((n) => n.id === m.start)?.npcLine ?? '';
  return (
    <div className="event-pop" role="alert">
      <div className="event-head">
        <span className="event-tag">🚨 BẤT NGỜ</span>
        <span>
          {icon} {npc?.name ?? m.npc}
        </span>
      </div>
      <p className="event-line">{first.length > 90 ? `${first.slice(0, 88)}…` : first}</p>
      <div className="event-actions">
        <button className="btn primary" onClick={() => useGame.getState().acceptEvent()}>
          Xử lý ngay
        </button>
        <button className="btn" onClick={() => useGame.getState().dismissEvent()}>
          Để sau
        </button>
      </div>
    </div>
  );
}

