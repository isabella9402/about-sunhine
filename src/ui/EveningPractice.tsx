import { useMemo, useState } from 'react';
import { PLAYER_VOICE, clipUrl, clipUrlKo, speakKo } from '../speech/tts';
import Speaking, { type Line } from './Speaking';

export interface KoChunk {
  ko: string;
  rr: string;
  vi: string;
  note_vi?: string;
}

const shuffle = <T,>(a: T[]) => {
  const b = [...a];
  for (let i = b.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [b[i], b[j]] = [b[j], b[i]];
  }
  return b;
};

/** Lớp tối: sau mỗi câu trả lời, luyện nói câu mẫu (Anh, và Hàn ở lớp MC) + đố cụm tiếng Hàn */
export default function EveningPractice({ en, vi, ko, koVi, chunks }: { en: string; vi?: string; ko?: string; koVi?: string; chunks?: KoChunk[] }) {
  const [open, setOpen] = useState<'en' | 'ko' | 'quiz' | null>(null);
  const enLine = useMemo<Line | null>(() => {
    const url = clipUrl(PLAYER_VOICE, en);
    return url ? { en, vi, url } : null;
  }, [en, vi]);
  const koLine = useMemo<Line | null>(() => {
    const url = ko ? clipUrlKo(ko) : null;
    return ko && url ? { en: ko, vi: koVi, url } : null;
  }, [ko, koVi]);
  const canQuiz = (chunks?.length ?? 0) >= 2;
  if (!enLine && !koLine && !canQuiz) return null;
  const tab = (k: 'en' | 'ko' | 'quiz', label: string) => (
    <button className={open === k ? 'on' : ''} onClick={() => setOpen(open === k ? null : k)}>
      {label}
    </button>
  );
  return (
    <div className="ev-practice">
      <div className="tabs ev-practice-tabs">
        {enLine && tab('en', '🎙️ Nói câu mẫu')}
        {koLine && tab('ko', '🇰🇷 Nói theo tiếng Hàn')}
        {canQuiz && tab('quiz', '🧩 Đố cụm Hàn')}
      </div>
      {open === 'en' && enLine && <Speaking key={`en:${en}`} fixed={enLine} />}
      {open === 'ko' && koLine && <Speaking key={`ko:${ko}`} fixed={koLine} lang="ko" />}
      {open === 'quiz' && chunks && <ChunkQuiz key={ko} chunks={chunks} />}
    </div>
  );
}

/** Đố: nhìn nghĩa tiếng Việt, chọn đúng cụm tiếng Hàn trong câu vừa học */
export function ChunkQuiz({ chunks }: { chunks: KoChunk[] }) {
  const [order] = useState(() => shuffle(chunks.map((_, i) => i)));
  const [pos, setPos] = useState(0);
  const [picked, setPicked] = useState<number | null>(null);
  const target = order[pos % order.length];
  const options = useMemo(() => shuffle(shuffle(chunks.map((_, i) => i).filter((i) => i !== target)).slice(0, 3).concat(target)), [chunks, target]);
  const c = chunks[target];
  return (
    <div className="chunk-quiz">
      <p className="cq-q">
        Cụm nào nghĩa là: <b>“{c.vi}”</b>
      </p>
      {options.map((i) => (
        <button
          key={i}
          lang="ko"
          className={`opt ${picked !== null && i === target ? 'right' : ''} ${picked === i && i !== target ? 'wrong' : ''}`}
          onClick={() => {
            if (picked !== null) return;
            setPicked(i);
            speakKo(c.ko);
          }}
        >
          {chunks[i].ko}
        </button>
      ))}
      {picked !== null && (
        <>
          <p className="cq-a">
            {picked === target ? '✅' : '❌'} <b lang="ko">{c.ko}</b> <i>{c.rr}</i>
            {c.note_vi && <small className="cq-note">💡 {c.note_vi}</small>}
          </p>
          <button
            className="link-btn"
            onClick={() => {
              setPicked(null);
              setPos((p) => p + 1);
            }}
          >
            Cụm khác ›
          </button>
        </>
      )}
    </div>
  );
}
