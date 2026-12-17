import { VocabChip } from './WordCard';
import { useEffect, useMemo, useState } from 'react';
import { useGame } from '../store/gameStore';
import { dayDef, hasNextDay, missionsOfDay, progressOf, xpShortForTomorrowReview } from '../systems/missions';
import { levelFromXp } from '../systems/progression';
import { STAGES, MISSIONS, NPCS } from '../content';
import { speak, stopSpeaking, ttsAvailable, voiceForSender } from '../speech/tts';
import { PlayerPortrait } from './Portrait';
import { EveningCard } from './Evening';
import { buildRecap } from '../systems/recap';
import { VIBES } from '../content/extras';
import type { PlayerProfile } from '../content/types';

export function TitleScreen() {
  const setScreen = useGame((s) => s.setScreen);
  const hasSave = useGame((s) => s.completed.length > 0 || s.xp > 0);
  const profile = useGame((s) => s.profile);
  return (
    <div className="overlay title-screen">
      <div className="sparkles" aria-hidden>
        {Array.from({ length: 14 }, (_, k) => (
          <i key={k} style={{ left: `${(k * 37) % 100}%`, top: `${(k * 53) % 100}%`, animationDelay: `${(k % 7) * 0.4}s` }} />
        ))}
      </div>
      <div className="title-card">
        <div className="sun" aria-hidden />
        <div className="studio px-font">SUNSHINE SOFTWARE PRESENTS</div>
        <div className="logo px-font">
          OFFICE
          <br />
          QUEST
        </div>
        <p className="subtitle">Học tiếng Anh IT: từ Thực tập sinh đến Giám đốc dự án</p>
        <p className="tagline-fun">“Survive until Director. Or at least until lunch.”</p>
        <ol className="ladder">
          {STAGES.map((s) => (
            <li key={s.stage}>
              <span className="px-font">{s.stage}</span> {s.title}
              <em style={{ width: `${s.stage * 10}%` }} />
            </li>
          ))}
        </ol>
        <button className="btn primary big" onClick={() => setScreen(!profile ? 'character' : hasSave ? 'play' : 'tutorial')}>
          {hasSave ? `▶ Tiếp tục${profile ? ` · ${profile.name}` : ''}` : '▶ Bắt đầu đi làm'}
        </button>
        {profile && (
          <button className="btn ghost" onClick={() => setScreen('character')}>
            Đổi nhân vật
          </button>
        )}
        {hasSave && (
          <button className="btn ghost" onClick={() => setScreen('tutorial')}>
            Xem lại hướng dẫn
          </button>
        )}
      </div>
    </div>
  );
}

const SKINS = ['#fbe6d4', '#f6dcc4', '#f0cfae', '#e8bf98', '#d9a77c', '#b98361'];
/** Ngoại hình người chơi chọn được: mọi ngoại hình office-crew, trừ của nhân vật chính */
const HAIRS = ['#1a1a1a', '#3b2314', '#6b4226', '#a0522d', '#c9a227', '#8a8fa8'];
const SHIRTS = ['#5b6ee1', '#4ec9b0', '#ff7a6b', '#ffcf4a', '#9b6be0', '#f4f1ea', '#2f3b52'];
const HAIR_STYLES: [PlayerProfile['hairStyle'], string][] = [['short', 'Ngắn'], ['spiky', 'Dựng'], ['bun', 'Búi'], ['long', 'Dài']];

function Swatches({ label, value, options, onPick }: { label: string; value: string; options: string[]; onPick: (c: string) => void }) {
  return (
    <div className="cc-row">
      <span className="cc-label">{label}</span>
      <div className="cc-swatches" role="radiogroup" aria-label={label}>
        {options.map((c) => (
          <button key={c} role="radio" aria-checked={value === c} aria-label={c} className={value === c ? 'on' : ''} style={{ background: c }} onClick={() => onPick(c)} />
        ))}
      </div>
    </div>
  );
}
export const NAME_MAX = 14;
/** Nickname hợp lệ: bỏ khoảng trắng thừa, tối đa NAME_MAX ký tự */
export const cleanName = (n: string) => {
  // cắt theo ký tự hiển thị (emoji ghép không bị cắt đôi), rồi mới bỏ khoảng trắng hai đầu
  const t = n.replace(/\s+/g, ' ').trim();
  const Seg = (Intl as unknown as { Segmenter?: new (l?: string, o?: { granularity: string }) => { segment: (s: string) => Iterable<{ segment: string }> } }).Segmenter;
  const chars = Seg ? Array.from(new Seg(undefined, { granularity: 'grapheme' }).segment(t), (x) => x.segment) : Array.from(t);
  return chars.slice(0, NAME_MAX).join('').trim();
};

