import { useEffect, useMemo, useRef, useState } from 'react';
import { NPCS, STAGES } from '../content';
import { EXTRAS } from '../content/extras';
import { useGame } from '../store/gameStore';
import Portrait, { PlayerPortrait } from './Portrait';

const COLORS = ['#ff5fd2', '#ffd25f', '#7ff5e6', '#6b9bff', '#4dff88', '#ff8a5c'];

/** Màn thăng chức: danh thiếp mới, đồ mới trên bàn, cả công ty chúc mừng trên Slack */
/** Ngoài đời thăng chức mất vài tháng tới vài năm: mỗi lần lên chức là một cú "tua nhanh" thời gian */
const TIME_SKIP: Record<number, string> = {
  2: '3 tháng sau, hết thực tập…',
  3: '6 tháng sau…',
  4: '1 năm sau…',
  5: '1 năm rưỡi sau…',
  6: '1 năm sau…',
  7: '1 năm sau…',
  8: '1 năm rưỡi sau…',
  9: '1 năm rưỡi sau…',
  10: '2 năm sau…',
};

export default function Ceremony() {
  const stage = useGame((s) => s.ceremony);
  const profile = useGame((s) => s.profile);
  const close = useGame((s) => s.closeCeremony);
  const guide = useGame((s) => s.settings.guide);
  const [shown, setShown] = useState(0);
  const lastRef = useRef<HTMLDivElement>(null);
  // stage vượt quá stage cuối = màn kết thúc game sau buổi review ngày 50
  const finale = !!stage && stage > STAGES.length;
  const promo = stage && !finale ? EXTRAS.promotion[String(stage)] : undefined;
  const msgs = finale ? EXTRAS.ending.lines : (promo?.slack ?? []);
  const totals = useGame((s) => s.totals);
  const vocabCount = useGame((s) => s.vocab.length);
  // tin chúc mừng hiện dần như đang có người gõ
  useEffect(() => {
    setShown(0);
  }, [stage]);
  useEffect(() => {
    if (shown >= msgs.length) return;
    const t = setTimeout(() => setShown((n) => n + 1), shown === 0 ? 900 : 1100);
    return () => clearTimeout(t);
  }, [shown, msgs.length]);
  // tin mới hiện ra thì cuộn tới (nút chính vẫn dính đáy)
  useEffect(() => {
    if (shown > 0) lastRef.current?.scrollIntoView({ block: 'nearest', behavior: 'smooth' });
  }, [shown]);
  // Esc / Enter đóng như các panel khác
  useEffect(() => {
    if (!stage) return;
    const openedAt = Date.now();
    const onKey = (e: KeyboardEvent) => {
      // bấm Enter liên tục từ màn Review: đợi một chút mới cho đóng, kẻo lỡ mất màn thăng chức
      if (e.key === 'Escape' || (e.key === 'Enter' && Date.now() - openedAt > 1500)) {
        e.preventDefault();
        e.stopPropagation();
        close();
      }
    };
    window.addEventListener('keydown', onKey, true);
    return () => window.removeEventListener('keydown', onKey, true);
  }, [stage, close]);
  const confetti = useMemo(
    () => Array.from({ length: 36 }, (_, i) => ({ left: Math.random() * 100, delay: Math.random() * 1.5, dur: 2.4 + Math.random() * 2, color: COLORS[i % COLORS.length] })),
    [stage],
  );
  if (!stage) return null;
  const def = STAGES[Math.min(stage, STAGES.length) - 1];
  return (
    <div className="overlay" onClick={(e) => e.target === e.currentTarget && close()}>
      <div className="modal ceremony">
        {confetti.map((c, i) => (
          <i key={i} className="confetti" style={{ left: `${c.left}%`, background: c.color, animationDelay: `${c.delay}s`, animationDuration: `${c.dur}s` }} />
        ))}
        {!finale && TIME_SKIP[stage] && <div className="time-skip">⏩ {TIME_SKIP[stage]}</div>}
        <div className="px-font big">{finale ? 'THE END?' : 'PROMOTED!'}</div>
        <div className="biz-card">
          <div className="co">SUNSHINE SOFTWARE</div>
          <div>
            <div className="nm">{profile?.name ?? 'You'}</div>
            <div className="tt">{def.title}</div>
          </div>
          {promo && <div className="tag">{promo.card}</div>}
        </div>
        {finale ? (
          <p className="vi">
            Bạn đã đi hết 50 ngày ở Sunshine: từ thực tập sinh hỏi "cà phê ở đâu ạ?" tới <b>{def.title}</b>. {totals.answers} câu trả lời, {vocabCount} từ vựng đã học.
            Văn phòng vẫn mở cửa: cứ dạo quanh, luyện thêm từ vựng hoặc chơi lại ngày cuối.
          </p>
        ) : (
          <p className="vi">
            Chúc mừng! Bạn đã lên <b>{def.title}</b> ({def.title_vi}).
          </p>
        )}
        {promo && (
          <div className="perk">
            🎁 {promo.perk.en}
            {guide !== 'off' && <small>{promo.perk.vi}</small>}
          </div>
        )}
        {msgs.length > 0 && (
          <div className="sl-cg" aria-live="polite">
            <small className="px-font" style={{ fontSize: 8, color: 'var(--muted)' }}>
              {finale ? '# farewell' : '# announcements'}
            </small>
            {msgs.slice(0, shown).map((m, i) => (
              <div className="row" key={i} ref={i === shown - 1 ? lastRef : undefined}>
                {NPCS[m.from] ? <Portrait look={NPCS[m.from].look} size={30} /> : <PlayerPortrait profile={profile} size={30} />}
                <div>
                  <b>{NPCS[m.from]?.name ?? m.from}</b>
                  <p>{m.en}</p>
                  {guide !== 'off' && <small>{m.vi}</small>}
                </div>
              </div>
            ))}
            {shown < msgs.length && <small style={{ color: 'var(--muted)' }}>{NPCS[msgs[shown].from]?.name ?? 'Someone'} is typing…</small>}
          </div>
        )}
        <div className="modal-foot">
          <button className="btn primary wide" onClick={close}>
            {finale ? 'Cảm ơn Sunshine 💛' : 'Nhận chức mới 🎉'}
          </button>
        </div>
      </div>
    </div>
  );
}
