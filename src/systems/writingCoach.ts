// Chấm câu trả lời người chơi tự viết: ưu điểm, nhược điểm, câu đã sửa và câu gợi ý.
// Chạy hoàn toàn trên trình duyệt bằng luật (không cần mạng).
import type { Choice } from '../content/types';
import { bestMatch, similarity, words } from './answerMatch';

export type Channel = 'talk' | 'slack' | 'email';

export interface WritingReview {
  /** 0..1 */
  quality: number;
  grade: 'great' | 'ok' | 'wrong';
  pros: string[];
  cons: string[];
  /** câu của người chơi sau khi sửa lỗi (nếu có sửa) */
  corrected?: string;
  /** câu gợi ý tự nhiên, phù hợp tình huống */
  suggestion: string;
  /** đáp án gần nhất trong kịch bản, dùng để đi tiếp câu chuyện */
  nearest: Choice;
}

const STOP = new Set(
  'a an the i you he she we they it is am are was were be been to of in on at for with and or but so my your our me us this that these those do does did have has had will would can could should just yes no not okay hi hey thanks thank please sure got there here what when where how about from by as if up out'.split(' '),
);
const content = (s: string) => words(s).filter((w) => !STOP.has(w) && w.length > 2);

/** Động từ kết thúc bằng -ed nhưng KHÔNG phải quá khứ (need, feed, proceed, embed...) */
const NOT_PAST = String.raw`(?!(?:\w*eed|embed|shed|wed|bed|red|shred)\b)`;
const POLITE = /\b(please|thanks|thank you|could you|would you|would like|i'd like|i'd love|appreciate|sorry|excuse me|no worries|cheers)\b/i;
// "give me / do it now" chỉ cộc khi là câu mệnh lệnh (đầu câu); "RM will give me a ticket" thì bình thường
const RUDE = /(?:^|[.!?]\s+)(?:give me|do it now)\b|\b(?:i don't care|not my (?:problem|bug)|that's your job)\b|(?:^|[.!?]\s+)whatever\s*(?:[.!,]|$)/i;
const SLANG = /\b(gonna|wanna|gotta|lol|ngl|u|ur|btw|pls|plz|thx|idk|omg|bro)\b/i;
const CONTRACTION = /\b\w+'(m|re|s|ll|ve|d|t)\b/i;

interface Rule {
  re: RegExp;
  vi: string;
  fix?: (s: string) => string;
}

