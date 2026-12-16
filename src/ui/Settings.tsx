import { useGame, type GuideSetting } from '../store/gameStore';
import { VIBES } from '../content/extras';

export default function Settings() {
  const settings = useGame((s) => s.settings);
  const setSetting = useGame((s) => s.setSetting);
  const setPanel = useGame((s) => s.setPanel);
  const resetDay = useGame((s) => s.resetDay);
  const resetAll = useGame((s) => s.resetAll);
  const profile = useGame((s) => s.profile);
  const setProfile = useGame((s) => s.setProfile);

  const guideOpts: { v: GuideSetting; label: string; desc: string }[] = [
    { v: 'auto', label: 'Tự động', desc: 'Giảm dần theo cấp bậc (khuyến nghị)' },
    { v: 'on', label: 'Luôn bật', desc: 'Luôn hiện hướng dẫn và giải thích tiếng Việt' },
    { v: 'off', label: 'Tắt', desc: 'Chế độ khó: chỉ tiếng Anh' },
  ];

  return (
    <div className="panel">
      <div className="panel-head">
        <h3>⚙️ Cài đặt</h3>
        <button className="close" onClick={() => setPanel('settings')}>
          ✕
        </button>
      </div>

      <h4>Hướng dẫn tiếng Việt</h4>
      <div className="radio-group">
        {guideOpts.map((o) => (
          <label key={o.v} className={settings.guide === o.v ? 'on' : ''}>
            <input type="radio" name="guide" checked={settings.guide === o.v} onChange={() => setSetting('guide', o.v)} />
            <b>{o.label}</b>
            <span>{o.desc}</span>
          </label>
        ))}
      </div>
      <p className="note">Nội dung mission luôn bằng tiếng Anh. Cài đặt này chỉ đổi phần hướng dẫn.</p>

      {profile && (
        <>
          <h4>Vibe của bạn</h4>
          <div className="vibe-grid" role="radiogroup" aria-label="Vibe">
            {VIBES.map((v) => (
              <button
                key={v.id}
                role="radio"
                aria-checked={(profile.vibe ?? 'chill') === v.id}
                className={(profile.vibe ?? 'chill') === v.id ? 'on' : ''}
                onClick={() => setProfile({ ...profile, vibe: v.id })}
              >
                {v.emoji} {v.label}
                <small>{v.desc_vi}</small>
              </button>
            ))}
          </div>
          <p className="note">Đổi câu bạn lẩm bẩm khi ngồi vào bàn, màu biển neon và tiêu đề bản tin cuối ngày.</p>
        </>
      )}

      <h4>Âm thanh</h4>
      <label className="toggle">
        <input type="checkbox" checked={settings.sound} onChange={(e) => setSetting('sound', e.target.checked)} />
        Tự động đọc câu thoại của nhân vật
      </label>
      <label className="toggle">
        <input type="checkbox" checked={settings.slowSpeech} onChange={(e) => setSetting('slowSpeech', e.target.checked)} />
        Đọc chậm (0.8x)
      </label>
      <label className="toggle">
        <input type="checkbox" checked={settings.ambience !== false} onChange={(e) => setSetting('ambience', e.target.checked)} />
        Tiếng nền văn phòng (xì xào, gõ phím…)
      </label>
      <label className={`volume${settings.ambience === false ? ' off' : ''}`}>
        <span>Âm lượng tiếng nền</span>
        <input
          type="range"
          min={0}
          max={100}
          step={5}
          value={settings.ambienceVolume ?? 50}
          disabled={settings.ambience === false}
          aria-label="Âm lượng tiếng nền"
          onChange={(e) => setSetting('ambienceVolume', Number(e.target.value))}
        />
        <b>{settings.ambienceVolume ?? 50}%</b>
      </label>

      <h4>Tiến trình</h4>
      <div className="row-btns">
        <button
          className="btn"
          onClick={() => {
            resetDay();
            setPanel('settings');
          }}
        >
          ↺ Chơi lại ngày này
        </button>
        <button
          className="btn danger"
          onClick={() => {
            if (confirm('Xóa toàn bộ tiến trình và chơi lại từ đầu?')) resetAll();
          }}
        >
          🗑 Xóa toàn bộ
        </button>
      </div>
    </div>
  );
}
