// Quy tắc chấm điểm và xáo đáp án (thuần, kiểm thử được).
import type { Choice } from '../content/types';

/** Điểm nhận được cho một lựa chọn: đáp án sai phải chọn lại = 0; trả lời lại sau khi sai = nửa điểm. */
export function answerScore(choice: Pick<Choice, 'score' | 'retry'>, firstTry: boolean) {
  if (choice.retry) return 0;
  const s = Math.max(0, choice.score);
  return firstTry ? s : Math.floor(s / 2);
}

/** Hoán vị ngẫu nhiên 0..n-1 (Fisher-Yates) để đáp án tốt không luôn nằm ở vị trí A */
export function shuffledOrder(n: number, rand: () => number = Math.random) {
  const idx = Array.from({ length: n }, (_, i) => i);
  for (let i = n - 1; i > 0; i--) {
    const j = Math.min(i, Math.floor(rand() * (i + 1)));
    [idx[i], idx[j]] = [idx[j], idx[i]];
  }
  return idx;
}
