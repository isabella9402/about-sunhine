import { useEffect, useRef } from 'react';
import Phaser from 'phaser';
import { OfficeScene } from './OfficeScene';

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
      scale: { mode: Phaser.Scale.RESIZE, width: '100%', height: '100%' },
      scene: [OfficeScene],
      input: { activePointers: 2 },
      banner: false,
    });
    return () => game.destroy(true);
  }, []);

  return <div ref={ref} className="phaser-root" />;
}
