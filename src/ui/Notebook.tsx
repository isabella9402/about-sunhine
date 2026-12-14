import { VOCAB } from '../content';
import { useGame } from '../store/gameStore';
import { speak, ttsAvailable } from '../speech/tts';

export default function Notebook() {
  const vocab = useGame((s) => s.vocab);
  const setPanel = useGame((s) => s.setPanel);
  const slow = useGame((s) => s.settings.slowSpeech);

  return (
    <div className="panel">
      <div className="panel-head">
        <h3>📖 Vocabulary Notebook ({vocab.length})</h3>
        <button className="close" onClick={() => setPanel('notebook')}>
          ✕
        </button>
      </div>
      {vocab.length === 0 ? (
        <p className="vi">Sổ từ vựng còn trống. Hoàn thành task để thu thập từ vựng IT mới!</p>
      ) : (
        <ul className="vocab-list">
          {vocab.map((id) => {
            const v = VOCAB[id];
            return (
              <li key={id}>
                <div className="vocab-top">
                  <b>{v.term}</b> <span className="ipa">{v.ipa}</span>
                  {ttsAvailable() && (
                    <button className="mini" onClick={() => speak(v.term, { slow })}>
                      🔊
                    </button>
                  )}
                </div>
                <div className="vi">{v.vi}</div>
                <div className="example">
                  “{v.example}”
                  {ttsAvailable() && (
                    <button className="mini" onClick={() => speak(v.example, { slow })}>
                      🔊
                    </button>
                  )}
                </div>
              </li>
            );
          })}
        </ul>
      )}
    </div>
  );
}
