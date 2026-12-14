import { useCallback, useEffect, useMemo, useState } from 'react';
import { MISSIONS, NPCS, VOCAB } from '../content';
import type { Choice } from '../content/types';
import { useGame } from '../store/gameStore';
import { gradeOf, guideLevelFor, levelFromXp } from '../systems/progression';
import { channelOf, idleLine, isDayComplete } from '../systems/missions';
import { PLAYER_VOICE, speak, stopSpeaking, ttsAvailable, voiceForNpc } from '../speech/tts';
import Portrait from './Portrait';

const GRADE_UI = {
  great: { icon: '✅', title: 'Great answer!' },
  ok: { icon: '⚠️', title: 'Not bad, but…' },
  wrong: { icon: '❌', title: 'Not quite.' },
} as const;

/** Hộp thoại: mission hội thoại phân nhánh, hoặc câu thoại "idle" khi NPC không có mission */
export default function Dialogue() {
  const missionId = useGame((s) => s.activeMission);
  const idleNpc = useGame((s) => s.idleNpc);
  if (missionId) return <MissionDialogue key={missionId} missionId={missionId} />;
  if (idleNpc) return <IdleDialogue key={idleNpc} npcId={idleNpc} />;
  return null;
}

function useGuide() {
  const xp = useGame((s) => s.xp);
  const stage = useGame((s) => s.stage);
  const setting = useGame((s) => s.settings.guide);
  return guideLevelFor(levelFromXp(xp, stage).stage, setting);
}

function SpeechTools({ text, voice, onTranslate, translated }: { text: string; voice: string; onTranslate: () => void; translated: boolean }) {
  const slow = useGame((s) => s.settings.slowSpeech);
  const setSetting = useGame((s) => s.setSetting);
  return (
    <div className="tools">
      {ttsAvailable() && (
        <button onClick={() => speak(text, { voice, slow })} title="Listen">
          🔊 Listen
        </button>
      )}
      {ttsAvailable() && (
        <button className={slow ? 'on' : ''} onClick={() => setSetting('slowSpeech', !slow)} title="Slow">
          🐢 0.75x
        </button>
      )}
      <button className={translated ? 'on' : ''} onClick={onTranslate} title="Dịch sang tiếng Việt">
        🇻🇳 Dịch
      </button>
    </div>
  );
}

function IdleDialogue({ npcId }: { npcId: string }) {
  const npc = NPCS[npcId];
  const day = useGame((s) => s.day);
  const completed = useGame((s) => s.completed);
  const close = useGame((s) => s.closeDialogue);
  const recordTranslation = useGame((s) => s.recordTranslation);
  const guide = useGuide();
  const line = idleLine(npcId, { day, completed });
  const [showVi, setShowVi] = useState(false);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (['Enter', 'Space', 'Escape'].includes(e.code)) {
        e.preventDefault();
        close();
      }
    };
    window.addEventListener('keydown', onKey);
    return () => {
      window.removeEventListener('keydown', onKey);
      stopSpeaking();
    };
  }, [close]);

  return (
    <div className="dialog">
      <Header npcId={npcId} />
      <p className="line">“{line.en}”</p>
      {showVi && <p className="line-vi">{line.vi}</p>}
      <SpeechTools
        text={line.en}
        voice={voiceForNpc(npc.id)}
        translated={showVi}
        onTranslate={() => {
          if (!showVi) recordTranslation();
          setShowVi(!showVi);
        }}
      />
      {guide === 'always' && <div className="tip">💡 Nhân vật này hiện không giao task cho bạn. Hãy xem 📋 để biết việc cần làm tiếp theo.</div>}
      <button className="btn primary wide" onClick={close}>
        Bye! 👋 <span className="key-hint">Enter</span>
      </button>
    </div>
  );
}

