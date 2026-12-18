import { TRACK_INFO } from '../systems/evening';
import { MOBILE } from '../game/camera';
import { VocabChip } from './WordCard';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { MISSIONS, NPCS, missionById } from '../content';
import type { Choice } from '../content/types';
import { useGame, type AnswerMode } from '../store/gameStore';
import { gradeOf, guideLevelFor, levelFromXp, SPEAK_UNLOCK_LEVEL, WRITE_UNLOCK_LEVEL, STAGES_LABEL, resolveAnswerMode } from '../systems/progression';
import { bestMatch, wordCheck } from '../systems/answerMatch';
import { reviewWriting, type WritingReview } from '../systems/writingCoach';
import { answerScore, shuffledOrder } from '../systems/answers';
import { listen, sttAvailable } from '../speech/stt';
import { roleOf, channelOf, idleLine, isDayComplete, missionsOfDay, progressOf, xpShortForReview } from '../systems/missions';
import { PLAYER_VOICE, speak, speakKo, stopSpeaking, ttsAvailable, voiceForNpc } from '../speech/tts';
import Portrait from './Portrait';
import EveningPractice, { type KoChunk } from './EveningPractice';

const GRADE_UI = {
  great: { icon: '✅', title: 'Great answer!' },
  ok: { icon: '⚠️', title: 'Not bad, but…' },
  wrong: { icon: '❌', title: 'Not quite.' },
} as const;

/** Câu "thả thính" (😉) dẫn sang nhánh bí mật Bank–Copter: không chấm sai, mà là "phát hiện chuyện hóng" */
const isGossip = (c: { text: string; next?: string }) => c.next === 'flirt' || c.text.startsWith('😉');
const GOSSIP_TOTAL = Object.values(MISSIONS).filter((m) => m.nodes.some((n) => n.id === 'flirt')).length;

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
          🐢 0.8x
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
  const xp = useGame((s) => s.xp);
  const stage = useGame((s) => s.stage);
  const line = idleLine(npcId, progressOf({ day, completed, xp, stage }));
  // người phụ trách Performance Review hôm nay, mà XP chưa đủ: nói rõ còn thiếu bao nhiêu
  const reviewShort = missionsOfDay(day).some((m) => m.kind === 'review' && m.npc === npcId && !completed.includes(m.id))
    ? xpShortForReview(progressOf({ day, completed, xp, stage }))
    : 0;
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
      {reviewShort > 0 && (
        <div className="tip">
          ⭐ Performance Review hôm nay cần đủ XP: bạn còn thiếu <b>{reviewShort} XP</b>. Ôn từ vựng trong 📖 Sổ tay (tab Luyện thêm) hoặc làm side task rồi quay lại nhé.
        </div>
      )}
      {guide === 'always' && reviewShort === 0 && <div className="tip">💡 Nhân vật này hiện không giao task cho bạn. Hãy xem 📋 để biết việc cần làm tiếp theo.</div>}
      <button className="btn primary wide" onClick={close}>
        Bye! 👋 <span className="key-hint">Enter</span>
      </button>
    </div>
  );
}

function Header({ npcId }: { npcId: string }) {
  const npc = NPCS[npcId];
  const stage = useGame((s) => s.stage);
  return (
    <div className="who" style={{ ['--accent' as string]: npc.palette.accent ?? npc.palette.shirt }}>
      <Portrait look={npc.look} tint={npc.palette.accent ?? npc.palette.shirt} />
      <div className="name-box">
        <div className="name px-font">{npc.name.toUpperCase()}</div>
        <div className="role">{roleOf(npc, stage)}</div>
        <div className="tagline" title={npc.tagline_vi}>“{npc.tagline}”</div>
      </div>
    </div>
  );
}

interface Extra {
  /** câu người chơi nói (chế độ Nói) */
  said?: string;
  marks?: { t: string; ok: boolean | null }[];
  accuracy?: number;
  /** câu người chơi tự viết (chế độ Viết) */
  written?: string;
  /** câu mẫu tốt nhất để tham khảo */
  model?: string;
  /** nhận xét câu tự viết */
  review?: WritingReview;
  bonus?: number;
}

