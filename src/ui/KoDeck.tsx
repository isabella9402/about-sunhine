import { useMemo, useState } from 'react';
import DECK from '../content/ko-deck.json';
import { EVENING_TRACKS } from '../content';
import { useGame } from '../store/gameStore';
import { speakKo } from '../speech/tts';

type Card = (typeof DECK)[number];

const shuffle = <T,>(a: T[]) => {
  const b = [...a];
  for (let i = b.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [b[i], b[j]] = [b[j], b[i]];
  }
  return b;
};

/** Thẻ câu MC tiếng Hàn: nhìn nghĩa → nhớ câu Hàn → lật thẻ nghe giọng mẫu. Mở thẻ theo bài MC đã học. */
export default function KoDeck() {
  const done = useGame((s) => s.evening.done);
  const unlocked = useMemo(() => {
    const ns = new Set(EVENING_TRACKS.mc.filter((m) => done.includes(m.id)).map((m) => m.n));
    return DECK.filter((c) => ns.has(c.lesson));
  }, [done]);
  const [queue, setQueue] = useState<Card[]>(() => shuffle(unlocked));
  const [flip, setFlip] = useState(false);
  const [known, setKnown] = useState(0);

  if (!unlocked.length) return <p className="vi hint-small">🔒 Học xong bài MC đầu tiên để mở thẻ câu tiếng Hàn.</p>;
  const card = queue[0];
  const restart = () => {
    setQueue(shuffle(unlocked));
    setKnown(0);
    setFlip(false);
  };
  if (!card)
    return (
      <div className="ko-deck">
        <p>🎉 Thuộc hết {known} thẻ rồi!</p>
        <button className="btn" onClick={restart}>
          ↺ Ôn lại từ đầu
        </button>
      </div>
    );
  const show = () => {
    setFlip(true);
    speakKo(card.ko);
  };
  const next = (ok: boolean) => {
    setFlip(false);
    if (ok) setKnown((k) => k + 1);
    // chưa nhớ: đưa xuống cuối hàng để gặp lại
    setQueue(([c, ...rest]) => (ok ? rest : [...rest, c]));
  };
  return (
    <div className="ko-deck">
      <p className="vi hint-small">
        Thẻ đã mở: {unlocked.length}/{DECK.length} · còn {queue.length} thẻ · đã thuộc {known}
      </p>
      <div className="ko-card">
        <div className="ko-vi">{card.vi}</div>
        <div className="ko-en">{card.en}</div>
        {flip ? (
          <>
            <div className="ko-ko">{card.ko}</div>
            <div className="ko-rr">{card.rr}</div>
          </>
        ) : (
          <p className="vi hint-small">Thử tự nói câu tiếng Hàn trước, rồi lật thẻ.</p>
        )}
      </div>
      {flip ? (
        <div className="row-btns">
          <button className="btn" onClick={() => speakKo(card.ko)}>
            🔊 Nghe lại
          </button>
          <button className="btn" onClick={() => next(false)}>
            🔁 Chưa nhớ
          </button>
          <button className="btn primary" onClick={() => next(true)}>
            😊 Nhớ rồi
          </button>
        </div>
      ) : (
        <button className="btn primary wide" onClick={show}>
          🃏 Lật thẻ
        </button>
      )}
    </div>
  );
}
