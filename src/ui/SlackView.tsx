// Tab "Slack tám chuyện" trong Laptop: danh sách thread hôm nay và khung chat của từng thread.
import { useEffect, useRef, useState } from 'react';
import { NPCS } from '../content';
import { useGame } from '../store/gameStore';
import { guideLevelFor } from '../systems/progression';
import { SLACK_BY_ID, channelLabel, rollDay, type SlackMsg } from '../systems/slack';
import Portrait, { PlayerPortrait } from './Portrait';

const NAMES = Object.fromEntries(Object.entries(NPCS).map(([id, n]) => [id, n.name]));
const TYPING_MS = 1100;

function Avatar({ from }: { from: string }) {
  const profile = useGame((s) => s.profile);
  if (from === 'you') return <PlayerPortrait profile={profile} size={30} />;
  if (from === 'slackbot' || !NPCS[from]) return <span className="sl-bot">🤖</span>;
  return <Portrait look={NPCS[from].look} size={30} />;
}

function Msg({ m, showVi, you }: { m: SlackMsg; showVi: 'always' | 'tap' | 'never'; you?: string }) {
  const [open, setOpen] = useState(false);
  const name = m.from === 'you' ? (you ?? 'You') : m.from === 'slackbot' ? 'Slackbot' : (NAMES[m.from] ?? m.from);
  const vi = showVi === 'always' || (showVi === 'tap' && open);
  return (
    <div className={`sl-msg ${m.from === 'you' ? 'me' : ''}`} onClick={() => showVi === 'tap' && setOpen((o) => !o)}>
      <Avatar from={m.from} />
      <div className="sl-body">
        <b>{name}</b>
        <p>{m.en}</p>
        {vi && <p className="sl-vi">{m.vi}</p>}
        {m.reactions && m.reactions.length > 0 && (
          <div className="sl-reacts">
            {m.reactions.map(([e, n]) => (
              <span key={e}>
                {e} {n}
              </span>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}

function Thread({ id, back }: { id: string; back: () => void }) {
  const t = SLACK_BY_ID[id];
  const chosen = useGame((s) => s.slack?.replies[id]);
  const reply = useGame((s) => s.replySlack);
  const read = useGame((s) => s.readSlack);
  const stage = useGame((s) => s.stage);
  const guide = useGame((s) => s.settings.guide);
  const you = useGame((s) => s.profile?.name);
  const level = guideLevelFor(stage, guide);
  const showVi = level === 'always' ? 'always' : level === 'on-demand' ? 'tap' : 'never';
  // tin hiện dần như đang có người gõ
  const [shown, setShown] = useState(chosen === undefined ? 1 : t.messages.length);
  const [after, setAfter] = useState(chosen === undefined ? 0 : t.replies[chosen].then.length);
  const end = useRef<HTMLDivElement>(null);

  useEffect(() => {
    read(id);
  }, [id, read]);
  useEffect(() => {
    if (shown >= t.messages.length) return;
    const h = window.setTimeout(() => setShown((n) => n + 1), TYPING_MS);
    return () => clearTimeout(h);
  }, [shown, t.messages.length]);
  useEffect(() => {
    if (chosen === undefined || after >= t.replies[chosen].then.length) return;
    const h = window.setTimeout(() => setAfter((n) => n + 1), TYPING_MS);
    return () => clearTimeout(h);
  }, [chosen, after, t.replies]);
  useEffect(() => {
    end.current?.scrollIntoView({ block: 'nearest', behavior: 'smooth' });
  }, [shown, after, chosen]);

  const typingNext =
    shown < t.messages.length ? t.messages[shown].from : chosen !== undefined && after < t.replies[chosen].then.length ? t.replies[chosen].then[after].from : null;

  return (
    <div className="sl-thread">
      <div className="sl-top">
        <button className="btn small" onClick={back}>
          ← Back
        </button>
        <b>{channelLabel(t, NAMES)}</b>
      </div>
      <div className="sl-log">
        {t.messages.slice(0, shown).map((m, k) => (
          <Msg key={k} m={m} showVi={showVi} />
        ))}
        {chosen !== undefined && (
          <>
            <Msg m={{ from: 'you', en: t.replies[chosen].en, vi: t.replies[chosen].vi }} showVi={showVi} you={you} />
            {t.replies[chosen].then.slice(0, after).map((m, k) => (
              <Msg key={`a${k}`} m={m} showVi={showVi} />
            ))}
          </>
        )}
        {typingNext && (
          <p className="sl-typing">
            {NAMES[typingNext] ?? 'Slackbot'} is typing<span className="dots">…</span>
          </p>
        )}
        <div ref={end} />
      </div>
      {t.slang && shown >= t.messages.length && (
        <div className="sl-slang">
          📌 <b>{t.slang.term}</b> = {t.slang.en}
          {showVi !== 'never' && <span> · {t.slang.vi}</span>}
        </div>
      )}
      {chosen === undefined && shown >= t.messages.length && (
        <div className="sl-replies">
          <small>Trả lời (câu nào cũng được, chọn kiểu bạn thích):</small>
          {t.replies.map((r, k) => (
            <button key={k} className="choice" onClick={() => reply(id, k)}>
              {r.en}
              {showVi === 'always' && <span className="sl-vi">{r.vi}</span>}
            </button>
          ))}
        </div>
      )}
    </div>
  );
}

export default function SlackView() {
  const slack = useGame((s) => rollDay(s.slack, s.day));
  const [open, setOpen] = useState<string | null>(null);
  const guide = useGame((s) => s.settings.guide);
  if (open && SLACK_BY_ID[open]) return <Thread id={open} back={() => setOpen(null)} />;
  const list = [...slack.delivered].reverse().filter((id) => SLACK_BY_ID[id]);
  return (
    <div className="sl-list">
      {guide !== 'off' && <p className="vi">Đồng nghiệp tám chuyện trên Slack trong giờ làm. Tin mới đến dần khi bạn chơi. Không có đáp án sai, cứ trả lời theo kiểu của bạn!</p>}
      {list.length === 0 ? (
        <p>🦗 Slack is quiet... for now. Go do some work, the gossip will come.</p>
      ) : (
        <ul className="inbox-list">
          {list.map((id) => {
            const t = SLACK_BY_ID[id];
            const first = t.messages[0];
            const unread = !slack.read.includes(id) || slack.replies[id] === undefined;
            return (
              <li key={id}>
                <button className="inbox-item" onClick={() => setOpen(id)}>
                  <Avatar from={t.dm ?? first.from} />
                  <span className="meta">
                    <b>{channelLabel(t, NAMES)}</b>
                    <small>
                      {first.from === 'slackbot' ? 'Slackbot' : NAMES[first.from]}: {first.en}
                    </small>
                  </span>
                  {unread && <span className="unread-dot" />}
                </button>
              </li>
            );
          })}
        </ul>
      )}
    </div>
  );
}