interface Feedback extends Extra {
  choice: Choice;
  index: number;
  /** điểm gốc của câu (trước khi chia đôi vì trả lời lại): dùng để xếp loại */
  base: number;
  /** điểm thật sự được cộng (0 nếu câu này đã tính điểm từ trước, ví dụ sau khi tải lại trang) */
  credited: number;
  firstTry: boolean;
}

function MissionDialogue({ missionId }: { missionId: string }) {
  const mission = missionById(missionId)!;
  const npc = NPCS[mission.npc];
  // lớp tối: điểm lớp riêng, không phải XP công ty
  const unit = mission.kind === 'evening' ? 'điểm' : 'XP';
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
  const [showWhy, setShowWhy] = useState(false);
  const shownAt = useRef(0);
  const [earned, setEarned] = useState(0);
  const [finished, setFinished] = useState(false);

  const node = nodes[nodeId];
  const channel = channelOf(mission);
  // Xáo trộn thứ tự đáp án mỗi khi sang câu mới, để người chơi không đoán theo vị trí A/B/C.
  const order = useMemo(() => shuffledOrder(node.choices?.length ?? 0), [node]);

  // tự đọc câu thoại của NPC khi sang câu mới (nếu bật âm thanh)
  const sound = useGame((s) => s.settings.sound);
  useEffect(() => {
    // tự đọc cả nói chuyện trực tiếp, tin nhắn Slack và email
    if (sound) speak(node.npcLine, { voice: voiceForNpc(npc.id), slow });
    setShowVi(false);
    setShowGuide(guide === 'always');
    setShowWhy(false);
    setTried([]);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [nodeId]);
  useEffect(() => () => stopSpeaking(), []);

  const choose = useCallback(
    (choice: Choice, index: number, extra: Extra = {}) => {
      if (feedback || tried.includes(index)) return;
      const firstTry = tried.length === 0;
      // trả lời lại sau khi sai: chỉ nhận một nửa điểm
      // Đáp án sai (phải chọn lại) không được điểm.
      const score = answerScore(choice, firstTry);
      const bonus = score > 0 ? (extra.bonus ?? 0) : 0;
      const credited = recordAnswer(score + bonus, firstTry, choice.rep, `${missionId}:${nodeId}`);
      if (isGossip(choice)) useGame.getState().findGossip(missionId);
      setEarned((e) => e + credited);
      shownAt.current = Date.now();
      // Đọc to câu trả lời vừa chọn để luyện nghe
      // NPC phản ứng bằng lời (đúng tính cách) sau câu chưa tốt của người chơi
      const st = useGame.getState().settings;
      const reactNow = () => choice.react && speak(choice.react, { voice: voiceForNpc(npc.id), slow: st.slowSpeech });
      if (st.sound && !extra.said) speak(choice.text, { voice: PLAYER_VOICE, slow: st.slowSpeech, then: reactNow });
      else if (st.sound) reactNow();
      setFeedback({ ...extra, bonus, choice: { ...choice, score }, index, base: choice.score, credited, firstTry });
    },
    [feedback, tried, recordAnswer, missionId, nodeId, npc.id],
  );

  const proceed = useCallback(() => {
    if (!feedback) return;
    // bấm đúp vào đáp án: cú bấm thứ hai rơi vào nút Continue, bỏ qua nó
    if (Date.now() - shownAt.current < 350) return;
    const { choice, index } = feedback;
    setFeedback(null);
    setShowWhy(false);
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
    if (mission.kind !== 'evening' && isDayComplete({ day: s.day, completed: s.completed })) {
      s.toast('🎉 Bạn đã xong mọi task chính! Bấm 🏠 Clock out để tan làm.', 'info');
    }
  }, [finished, completeMission, close, mission]);

  // phím tắt PC: 1/2/3 để chọn, Enter để tiếp tục
  const answerMode = useAnswerMode().mode;
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.code === 'Escape' && mission.kind !== 'review' && !(e.target instanceof HTMLTextAreaElement || e.target instanceof HTMLInputElement)) {
        e.preventDefault();
        close();
      } else if (feedback && (e.code === 'Enter' || e.code === 'Space')) {
        e.preventDefault();
        proceed();
      } else if (!feedback && node.end && (e.code === 'Enter' || e.code === 'Space')) {
        e.preventDefault();
        finish();
      } else if (!feedback && node.choices && answerMode === 'pick') {
        const n = Number(e.key);
        if (n >= 1 && n <= order.length) choose(node.choices[order[n - 1]], order[n - 1]);
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [feedback, node, order, proceed, finish, choose, answerMode, close, mission.kind]);

  // màn nhỏ: nhận xét + nút Tiếp tục nằm dưới mép hộp thoại, cuộn tới để người chơi thấy ngay
  const fbRef = useRef<HTMLDivElement>(null);
  const boxRef = useRef<HTMLDivElement>(null);
  // đáp án nằm dưới mép màn hình (điện thoại): hiện nút "▼ Chọn câu trả lời"
  const ansRef = useRef<HTMLDivElement>(null);
  const [ansHidden, setAnsHidden] = useState(false);
  useEffect(() => {
    const el = ansRef.current;
    const root = boxRef.current;
    setAnsHidden(false);
    if (!el || !root || typeof IntersectionObserver === 'undefined') return;
    const io = new IntersectionObserver(
      ([e]) => setAnsHidden(e.intersectionRect.height < Math.min(70, e.boundingClientRect.height)),
      { root, threshold: [0, 0.05, 0.1, 0.2, 0.4] },
    );
    io.observe(el);
    return () => io.disconnect();
  }, [nodeId, feedback]);
  useEffect(() => {
    if (feedback) fbRef.current?.scrollIntoView({ block: 'nearest', behavior: 'smooth' });
  }, [feedback]);
  useEffect(() => {
    boxRef.current?.scrollTo({ top: 0 });
  }, [nodeId]);
  // xếp loại theo chất lượng câu trả lời (điểm gốc / kết quả chấm câu viết), không theo điểm đã trừ vì chọn lại
  const grade = feedback ? (feedback.review?.grade ?? gradeOf(feedback.base)) : null;
  const gossip = !!feedback && isGossip(feedback.choice);
  const gossipFound = useGame((s) => s.gossip?.length ?? 0);

  return (
    <div className="dialog" ref={boxRef}>
      {ansHidden && !feedback && !node.end && (
        <button className="scroll-hint" onClick={() => ansRef.current?.scrollIntoView({ block: 'start', behavior: 'smooth' })}>
          ▼ Chọn câu trả lời
        </button>
      )}
      <div className="mission-title">
        <span className="px-font">
          {mission.kind === 'review' ? 'PERFORMANCE REVIEW' : mission.kind === 'main' ? 'MAIN TASK' : mission.kind === 'evening' ? `${TRACK_INFO[mission.track ?? 'elite'].icon} ${TRACK_INFO[mission.track ?? 'elite'].name.toUpperCase()} · LESSON ${mission.n}` : 'SIDE TASK'}
        </span>{' '}
        {mission.title}
        <span className="earned">+{earned} {unit}</span>
        {mission.kind !== 'review' && (
          <button className="later-btn" onClick={close} title="Để sau, quay lại làm tiếp bất cứ lúc nào">
            ✕ Để sau
          </button>
        )}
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
      {node.ko && <KoLine ko={node.ko} vi={node.ko_vi} chunks={node.ko_chunks} />}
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
        <div ref={fbRef} className={`feedback ${gossip ? 'gossip' : grade}`}>
          {feedback.choice.react && !feedback.review && (
            <div className="react">
              <b>{npc.name}:</b> “{feedback.choice.react}”{' '}
              {ttsAvailable() && (
                <button className="mini" onClick={() => speak(feedback.choice.react!, { voice: voiceForNpc(npc.id), slow })} aria-label="Listen">
                  🔊
                </button>
              )}
              {(guide !== 'vocab-only' || showWhy) && feedback.choice.react_vi && <div className="react-vi">{feedback.choice.react_vi}</div>}
            </div>
          )}
          <div className="fb-head">
            {gossip ? (
              <>
                🍪 <b>Gossip unlocked!</b>
                <span className="fb-xp">
                  {gossipFound}/{GOSSIP_TOTAL}
                </span>
              </>
            ) : (
              <>
                {GRADE_UI[grade].icon} <b>{GRADE_UI[grade].title}</b>
              </>
            )}
            {feedback.credited > 0 ? (
              <span className="fb-xp">
                +{feedback.credited} {unit}
                {!feedback.firstTry && <small> (½ vì chọn lại)</small>}
              </span>
            ) : (
              feedback.choice.score > 0 && <span className="fb-xp muted">đã tính điểm trước đó</span>
            )}
          </div>
          {feedback.said !== undefined && feedback.marks ? (
            <div className="said">
              <div className="said-label">
                🎤 Phát âm: <b>{Math.round((feedback.accuracy ?? 0) * 100)}%</b>
                {feedback.bonus ? <span className="fb-xp"> +{feedback.bonus} {unit} nói tốt</span> : null}
              </div>
              <p className="fb-choice marks">
                {feedback.marks.map((m, i) => (
                  <span key={i} className={m.ok === false ? 'miss' : m.ok ? 'hit' : ''}>
                    {m.t}
                  </span>
                ))}
              </p>
              <div className="said-heard">Máy nghe được: “{feedback.said}”</div>
            </div>
          ) : feedback.review ? (
            <div className="review">
              <div className="said-label">
                ⌨️ Bạn viết:
                {feedback.bonus ? <span className="fb-xp"> +{feedback.bonus} {unit} tự viết</span> : null}
              </div>
              <p className="fb-choice">“{feedback.written}”</p>
              <div className="rv-block pros">
                <b>👍 Ưu điểm</b>
                <ul>{feedback.review.pros.map((x, i) => <li key={i}>{x}</li>)}</ul>
              </div>
              {feedback.review.cons.length > 0 && (
                <div className="rv-block cons">
                  <b>🔧 Cần cải thiện</b>
                  <ul>{feedback.review.cons.map((x, i) => <li key={i}>{x}</li>)}</ul>
                </div>
              )}
              {feedback.review.corrected && (
                <p className="better">✏️ Câu của bạn sau khi sửa: “{feedback.review.corrected}”</p>
              )}
              <p className="better">
                💡 Gợi ý câu phù hợp: “{feedback.review.suggestion}”{' '}
                {ttsAvailable() && (
                  <button className="mini" onClick={() => speak(feedback.review!.suggestion, { voice: PLAYER_VOICE, slow })}>
                    🔊
                  </button>
                )}
              </p>
            </div>
          ) : (
            <p className="fb-choice">
              “{feedback.choice.text}”
              {showVi && feedback.choice.text_vi && <small className="choice-vi">{feedback.choice.text_vi}</small>}
            </p>
          )}
          {!feedback.review && feedback.choice.explain_vi && (guide !== 'vocab-only' || showWhy) && <p className="vi">{feedback.choice.explain_vi}</p>}
          {!feedback.review && feedback.choice.explain_vi && guide === 'vocab-only' && !showWhy && (
            <button className="tip-btn" onClick={() => setShowWhy(true)}>
              💡 Vì sao?
            </button>
          )}
          {!gossip && !feedback.review && feedback.model && feedback.model !== feedback.choice.text && (
            <p className="better">
              📝 Câu mẫu: “{feedback.model}”{' '}
              {ttsAvailable() && (
                <button className="mini" onClick={() => speak(feedback.model!, { voice: PLAYER_VOICE, slow })}>
                  🔊
                </button>
              )}
            </p>
          )}
          {!feedback.review && feedback.choice.better && (
            <p className="better">
              ✨ Better: “{feedback.choice.better}”{' '}
              {ttsAvailable() && (
                <button className="mini" onClick={() => speak(feedback.choice.better!, { voice: PLAYER_VOICE, slow })}>
                  🔊
                </button>
              )}
              {showVi && feedback.choice.better_vi && <small className="choice-vi">{feedback.choice.better_vi}</small>}
            </p>
          )}
          {mission.kind === 'evening' && !feedback.choice.retry && !feedback.review && node.choices?.length ? (() => {
            const best = node.choices.reduce((b: Choice, c: Choice) => (c.score > b.score ? c : b));
            return <EveningPractice en={best.text} vi={best.text_vi} ko={node.ko} koVi={node.ko_vi} chunks={node.ko_chunks} />;
          })() : null}
          <button className="btn primary wide" onClick={proceed}>
            {feedback.choice.retry ? 'Try again ↺' : 'Continue →'} <span className="key-hint">Enter</span>
          </button>
        </div>
      ) : node.end ? (
        <div className="end-box">
          <div className="vocab-earned">
            <b>📖 New words:</b>{' '}
            {mission.vocab.map((v) => (
              <VocabChip key={v} id={v} />
            ))}
          </div>
          <button className="btn primary wide" onClick={finish}>
            ✅ {mission.kind === 'evening' ? 'Finish lesson' : 'Complete task'} (+{mission.xp} {unit} bonus) <span className="key-hint">Enter</span>
          </button>
        </div>
      ) : (
        <div ref={ansRef}>
        <AnswerArea
          key={nodeId + ':' + tried.join(',')}
          recipient={npc.name.split(' ')[0]}
          choices={node.choices!}
          channel={channel}
          order={order}
          tried={tried}
          onChoose={choose}
          renderPick={() => (
        <div className="choices">
          {order.map((i, pos) => {
            const c = node.choices![i];
            return (
              <button key={i} className="choice" disabled={tried.includes(i)} onClick={() => choose(c, i)}>
                <b>{String.fromCharCode(65 + pos)}</b>
                <span className="choice-txt">
                  {c.text}
                  {c.ko && <small className="choice-ko" lang="ko">🇰🇷 {c.ko}</small>}
                  {showVi && c.text_vi && <small className="choice-vi">{c.text_vi}</small>}
                  {showVi && c.ko_vi && <small className="choice-vi">🇰🇷 {c.ko_vi}</small>}
                </span>
                <span className="key-hint">{pos + 1}</span>
              </button>
            );
          })}
        </div>
          )}
        />
        </div>
      )}
    </div>
  );
}

