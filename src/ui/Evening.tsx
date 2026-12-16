// Lớp học buổi tối: thẻ mời đi học ở màn tổng kết ngày, và màn hình lớp học (dùng chung hộp thoại với task).
import { useEffect } from 'react';
import { NPCS, EVENING_TRACKS } from '../content';
import { useGame, type Track } from '../store/gameStore';
import { CERTS, TRACK_INFO, certsOf, doneIn, tonight, wentTonight } from '../systems/evening';
import Dialogue from './Dialogue';
import Portrait from './Portrait';

export function EveningCard() {
  const ev = useGame((s) => s.evening);
  const day = useGame((s) => s.day);
  const startEvening = useGame((s) => s.startEvening);
  const t = tonight(ev, day);
  const went = wentTonight(ev, day);
  if (!t && !went) {
    return (
      <div className="evening-card done">
        🎓 Bạn đã tốt nghiệp cả hai lớp buổi tối! <Progress />
      </div>
    );
  }
  if (went || !t) {
    return (
      <div className="evening-card done">
        🌙 Tối nay đã đi học rồi. Về nhà nghỉ ngơi thôi! <Progress />
      </div>
    );
  }
  const info = TRACK_INFO[t.track];
  const teacher = NPCS[info.teacher];
  return (
    <div className="evening-card">
      <div className="ev-top">
        {teacher && <Portrait look={teacher.look} tint={teacher.palette.accent} size={44} />}
        <div>
          <div className="ev-kicker">
            🌙 Sau giờ làm · {info.icon} {info.name} · {info.name_vi}
          </div>
          <div className="ev-title">
            Bài {t.lesson.n}: {t.lesson.title}
          </div>
          <div className="ev-sub">{t.lesson.title_vi}</div>
        </div>
      </div>
      <div className="row-btns">
        <button className="btn" onClick={() => startEvening(t.lesson.id)}>
          🌙 Đi học tối
        </button>
      </div>
      <Progress />
    </div>
  );
}

function Progress() {
  const ev = useGame((s) => s.evening);
  return (
    <div className="ev-progress">
      {(['elite', 'mc'] as Track[]).map((tr) => {
        const certs = certsOf(ev, tr);
        const total = EVENING_TRACKS[tr].length;
        return (
          <div key={tr}>
            {TRACK_INFO[tr].icon} {TRACK_INFO[tr].name_vi}: {doneIn(ev, tr)}/{total} bài · {ev.points[tr]} điểm
            {certs.length > 0 && <span className="cert">🎓 {certs[certs.length - 1].name}</span>}
            {certs.length < CERTS[tr].length && (
              <span className="cert-next">
                {' '}
                (chứng chỉ tiếp theo ở bài {CERTS[tr][certs.length].at})
              </span>
            )}
          </div>
        );
      })}
    </div>
  );
}

/** Màn lớp học: nền buổi tối + hộp thoại bài học; học xong (hoặc đóng) thì quay lại màn tổng kết ngày */
export function EveningScreen() {
  const active = useGame((s) => s.activeMission);
  const setScreen = useGame((s) => s.setScreen);
  const track = (Object.keys(EVENING_TRACKS) as Track[]).find((tr) => EVENING_TRACKS[tr].some((m) => m.id === active)) ?? 'elite';
  useEffect(() => {
    if (!active) setScreen('endOfDay');
  }, [active, setScreen]);
  const info = TRACK_INFO[track];
  return (
    <div className={`evening-screen ev-${track}`}>
      <div className="ev-sign">
        {info.icon} <b>{info.name}</b>
        <span>{info.place}</span>
      </div>
      <div className="dialog-wrap">
        <Dialogue />
      </div>
    </div>
  );
}
