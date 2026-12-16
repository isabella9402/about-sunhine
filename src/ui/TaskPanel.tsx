import { useGame } from '../store/gameStore';
import { channelOf, dayDef, isDayComplete, isMainLike, missionMaxXp, missionsOfDay, nextHint, progressOf } from '../systems/missions';
import { NPCS } from '../content';

/** Danh sách task trong ngày. `compact` = thẻ nhỏ luôn hiện trên bản đồ */
export default function TaskPanel({ compact = false }: { compact?: boolean }) {
  const day = useGame((s) => s.day);
  const completed = useGame((s) => s.completed);
  const xp = useGame((s) => s.xp);
  const stage = useGame((s) => s.stage);
  const guide = useGame((s) => s.settings.guide);
  const setPanel = useGame((s) => s.setPanel);
  const endDay = useGame((s) => s.endDay);

  const missions = missionsOfDay(day);
  const main = missions.filter(isMainLike);
  const doneMain = main.filter((m) => completed.includes(m.id)).length;
  const p = progressOf({ day, completed, xp, stage });
  const hint = nextHint(p);
  const showVi = guide !== 'off';
  const finished = isDayComplete(p);

  if (compact) {
    const current = main.find((m) => !completed.includes(m.id));
    return (
      <button className="task-card" onClick={() => setPanel('tasks')}>
        <div className="tc-head">
          <small className="px-font">TODAY&apos;S TASK</small>
          <span className="tc-dots" aria-label={`${doneMain}/${main.length}`}>
            {main.map((m) => (
              <i key={m.id} className={completed.includes(m.id) ? 'on' : ''} />
            ))}
          </span>
          <small className="tc-count">
            {doneMain}/{main.length}
          </small>
        </div>
        {current ? (
          <>
            <span>{current.title}</span>
            {showVi && hint && <em className="vi">💡 {hint}</em>}
          </>
        ) : (
          <span>All tasks done! Time to clock out 🎉</span>
        )}
      </button>
    );
  }

  return (
    <div className="panel">
      <div className="panel-head">
        <h3>
          📋 Day {day}: {dayDef(day).title}
        </h3>
        <button className="close" onClick={() => setPanel('tasks')}>
          ✕
        </button>
      </div>
      {showVi && <p className="vi">{dayDef(day).title_vi}. Hoàn thành các task chính (Main) để kết thúc ngày.</p>}
      <ul className="task-list">
        {missions.map((m) => {
          const done = completed.includes(m.id);
          const locked = !done && (m.requires ?? []).some((r) => !completed.includes(r));
          return (
            <li key={m.id} className={done ? 'done' : locked ? 'locked' : ''}>
              <span className="check">{done ? '✅' : locked ? '🔒' : '⬜'}</span>
              <div>
                <b>{m.title}</b>{' '}
                <span className={`tag ${m.kind === 'side' ? 'side' : 'main'}`}>
                  {m.kind === 'review' ? 'Review' : m.kind === 'main' ? 'Main' : 'Side'}
                </span>
                <div className="sub">
                  {channelOf(m) === 'talk' ? '👤' : channelOf(m) === 'slack' ? '💬' : '📧'} {NPCS[m.npc].name} · tới +{missionMaxXp(m)} XP
                  {showVi ? ` · ${m.title_vi}` : ''}
                </div>
              </div>
            </li>
          );
        })}
      </ul>
      {finished && (
        <button className="btn primary wide" onClick={endDay}>
          🏠 Clock out (kết thúc ngày)
        </button>
      )}
    </div>
  );
}