/* ---------------- Chế độ trả lời: Chọn / Nói / Viết ---------------- */
function useAnswerMode() {
  const xp = useGame((s) => s.xp);
  const stage = useGame((s) => s.stage);
  const saved = useGame((s) => s.settings.answerMode) ?? 'pick';
  const level = levelFromXp(xp, stage).level;
  const canSpeak = level >= SPEAK_UNLOCK_LEVEL && sttAvailable();
  const canWrite = level >= WRITE_UNLOCK_LEVEL;
  const mode: AnswerMode = resolveAnswerMode(saved, level, sttAvailable());
  return { mode, canSpeak, canWrite };
}

function AnswerArea({
  choices,
  channel,
  order,
  tried,
  onChoose,
  renderPick,
  recipient,
}: {
  choices: Choice[];
  channel: 'talk' | 'slack' | 'email';
  order: number[];
  tried: number[];
  onChoose: (c: Choice, i: number, extra?: Extra) => void;
  renderPick: () => React.ReactNode;
  recipient?: string;
}) {
  const setSetting = useGame((s) => s.setSetting);
  const { mode, canSpeak, canWrite } = useAnswerMode();
  const avail = order.filter((i) => !tried.includes(i));
  const great = choices.reduce((b, c) => (c.score > b.score ? c : b), choices[0]);

  const tabs: { id: AnswerMode; label: string; ok: boolean; lock: string }[] = [
    { id: 'pick', label: '👆 Chọn', ok: true, lock: '' },
    { id: 'speak', label: '🎤 Nói', ok: canSpeak, lock: sttAvailable() ? `Mở ở ${STAGES_LABEL(SPEAK_UNLOCK_LEVEL)}` : 'Trình duyệt chưa hỗ trợ' },
    { id: 'write', label: '⌨️ Viết', ok: canWrite, lock: `Mở ở ${STAGES_LABEL(WRITE_UNLOCK_LEVEL)}` },
  ];

  return (
    <div className="answer-area">
      {(canSpeak || canWrite) && (
      <div className="mode-tabs">
        {tabs.map((t) => (
          <button
            key={t.id}
            className={mode === t.id ? 'on' : ''}
            disabled={!t.ok}
            title={t.ok ? '' : t.lock}
            onClick={() => setSetting('answerMode', t.id)}
          >
            {t.ok ? t.label : `🔒 ${t.label.split(' ')[1]}`}
            {!t.ok && <small>{t.lock}</small>}
          </button>
        ))}
      </div>
      )}
      {mode === 'pick' && renderPick()}
      {mode === 'speak' && <SpeakMode choices={choices} order={avail} great={great} onChoose={onChoose} />}
      {mode === 'write' && <WriteMode choices={choices} channel={channel} onChoose={onChoose} recipient={recipient} />}
    </div>
  );
}

