import { VocabChip } from './WordCard';
import { useState } from 'react';
import { useGame } from '../store/gameStore';
import { dayDef, hasNextDay } from '../systems/missions';
import { levelFromXp } from '../systems/progression';
import { STAGES, MISSIONS, NPCS } from '../content';
import { speak, ttsAvailable } from '../speech/tts';
import { CREW, LOOKS, bodyOf, defaultLook, isLook } from '../game/crew';
import Portrait from './Portrait';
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

const SKINS = ['#f3d9c0', '#f1c27d', '#e8b796', '#d9a066', '#c68642', '#8d5524'];
/** Ngoại hình người chơi chọn được: mọi ngoại hình office-crew, trừ của nhân vật chính */
const PLAYER_LOOKS = LOOKS.filter((l) => !('extra' in CREW.looks[l]) && !Object.values(NPCS).some((n) => n.look === l));
export const NAME_MAX = 14;
/** Nickname hợp lệ: bỏ khoảng trắng thừa, tối đa NAME_MAX ký tự */
export const cleanName = (n: string) => n.replace(/\s+/g, ' ').trim().slice(0, NAME_MAX);

export function CharacterScreen() {
  const s = useGame();
  const [p, setP] = useState<PlayerProfile>(
    s.profile ?? { name: '', gender: 'male', skin: SKINS[1], hair: '#1a1a1a', hairStyle: 'short', shirt: '#5b6ee1', glasses: false, look: defaultLook('male') },
  );
  const set = (patch: Partial<PlayerProfile>) => setP((q) => ({ ...q, ...patch }));
  const name = cleanName(p.name);
  const hasSave = s.completed.length > 0 || s.xp > 0;
  const look = isLook(p.look) ? p.look : defaultLook(p.gender);
  const choices = PLAYER_LOOKS.filter((l) => bodyOf(l) === (p.gender === 'female' ? 'F' : 'M'));
  return (
    <div className="overlay">
      <div className="modal character">
        <h2 className="px-font">NEW HIRE</h2>
        <p className="cc-sub">Tạo nhân vật: nhân viên mới của Sunshine Software là ai?</p>
        <div className="cc-body">
          <div className="cc-preview">
            <Portrait look={look} full />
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
                    onClick={() => set({ gender: g, look: defaultLook(g) })}
                  >
                    {g === 'male' ? '♂ Nam' : '♀ Nữ'}
                  </button>
                ))}
              </div>
            </div>
            <div className="cc-row cc-looks-row">
              <span className="cc-label">Ngoại hình</span>
              <div className="cc-looks" role="radiogroup" aria-label="Ngoại hình">
                {choices.map((l) => (
                  <button key={l} role="radio" aria-checked={look === l} aria-label={CREW.looks[l].role} title={CREW.looks[l].role} className={look === l ? 'on' : ''} onClick={() => set({ look: l })}>
                    <Portrait look={l} size={40} />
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
            s.setProfile({ ...p, name, look });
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
          {ttsAvailable() && <button onClick={() => speak(email.body.join(' '), { slow })}>🔊 Listen</button>}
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
  const promoted = day.missions.some((id) => MISSIONS[id]?.kind === 'review' && s.completed.includes(id));
  const acc = s.dayStats.answers ? Math.round((s.dayStats.firstTry / s.dayStats.answers) * 100) : 0;
  const dayVocab = [...new Set(day.missions.flatMap((id) => MISSIONS[id]?.vocab ?? []))].filter((v) => s.vocab.includes(v));
  const sideDone = day.missions.filter((id) => MISSIONS[id]?.kind === 'side' && s.completed.includes(id)).length;

  return (
    <div className="overlay">
      <div className="modal eod">
        <div className="px-font eod-title">DAY {s.day} COMPLETE!</div>
        <p className="vi">Bạn đã hoàn thành &quot;{day.title_vi}&quot;. Hẹn gặp lại vào ngày mai!</p>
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
        <div className="next-day">
          🔜 {day.next_vi}
          {hasNextDay(s.day) ? '' : ' (sắp ra mắt)'}
        </div>
        <div className="row-btns">
          <button className="btn" onClick={() => s.resetDay()}>
            ↺ Chơi lại Day {s.day}
          </button>
          {hasNextDay(s.day) ? (
            <button className="btn primary" onClick={() => s.startNextDay()}>
              ▶ Bắt đầu Day {s.day + 1}
            </button>
          ) : (
            <button className="btn primary" onClick={() => s.setScreen('play')}>
              Dạo quanh văn phòng
            </button>
          )}
        </div>
      </div>
    </div>
  );
}
