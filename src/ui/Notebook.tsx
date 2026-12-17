import { WordDetail } from './WordCard';
import { useMemo, useState } from 'react';
import { VOCAB } from '../content';
import { practiceXpOf, srsToday, useGame } from '../store/gameStore';
import { speak, ttsAvailable } from '../speech/tts';
import Speaking from './Speaking';
import { ClassPicker } from './Evening';

const shuffle = <T,>(a: T[]) => {
  const b = [...a];
  for (let i = b.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [b[i], b[j]] = [b[j], b[i]];
  }
  return b;
};

export default function Notebook() {
  const vocab = useGame((s) => s.vocab);
  const srs = useGame((s) => s.srs);
  const day = useGame(srsToday);
  const setPanel = useGame((s) => s.setPanel);
  const due = vocab.filter((v) => (srs[v]?.due ?? day) <= day);
  const boost = useGame((s) => practiceXpOf(s) > 3);
  const [tab, setTab] = useState<'list' | 'review' | 'practice' | 'speak' | 'class'>(due.length ? 'review' : 'list');

  return (
    <div className="panel">
      <div className="panel-head">
        <h3>📖 Vocabulary Notebook ({vocab.length})</h3>
        <button className="close" onClick={() => setPanel('notebook')}>
          ✕
        </button>
      </div>
      <div className="tabs">
        <button className={tab === 'list' ? 'on' : ''} onClick={() => setTab('list')}>
          Từ vựng
        </button>
        <button className={tab === 'review' ? 'on' : ''} onClick={() => setTab('review')}>
          ☕ Ôn tập {due.length > 0 && `(${Math.min(due.length, 10)})`}
        </button>
        <button className={tab === 'practice' ? 'on' : ''} onClick={() => setTab('practice')}>
          💪 Luyện thêm{boost && ' ×3'}
        </button>
        <button className={tab === 'speak' ? 'on' : ''} onClick={() => setTab('speak')}>
          🎙️ Luyện nói
        </button>
        <button className={tab === 'class' ? 'on' : ''} onClick={() => setTab('class')}>
          🌙 Lớp tối
        </button>
      </div>
      {tab === 'list' ? <WordList /> : tab === 'review' ? <Review dueIds={due} /> : tab === 'speak' ? <Speaking /> : tab === 'class' ? <ClassPicker /> : <Review key="practice" dueIds={vocab} practice />}
    </div>
  );
}

function WordList() {
  const vocab = useGame((s) => s.vocab);
  const srs = useGame((s) => s.srs);
  const slow = useGame((s) => s.settings.slowSpeech);
  const [openId, setOpenId] = useState<string | null>(null);
  if (vocab.length === 0) return <p className="vi">Sổ từ vựng còn trống. Hoàn thành task để thu thập từ vựng IT mới!</p>;
  return (
    <>
      <p className="vi hint-small">Chạm vào từng từ để xem cụm từ đi kèm và câu ví dụ.</p>
      <ul className="vocab-list">
        {vocab.map((id) => {
          const v = VOCAB[id];
          const box = srs[id]?.box ?? 0;
          const open = openId === id;
          return (
            <li key={id} className={open ? 'open' : ''}>
              <div className="vocab-top" onClick={() => setOpenId(open ? null : id)}>
                <b>{v.term}</b> <span className="ipa">{v.ipa}</span>
                {ttsAvailable() && (
                  <button
                    className="mini"
                    onClick={(e) => {
                      e.stopPropagation();
                      speak(v.term, { slow });
                    }}
                  >
                    🔊
                  </button>
                )}
                <span className="ipa" style={{ marginLeft: 'auto' }} title="Mức độ ghi nhớ">
                  {'★'.repeat(box)}
                  {'☆'.repeat(4 - box)}
                </span>
                <span className="caret">{open ? '▴' : '▾'}</span>
              </div>
              {open ? <WordDetail id={id} /> : <div className="vi">{v.vi}</div>}
            </li>
          );
        })}
      </ul>
    </>
  );
}

/** so đáp án gõ: bỏ hoa/thường, dấu câu, gạch nối; cho sai 1 ký tự với từ dài */
const norm = (t: string) => t.toLowerCase().replace(/[^a-z0-9]+/g, ' ').trim();
export function typedOk(input: string, term: string): boolean {
  const a = norm(input);
  const b = norm(term);
  if (!a) return false;
  if (a === b || a.replace(/ /g, '') === b.replace(/ /g, '')) return true;
  if (b.length < 6 || Math.abs(a.length - b.length) > 1) return false;
  // khoảng cách sửa chữ <= 1
  let i = 0;
  while (i < a.length && a[i] === b[i]) i++;
  const rest = (x: string, y: string) => x === y;
  return rest(a.slice(i + 1), b.slice(i + 1)) || rest(a.slice(i), b.slice(i + 1)) || rest(a.slice(i + 1), b.slice(i));
}

