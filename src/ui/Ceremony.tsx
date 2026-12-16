import { useEffect, useMemo, useState } from 'react';
import { NPCS, STAGES } from '../content';
import { EXTRAS } from '../content/extras';
import { useGame } from '../store/gameStore';
import Portrait, { PlayerPortrait } from './Portrait';

const COLORS = ['#ff5fd2', '#ffd25f', '#7ff5e6', '#6b9bff', '#4dff88', '#ff8a5c'];

/** Màn thăng chức: danh thiếp mới, đồ mới trên bàn, cả công ty chúc mừng trên Slack */
export default function Ceremony() {
  const stage = useGame((s) => s.ceremony);
  const profile = useGame((s) => s.profile);
  const close = useGame((s) => s.closeCeremony);
  const guide = useGame((s) => s.settings.guide);
  const [shown, setShown] = useState(0);
  const promo = stage ? EXTRAS.promotion[String(stage)] : undefined;
  const msgs = promo?.slack ?? [];
  // tin chúc mừng hiện dần như đang có người gõ
  useEffect(() => {
    setShown(0);
  }, [stage]);
  useEffect(() => {
    if (shown >= msgs.length) return;
    const t = setTimeout(() => setShown((n) => n + 1), shown === 0 ? 900 : 1100);
    return () => clearTimeout(t);
  }, [shown, msgs.length]);
  const confetti = useMemo(
    () => Array.from({ length: 36 }, (_, i) => ({ left: Math.random() * 100, delay: Math.random() * 1.5, dur: 2.4 + Math.random() * 2, color: COLORS[i % COLORS.length] })),
    [stage],
  );
  if (!stage) return null;
  const def = STAGES[stage - 1];
  return (
    <div className="overlay" onClick={(e) => e.target === e.currentTarget && close()}>
      <div className="modal ceremony">
        {confetti.map((c, i) => (
          <i key={i} className="confetti" style={{ left: `${c.left}%`, background: c.color, animationDelay: `${c.delay}s`, animationDuration: `${c.dur}s` }} />
        ))}
        <div className="px-font big">PROMOTED!</div>
        <div className="biz-card">
          <div className="co">SUNSHINE SOFTWARE</div>
          <div>
            <div className="nm">{profile?.name ?? 'You'}</div>
            <div className="tt">{def.title}</div>
          </div>
          {promo && <div className="tag">{promo.card}</div>}
        </div>
        <p className="vi">
          Chúc mừng! Bạn đã lên <b>{def.title}</b> ({def.title_vi}).
        </p>
        {promo && (
          <div className="perk">
            🎁 {promo.perk.en}
            {guide !== 'off' && <small>{promo.perk.vi}</small>}
          </div>
        )}
        {msgs.length > 0 && (
          <div className="sl-cg" aria-live="polite">
            <small className="px-font" style={{ fontSize: 8, color: 'var(--muted)' }}>
              # announcements
            </small>
            {msgs.slice(0, shown).map((m, i) => (
              <div className="row" key={i}>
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
        <button className="btn primary wide" onClick={close}>
          Nhận chức mới 🎉
        </button>
      </div>
    </div>
  );
}