function Header({ npcId }: { npcId: string }) {
  const npc = NPCS[npcId];
  return (
    <div className="who">
      <Portrait palette={npc.palette} />
      <div className="name px-font">
        {npc.name.toUpperCase()}
        <small>{npc.role.toUpperCase()}</small>
      </div>
    </div>
  );
}

interface Feedback {
  choice: Choice;
  index: number;
}

function MissionDialogue({ missionId }: { missionId: string }) {
  const mission = MISSIONS[missionId];
  const npc = NPCS[mission.npc];
  const nodes = useMemo(() => Object.fromEntries(mission.nodes.map((n) => [n.id, n])), [mission]);
  const guide = useGuide();

  const recordAnswer = useGame((s) => s.recordAnswer);
  const recordTranslation = useGame((s) => s.recordTranslation);
  const completeMission = useGame((s) => s.completeMission);
  const close = useGame((s) => s.closeDialogue);
  const slow = useGame((s) => s.settings.slowSpeech);

  const [nodeId, setNodeId] = useState(mission.start);
  const [feedback, setFeedback] = useState<Feedback | null>(null);
  const [tried, setTried] = useState<number[]>([]);
  const [showVi, setShowVi] = useState(false);
  const [showGuide, setShowGuide] = useState(guide === 'always');
  const [earned, setEarned] = useState(0);
  const [finished, setFinished] = useState(false);

  const node = nodes[nodeId];
  const channel = channelOf(mission);
  // Xáo trộn thứ tự đáp án mỗi khi sang câu mới, để người chơi không đoán theo vị trí A/B/C.
  const order = useMemo(() => {
    const idx = (node.choices ?? []).map((_, i) => i);
    for (let i = idx.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [idx[i], idx[j]] = [idx[j], idx[i]];
    }
    return idx;
  }, [node]);

  // tự đọc câu thoại của NPC khi sang câu mới (nếu bật âm thanh)
  const sound = useGame((s) => s.settings.sound);
  useEffect(() => {
    // chỉ tự đọc khi nói chuyện trực tiếp; tin nhắn Slack/email là bài đọc
    if (sound && channel === 'talk') speak(node.npcLine, { voice: voiceForNpc(npc.id), slow });
    setShowVi(false);
    setShowGuide(guide === 'always');
    setTried([]);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [nodeId]);
  useEffect(() => () => stopSpeaking(), []);

  const choose = useCallback(
    (choice: Choice, index: number) => {
      if (feedback || tried.includes(index)) return;
      const firstTry = tried.length === 0;
      // trả lời lại sau khi sai: chỉ nhận một nửa điểm
      // Đáp án sai (phải chọn lại) không được điểm.
      const score = choice.retry ? 0 : firstTry ? choice.score : Math.floor(choice.score / 2);
      recordAnswer(score, firstTry, choice.rep);
      setEarned((e) => e + score);
      // Đọc to câu trả lời vừa chọn để luyện nghe
      if (useGame.getState().settings.sound) speak(choice.text, { voice: PLAYER_VOICE, slow: useGame.getState().settings.slowSpeech });
      setFeedback({ choice: { ...choice, score }, index });
    },
    [feedback, tried, recordAnswer],
  );

  const proceed = useCallback(() => {
    if (!feedback) return;
    const { choice, index } = feedback;
    setFeedback(null);
    if (choice.retry) {
      setTried((t) => [...t, index]);
      return;
    }
    if (choice.next) setNodeId(choice.next);
  }, [feedback]);

  const finish = useCallback(() => {
    if (finished) return;
    setFinished(true);
    completeMission(mission.id, mission.xp);
    close();
    const s = useGame.getState();
    if (isDayComplete({ day: s.day, completed: s.completed })) {
      s.toast('🎉 Bạn đã xong mọi task chính! Mở 📋 để Clock out.', 'info');
    }
  }, [finished, completeMission, close, mission]);

  // phím tắt PC: 1/2/3 để chọn, Enter để tiếp tục
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (feedback && (e.code === 'Enter' || e.code === 'Space')) {
        e.preventDefault();
        proceed();
      } else if (!feedback && node.end && (e.code === 'Enter' || e.code === 'Space')) {
        e.preventDefault();
        finish();
      } else if (!feedback && node.choices) {
        const n = Number(e.key);
        if (n >= 1 && n <= order.length) choose(node.choices[order[n - 1]], order[n - 1]);
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [feedback, node, order, proceed, finish, choose]);

  const grade = feedback ? gradeOf(feedback.choice.score) : null;

  return (
    <div className="dialog">
      <div className="mission-title">
        <span className="px-font">
          {mission.kind === 'review' ? 'PERFORMANCE REVIEW' : mission.kind === 'main' ? 'MAIN TASK' : 'SIDE TASK'}
        </span>{' '}
        {mission.title}
        <span className="earned">+{earned} XP</span>
      </div>
      {channel !== 'talk' && (
        <div className="channel-bar">
          {channel === 'slack' ? '💬 Slack · Direct message' : '📧 Email'}
          {channel === 'email' && mission.subject && (
            <span>
              · <b>{mission.subject}</b>
            </span>
          )}
        </div>
      )}
      <Header npcId={mission.npc} />
      {channel === 'talk' ? (
        <p className="line">“{node.npcLine}”</p>
      ) : (
        <p className={`line msg ${channel}`}>{node.npcLine}</p>
      )}
      {showVi && <p className="line-vi">{node.npcLine_vi}</p>}
      <SpeechTools
        text={node.npcLine}
        voice={voiceForNpc(npc.id)}
        translated={showVi}
        onTranslate={() => {
          if (!showVi) recordTranslation();
          setShowVi(!showVi);
        }}
      />

      {node.guide_vi && guide !== 'vocab-only' && (
        showGuide ? (
          <div className="tip">💡 <b>Hướng dẫn:</b> {node.guide_vi}</div>
        ) : (
          <button className="tip-btn" onClick={() => setShowGuide(true)}>
            💡 Xem hướng dẫn
          </button>
        )
      )}

      {feedback && grade ? (
        <div className={`feedback ${grade}`}>
          <div className="fb-head">
            {GRADE_UI[grade].icon} <b>{GRADE_UI[grade].title}</b>
            {feedback.choice.score > 0 && <span className="fb-xp">+{feedback.choice.score} XP</span>}
          </div>
          <p className="fb-choice">“{feedback.choice.text}”</p>
          {guide !== 'vocab-only' && <p className="vi">{feedback.choice.explain_vi}</p>}
          {feedback.choice.better && (
            <p className="better">
              ✨ Better: “{feedback.choice.better}”{' '}
              {ttsAvailable() && (
                <button className="mini" onClick={() => speak(feedback.choice.better!, { voice: PLAYER_VOICE, slow })}>
                  🔊
                </button>
              )}
            </p>
          )}
          <button className="btn primary wide" onClick={proceed}>
            {feedback.choice.retry ? 'Try again ↺' : 'Continue →'} <span className="key-hint">Enter</span>
          </button>
        </div>
      ) : node.end ? (
        <div className="end-box">
          <div className="vocab-earned">
            <b>📖 New words:</b>{' '}
            {mission.vocab.map((v) => (
              <span key={v} className="vocab-chip">
                {VOCAB[v].term}
              </span>
            ))}
          </div>
          <button className="btn primary wide" onClick={finish}>
            ✅ Complete task (+{mission.xp} XP bonus) <span className="key-hint">Enter</span>
          </button>
        </div>
      ) : (
        <div className="choices">
          {order.map((i, pos) => {
            const c = node.choices![i];
            return (
              <button key={i} className="choice" disabled={tried.includes(i)} onClick={() => choose(c, i)}>
                <b>{String.fromCharCode(65 + pos)}</b>
                {c.text}
                <span className="key-hint">{pos + 1}</span>
              </button>
            );
          })}
        </div>
      )}
    </div>
  );
}
