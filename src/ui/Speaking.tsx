// Luyện nói: nghe giọng mẫu, nói lại, xem đường ngữ điệu của mình chồng lên mẫu,
// và chữ nào máy nghe chưa rõ (kèm mẹo phát âm cho người Việt).
import { useEffect, useMemo, useRef, useState } from 'react';
import { MISSIONS } from '../content';
import type { Choice } from '../content/types';
import { useGame } from '../store/gameStore';
import { clarity, compareProsody, contour, displayWords, pronunciationTips, analyze, type Contour, type WordMark } from '../speech/prosody';
import { loadClip, playRecording, record, recorderAvailable, stopRecordingPlayback, type Recording } from '../speech/recorder';
import { listen, sttAvailable } from '../speech/stt';
import { PLAYER_VOICE, clipUrl, speak, speakKo, stopSpeaking } from '../speech/tts';

export interface Line {
  /** câu cần nói (tiếng Anh, hoặc tiếng Hàn khi lang = 'ko') */
  en: string;
  vi?: string;
  url: string;
}

/** Rõ chữ cho tiếng Hàn: so từng âm tiết Hangul (bỏ khoảng trắng, dấu câu); một từ đạt khi máy nghe ra ≥ 60% âm tiết */
export function koClarity(target: string, heard: string[]): { words: WordMark[]; score: number } {
  const syl = (t: string) => [...t.replace(/[^\uac00-\ud7a3]/g, '')];
  const words = target.split(/\s+/).filter(Boolean);
  const flat = words.flatMap((w, wi) => syl(w).map((c) => ({ c, wi })));
  let best: boolean[] = flat.map(() => false);
  for (const alt of heard) {
    const h = syl(alt);
    const L = Array.from({ length: flat.length + 1 }, () => new Array(h.length + 1).fill(0));
    for (let i = flat.length - 1; i >= 0; i--)
      for (let j = h.length - 1; j >= 0; j--) L[i][j] = flat[i].c === h[j] ? L[i + 1][j + 1] + 1 : Math.max(L[i + 1][j], L[i][j + 1]);
    const ok = flat.map(() => false);
    for (let i = 0, j = 0; i < flat.length && j < h.length; ) {
      if (flat[i].c === h[j]) { ok[i] = true; i++; j++; }
      else if (L[i + 1][j] >= L[i][j + 1]) i++;
      else j++;
    }
    if (ok.filter(Boolean).length > best.filter(Boolean).length) best = ok;
  }
  const marks = words.map((w, wi) => {
    const mine = flat.map((f, i) => (f.wi === wi ? best[i] : null)).filter((x) => x !== null);
    return { text: w, ok: !mine.length || mine.filter(Boolean).length / mine.length >= 0.6 };
  });
  return { words: marks, score: flat.length ? Math.round((best.filter(Boolean).length / flat.length) * 100) : 0 };
}

/** Câu trả lời hay nhất ở các task đã làm (có giọng mẫu, 5–24 chữ); chưa làm task nào thì lấy task ngày 1 */
export function practiceLines(completed: string[]): Line[] {
  const done = new Set(completed);
  const pick = (ok: (id: string, day: number) => boolean) => {
    const seen = new Set<string>();
    const out: Line[] = [];
    for (const m of Object.values(MISSIONS)) {
      if (!ok(m.id, m.day)) continue;
      for (const n of m.nodes) {
        if (!n.choices?.length) continue;
        const best = n.choices.reduce((b: Choice, c: Choice) => (c.score > b.score ? c : b));
        const en = best.text;
        const wc = displayWords(en).length;
        if (en.includes('\n') || wc < 5 || wc > 24 || seen.has(en)) continue;
        const url = clipUrl(PLAYER_VOICE, en);
        if (!url) continue;
        seen.add(en);
        out.push({ en, vi: best.text_vi, url });
      }
    }
    return out;
  };
  const mine = pick((id) => done.has(id));
  return mine.length >= 3 ? mine : pick((_, day) => day === 1);
}

type Phase = 'idle' | 'recording' | 'analyzing' | 'result' | 'starting';

interface Result {
  intonation: number;
  rhythm: number;
  clear: number | null;
  /** có nhận diện chữ nhưng không nghe ra chữ nào */
  deaf: boolean;
  words: WordMark[] | null;
  tips: string[];
  me: Contour;
  total: number;
  xp: number;
}

