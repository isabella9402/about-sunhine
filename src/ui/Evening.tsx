// Lớp học buổi tối: thẻ mời đi học ở màn tổng kết ngày, và màn hình lớp học (dùng chung hộp thoại với task).
import { useEffect, useRef, useState } from 'react';
import { NPCS, EVENING, EVENING_TRACKS } from '../content';
import { useGame, type Track } from '../store/gameStore';
import { CERTS, TRACK_INFO, certsOf, doneIn, tonight, wentTonight } from '../systems/evening';
import Dialogue from './Dialogue';
import Portrait from './Portrait';
import KoDeck from './KoDeck';

export function EveningCard() {
  const ev = useGame((s) => s.evening);
  const day = useGame((s) => s.day);
  const startEvening = useGame((s) => s.startEvening);
  const t = tonight(ev, day);
  const went = wentTonight(ev, day);
  const ref = useRef<HTMLDivElement>(null);
  const [pick, setPick] = useState(false);
  const picker = (
    <>
      <button className="link-btn ev-pick" onClick={() => setPick(!pick)}>
        {pick ? '▲ Thu gọn' : '📚 Tự chọn lớp / bài khác'}
      </button>
      {pick && <ClassPicker />}
    </>
  );
  // vừa học xong về: cuộn tới thẻ để thấy kết quả
  useEffect(() => {
    if (ev.night === day) ref.current?.scrollIntoView({ block: 'center' });
  }, [ev.night, day]);
  const last = ev.night === day ? EVENING[ev.done[ev.done.length - 1]] : undefined;
  const lastCert = last && CERTS[last.track ?? 'elite'].find((c) => c.at === doneIn(ev, last.track ?? 'elite'));
  const banner = last && (
    <div className="ev-result">
      ✅ Xong Bài {last.n}: {last.title}
      {lastCert && <div className="ev-cert">🎓 Chứng chỉ mới: <b>{lastCert.name}</b> ({lastCert.name_vi})</div>}
    </div>
  );
  if (!t) {
    return (
      <div className="evening-card done" ref={ref}>
        {banner}
        🎓 Bạn đã tốt nghiệp cả hai lớp buổi tối! <Progress />
        {picker}
      </div>
    );
  }
  if (went) {
    return (
      <div className="evening-card done" ref={ref}>
        {banner}
        🌙 Tối nay đã đi học rồi. Về nhà nghỉ ngơi thôi! <Progress />
        {picker}
      </div>
    );
  }
  const info = TRACK_INFO[t.track];
  const teacher = NPCS[info.teacher];
  return (
    <div className="evening-card" ref={ref}>
      {banner}
      {ev.done.length === 0 && <div className="ev-intro">Học thêm sau giờ làm · điểm riêng, không ảnh hưởng thăng chức · mỗi tối 1 bài</div>}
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
      {picker}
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
  const from = useGame((s) => s.eveningFrom);
  const track = (Object.keys(EVENING_TRACKS) as Track[]).find((tr) => EVENING_TRACKS[tr].some((m) => m.id === active)) ?? 'elite';
  useEffect(() => {
    if (!active) setScreen(from === 'play' ? 'play' : 'endOfDay');
  }, [active, setScreen, from]);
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

/** Sổ tay › Lớp tối: tự chọn lớp và bài để học bất cứ lúc nào (không giới hạn mỗi tối một bài).
 *  Bài đã học có thể học lại để ôn (không cộng điểm lần nữa). */
export function ClassPicker() {
  const ev = useGame((s) => s.evening);
  const startEvening = useGame((s) => s.startEvening);
  const [track, setTrack] = useState<Track>(() => (doneIn(ev, 'elite') <= doneIn(ev, 'mc') ? 'elite' : 'mc'));
  const info = TRACK_INFO[track];
  const teacher = NPCS[info.teacher];
  const next = EVENING_TRACKS[track].find((m) => !ev.done.includes(m.id));
  const [deck, setDeck] = useState(false);
  return (
    <div className="class-picker">
      <p className="vi hint-small">Học thêm bất cứ lúc nào bạn muốn · điểm và chứng chỉ riêng, không ảnh hưởng thăng chức.</p>
      <div className="cp-tracks">
        {(['elite', 'mc'] as Track[]).map((tr) => (
          <button key={tr} className={tr === track ? 'on' : ''} onClick={() => setTrack(tr)}>
            {TRACK_INFO[tr].icon} {TRACK_INFO[tr].name}
            <small>
              {TRACK_INFO[tr].name_vi} · {doneIn(ev, tr)}/{EVENING_TRACKS[tr].length}
            </small>
          </button>
        ))}
      </div>
      <div className="cp-teacher">
        {teacher && <Portrait look={teacher.look} tint={teacher.palette.accent} size={36} />}
        <span>
          {teacher?.name} · {ev.points[track]} điểm
          {certsOf(ev, track).length > 0 && <b> · 🎓 {certsOf(ev, track).slice(-1)[0].name}</b>}
        </span>
      </div>
      {track === 'mc' && (
        <button className={`btn wide ${deck ? 'primary' : ''}`} onClick={() => setDeck((d) => !d)}>
          {deck ? '‹ Danh sách bài' : '🃏 Thẻ câu MC tiếng Hàn'}
        </button>
      )}
      {track === 'mc' && deck ? <KoDeck /> : (
      <ul className="cp-list">
        {EVENING_TRACKS[track].map((m) => {
          const done = ev.done.includes(m.id);
          return (
            <li key={m.id} className={done ? 'done' : m === next ? 'next' : ''}>
              <span className="cp-n">{done ? '✅' : m.n}</span>
              <span className="cp-t">
                {m.title}
                <small>{m.title_vi}</small>
              </span>
              <button className={`btn ${m === next ? 'primary' : ''}`} onClick={() => startEvening(m.id)}>
                {done ? '↺ Ôn lại' : '▶ Học'}
              </button>
            </li>
          );
        })}
      </ul>
      )}
    </div>
  );
}
