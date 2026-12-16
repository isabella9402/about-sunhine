import { NPCS } from '../content';
import { useGame } from '../store/gameStore';
import { channelOf, inboxMissions } from '../systems/missions';
import { unreadCount } from '../systems/slack';
import SlackView from './SlackView';

/** Laptop: tin nhắn Slack và email đang chờ trả lời */
export default function Inbox() {
  const day = useGame((s) => s.day);
  const completed = useGame((s) => s.completed);
  const guide = useGame((s) => s.settings.guide);
  const setPanel = useGame((s) => s.setPanel);
  const openNpc = useGame((s) => s.openNpc);
  const items = inboxMissions({ day, completed });
  const tab = useGame((s) => s.laptopTab);
  const setTab = useGame((s) => s.setLaptopTab);
  const slackUnread = useGame((s) => unreadCount(s.slack, s.day));

  return (
    <div className="panel">
      <div className="panel-head">
        <h3>💻 Laptop</h3>
        <button className="close" onClick={() => setPanel('inbox')}>
          ✕
        </button>
      </div>
      <div className="laptop-tabs" role="tablist">
        <button role="tab" aria-selected={tab === 'work'} className={tab === 'work' ? 'on' : ''} onClick={() => setTab('work')}>
          📥 Công việc{items.length > 0 && <span className="badge">{items.length}</span>}
        </button>
        <button role="tab" aria-selected={tab === 'slack'} className={tab === 'slack' ? 'on' : ''} onClick={() => setTab('slack')}>
          💬 Slack tám chuyện{slackUnread > 0 && <span className="badge pink">{slackUnread}</span>}
        </button>
      </div>
      {tab === 'slack' ? (
        <SlackView />
      ) : (
      <>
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
      </>
      )}
    </div>
  );
}