/** Tab Luyện nói. Truyền `fixed` để luyện đúng một câu (VD trong lớp tối); `lang = 'ko'` cho câu tiếng Hàn. */
export default function Speaking({ fixed, lang = 'en' }: { fixed?: Line; lang?: 'en' | 'ko' } = {}) {
  const completed = useGame((s) => s.completed);
  const slow = useGame((s) => s.settings.slowSpeech);
  const practiceWord = useGame((s) => s.practiceWord);
  const lines = useMemo(() => practiceLines(completed), [completed]);
  const [order] = useState(() => [...lines.keys()].sort(() => Math.random() - 0.5));
  const [pos, setPos] = useState(0);
  const line = fixed ?? lines[order[pos % Math.max(1, order.length)] ?? 0];
  const ko = lang === 'ko';
  const [ref, setRef] = useState<Contour | null>(null);
  const [phase, setPhase] = useState<Phase>('idle');
  const [level, setLevel] = useState(0);
  const [err, setErr] = useState('');
  const [res, setRes] = useState<Result | null>(null);
  // chế độ "tự nói": chỉ hiện ý tiếng Việt, người chơi tự nói ra tiếng Anh như ngoài đời
  const [recallPref, setRecall] = useState(() => localStorage.getItem('oq-speak-recall') === '1');
  const recall = recallPref && !fixed;
  const [shown, setShown] = useState(false);
  const rec = useRef<Recording | null>(null);
  const stopRef = useRef<(() => void) | null>(null);
  const resRef = useRef<HTMLDivElement>(null);
  // tăng mỗi khi đổi câu hoặc rời tab: lượt ghi âm cũ thấy số khác thì tự huỷ
  const seq = useRef(0);

  // tải giọng mẫu, tính sẵn đường ngữ điệu mẫu để người chơi nhìn trước
  useEffect(() => {
    seq.current++;
    stopRef.current?.();
    stopRef.current = null;
    setRef(null);
    setRes(null);
    setPhase('idle');
    setErr('');
    setShown(false);
    if (!line) return;
    let live = true;
    loadClip(line.url)
      .then((r) => live && setRef(contour(analyze(r.samples, r.sampleRate))))
      .catch(() => live && setErr('Không tải được giọng mẫu.'));
    return () => {
      live = false;
    };
  }, [line]);

  useEffect(
    () => () => {
      seq.current++;
      stopRef.current?.();
      stopRecordingPlayback();
      stopSpeaking();
    },
    [],
  );

  if (!recorderAvailable()) return <p className="vi">Trình duyệt này chưa cho ghi âm. Hãy mở game bằng Safari (iPhone) hoặc Chrome.</p>;
  if (!line) return <p className="vi">Hoàn thành vài task để có câu luyện nói nhé!</p>;

  const start = async () => {
    if (phase === 'starting' || phase === 'recording' || phase === 'analyzing') return;
    const my = ++seq.current;
    const stale = () => seq.current !== my;
    setPhase('starting');
    stopSpeaking();
    stopRecordingPlayback();
    setErr('');
    setRes(null);
    const heard: string[] = [];
    let sttDone: Promise<void> = Promise.resolve();
    let stopStt = () => {};
    try {
      const refDur = ref?.dur ?? 3;
      const r = await record({ maxSeconds: Math.min(30, refDur * 2.5 + 3), onLevel: setLevel });
      if (stale()) {
        // đã đổi câu hoặc rời tab trong lúc chờ quyền micro: tắt micro, không chấm
        r.stop();
        return;
      }
      stopRef.current = r.stop;
      setPhase('recording');
      if (sttAvailable()) {
        sttDone = new Promise<void>((resolve) => {
          stopStt = listen({
            lang: ko ? 'ko-KR' : 'en-US',
            onFinal: (alts) => heard.push(...alts),
            onError: () => resolve(),
            onEnd: () => resolve(),
          });
        });
      }
      const got = await r.done;
      stopRef.current = null;
      stopStt();
      setLevel(0);
      setPhase('analyzing');
      // đợi kết quả nhận diện chữ thêm tối đa 2 giây
      await Promise.race([sttDone, new Promise((ok) => setTimeout(ok, 2000))]);
      if (stale()) return;
      rec.current = got;
      const me = contour(analyze(got.samples, got.sampleRate));
      if (me.dur < 0.4 || !ref) {
        setErr('Chưa nghe thấy gì. Bấm 🎙️ rồi đọc to câu trên nhé.');
        setPhase('idle');
        return;
      }
      const p = compareProsody(ref, me);
      const stt = sttAvailable();
      const c = stt && heard.length ? (ko ? koClarity(line.en, heard) : clarity(line.en, heard)) : null;
      // có nhận diện chữ mà không nghe ra chữ nào: tính Rõ chữ = 0 (không để giai điệu "gánh" điểm)
      const deaf = stt && !heard.length;
      const missed = c ? c.words.filter((w) => !w.ok).map((w) => w.text) : [];
      const scores = [p.intonation, p.rhythm, ...(c ? [c.score] : deaf ? [0] : [])];
      // tự nói: nội dung (rõ chữ) quan trọng hơn giai điệu
      const free = recall && !shown && !!line.vi;
      const total = free && c
        ? Math.round(c.score * 0.6 + ((p.intonation + p.rhythm) / 2) * 0.4)
        : Math.round(scores.reduce((a, b) => a + b, 0) / scores.length);
      let xp = 0;
      if (total >= (free ? 60 : 70)) xp = practiceWord(true, `${free ? 'recall' : 'speak'}:${line.en}`);
      setRes({
        intonation: p.intonation,
        rhythm: p.rhythm,
        clear: c?.score ?? null,
        deaf,
        words: c?.words ?? null,
        tips: [...(ko ? [] : pronunciationTips(missed)), ...p.tips].slice(0, 4),
        me,
        total,
        xp,
      });
      setPhase('result');
      requestAnimationFrame(() => resRef.current?.scrollIntoView({ block: 'nearest', behavior: 'smooth' }));
    } catch (e) {
      if (stale()) return;
      stopStt();
      setLevel(0);
      setPhase('idle');
      const name = (e as Error).name;
      setErr(name === 'NotAllowedError' ? 'Bạn chưa cho phép dùng micro. Bật quyền micro cho trang này trong Cài đặt trình duyệt.' : 'Không mở được micro.');
    }
  };

  const say = (then?: () => void) => (ko ? speakKo(line.en, { then }) : speak(line.en, { voice: PLAYER_VOICE, slow, then }));
  const listenRef = () => say();
  const compare = () => {
    stopRecordingPlayback();
    say(() => rec.current && setTimeout(() => playRecording(rec.current!), 350));
  };
  const next = () => setPos((p) => p + 1);
  const hideEn = recall && !!line.vi && !shown && !res;
  const toggleRecall = () => {
    const v = !recall;
    setRecall(v);
    setShown(false);
    setRes(null);
    localStorage.setItem('oq-speak-recall', v ? '1' : '0');
  };

  return (
    <div className="speak">
      {!fixed && <div className="tabs speak-modes">
        <button className={!recall ? 'on' : ''} onClick={() => recall && toggleRecall()}>🔊 Đọc theo</button>
        <button className={recall ? 'on' : ''} onClick={() => !recall && toggleRecall()}>🧠 Tự nói</button>
      </div>}
      <p className="vi hint-small">
        {recall
          ? 'Đọc ý tiếng Việt, tự nói ra bằng tiếng Anh như đang nói với đồng nghiệp. Không cần giống y câu mẫu, chữ đỏ là chỗ khác câu mẫu.'
          : 'Nghe mẫu 🔊, rồi bấm 🎙️ và đọc to theo đúng giai điệu. Đường tím là ngữ điệu mẫu, đường cam là của bạn.'}
      </p>
      <div className="speak-card">
        <div className="speak-en">
          {hideEn ? (
            <button className="link-btn" onClick={() => setShown(true)}>👁 Xem câu mẫu</button>
          ) : res?.words
            ? res.words.map((w, i) => (
                <span key={i} className={w.ok ? 'w-ok' : 'w-miss'}>
                  {w.text}{' '}
                </span>
              ))
            : line.en}
        </div>
        {line.vi && <div className="vi speak-vi">{line.vi}</div>}
      </div>
      {!hideEn && <PitchChart ref_={ref} me={res?.me ?? null} />}
      <div className="row-btns speak-btns">
        {!hideEn && (
          <button className="btn" onClick={listenRef} disabled={phase === 'recording'}>
            🔊 Nghe mẫu
          </button>
        )}
        {phase === 'recording' ? (
          <button className="btn rec-on" onClick={() => stopRef.current?.()}>
            ⏹ Dừng <span className="meter" style={{ width: `${Math.round(level * 100)}%` }} />
          </button>
        ) : (
          <button className="btn primary" onClick={start} disabled={phase === 'analyzing' || phase === 'starting' || !ref}>
            {phase === 'starting' ? '⏳ Mở micro…' : phase === 'analyzing' ? '⏳ Đang chấm…' : res ? '🎙️ Nói lại' : '🎙️ Nói'}
          </button>
        )}
      </div>
      {err && <p className="vi speak-err">{err}</p>}
      {res && (
        <div className="speak-res" ref={resRef}>
          <div className="speak-scores">
            <Score label="Ngữ điệu" v={res.intonation} />
            <Score label="Nhịp & tốc độ" v={res.rhythm} />
            {res.clear !== null ? <Score label="Rõ chữ" v={res.clear} /> : <div className="score na">{res.deaf ? 'Rõ chữ: máy chưa nghe ra chữ nào (0), thử nói to và gần micro hơn' : 'Rõ chữ: trình duyệt chưa hỗ trợ'}</div>}
          </div>
          <p className="speak-total">
            {res.total >= 85 ? '🌟 Nghe như người bản xứ!' : res.total >= 70 ? '👍 Tốt lắm!' : res.total >= 50 ? '🙂 Khá rồi, thử lại nhé' : '💪 Nghe mẫu thêm vài lần rồi thử lại'}{' '}
            <b>{res.total}/100</b>
            {res.xp > 0 && <span className="xp-pill">+{res.xp} XP</span>}
          </p>
          {res.words && res.words.some((w) => !w.ok) && <p className="vi hint-small">Chữ màu đỏ: máy chưa nghe ra, đọc rõ hơn ở các chữ đó.</p>}
          {res.tips.length > 0 && (
            <ul className="speak-tips">
              {res.tips.map((t) => (
                <li key={t}>{t}</li>
              ))}
            </ul>
          )}
          <div className="row-btns">
            <button className="btn" onClick={() => rec.current && playRecording(rec.current)}>
              ▶ Nghe lại mình
            </button>
            <button className="btn" onClick={compare}>
              🔁 Mẫu rồi mình
            </button>
          </div>
        </div>
      )}
      {!fixed && <button className="link-btn" onClick={next} disabled={phase === 'recording' || phase === 'analyzing' || phase === 'starting'}>
        Câu khác ›
      </button>}
    </div>
  );
}

