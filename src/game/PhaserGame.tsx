import { useEffect, useRef } from 'react';
import Phaser from 'phaser';
import { OfficeScene } from './OfficeScene';
import { DPR } from './camera';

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
      // vẽ ở độ phân giải thật của màn hình (canvas DPR× lớn hơn, hiển thị bằng zoom 1/DPR)
      scale: { mode: Phaser.Scale.NONE, width: ref.current.clientWidth * DPR, height: ref.current.clientHeight * DPR, zoom: 1 / DPR },
      scene: [OfficeScene],
      input: { activePointers: 2 },
      banner: false,
    });
    const el = ref.current;
    const ro = new ResizeObserver(() => {
      const w = el.clientWidth, h = el.clientHeight;
      if (w && h) game.scale.resize(w * DPR, h * DPR);
    });
    ro.observe(el);
    return () => {
      ro.disconnect();
      game.destroy(true);
    };
  }, []);

  return <div ref={ref} className="phaser-root" />;
}