/** Ôn tập: nhìn từ tiếng Anh chọn nghĩa; từ đã thuộc (★★ trở lên) thì nhìn nghĩa tiếng Việt, tự gõ từ tiếng Anh. Đúng thì lâu mới hỏi lại, sai thì hỏi lại vào ngày mai. */
function Review({ dueIds, practice = false }: { dueIds: string[]; practice?: boolean }) {
  const vocab = useGame((s) => s.vocab);
  const reviewWord = useGame((s) => s.reviewWord);
  const practiceWord = useGame((s) => s.practiceWord);
  const slow = useGame((s) => s.settings.slowSpeech);
  const srs = useGame((s) => s.srs);
  const [typed, setTyped] = useState('');
  // Chốt danh sách câu hỏi khi mở tab (tối đa 10 từ)
  const [queue] = useState(() => shuffle(dueIds).slice(0, 10));
  const [i, setI] = useState(0);
  const [picked, setPicked] = useState<string | null>(null);
  const [score, setScore] = useState(0);
  const [xpGot, setXpGot] = useState(0);

  const id = queue[i];
  const options = useMemo(() => {
    if (!id) return [];
    const others = shuffle(vocab.filter((v) => v !== id)).slice(0, 3);
    return shuffle([id, ...others]);
  }, [id, vocab]);

  // gõ lại từ: thẻ đã thuộc, hoặc xen kẽ khi luyện thêm
  // chốt theo câu hỏi: trả lời xong box đổi, không được lật sang dạng chọn đáp án
  // eslint-disable-next-line react-hooks/exhaustive-deps
  const recall = useMemo(() => (srs[id]?.box ?? 0) >= 2 || (practice && i % 2 === 1), [id, i, practice]);

  if (vocab.length < 4) return <p className="vi">Cần ít nhất 4 từ trong sổ để ôn tập.</p>;
  if (queue.length === 0) return <p className="vi">🎉 Hôm nay không còn từ nào cần ôn. Quay lại vào ngày mai nhé!</p>;
  if (!id)
    return (
      <div className="quiz">
        <div className="q">
          <b>
            {score}/{queue.length}
          </b>
          Hoàn thành buổi {practice ? 'luyện thêm' : 'ôn tập'}! +{practice ? xpGot : score * 5} XP{practice && score > 0 && !xpGot ? ' (đã đủ trần XP luyện thêm hôm nay)' : ''}
        </div>
        <p className="vi">
          {practice
            ? 'Luyện thêm không đổi lịch ôn tập. Mở lại tab này để luyện một lượt mới.'
            : 'Từ trả lời sai sẽ được hỏi lại vào ngày mai, từ trả lời đúng sẽ được hỏi lại sau vài ngày.'}
        </p>
      </div>
    );

  const v = VOCAB[id];
  const choose = (opt: string) => {
    if (picked) return;
    setPicked(opt);
    const ok = opt === id;
    if (ok) setScore((x) => x + 1);
    if (practice) {
      const got = practiceWord(ok);
      if (got) setXpGot((x) => x + got);
    }
    else reviewWord(id, ok);
    if (ttsAvailable()) speak(v.term, { slow });
  };

  return (
    <div className="quiz">
      <div className="progress">
        Câu {i + 1}/{queue.length}
      </div>
      {recall ? (
        <>
          <div className="q">
            <b>{v.vi}</b>
            <span className="ipa" style={{ color: '#c9cdf2' }}>
              ✍️ Gõ từ tiếng Anh ({v.term.split(' ').map((w) => w[0] + '…').join(' ')})
            </span>
          </div>
          <form
            className="recall-form"
            onSubmit={(e) => {
              e.preventDefault();
              if (!picked && typed.trim()) choose(typedOk(typed, v.term) ? id : '__wrong');
            }}
          >
            <input
              className={`recall-in ${picked ? (picked === id ? 'right' : 'wrong') : ''}`}
              value={typed}
              onChange={(e) => setTyped(e.target.value)}
              disabled={!!picked}
              autoCapitalize="off"
              autoCorrect="off"
              spellCheck={false}
              autoFocus
              placeholder="Gõ từ…"
            />
            {!picked && (
              <button className="btn" type="submit">
                OK
              </button>
            )}
            {!picked && (
              <button className="link-btn" type="button" onClick={() => choose('__wrong')}>
                Chịu
              </button>
            )}
          </form>
          {picked && (
            <p className={picked === id ? 'recall-ok' : 'recall-no'}>
              {picked === id ? '✅' : '❌'} <b>{v.term}</b> <span className="ipa">{v.ipa}</span>
            </p>
          )}
        </>
      ) : (
      <div className="q">
        <b>{v.term}</b>
        <span className="ipa" style={{ color: '#c9cdf2' }}>
          {v.ipa}
        </span>
      </div>
      )}
      {!recall && options.map((o) => (
        <button
          key={o}
          className={`opt ${picked && o === id ? 'right' : ''} ${picked === o && o !== id ? 'wrong' : ''}`}
          onClick={() => choose(o)}
        >
          {VOCAB[o].vi}
        </button>
      ))}
      {picked && (
        <>
          <p className="example">“{v.example}”</p>
          <button
            className="btn primary wide"
            onClick={() => {
              setPicked(null);
              setTyped('');
              setI(i + 1);
            }}
          >
            Tiếp →
          </button>
        </>
      )}
    </div>
  );
}
