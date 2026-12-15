import { useEffect, useRef } from 'react';
import { CHAR_H, CHAR_W, drawCharacter, outlineRegion } from '../game/art';
import type { CharacterPalette } from '../content/types';

/** Chân dung pixel (vẽ lại từ cùng hàm vẽ nhân vật trên bản đồ), nền theo màu áo. */
export default function Portrait({ palette, size = 56 }: { palette: CharacterPalette; size?: number }) {
  const ref = useRef<HTMLCanvasElement>(null);
  useEffect(() => {
    const c = ref.current?.getContext('2d');
    if (!c) return;
    const off = document.createElement('canvas');
    off.width = CHAR_W;
    off.height = CHAR_H;
    const oc = off.getContext('2d');
    if (!oc) return;
    drawCharacter(oc, 0, 0, palette, 'down', 0);
    outlineRegion(oc, 0, 0, CHAR_W, CHAR_H);
    c.imageSmoothingEnabled = false;
    c.clearRect(0, 0, 16, 16);
    c.drawImage(off, 0, 0, CHAR_W, 14, 0, 2, CHAR_W, 14);
  }, [palette]);
  return (
    <span className="portrait" style={{ width: size, height: size, ['--tint' as string]: palette.shirt }}>
      <canvas ref={ref} width={16} height={16} />
    </span>
  );
}