function SpeakMode({ choices, order, great, onChoose }: { choices: Choice[]; order: number[]; great: Choice; onChoose: (c: Choice, i: number, e?: Extra) => void }) {
  const [state, setState] = useState<'idle' | 'listening' | 'retry'>('idle');
  const [interim, setInterim] = useState('');
  const [msg, setMsg] = useState('');
  const [stopFn, setStopFn] = useState<(() => void) | null>(null);
  useEffect(() => () => stopFn?.(), [stopFn]);

  const start = () => {
    stopSpeaking();
    setInterim('');
    setMsg('');
    setState('listening');
    const stop = listen({
      onInterim: setInterim,
      onFinal: (alts) => {
        const opts = order.map((i) => choices[i].text);
        const m = bestMatch(alts, opts);
        if (m.index < 0 || m.sim < 0.35) {
          setState('retry');
          setMsg(`Máy nghe được: “${alts[0]}”. Câu này chưa khớp đáp án nào, hãy đọc một trong các câu bên dưới.`);
          return;
        }
        const idx = order[m.index];
        const c = choices[idx];
        const wc = wordCheck(c.text, m.input);
        const bonus = wc.accuracy >= 0.85 ? 3 : 0;
        onChoose(c, idx, { said: m.input, marks: wc.marks, accuracy: wc.accuracy, bonus, model: c.score < great.score ? great.text : undefined });
      },
      onError: (code) => {
        setState('retry');
        setMsg(
          code === 'not-allowed' || code === 'service-not-allowed'
            ? 'Chưa có quyền dùng micro. Hãy cho phép micro trong trình duyệt rồi thử lại.'
            : code === 'no-speech'
              ? 'Không nghe thấy gì. Nhấn 🎤 và nói rõ hơn nhé.'
              : 'Nhận diện giọng nói bị lỗi, thử lại nhé.',
        );
      },
      onEnd: () => setState((s) => (s === 'listening' ? 'idle' : s)),
    });
    setStopFn(() => stop);
  };

  return (
    <div className="speak-mode">
      <p className="mode-hint">Đọc to <b>một</b> câu bạn chọn. Máy sẽ nhận câu và chấm phát âm từng từ.</p>
      <ul className="say-list">
        {order.map((i, pos) => (
          <li key={i}>
            <b>{String.fromCharCode(65 + pos)}</b> {choices[i].text}
          </li>
        ))}
      </ul>
      <button className={`mic-btn ${state === 'listening' ? 'rec' : ''}`} onClick={state === 'listening' ? () => stopFn?.() : start}>
        {state === 'listening' ? '⏹ Đang nghe… (bấm để dừng)' : '🎤 Nhấn để nói'}
      </button>
      {state === 'listening' && interim && <p className="interim">“{interim}”</p>}
      {msg && <p className="mode-msg">{msg}</p>}
    </div>
  );
}