export function CharacterScreen() {
  const s = useGame();
  const [p, setP] = useState<PlayerProfile>(
    s.profile ?? { name: '', gender: 'male', skin: SKINS[1], hair: '#1a1a1a', hairStyle: 'short', shirt: '#5b6ee1', glasses: false, vibe: 'chill' },
  );
  const set = (patch: Partial<PlayerProfile>) => setP((q) => ({ ...q, ...patch }));
  const name = cleanName(p.name);
  const hasSave = s.completed.length > 0 || s.xp > 0;
  return (
    <div className="overlay">
      <div className="modal character">
        <h2 className="px-font">NEW HIRE</h2>
        <p className="cc-sub">Tạo nhân vật: nhân viên mới của Sunshine Software là ai?</p>
        <div className="cc-body">
          <div className="cc-preview">
            <PlayerPortrait profile={p} full />
            <div className="cc-badge">
              <b>{name || 'Your name'}</b>
              <span>Intern I</span>
            </div>
          </div>
          <div className="cc-form">
            <label className="cc-row">
              <span className="cc-label">Nickname</span>
              <input
                className="cc-name"
                value={p.name}
                maxLength={NAME_MAX + 4}
                placeholder="VD: Mai, Tony, Linh..."
                onChange={(e) => set({ name: e.target.value })}
                autoFocus
              />
            </label>
            <div className="cc-row">
              <span className="cc-label">Giới tính</span>
              <div className="seg" role="radiogroup" aria-label="Giới tính">
                {(['male', 'female'] as const).map((g) => (
                  <button
                    key={g}
                    role="radio"
                    aria-checked={p.gender === g}
                    className={p.gender === g ? 'on' : ''}
                    onClick={() => set({ gender: g, hairStyle: g === 'female' ? 'long' : 'short' })}
                  >
                    {g === 'male' ? '♂ Nam' : '♀ Nữ'}
                  </button>
                ))}
              </div>
            </div>
            <Swatches label="Màu da" value={p.skin} options={SKINS} onPick={(skin) => set({ skin })} />
            <div className="cc-row">
              <span className="cc-label">Kiểu tóc</span>
              <div className="seg" role="radiogroup" aria-label="Kiểu tóc">
                {HAIR_STYLES.map(([v, t]) => (
                  <button key={v} role="radio" aria-checked={p.hairStyle === v} className={p.hairStyle === v ? 'on' : ''} onClick={() => set({ hairStyle: v })}>
                    {t}
                  </button>
                ))}
              </div>
            </div>
            <Swatches label="Màu tóc" value={p.hair} options={HAIRS} onPick={(hair) => set({ hair })} />
            <Swatches label="Màu áo" value={p.shirt} options={SHIRTS} onPick={(shirt) => set({ shirt })} />
            <div className="cc-row">
              <span className="cc-label">Kính</span>
              <div className="seg" role="radiogroup" aria-label="Kính">
                {[false, true].map((v) => (
                  <button key={String(v)} role="radio" aria-checked={p.glasses === v} className={p.glasses === v ? 'on' : ''} onClick={() => set({ glasses: v })}>
                    {v ? '👓 Có' : 'Không'}
                  </button>
                ))}
              </div>
            </div>
            <div className="cc-row vibe-row">
              <span className="cc-label">Vibe</span>
              <div className="vibe-grid" role="radiogroup" aria-label="Vibe">
                {VIBES.map((v) => (
                  <button key={v.id} role="radio" aria-checked={(p.vibe ?? 'chill') === v.id} className={(p.vibe ?? 'chill') === v.id ? 'on' : ''} onClick={() => set({ vibe: v.id })}>
                    {v.emoji} {v.label}
                    <small>{v.desc_vi}</small>
                  </button>
                ))}
              </div>
            </div>
          </div>
        </div>
        <button
          className="btn primary wide"
          disabled={!name}
          onClick={() => {
            s.setProfile({ ...p, name });
            s.setScreen(s.profile && hasSave ? 'title' : hasSave ? 'play' : 'tutorial');
          }}
        >
          {name ? `Xong, mình là ${name} →` : 'Nhập nickname để tiếp tục'}
        </button>
      </div>
    </div>
  );
}

