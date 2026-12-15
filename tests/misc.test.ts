import { describe, expect, it } from 'vitest';
import fc from 'fast-check';
import { readFileSync } from 'node:fs';
import { bus } from '../src/bus';

// Lỗi đã sửa: hộp thoại không đóng vì cảnh Phaser đã hủy vẫn còn đăng ký nghe sự kiện (React StrictMode).
// Bất biến nền tảng: hủy đăng ký xong thì handler không bao giờ được gọi nữa, và không ảnh hưởng handler khác.
describe('event bus', () => {
  it('unsubscribed handlers are never called; others keep receiving', () => {
    fc.assert(
      fc.property(fc.array(fc.tuple(fc.nat(4), fc.boolean()), { minLength: 1, maxLength: 30 }), (ops) => {
        const calls = new Map<number, number>();
        const unsubs = new Map<number, () => void>();
        const live = new Set<number>();
        let id = 0;
        for (const [, sub] of ops) {
          if (sub || live.size === 0) {
            const me = id++;
            calls.set(me, 0);
            unsubs.set(me, bus.on('interact', () => calls.set(me, calls.get(me)! + 1)));
            live.add(me);
          } else {
            const victim = [...live][0];
            unsubs.get(victim)!();
            live.delete(victim);
          }
        }
        const before = new Map(calls);
        bus.emit('interact');
        const ok = [...calls].every(([k, v]) => v === before.get(k)! + (live.has(k) ? 1 : 0));
        unsubs.forEach((u) => u()); // dọn dẹp
        return ok;
      }),
    );
  });
});

// Lỗi đã sửa: viền vàng "dính" trên đáp án sau khi chạm trên điện thoại (:hover dính trên màn hình cảm ứng).
describe('styles', () => {
  it('every :hover rule is wrapped in @media (hover: hover)', () => {
    let css = readFileSync('src/styles.css', 'utf8').replace(/\/\*[\s\S]*?\*\//g, '');
    // bỏ các khối @media (hover: hover) { ... } (đếm ngoặc)
    for (let i = css.indexOf('@media (hover: hover)'); i >= 0; i = css.indexOf('@media (hover: hover)')) {
      let depth = 0;
      let j = css.indexOf('{', i);
      for (; j < css.length; j++) {
        if (css[j] === '{') depth++;
        else if (css[j] === '}' && --depth === 0) break;
      }
      css = css.slice(0, i) + css.slice(j + 1);
    }
    expect(css.match(/[^\n{}]*:hover[^{]*/g) ?? []).toEqual([]);
  });
});
