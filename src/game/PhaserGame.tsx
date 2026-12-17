import { useEffect, useRef } from 'react';
import Phaser from 'phaser';
import { OfficeScene } from './OfficeScene';
import { DPR, MOBILE } from './camera';
import { useGame } from '../store/gameStore';

export default function PhaserGame() {
  const ref = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!ref.current) return;
    const game = new Phaser.Game({
      type: Phaser.AUTO,
      parent: ref.current,
      pixelArt: true,
      roundPixels: true,
      backgroundColor: '#1b1f3a',
      // pixel art không cần 60–120 khung hình/giây; trên điện thoại 30 là đủ mượt và mát máy hơn nhiều
      fps: MOBILE ? { target: 30, limit: 30 } : { target: 60 },
      render: { powerPreference: 'low-power', antialias: false },
      // vẽ ở độ phân giải thật của màn hình (canvas DPR× lớn hơn, hiển thị bằng zoom 1/DPR)
      scale: { mode: Phaser.Scale.NONE, width: ref.current.clientWidth * DPR, height: ref.current.clientHeight * DPR, zoom: 1 / DPR },
      scene: [OfficeScene],
      input: { activePointers: 2 },
      // âm thanh do Web Audio riêng của game lo: không để Phaser mở thêm AudioContext chạy ngầm
      audio: { noAudio: true },
      banner: false,
    });
    const el = ref.current;
    const ro = new ResizeObserver(() => {
      const w = el.clientWidth, h = el.clientHeight;
      if (w && h) game.scale.resize(w * DPR, h * DPR);
    });
    ro.observe(el);
    // màn tiêu đề, tạo nhân vật, tổng kết ngày che kín văn phòng: dừng vẽ hẳn cho đỡ nóng máy
    const idle = (screen: string) => screen !== 'play' && screen !== 'email';
    const apply = () => {
      if (!game.isBooted) return;
      if (idle(useGame.getState().screen)) game.loop.sleep();
      else game.loop.wake();
    };
    // chỉ cho ngủ khi văn phòng đã dựng xong (cần vòng lặp chạy để tải ảnh và tạo scene)
    let ready = false;
    game.events.once('office-ready', () => {
      ready = true;
      setTimeout(apply, 0);
    });
    const unsub = useGame.subscribe((s, prev) => ready && s.screen !== prev.screen && apply());
    return () => {
      unsub();
      ro.disconnect();
      game.destroy(true);
    };
  }, []);

  return <div ref={ref} className="phaser-root" />;
}