const TUTORIAL = [
  {
    icon: '🏢',
    title: 'Chào mừng đến Sunshine Software!',
    body: (
      <>
        Bạn là <b>thực tập sinh</b> mới của một công ty phần mềm. Mỗi ngày bạn đi làm, nói chuyện với đồng nghiệp,
        hoàn thành task để nhận <b>XP</b> và thăng tiến qua <b>10 cấp bậc</b>, từ Intern đến Director of Delivery.
      </>
    ),
  },
  {
    icon: '🎮',
    title: 'Cách điều khiển',
    body: (
      <>
        <b>Máy tính:</b> phím mũi tên hoặc W A S D để đi, <b>Space</b> để nói chuyện, phím <b>1 2 3</b> để chọn câu trả lời.
        <br />
        <b>Điện thoại:</b> chạm vào sàn để đi tới đó, chạm vào nhân vật để nói chuyện.
        <br />
        <b>Xem bản đồ:</b> kéo để nhìn khắp văn phòng, chụm 2 ngón (hoặc lăn chuột) để phóng to/thu nhỏ, bấm 🗺️ để xem toàn cảnh.
        <br />
        <b>Luyện nghe:</b> khi chọn câu trả lời, game sẽ đọc to câu đó.
        <br />
        <b>Luyện nói & viết:</b> lên Intern II mở chế độ 🎤 Nói, Intern III mở chế độ ⌨️ tự viết câu trả lời.
        <br />
        Nhân vật có dấu <span className="mk main">!</span> đang có task chính, dấu <span className="mk side">…</span> là task phụ.
      </>
    ),
  },
  {
    icon: '🇬🇧',
    title: 'Học tiếng Anh như đi làm thật',
    body: (
      <>
        Mọi hội thoại, email và task đều <b>100% tiếng Anh chuyên ngành IT</b>. Đừng lo, ở giai đoạn đầu:
        <br />💡 <b>Hướng dẫn tiếng Việt</b> luôn hiện để giải thích tình huống.
        <br />🇻🇳 Bấm <b>Dịch</b> nếu không hiểu câu nói của nhân vật.
        <br />🔊 Bấm <b>Listen</b> để nghe phát âm.
        <br />
        Càng lên cao, phần tiếng Việt càng ít đi, giống như bạn đang làm ở công ty nước ngoài thật!
      </>
    ),
  },
  {
    icon: '🌙',
    title: 'Sau giờ làm: lớp tối & luyện nói',
    body: (
      <>
        Cuối mỗi ngày, màn tổng kết có thẻ <b>🌙 Đi học tối</b> (không bắt buộc, mỗi tối 1 bài):
        <br />🥂 <b>The Ivory Room</b>: tiếng Anh lịch thiệp, tinh tế, đầy EQ.
        <br />🎤 <b>Stage &amp; Mic</b>: dẫn chương trình song ngữ Hàn–Anh cho sự kiện.
        <br />
        Lớp tối có <b>điểm và chứng chỉ riêng</b>, không ảnh hưởng XP thăng chức.
        <br />
        🎙️ Vào <b>📖 Sổ tay › Luyện nói</b> để đọc theo giọng mẫu: game chấm ngữ điệu, nhịp và độ rõ chữ.
      </>
    ),
  },
];

