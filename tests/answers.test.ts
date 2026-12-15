import { describe, expect, it } from 'vitest';
import fc from 'fast-check';
import { answerScore, shuffledOrder } from '../src/systems/answers';
import { baseZoomFor, clampZoom, fitZoomFor, maxZoomFor } from '../src/game/camera';

describe('answerScore', () => {
  // Lỗi đã sửa: chọn đáp án sai (phải chọn lại) vẫn hiện "+5 XP".
  it('retry answers give 0; first try gives full score; later tries give half, never more than full', () => {
    fc.assert(
      fc.property(fc.integer({ min: -50, max: 100 }), fc.boolean(), fc.boolean(), (score, retry, firstTry) => {
        const s = answerScore({ score, retry }, firstTry);
        if (retry) return s === 0;
        if (s < 0 || s > Math.max(0, score)) return false;
        return firstTry ? s === Math.max(0, score) : s === Math.floor(Math.max(0, score) / 2);
      }),
    );
  });
});

describe('shuffledOrder', () => {
  it('is always a permutation of 0..n-1', () => {
    fc.assert(
      fc.property(fc.integer({ min: 0, max: 8 }), fc.array(fc.double({ min: 0, max: 1, noNaN: true }), { minLength: 10, maxLength: 10 }), (n, rs) => {
        let i = 0;
        const o = shuffledOrder(n, () => rs[i++ % rs.length]);
        return o.length === n && [...o].sort((a, b) => a - b).every((v, k) => v === k);
      }),
    );
  });
  // Lỗi đã sửa: đáp án tốt nhất luôn là A.
  it('every option can land in every position (best answer is not stuck at A)', () => {
    for (const n of [2, 3, 4]) {
      const seen = new Set<string>();
      for (let s = 1; s < 2000; s++) {
        let a = s * 0x9e3779b9;
        const rand = () => {
          // mulberry32
          a = (a + 0x6d2b79f5) | 0;
          let t = Math.imul(a ^ (a >>> 15), 1 | a);
          t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
          return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
        };
        const o = shuffledOrder(n, rand);
        seen.add(`${o.indexOf(0)}`);
      }
      expect(seen.size).toBe(n);
    }
  });
});

describe('camera zoom', () => {
  const size = fc.record({ w: fc.integer({ min: 200, max: 4000 }), h: fc.integer({ min: 200, max: 3000 }) });
  it('base zoom is an integer >= 2 (crisp pixel art)', () => {
    fc.assert(fc.property(size, ({ w, h }) => Number.isInteger(baseZoomFor(w, h)) && baseZoomFor(w, h) >= 2));
  });
  // Phản ví dụ fast-check tìm được: {w:2305,h:1633} → zoom mặc định 7 > giới hạn 6, nên zoom vào lại bị thu nhỏ.
  it('clamped zoom stays within [min(fit, base), max(6, base)] for any input, including NaN/∞', () => {
    fc.assert(
      fc.property(size, fc.oneof(fc.double(), fc.constant(NaN), fc.constant(Infinity)), ({ w, h }, z) => {
        const c = clampZoom(z, w, h);
        return c >= Math.min(fitZoomFor(w, h), baseZoomFor(w, h)) - 1e-9 && c <= maxZoomFor(w, h) && Number.isFinite(c);
      }),
    );
  });
  it('the default zoom is never clamped away (zooming in from default never zooms out)', () => {
    fc.assert(fc.property(size, ({ w, h }) => clampZoom(baseZoomFor(w, h), w, h) === baseZoomFor(w, h)));
  });
  it('at the overview zoom the whole map fits on screen', () => {
    fc.assert(
      fc.property(size, ({ w, h }) => {
        const z = Math.min(fitZoomFor(w, h), baseZoomFor(w, h));
        return 24 * 16 * z <= w + 1e-6 && 17 * 16 * z <= h + 1e-6;
      }),
    );
  });
});
