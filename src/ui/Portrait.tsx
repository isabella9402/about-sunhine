import { useEffect, useRef } from 'react';
import { drawCharacter } from '../game/art';
import type { CharacterPalette } from '../content/types';

/** Chân dung pixel NPC (vẽ lại từ cùng hàm vẽ nhân vật trên bản đồ) */
export default function Portrait({ palette, size = 48 }: { palette: CharacterPalette; size?: number }) {
  const ref = useRef<HTMLCanvasElement>(null);
  useEffect(() => {
    const c = ref.current?.getContext('2d');
    if (!c) return;
    c.imageSmoothingEnabled = false;
    c.fillStyle = '#5b6ee1';
    c.fillRect(0, 0, 16, 16);
    c.fillStyle = '#6f80ea';
    c.fillRect(0, 0, 16, 6);
    drawCharacter(c, 0, 2, palette, 'down', 0);
  }, [palette]);
  return <canvas ref={ref} width={16} height={16} className="portrait" style={{ width: size, height: size }} />;
}