export function Tutorial() {
  const [i, setI] = useState(0);
  const setScreen = useGame((s) => s.setScreen);
  const step = TUTORIAL[i];
  const last = i === TUTORIAL.length - 1;
  return (
    <div className="overlay">
      <div className="modal tutorial">
        <div className="tut-icon"><span>{step.icon}</span></div>
        <h2>{step.title}</h2>
        <p>{step.body}</p>
        <div className="dots">
          {TUTORIAL.map((_, k) => (
            <i key={k} className={k === i ? 'on' : ''} />
          ))}
        </div>
        <div className="row-btns">
          {i > 0 && (
            <button className="btn" onClick={() => setI(i - 1)}>
              ← Quay lại
            </button>
          )}
          <button className="btn primary" onClick={() => (last ? setScreen('email') : setI(i + 1))}>
            {last ? 'Vào làm thôi! →' : 'Tiếp →'}
          </button>
        </div>
      </div>
    </div>
  );
}

export function MorningEmail() {
  const day = useGame((s) => s.day);
  const setScreen = useGame((s) => s.setScreen);
  const guide = useGame((s) => s.settings.guide);
  const slow = useGame((s) => s.settings.slowSpeech);
  const [vi, setVi] = useState(guide !== 'off');
  const email = dayDef(day).email;
  const profile = useGame((s) => s.profile);
  const sound = useGame((s) => s.settings.sound);
  const voice = voiceForSender(email.from, Object.values(NPCS));
  // email buổi sáng tự đọc như tin nhắn Slack; đóng email thì dừng đọc
  useEffect(() => {
    if (sound && ttsAvailable()) speak(email.body.join(' '), { voice, slow: useGame.getState().settings.slowSpeech });
    return () => stopSpeaking();
  }, [day, sound]); // eslint-disable-line react-hooks/exhaustive-deps
  return (
    <div className="overlay">
      <div className="modal email">
        <div className="email-bar">
          <span className="mail-ico">📧</span>
          <span className="px-font">INBOX</span>
          <span className="email-when">Day {day} · 09:00</span>
        </div>
        <div className="email-meta">
          <div>
            <b>From:</b> {email.from}
          </div>
          {profile && (
            <div>
              <b>To:</b> {profile.name}
            </div>
          )}
          <div>
            <b>Subject:</b> {email.subject}
          </div>
        </div>
        <div className="email-body">
          {email.body.map((p, k) => (
            <p key={k}>{p}</p>
          ))}
        </div>
        <div className="tools">
          {ttsAvailable() && <button onClick={() => speak(email.body.join(' '), { voice, slow })}>🔊 Listen</button>}
          <button className={vi ? 'on' : ''} onClick={() => setVi(!vi)}>
            💡 Hướng dẫn
          </button>
        </div>
        {vi && <div className="tip">💡 {email.guide_vi}</div>}
        <button className="btn primary wide" onClick={() => setScreen('play')}>
          Start working →
        </button>
      </div>
    </div>
  );
}

