import { useEffect, useRef } from 'react';
import { CREW, crewUrl } from '../game/crew';

const cache = new Map<string, Promise<HTMLImageElement>>();
const loadImg = (src: string) => {
  let p = cache.get(src);
  if (!p) {
    p = new Promise((res, rej) => {
      const i = new Image();
      i.onload = () => res(i);
      i.onerror = rej;
      i.src = src;
    });
    cache.set(src, p);
  }
  return p;
};

/** Khung cắt phần đầu-vai từ khung "đứng yên, nhìn xuống" của sprite office-crew */
const HEAD = { x: 5, y: 2, s: 40 };

/** Chân dung pixel (cắt từ cùng sprite trên bản đồ), nền theo màu áo. `full` = vẽ toàn thân. */
export default function Portrait({ look, tint, size = 56, full = false }: { look: string; tint?: string; size?: number; full?: boolean }) {
  const ref = useRef<HTMLCanvasElement>(null);
  const w = full ? CREW.frameW : HEAD.s;
  const h = full ? CREW.frameH : HEAD.s;
  useEffect(() => {
    let alive = true;
    loadImg(crewUrl(look)).then((img) => {
      const c = ref.current?.getContext('2d');
      if (!alive || !c) return;
      c.imageSmoothingEnabled = false;
      c.clearRect(0, 0, w, h);
      if (full) c.drawImage(img, 0, 0, w, h, 0, 0, w, h);
      else c.drawImage(img, HEAD.x, HEAD.y, w, h, 0, 0, w, h);
    }, () => {});
    return () => {
      alive = false;
    };
  }, [look, full, w, h]);
  if (full) return <canvas ref={ref} className="cc-sprite" width={w} height={h} aria-hidden />;
  return (
    <span className="portrait" style={{ width: size, height: size, ['--tint' as string]: tint ?? '#5b6ee1' }}>
      <canvas ref={ref} width={w} height={h} />
    </span>
  );
}