function WriteMode({ choices, channel, onChoose, recipient }: { choices: Choice[]; channel: 'talk' | 'slack' | 'email'; onChoose: (c: Choice, i: number, e?: Extra) => void; recipient?: string }) {
  const [text, setText] = useState('');
  const [msg, setMsg] = useState('');
  const submit = () => {
    const t = text.trim();
    if (t.split(/\s+/).length < 2) return setMsg('Viết ít nhất một câu ngắn nhé.');
    const review = reviewWriting(t, choices, channel, { recipient });
    const great = choices.reduce((b, c) => (c.score > b.score ? c : b), choices[0]);
    const score = review.grade === 'great' ? great.score : review.grade === 'ok' ? Math.round(great.score * 0.5) : 0;
    const choice: Choice = {
      text: t,
      score,
      rep: review.grade === 'great' ? great.rep : undefined,
      explain_vi: '',
      next: review.nearest.next ?? great.next,
      retry: review.grade === 'wrong' ? true : undefined,
    };
    onChoose(choice, -1 - Math.floor(Math.random() * 1e6), { written: t, review, bonus: review.grade === 'great' ? 5 : 0 });
  };
  return (
    <div className="write-mode">
      <p className="mode-hint">Tự viết câu trả lời bằng tiếng Anh. Game sẽ nhận xét ưu điểm, nhược điểm và gợi ý câu phù hợp.</p>
      <textarea
        value={text}
        rows={3}
        placeholder="Type your reply in English…"
        onChange={(e) => setText(e.target.value)}
        // bàn phím điện thoại bật lên: đẩy ô viết + nút Gửi vào vùng nhìn thấy
        onFocus={(e) => {
          const el = e.currentTarget;
          setTimeout(() => el.closest('.write-mode')?.scrollIntoView({ block: 'end', behavior: 'smooth' }), 350);
        }}
        onKeyDown={(e) => {
          e.stopPropagation();
          // điện thoại: Enter xuống dòng (viết email nhiều dòng), gửi bằng nút Send; gõ tiếng Việt (IME) thì bỏ qua
          if (e.nativeEvent.isComposing || MOBILE) return;
          if (e.key === 'Enter' && !e.shiftKey) {
            e.preventDefault();
            submit();
          }
        }}
      />
      <div className="write-actions">
        <button className="btn primary" onClick={submit}>
          Send ➤
        </button>
      </div>
      {msg && <p className="mode-msg">{msg}</p>}
    </div>
  );
}