export function EndOfDay() {
  const s = useGame();
  const day = dayDef(s.day);
  const lv = levelFromXp(s.xp, s.stage);
  const promoted = day.missions.some((id) => MISSIONS[id]?.kind === 'review' && MISSIONS[id].stage < STAGES.length && s.completed.includes(id));
  const acc = s.dayStats.answers ? Math.round((s.dayStats.firstTry / s.dayStats.answers) * 100) : 0;
  const dayVocab = [...new Set(day.missions.flatMap((id) => MISSIONS[id]?.vocab ?? []))].filter((v) => s.vocab.includes(v));
  const sideDone = day.missions.filter((id) => MISSIONS[id]?.kind === 'side' && s.completed.includes(id)).length;

  return (
    <div className="overlay">
      <div className="modal eod">
        <div className="px-font eod-title">DAY {s.day} COMPLETE!</div>
        <p className="vi">
          Bạn đã hoàn thành &quot;{day.title_vi}&quot;.{hasNextDay(s.day) ? ' Hẹn gặp lại vào ngày mai!' : ''}
        </p>
        <div className="stats">
          <div>
            <b>+{s.dayStats.xp}</b>
            <span>XP hôm nay</span>
          </div>
          <div>
            <b>{acc}%</b>
            <span>Đúng ngay lần đầu</span>
          </div>
          <div>
            <b>{dayVocab.length}</b>
            <span>Từ vựng mới</span>
          </div>
          <div>
            <b>{s.dayStats.translations}</b>
            <span>Lần bấm Dịch</span>
          </div>
        </div>
        <EveningCard />
        <TodayAtSunshine />
        {promoted && <div className="promo">🎉 PROMOTED! Chúc mừng bạn đã lên {STAGES[s.stage - 1].title} ({STAGES[s.stage - 1].title_vi})!</div>}
        <div className="eod-level">
          🎖 <b>{lv.label}</b> · {lv.title_vi}
          <div className="rep">
            🤝 Team {s.rep.team >= 0 ? '+' : ''}
            {s.rep.team} · 👔 Boss {s.rep.boss >= 0 ? '+' : ''}
            {s.rep.boss}
            {sideDone ? ' · ☕ Đã làm task phụ' : ''}
          </div>
        </div>
        <div className="vocab-earned">
          {dayVocab.map((v) => (
            <VocabChip key={v} id={v} />
          ))}
        </div>
        {xpShortForTomorrowReview(progressOf(s)) > 0 && (
          <div className="promo warn">
            ⭐ Mai là Performance Review: còn thiếu ~{xpShortForTomorrowReview(progressOf(s))} XP. Mai vào 📖 Sổ tay › Luyện thêm được x3 XP mỗi câu đúng, hoặc làm side task.
          </div>
        )}
        <div className="next-day">
          🔜 {day.next_vi}
        </div>
        <div className="row-btns primary-first modal-foot">
          {hasNextDay(s.day) ? (
            <button className="btn primary" onClick={() => s.startNextDay()}>
              ▶ Bắt đầu Day {s.day + 1}
            </button>
          ) : (
            <button className="btn primary" onClick={() => s.setScreen('play')}>
              Dạo quanh văn phòng
            </button>
          )}
          <ReplayButton day={s.day} onReplay={() => s.resetDay()} />
        </div>
      </div>
    </div>
  );
}

/** Chơi lại ngày: bấm 2 lần mới xoá tiến độ, tránh bấm nhầm cạnh nút Day mới */
function ReplayButton({ day, onReplay }: { day: number; onReplay: () => void }) {
  const [armed, setArmed] = useState(false);
  useEffect(() => {
    if (!armed) return;
    const t = setTimeout(() => setArmed(false), 3500);
    return () => clearTimeout(t);
  }, [armed]);
  return (
    <button className={`btn${armed ? ' danger' : ''}`} onClick={() => (armed ? onReplay() : setArmed(true))}>
      {armed ? `Chắc chưa? Bấm lần nữa để chơi lại` : `↺ Chơi lại Day ${day}`}
    </button>
  );
}

/** Bản tin vui cuối ngày, chọn theo số liệu thật của hôm nay */
function TodayAtSunshine() {
  const day = useGame((s) => s.day);
  const profile = useGame((s) => s.profile);
  const st = useGame((s) => s.dayStats);
  const guide = useGame((s) => s.settings.guide);
  const completed = useGame((s) => s.completed);
  const slackDms = useMemo(() => missionsOfDay(day).filter((m) => m.channel === 'slack' && completed.includes(m.id)).length, [day, completed]);
  const r = useMemo(() => buildRecap(day, profile?.name ?? 'The intern', profile?.vibe, { ...st, slackDms }), [day, profile, st, slackDms]);
  const [more, setMore] = useState(false);
  const lines = more ? r.lines : r.lines.slice(0, 2);
  return (
    <div className="recap">
      <div className="recap-mast">
        <span className="px-font">TODAY AT SUNSHINE</span>
        <small>Day {day} · {r.title}</small>
      </div>
      <h4>
        {r.headline.en}
        {guide !== 'off' && <small>{r.headline.vi}</small>}
      </h4>
      <ul>
        {lines.map((l, i) => (
          <li key={i}>
            {l.en}
            {guide !== 'off' && <small>{l.vi}</small>}
          </li>
        ))}
      </ul>
      {r.lines.length > 2 && (
        <button className="link-btn" onClick={() => setMore((m) => !m)}>
          {more ? 'Thu gọn ▴' : `Xem thêm ${r.lines.length - 2} tin ▾`}
        </button>
      )}
    </div>
  );
}
