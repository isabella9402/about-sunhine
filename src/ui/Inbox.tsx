import { NPCS } from '../content';
import { useGame } from '../store/gameStore';
import { channelOf, inboxMissions } from '../systems/missions';

/** Laptop: tin nhắn Slack và email đang chờ trả lời */
export default function Inbox() {
  const day = useGame((s) => s.day);
  const completed = useGame((s) => s.completed);
  const guide = useGame((s) => s.settings.guide);
  const setPanel = useGame((s) => s.setPanel);
  const openNpc = useGame((s) => s.openNpc);
  const items = inboxMissions({ day, completed });

  return (
    <div className="panel">
      <div className="panel-head">
        <h3>💻 Laptop · Inbox ({items.length})</h3>
        <button className="close" onClick={() => setPanel('inbox')}>
          ✕
        </button>
      </div>
      {guide !== 'off' && (
        <p className="vi">Đọc và trả lời tin nhắn Slack, email công việc. Một số tin chỉ đến sau khi bạn làm xong việc khác.</p>
      )}
      {items.length === 0 ? (
        <p>📭 No new messages.</p>
      ) : (
        <ul className="inbox-list">
          {items.map((m) => {
            const slack = channelOf(m) === 'slack';
            return (
              <li key={m.id}>
                <button className="inbox-item" onClick={() => openNpc(m.npc, m.id)}>
                  <span className="ch">{slack ? '💬' : '📧'}</span>
                  <span className="meta">
                    <b>{slack ? `${NPCS[m.npc].name} (Slack)` : m.subject ?? m.title}</b>
                    <small>
                      {slack ? m.title : `From: ${NPCS[m.npc].name}`}
                      {m.kind === 'side' ? ' · Side' : ''}
                    </small>
                  </span>
                  <span className="unread-dot" />
                </button>
              </li>
            );
          })}
        </ul>
      )}
    </div>
  );
}
