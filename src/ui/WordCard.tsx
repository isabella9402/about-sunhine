import { useState } from 'react';
import { VOCAB } from '../content';
import { useGame } from '../store/gameStore';
import { speak, ttsAvailable } from '../speech/tts';

/** Chi tiết một từ: phát âm IPA, nghĩa tiếng Việt, cụm từ đi kèm, câu ví dụ kèm vietsub */
export function WordDetail({ id }: { id: string }) {
  const v = VOCAB[id];
  const slow = useGame((s) => s.settings.slowSpeech);
  if (!v) return null;
  const say = (t: string) =>
    ttsAvailable() && (
      <button className="mini" onClick={() => speak(t, { slow })} aria-label="Listen">
        🔊
      </button>
    );
  return (
    <div className="word-detail">
      <div className="wd-head">
        <b className="wd-term">{v.term}</b>
        {say(v.term)}
      </div>
      <div className="ipa wd-ipa">
        <span>🇺🇸 {v.ipa}</span>
        {v.ipa_uk && v.ipa_uk !== v.ipa && <span>🇬🇧 {v.ipa_uk}</span>}
      </div>
      <div className="wd-vi">{v.vi}</div>
      {v.collocations?.length ? (
        <div className="wd-sec">
          <div className="wd-label">Cụm từ thường đi kèm</div>
          <ul className="wd-colloc">
            {v.collocations.map((c) => (
              <li key={c} onClick={() => speak(c, { slow })}>
                {c}
              </li>
            ))}
          </ul>
        </div>
      ) : null}
      <div className="wd-sec">
        <div className="wd-label">Ví dụ</div>
        <div className="example">
          “{v.example}” {say(v.example)}
        </div>
        {v.example_vi && <div className="wd-sub">{v.example_vi}</div>}
      </div>
    </div>
  );
}

/** Chip từ mới: chạm để mở thẻ chi tiết */
export function VocabChip({ id }: { id: string }) {
  const [open, setOpen] = useState(false);
  return (
    <>
      <button type="button" className="vocab-chip" onClick={() => setOpen(true)}>
        {VOCAB[id]?.term ?? id}
      </button>
      {open && (
        <div className="word-overlay" onClick={() => setOpen(false)}>
          <div className="word-card" onClick={(e) => e.stopPropagation()}>
            <button className="word-close" onClick={() => setOpen(false)} aria-label="Close">
              ✕
            </button>
            <WordDetail id={id} />
          </div>
        </div>
      )}
    </>
  );
}