function Score({ label, v }: { label: string; v: number }) {
  return (
    <div className="score">
      <span>{label}</span>
      <div className="bar">
        <i style={{ width: `${v}%`, background: v >= 70 ? '#4ad991' : v >= 50 ? '#ffcf4a' : '#ff7a7a' }} />
      </div>
      <b>{v}</b>
    </div>
  );
}

/** Vẽ đường ngữ điệu mẫu (tím) và của người chơi (cam); cột mờ là độ nhấn (to/nhỏ) của giọng mẫu */
function PitchChart({ ref_, me }: { ref_: Contour | null; me: Contour | null }) {
  const cv = useRef<HTMLCanvasElement>(null);
  useEffect(() => {
    const c = cv.current;
    if (!c) return;
    const dpr = Math.min(2, window.devicePixelRatio || 1);
    const w = c.clientWidth || 300, h = c.clientHeight || 110;
    c.width = w * dpr;
    c.height = h * dpr;
    const g = c.getContext('2d');
    if (!g) return;
    g.setTransform(dpr, 0, 0, dpr, 0, 0);
    g.clearRect(0, 0, w, h);
    g.strokeStyle = 'rgba(255,255,255,.12)';
    g.beginPath();
    g.moveTo(0, h / 2);
    g.lineTo(w, h / 2);
    g.stroke();
    if (!ref_) {
      g.fillStyle = 'rgba(255,255,255,.5)';
      g.font = '12px sans-serif';
      g.fillText('Đang tải giọng mẫu…', 10, h / 2 - 6);
      return;
    }
    const n = ref_.pitch.length;
    const x = (i: number) => (i / (n - 1)) * (w - 8) + 4;
    const y = (st: number) => h / 2 - Math.max(-9, Math.min(9, st)) * (h / 20);
    g.fillStyle = 'rgba(167,139,250,.16)';
    ref_.energy.forEach((e, i) => {
      const bh = e * h * 0.9;
      g.fillRect(x(i) - (w / n) / 2, h - bh, w / n, bh);
    });
    const draw = (c2: Contour, color: string, width: number) => {
      g.strokeStyle = color;
      g.lineWidth = width;
      g.lineCap = 'round';
      g.lineJoin = 'round';
      g.beginPath();
      let pen = false;
      // nối liền các khoảng ngắt rất ngắn (phụ âm vô thanh giữa hai âm) cho đường nhìn liền mạch
      const on = c2.voiced.map((v, i) => v || (c2.voiced.slice(Math.max(0, i - 3), i).some(Boolean) && c2.voiced.slice(i + 1, i + 4).some(Boolean)));
      c2.pitch.forEach((st, i) => {
        if (!on[i]) {
          pen = false;
          return;
        }
        if (pen) g.lineTo(x(i), y(st));
        else g.moveTo(x(i), y(st));
        pen = true;
      });
      g.stroke();
    };
    draw(ref_, '#a78bfa', 4);
    if (me) draw(me, '#ff9a4a', 2.5);
  }, [ref_, me]);
  return <canvas ref={cv} className="pitch-chart" aria-label="Đường ngữ điệu" />;
}