/** Lớp MC song ngữ: câu tiếng Hàn (chữ Hangul + bản dịch), bấm 🔊 để nghe giọng tiếng Hàn */
function KoLine({ ko, vi, chunks }: { ko: string; vi?: string; chunks?: KoChunk[] }) {
  const [split, setSplit] = useState(false);
  return (
    <div className="ko-box">
      <div className="ko-row">
        <span className="ko-text" lang="ko">
          🇰🇷 {ko}
        </span>
        <button className="mini" onClick={() => speakKo(ko)} aria-label="Nghe tiếng Hàn">
          🔊
        </button>
      </div>
      {vi && <div className="ko-vi">{vi}</div>}
      {chunks && chunks.length > 1 && (
        <button className="link-btn" onClick={() => setSplit((x) => !x)}>
          {split ? '▲ Ẩn phân tích' : '🧩 Tách cụm tiếng Hàn'}
        </button>
      )}
      {split && chunks && (
        <div className="ko-chunks">
          {chunks.map((c, i) => (
            <span key={i} className="ko-chunk" lang="ko">
              <b>{c.ko}</b>
              <i>{c.rr}</i>
              {c.vi}
              {c.note_vi && <small>💡 {c.note_vi}</small>}
            </span>
          ))}
        </div>
      )}
    </div>
  );
}