// Lỗi ngữ pháp người Việt hay gặp
const GRAMMAR: Rule[] = [
  { re: /\b(i|we|they|you) (am|are|'m|'re) agree\b/i, vi: '"agree" là động từ: nói "I agree", không dùng "am agree".', fix: (s) => s.replace(/\b(am|are|'m|'re) agree\b/gi, 'agree') },
  { re: new RegExp(String.raw`\b(don't|do not) ${NOT_PAST}(\w+ed)\b`, 'i'), vi: 'Không dùng "don\'t + động từ quá khứ". Muốn nói "chưa nhận" thì dùng hiện tại hoàn thành: I haven\'t received them yet.', fix: (s) => s.replace(new RegExp(String.raw`\b(don't|do not) ${NOT_PAST}(\w+ed)\b`, 'gi'), "haven't $2") },
  { re: new RegExp(String.raw`\b(didn't|doesn't|did not|does not) ${NOT_PAST}(\w+ed)\b`, 'i'), vi: 'Sau didn\'t / doesn\'t dùng động từ nguyên mẫu (didn\'t receive, không phải didn\'t received).', fix: (s) => s.replace(new RegExp(String.raw`\b(didn't|doesn't|did not|does not) ${NOT_PAST}(\w+?)ed\b`, 'gi'), (_m, a, b) => `${a} ${/(iv|at|us|ur|ov)$/.test(b) ? b + 'e' : b}`) },
  { re: /\b(dont|cant|wont|didnt|doesnt|isnt|im|ive|ill|youre|thats|whats)\b/i, vi: 'Thiếu dấu nháy trong dạng rút gọn (don\'t, can\'t, I\'m...).', fix: (s) => s.replace(/\b(dont|cant|wont|didnt|doesnt|isnt|im|ive|youre|thats|whats)\b/gi, (w) => ({ dont: "don't", cant: "can't", wont: "won't", didnt: "didn't", doesnt: "doesn't", isnt: "isn't", im: "I'm", ive: "I've", youre: "you're", thats: "that's", whats: "what's" } as Record<string, string>)[w.toLowerCase()] ?? w) },
  { re: /\b(monday|tuesday|wednesday|thursday|friday|saturday|sunday|january|february|march|april|june|july|august|september|october|november|december)\b/, vi: 'Tên thứ và tháng luôn viết hoa (Friday, Monday...).', fix: (s) => s.replace(/\b(monday|tuesday|wednesday|thursday|friday|saturday|sunday|january|february|march|april|june|july|august|september|october|november|december)\b/g, (w) => w[0].toUpperCase() + w.slice(1)) },
  { re: /\b(want|need|try|plan|hope|forget|remember) (take|go|get|do|ask|have|see|make|know|fix|join|learn|help|check|send|use|change|finish|start)\b/i, vi: 'want / need / try + to + động từ (want to take, need to fix).', fix: (s) => s.replace(/\b(want|need|try|plan|hope|forget|remember) (take|go|get|do|ask|have|see|make|know|fix|join|learn|help|check|send|use|change|finish|start)\b/gi, '$1 to $2') },
  { re: /\b(will|can|could|should|must|would|may|might) (?!(?:bring|sing|ring|swing|sting|fling|cling|spring|string|wring)\b)(\w+ing)\b/i, vi: 'Sau will / can / should dùng động từ nguyên mẫu (will read, không phải will reading).', fix: (s) => s.replace(/\b(will|can|could|should|must|would|may|might) (?!(?:bring|sing|ring|swing|sting|fling|cling|spring|string|wring)\b)(\w+?)ing\b/gi, (_m, a, b) => `${a} ${b}`) },
  { re: new RegExp(String.raw`\b(will|can|could|should|must|would) ${NOT_PAST}(\w+ed)\b`, 'i'), vi: 'Sau will / can / should dùng động từ nguyên mẫu, không chia quá khứ.' },
  { re: /\b(he|she|it) (don't|have)\b/i, vi: 'Ngôi thứ ba số ít: he / she / it doesn\'t, has.', fix: (s) => s.replace(/\b(he|she|it) don't\b/gi, "$1 doesn't").replace(/\b(he|she|it) have\b/gi, '$1 has') },
  { re: /\bi has\b/i, vi: 'Dùng "I have", không dùng "I has".', fix: (s) => s.replace(/\bi has\b/gi, 'I have') },
  { re: /\byesterday\b.*\b(i|we) (am|is|are|do|go|get|fix|finish|install|start|work|meet)\b|\b(i|we) (am|is|are) \w+ing\b.*\byesterday\b/i, vi: 'Có "yesterday" thì dùng thì quá khứ (Yesterday I set up / fixed / finished...).', fix: toPast },
  { re: /\bmore (better|easier|faster|bigger)\b/i, vi: 'Không dùng "more" với so sánh hơn đã có -er: nói "better", không phải "more better".', fix: (s) => s.replace(/\bmore (better|easier|faster|bigger)\b/gi, '$1') },
  { re: /\bdiscuss about\b/i, vi: '"discuss" không đi với "about": discuss the bug.', fix: (s) => s.replace(/\bdiscuss about\b/gi, 'discuss') },
  { re: /\bexplain me\b/i, vi: 'Nói "explain it to me", không phải "explain me".', fix: (s) => s.replace(/\bexplain me\b/gi, 'explain it to me') },
  { re: /\bvery like\b/i, vi: 'Nói "really like", không nói "very like".', fix: (s) => s.replace(/\bvery like\b/gi, 'really like') },
  { re: /\ba (?!one\b|once\b|eu|us|an\b)([aeio]\w+)\b/i, vi: 'Trước nguyên âm dùng "an" (an email, an error).', fix: (s) => s.replace(/\ba (?!one\b|once\b|eu|us|an\b)([aeio]\w+)\b/gi, 'an $1') },
  { re: /\bI (am|'m) (\w+) (yesterday|last week)\b/i, vi: 'Việc đã xảy ra dùng thì quá khứ.' },
];

const PAST: Record<string, string> = {
  setup: 'set up', 'set up': 'set up', set: 'set', fix: 'fixed', finish: 'finished', get: 'got', go: 'went', do: 'did',
  have: 'had', install: 'installed', read: 'read', start: 'started', work: 'worked', meet: 'met', join: 'joined', learn: 'learned',
};
function toPast(s: string) {
  return s.replace(/\b(I|we|i)\s+(?:(?:am|is|are|was|were)\s+)?(set up|setup|\w+?)(?:ing)?\b/g, (m, who, v) => {
    const k = v.toLowerCase();
    return PAST[k] ? `${who} ${PAST[k]}` : m;
  });
}

function capitalizeFirst(s: string) {
  return s.replace(/^\s*([a-z])/, (m) => m.toUpperCase());
}

export function reviewWriting(text: string, choices: Choice[], channel: Channel): WritingReview {
  const t = text.trim();
  const great = choices.reduce((b, c) => (c.score > b.score ? c : b), choices[0]);
  const pros: string[] = [];
  const cons: string[] = [];
  const casual = channel === 'slack';
  const wc = words(t).length;

  // 1. Đúng trọng tâm: so ý chính với câu trả lời tốt nhất
  const m = bestMatch(t, choices.map((c) => c.text));
  const nearest = m.index >= 0 ? choices[m.index] : great;
  const keys = [...new Set(content(great.text))];
  const mine = new Set(content(t));
  const covered = keys.filter((k) => mine.has(k) || [...mine].some((w) => w.length > 4 && (w.startsWith(k.slice(0, 5)) || k.startsWith(w.slice(0, 5)))));
  const coverage = keys.length ? covered.length / keys.length : 1;
  const simGreat = similarity(t, great.text);
  let relevance = Math.max(simGreat, coverage * 0.9);

  // giống một câu sai trong kịch bản
  const badMatch = nearest !== great && nearest.score < 10 && m.sim >= 0.5;
  if (badMatch) {
    relevance = Math.min(relevance, 0.25);
    cons.push(nearest.explain_vi);
  } else if (coverage >= 0.5 || simGreat >= 0.45) {
    pros.push(covered.length ? `Đúng trọng tâm, có nhắc tới ý chính: ${covered.slice(0, 3).map((w) => `"${w}"`).join(', ')}.` : 'Trả lời đúng trọng tâm câu hỏi.');
  } else if (coverage > 0.2) {
    cons.push(`Mới trả lời được một phần. Có thể nhắc thêm: ${keys.filter((k) => !covered.includes(k)).slice(0, 3).map((w) => `"${w}"`).join(', ')}.`);
  } else {
    cons.push('Câu trả lời chưa đúng trọng tâm. Đọc lại câu hỏi và trả lời thẳng vào điều người kia cần.');
  }

  // 2. Ngữ pháp
  let corrected = t;
  let grammarErrors = 0;
  for (const r of GRAMMAR) {
    if (r.re.test(t)) {
      grammarErrors++;
      // nếu kịch bản đã giải thích lỗi này thì không nhắc lại
      if (!badMatch) cons.push(r.vi);
      if (r.fix) corrected = r.fix(corrected);
    }
  }
  if (/(^|\s)i(\s|')/.test(t)) {
    if (!casual) cons.push('Đại từ "I" luôn viết hoa.');
    corrected = corrected.replace(/(^|\s)i(?=\s|')/g, '$1I');
  }
  if (!casual && /^\s*[a-z]/.test(t)) {
    cons.push('Viết hoa chữ cái đầu câu.');
    corrected = capitalizeFirst(corrected);
  }
  // đếm từ trên câu đã sửa, để sửa lần hai không thêm dấu chấm mới (tính lũy đẳng)
  if (!casual && channel !== 'email' && !/[.!?)]\s*$/.test(corrected) && words(corrected).length > 3) {
    corrected = corrected.replace(/\s*$/, '.');
  }
  if (/[!?]{2,}/.test(t)) {
    cons.push('Dùng nhiều dấu "!!!" hay "???" nghe thiếu chuyên nghiệp, một dấu là đủ.');
    corrected = corrected.replace(/([!?])[!?]+/g, '$1');
  }
  if (/\b[A-Z]{4,}\b/.test(t.replace(/\b(LGTM|JIRA|HTTP|HTML|JSON|ASAP|STAR|BLUF|RACI|SMART|OKRS?|KPIS?|SLAS?|APIS?|DORA|GDPR|UTC)\b/g, ''))) cons.push('Viết in hoa cả từ giống như đang hét, nên tránh.');
  if (grammarErrors === 0 && wc >= 4) pros.push('Không thấy lỗi ngữ pháp phổ biến.');

  // 3. Giọng điệu theo kênh
  let toneIssues = 0;
  if (POLITE.test(t)) pros.push('Lịch sự, có lời cảm ơn hoặc cách nhờ vả nhẹ nhàng.');
  if (RUDE.test(t)) {
    toneIssues++;
    cons.push('Giọng hơi cộc, giống ra lệnh. Thêm "Could you..." hoặc "please" cho mềm hơn.');
  }
  // chỉ đòi lời chào / câu kết khi câu mẫu là một email đầy đủ (không phải câu trả lời ngắn trong cùng luồng)
  const fullEmail = channel === 'email' && /^\s*(hi|hello|dear)\b/i.test(great.text);
  if (channel === 'email' && SLANG.test(t)) {
    toneIssues++;
    cons.push('Email công việc nên tránh viết tắt / slang (gonna, pls, btw...).');
  }
  if (fullEmail) {
    if (!/^\s*(hi|hello|dear|good (morning|afternoon))\b/i.test(t)) {
      toneIssues++;
      cons.push('Email nên mở đầu bằng lời chào, ví dụ "Hi Copter,".');
    } else pros.push('Có lời chào mở đầu email.');
    if (!/(best regards|kind regards|regards|thanks|thank you|best|cheers)[,.!]?\s*\w*\s*$/i.test(t) && wc > 6) {
      toneIssues++;
      cons.push('Email nên có câu kết như "Best regards" hoặc "Thanks".');
    }
  } else if (channel !== 'email') {
    if (CONTRACTION.test(t) && grammarErrors === 0) pros.push('Dùng dạng rút gọn (I\'m, I\'ll...) nên nghe tự nhiên như người bản xứ.');
    if (casual && SLANG.test(t)) pros.push('Văn phong chat thoải mái, hợp với Slack.');
  }

  // 4. Độ dài
  if (wc <= 3) cons.push('Câu hơi cụt. Thêm một chút chi tiết hoặc lời cảm ơn để tự nhiên hơn.');
  else if (wc > (channel === 'email' ? 80 : 35)) cons.push('Câu hơi dài, nên nói ngắn gọn và đi thẳng vào ý.');
  if (/\?/.test(great.text) && /\?/.test(t) && !badMatch) pros.push('Có đặt câu hỏi tiếp để làm rõ, rất chủ động.');

  // Tổng điểm
  let quality = relevance - 0.12 * grammarErrors - 0.1 * toneIssues + (POLITE.test(t) ? 0.05 : 0) - (wc <= 3 ? 0.1 : 0);
  quality = Math.max(0, Math.min(1, quality));
  const grade = badMatch || quality < 0.3 ? 'wrong' : quality >= 0.55 && grammarErrors === 0 ? 'great' : 'ok';
  if (!pros.length) pros.push('Bạn đã dám tự viết, đó là bước quan trọng nhất!');

  const changed = corrected.trim() !== t ? corrected.trim() : undefined;
  return {
    quality,
    grade,
    pros,
    cons,
    corrected: changed,
    suggestion: great.text,
    nearest,
  };
}
