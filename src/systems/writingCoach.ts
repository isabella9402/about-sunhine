// Chấm câu trả lời người chơi tự viết: ưu điểm, nhược điểm, câu đã sửa và câu gợi ý.
// Chạy hoàn toàn trên trình duyệt bằng luật (không cần mạng).
import type { Choice } from '../content/types';
import { NPCS } from '../content';
import { similarity, words } from './answerMatch';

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

export interface ReviewContext {
  /** tên người nhận (NPC) để gợi ý lời chào email; bỏ trống thì lấy từ câu mẫu, rồi tới "team" */
  recipient?: string;
}

const STOP = new Set(
  'a an the i you he she we they it is am are was were be been to of in on at for with and or but so my your our me us this that these those do does did have has had will would can could should just yes no not okay hi hey thanks thank please sure got there here what when where how about from by as if up out'.split(' '),
);
// Từ đệm / từ quá chung: không tính là "ý chính", không gợi ý "nhắc thêm"
const FILLER = new Set(
  'right now also really very then still honestly actually maybe well much many quick little bit thing things something anything everything nothing get gets work working need needs want wants know think let say said one all any some more lot lots too only even back way good great nice cool sorry best regards cheers hello dear quite already again ever every can cannot'.split(' '),
);
// Đồng nghĩa hay gặp: đưa về một dạng để so ý
const SYNONYM: Record<string, string> = {
  create: 'make', created: 'make', creating: 'make', make: 'make', made: 'make',
  install: 'set', installed: 'set', installing: 'set', setup: 'set', configure: 'set', configured: 'set',
  complete: 'finish', completed: 'finish', done: 'finish', finished: 'finish',
  solve: 'fix', solved: 'fix', resolve: 'fix', resolved: 'fix', fixed: 'fix',
  issue: 'problem', issues: 'problem', problems: 'problem',
  begin: 'start', began: 'start', started: 'start',
  receive: 'get', received: 'get',
};
const norm = (w: string) => SYNONYM[w] ?? w;
const content = (s: string) => words(s).map(norm).filter((w) => !STOP.has(w) && !FILLER.has(w) && w.length > 2);

/** Động từ kết thúc bằng -ed nhưng KHÔNG phải quá khứ (need, feed, proceed, embed...) */
const NOT_PAST = String.raw`(?!(?:\w*eed|embed|shed|wed|bed|red|shred)\b)`;
const POLITE = /\b(please|thanks|thank you|could you|would you|would like|i'd like|i'd love|appreciate|sorry|excuse me|no worries|cheers)\b/i;
// "give me / do it now" chỉ cộc khi là câu mệnh lệnh (đầu câu); "RM will give me a ticket" thì bình thường
const RUDE = /(?:^|[.!?]\s+)(?:give me|do it now)\b|\b(?:i don't care|not my (?:problem|bug)|that's your job)\b|(?:^|[.!?]\s+)whatever\s*(?:[.!,]|$)/i;
const SLANG = /\b(gonna|wanna|gotta|lol|ngl|u|ur|btw|pls|plz|thx|idk|omg|bro)\b/i;
const CONTRACTION = /\b\w+'(m|re|s|ll|ve|d|t)\b/i;
// Từ viết tắt được phép viết hoa toàn bộ
const ACRONYMS = /\b(LGTM|JIRA|HTTP|HTTPS|HTML|JSON|ASAP|STAR|BLUF|RACI|SMART|OKRS?|KPIS?|SLAS?|APIS?|DORA|GDPR|UTC|EOD|EOW|FYI|NDA|VPN|SSO|CI|CD|QA|UAT|PR|PRS|MR|HR|IT|UI|UX|AWS|GCP|SQL|CSV|PDF|URL|ID|OK|TBD|ETA|OOO|WFH|AM|PM|USD|VND|CEO|CTO|PM|PO|BA|RM|MVP|POC|SDK|CLI|DNS|SSH|SSL|TLS|CSS|NPM|AI|ML|LLM|README|TODO|WIP|NB|PTAL|ASAP|IMO|IIRC|TL;DR|TLDR|AFAIK|EOD|DM|RFC|ADR|CRDTS?|SLO|SRE|POS|VIP|VP|MC)\b/g;

// ---------- Động từ ----------
const IRREGULAR: Record<string, string> = {
  go: 'went', get: 'got', do: 'did', have: 'had', make: 'made', write: 'wrote', send: 'sent', meet: 'met', take: 'took', see: 'saw',
  give: 'gave', tell: 'told', say: 'said', find: 'found', think: 'thought', buy: 'bought', build: 'built', break: 'broke', begin: 'began',
  know: 'knew', run: 'ran', pay: 'paid', teach: 'taught', bring: 'brought', leave: 'left', speak: 'spoke', forget: 'forgot', come: 'came',
  feel: 'felt', spend: 'spent', lose: 'lost', keep: 'kept', understand: 'understood', sit: 'sat', choose: 'chose', eat: 'ate',
  sleep: 'slept', hear: 'heard', lead: 'led', wake: 'woke', drive: 'drove', fly: 'flew', grow: 'grew', draw: 'drew', sell: 'sold',
  stand: 'stood', win: 'won', catch: 'caught', hold: 'held', ride: 'rode', throw: 'threw', wear: 'wore',
};
/** quá khứ giống nguyên mẫu */
const SAME_PAST = ['set', 'put', 'read', 'cut', 'let', 'hit', 'shut', 'quit', 'cost', 'spread'];
const DOUBLE = new Set(['plan', 'stop', 'chat', 'drop', 'log', 'skip', 'ship', 'commit', 'submit', 'debug', 'admit', 'run', 'get', 'sit', 'set', 'put', 'cut', 'let', 'hit', 'shut', 'begin', 'win', 'swim', 'jog']);
const REGULAR = (
  'prepare install fix finish start work check test update open close push merge deploy review call ask help add change create use try plan join learn ' +
  'talk discuss attend complete configure clone download upload reply email message ship commit submit stop chat drop log skip debug fail solve ' +
  'explain present share receive arrive move play watch visit follow print sign report book order cancel miss contact invite apply refactor ' +
  'design draft finalize schedule organize clean block compile load respond agree handle collect confirm deliver demo document estimate'
).split(' ');
const BASE_VERBS = [...new Set([...REGULAR, ...Object.keys(IRREGULAR), ...SAME_PAST])];

function pastOf(v: string) {
  if (IRREGULAR[v]) return IRREGULAR[v];
  if (SAME_PAST.includes(v)) return v;
  if (DOUBLE.has(v)) return v + v.slice(-1) + 'ed';
  if (v.endsWith('e')) return v + 'd';
  if (/[^aeiou]y$/.test(v)) return v.slice(0, -1) + 'ied';
  return v + 'ed';
}
function ingOf(v: string) {
  if (v === 'be' || v === 'see' || v === 'agree') return v + 'ing';
  if (DOUBLE.has(v)) return v + v.slice(-1) + 'ing';
  if (/[^e]e$/.test(v)) return v.slice(0, -1) + 'ing';
  return v + 'ing';
}
/** nguyên mẫu hoặc V-ing → nguyên mẫu */
const VERB_FORM = new Map<string, string>();
for (const v of BASE_VERBS) {
  VERB_FORM.set(v, v);
  VERB_FORM.set(ingOf(v), v);
}
VERB_FORM.set('setup', 'set up');
const IRREGULAR_PASTS = new Set(Object.values(IRREGULAR));

// Quá khứ sai của động từ bất quy tắc: readed, goed, buyed, sended, runned...
const REAL_WORDS = new Set(['seed', 'wined', 'leaded', 'costed', 'ridded', 'putted', 'sitted']);
const WRONG_PAST: Record<string, string> = {};
for (const v of [...Object.keys(IRREGULAR), ...SAME_PAST]) {
  const right = IRREGULAR[v] ?? v;
  const cands = [v + 'ed', v.endsWith('e') ? v + 'd' : '', /[^aeiou][aeiou][^aeiouwy]$/.test(v) ? v + v.slice(-1) + 'ed' : ''];
  for (const c of cands) if (c && c !== right && !REAL_WORDS.has(c)) WRONG_PAST[c] = right;
}
const WRONG_PAST_RE = new RegExp(String.raw`\b(${Object.keys(WRONG_PAST).join('|')})\b`, 'gi');
const WRONG_PAST_TEST = new RegExp(WRONG_PAST_RE.source, 'i');

// ---------- Cấu trúc câu ----------
const AUX = new Set('am is are was were be been do does did have has had will would can cannot could should shall may might must'.split(' '));
const SUBJ = new Set(['i', 'we', 'they', 'he', 'she']);
/** chủ ngữ + bất kỳ từ nào là đã có khung câu (kể cả sai: "it not work") */
const SUBJ_ANY = new Set([...SUBJ, 'it']);
const SUBJ3 = new Set(['it', 'that', 'this', 'everything', 'nothing', 'there', 'he', 'she', 'which', 'who', 'nobody', 'everyone', 'everybody', 'someone', 'somebody', 'anyone']);
const OPENERS = new Set('please let thanks thank check send try add use make take give tell ask see look keep call wait go come sorry welcome congrats congratulations happy good great nice sounds noted'.split(' '));

const INTERJ = new Set('okay ok yes no so then perfect fair great sure and but or also first finally now well right honestly sorry hey hi hello'.split(' '));
const FREQ_ADV = /^(really|also|just|still|already|always|usually|only|never|often|sometimes|please|first|then|now)$/;
const PRON_CONTRACTION = /^(he|she|who|here|where|how|it|this|everyone|everybody|someone|somebody|nobody|anyone|they|we|you|i)'(s|d|ll|re|ve|m)$/;

/** Câu có động từ chia (hoặc câu mệnh lệnh / cảm ơn)? */
function hasFiniteVerb(text: string) {
  for (const sentence of text.split(/[.!?;:\n,]+/)) {
    const w = words(sentence);
    if (!w.length) continue;
    // bỏ từ đệm / tên gọi ở đầu: "Okay, let's...", "V, take..." , "always run..."
    let k = 0;
    while (k < w.length - 1 && (INTERJ.has(w[k]) || FREQ_ADV.test(w[k]))) k++;
    if (OPENERS.has(w[k]) || VERB_FORM.get(w[k]) === w[k]) return true;
    for (let i = 0; i < w.length; i++) {
      const x = w[i];
      if (AUX.has(x) || IRREGULAR_PASTS.has(x) || PRON_CONTRACTION.test(x) || x === 'let') return true;
      if (x.length > 4 && x.endsWith('ed') && !/(eed|embed|shed|bed|red)$/.test(x)) return true;
      const next = w[i + 1];
      if (next && SUBJ_ANY.has(x)) return true;
      if (next && (SUBJ3.has(x) || x === 'you')) {
        const v = FREQ_ADV.test(next) ? w[i + 2] : next;
        if (v && v.length > 2 && (/[^s]s$/.test(v) || (x === 'you' && VERB_FORM.get(v) === v))) return true;
      }
      // "always tell the team", "never push on Friday"
      if (next && /^(always|never)$/.test(x) && VERB_FORM.get(next) === next) return true;
    }
  }
  return false;
}

// Chia câu thành mệnh đề, đánh dấu mệnh đề nói về quá khứ (có yesterday / last week / ... ago)
const PAST_MARK = /\b(yesterday|last (?:night|week|month|year|sprint|weekend|monday|tuesday|wednesday|thursday|friday|saturday|sunday)|ago)\b/i;
const NOW_MARK = /\b(today|tomorrow|now|next|currently|usually|always|every|will|'ll|going to|later)\b/i;
function mapClauses(s: string, fn: (clause: string, past: boolean) => string) {
  const parts = s.split(/([.!?;:\n]+\s*|,\s*(?:(?:but|and|so|then)\s+)?|\s+(?:but|and|so|then)\s+|\s+(?=(?:Today|Tomorrow|Now|Next|Yesterday|Last|This)\b))/);
  let past = false;
  let carry = false;
  let out = '';
  for (let i = 0; i < parts.length; i++) {
    const p = parts[i];
    if (i % 2 === 1) {
      // quá khứ chỉ lan sang mệnh đề sau khi: mệnh đề trước chỉ là mốc thời gian ("Yesterday, ...") hoặc nối bằng "and / then"
      const prev = parts[i - 1];
      const markerOnly = PAST_MARK.test(prev) && words(prev).length <= 4 && !/\b(i|we|he|she|they|you|it)\b/i.test(prev);
      carry = past && !/[.!?;:\n]/.test(p) && p.trim() !== '' && (markerOnly || /\b(and|then)\b/i.test(p));
      out += p;
      continue;
    }
    // có cả mốc quá khứ lẫn hiện tại/tương lai trong một mệnh đề: không đoán, để nguyên
    if (PAST_MARK.test(p)) past = !NOW_MARK.test(p);
    else if (NOW_MARK.test(p)) past = false;
    else past = carry;
    out += fn(p, past);
  }
  return out;
}

// Không dùng lookbehind trong regex (Safari < 16.4 không hỗ trợ, sẽ lỗi khi tải trang): xem chữ phía trước bằng tay
const AFTER_AUX = /\b(?:am|is|are|was|were|do|does|did|have|has|had|will|would|can|could|should)\s+$/i;
const QUESTION_START = /(?:^|[,.?!:]\s*|\b(?:and|or|but)\s+)$/i;
const beNow = (who: string) => (/^i$/i.test(who) ? 'am' : /^(he|she|it)$/i.test(who) ? 'is' : 'are');
const bePast = (who: string) => (/^(i|he|she|it)$/i.test(who) ? 'was' : 'were');
const keepCase = (orig: string, rep: string) => (/^[A-Z]/.test(orig) && !/^I\b/.test(orig) ? rep[0].toUpperCase() + rep.slice(1) : rep);

/** "Yesterday I prepare / am prepare / am preparing" → "Yesterday I prepared" ; "Yesterday I am busy" → "I was busy" */
function toPast(s: string) {
  return mapClauses(s, (c, past) => {
    if (!past) return c;
    c = c.replace(/\b(I|we|he|she|they|you)('m|'re|\s+(?:am|is|are))?\s+(?:(also|just|already|finally|then)\s+)?([a-z]+)\b/gi, (m, who: string, be: string | undefined, adv: string | undefined, verb: string, off: number, all: string) => {
      const lv = verb.toLowerCase();
      const base = VERB_FORM.get(lv);
      if (!base || (STATIVE.has(base) && base !== 'have') || ['like', 'mean'].includes(base)) return m;
      const isIng = lv !== base && lv.endsWith('ing');
      // "I read" / "I set" đã là quá khứ; chỉ sửa khi có am/is/are hoặc V-ing
      if (SAME_PAST.includes(base) && !be && !isIng) return m;
      // "I have finished" (hiện tại hoàn thành) để nguyên
      if (base === 'have' && !be && /^\s+(?:\w+ed|been|done|gone|seen|written|sent|made|had|got|taken|given|met|built|found|told)\b/i.test(all.slice(off + m.length))) return m;
      return `${who} ${adv ? adv + ' ' : ''}${base === 'set up' ? 'set up' : pastOf(base)}`;
    });
    return c
      .replace(/\b(I|he|she)('m|\s+am|\s+is)\b/gi, (_m, who) => `${who} was`)
      .replace(/\b(we|you|they)('re|\s+are)\b/gi, (_m, who) => `${who} were`);
  });
}

/** "it not block me" → "it doesn't block me"; "she not here" → "she is not here"; "I not going" → "I am not going" */
function fixMissingNot(s: string) {
  return mapClauses(s, (c, past) =>
    c.replace(/\b(I|you|we|they|he|she|it)\s+not\s+(?!only\b|to\b)([a-z]+)\b/gi, (m, who: string, w: string, off: number, all: string) => {
      if (AFTER_AUX.test(all.slice(0, off))) return m; // "are we not going?"
      const lw = w.toLowerCase();
      if (lw.endsWith('ing') && lw.length > 4) return `${who} ${past ? bePast(who) : beNow(who)} not ${w}`;
      const base = VERB_FORM.get(lw);
      if (base && base === lw && !['set', 'read', 'put', 'cut'].includes(lw)) return `${who} ${past ? "didn't" : /^(he|she|it)$/i.test(who) ? "doesn't" : "don't"} ${w}`;
      return `${who} ${past ? bePast(who) : beNow(who)} not ${w}`;
    }),
  );
}

// "I am do" → "I am doing" (chỉ với động từ ít khi là tính từ)
const AM_DO = new Set(
  'do make go get take send write fix prepare install work check test update push merge deploy review call ask help add change create use try plan join learn talk discuss attend finish start meet look wait come leave say tell give find buy build run pay teach bring speak forget receive share upload download'.split(' '),
);
// "I am want" → "I want" (động từ trạng thái không dùng V-ing)
const STATIVE = new Set('have want need think know understand believe remember'.split(' '));
function fixAmDo(s: string) {
  return mapClauses(s, (c, past) => {
    if (past) return c;
    return c.replace(/\b(I|we|you|they|he|she)('m|'re|\s+am|\s+is|\s+are)\s+(?:(also|just|still)\s+)?([a-z]+)\b/gi, (m, who: string, be: string, adv: string | undefined, verb: string) => {
      const lv = verb.toLowerCase();
      if (STATIVE.has(lv)) return `${who} ${adv ? adv + ' ' : ''}${/^(he|she)$/i.test(who) ? (lv === 'have' ? 'has' : lv + 's') : verb}`;
      if (!AM_DO.has(lv)) return m;
      return `${who}${be} ${adv ? adv + ' ' : ''}${ingOf(lv)}`;
    });
  });
}

// "I going to" → "I am going to"
const NOT_ING = new Set('bring sing ring thing king string swing spring sting cling fling wring nothing something anything everything morning evening during ceiling'.split(' '));
function fixMissingBe(s: string) {
  return mapClauses(s, (c, past) =>
    c.replace(/\b(I|we|they|he|she)\s+([a-z]{2,}ing)\b/gi, (m, who: string, v: string, off: number, all: string) => {
      const lv = v.toLowerCase();
      if (AFTER_AUX.test(all.slice(0, off)) || NOT_ING.has(lv) || (lv.length < 6 && !VERB_FORM.has(lv))) return m;
      return `${who} ${past ? bePast(who) : beNow(who)} ${v}`;
    }),
  );
}

// "because NDA" → "because of NDA" (because + cụm danh từ, không có động từ)
const NOT_NOUN = new Set('busy sick tired late free ready sorry happy new hard easy important urgent broken down slow offline online here there now then so yes no maybe otherwise anyway today tomorrow yesterday'.split(' '));
const DET = new Set('the a an my our your his her their this that these those some'.split(' '));
function fixBecause(s: string) {
  return s.replace(/\bbecause\s+(?!of\b)((?:[^.,!?;:\n]|\.(?=\S))+)/gi, (m, rest: string) => {
    const w = words(rest);
    if (!w.length || w.length > 3 || hasFiniteVerb(rest)) return m;
    // "because NDA", "because the deadline", "because my laptop" (một danh từ, hoặc mạo từ + 1-2 từ)
    const ok = w.length === 1 ? !NOT_NOUN.has(w[0]) && !/ly$/.test(w[0]) && !PAST_MARK.test(w[0]) && !NOW_MARK.test(w[0]) && !/'/.test(w[0]) && !SUBJ3.has(w[0]) && !['you', 'i', 'we', 'they'].includes(w[0]) : DET.has(w[0]) && !(w.length === 3 && /[^s]s$/.test(w[2])) && !NOT_NOUN.has(w[w.length - 1]);
    if (!ok) return m;
    return m.replace(/^because\s+/i, (b) => b.replace(/\s+$/, '') + ' of ');
  });
}

// "will reading" → "will read"; nhưng đầu câu hỏi ("...and could pausing it corrupt anything?") thì V-ing là chủ ngữ
function fixModalIng(s: string) {
  return s.replace(/\b(will|can|could|should|must|would|may|might) (?!(?:bring|sing|ring|swing|sting|fling|cling|spring|string|wring|ping|thing)\b)(\w+?)ing\b/gi, (m, a: string, b: string, off: number, all: string) =>
    QUESTION_START.test(all.slice(0, off)) ? m : `${a} ${b}`,
  );
}

interface Rule {
  /** có lỗi không; bỏ trống thì dùng `re`, rồi tới fix(s) !== s */
  re?: RegExp;
  vi: string;
  fix?: (s: string) => string;
  /** mẹo nhẹ, không tính là lỗi */
  soft?: boolean;
}
const hits = (r: Rule, s: string) => (r.re ? r.re.test(s) : r.fix ? r.fix(s) !== s : false);

// Lỗi ngữ pháp người Việt hay gặp
const GRAMMAR: Rule[] = [
  { re: /\b(i|we|they|you) (am|are|'m|'re) agree\b/i, vi: '"agree" là động từ: nói "I agree", không dùng "am agree".', fix: (s) => s.replace(/\b(am|are|'m|'re) agree\b/gi, 'agree') },
  { re: new RegExp(String.raw`\b(don't|do not) ${NOT_PAST}(\w+ed)\b`, 'i'), vi: 'Không dùng "don\'t + động từ quá khứ". Muốn nói "chưa nhận" thì dùng hiện tại hoàn thành: I haven\'t received them yet.', fix: (s) => s.replace(new RegExp(String.raw`\b(don't|do not) ${NOT_PAST}(\w+ed)\b`, 'gi'), "haven't $2") },
  { re: new RegExp(String.raw`\b(didn't|doesn't|did not|does not) ${NOT_PAST}(\w+ed)\b`, 'i'), vi: 'Sau didn\'t / doesn\'t dùng động từ nguyên mẫu (didn\'t receive, không phải didn\'t received).', fix: (s) => s.replace(new RegExp(String.raw`\b(didn't|doesn't|did not|does not) ${NOT_PAST}(\w+?)ed\b`, 'gi'), (_m, a, b) => `${a} ${/(iv|at|us|ur|ov)$/.test(b) ? b + 'e' : b}`) },
  { re: /\b(dont|cant|wont|didnt|doesnt|isnt|im|ive|ill|youre|thats|whats)\b/i, vi: 'Thiếu dấu nháy trong dạng rút gọn (don\'t, can\'t, I\'m...).', fix: fixApostrophes },
  { re: /\b(monday|tuesday|wednesday|thursday|friday|saturday|sunday|january|february|march|april|june|july|august|september|october|november|december)\b/, vi: 'Tên thứ và tháng luôn viết hoa (Friday, Monday...).', fix: (s) => s.replace(/\b(monday|tuesday|wednesday|thursday|friday|saturday|sunday|january|february|march|april|june|july|august|september|october|november|december)\b/g, (w) => w[0].toUpperCase() + w.slice(1)) },
  { re: /(?:^|[^\w-])(want|need|try|plan|hope|forget|remember) (take|go|get|do|ask|have|see|make|know|fix|join|learn|check|send|use|change|finish|start)\b/i, vi: 'want / need / try + to + động từ (want to take, need to fix).', fix: (s) => s.replace(/(^|[^\w-])(want|need|try|plan|hope|forget|remember) (take|go|get|do|ask|have|see|make|know|fix|join|learn|check|send|use|change|finish|start)\b/gi, '$1$2 to $3') },
  { vi: 'Sau will / can / should dùng động từ nguyên mẫu (will read, không phải will reading).', fix: fixModalIng },
  { re: new RegExp(String.raw`\b(will|can|could|should|must|would) ${NOT_PAST}(\w+ed)\b`, 'i'), vi: 'Sau will / can / should dùng động từ nguyên mẫu, không chia quá khứ.' },
  { re: /\b(he|she|it) (don't|have)\b/i, vi: 'Ngôi thứ ba số ít: he / she / it doesn\'t, has.', fix: (s) => s.replace(/\b(he|she|it) don't\b/gi, "$1 doesn't").replace(/\b(he|she|it) have\b/gi, '$1 has') },
  { re: /\bi has\b/i, vi: 'Dùng "I have", không dùng "I has".', fix: (s) => s.replace(/\bi has\b/gi, 'I have') },
  { vi: 'Có mốc thời gian quá khứ (yesterday, last week, ... ago) thì động từ chia quá khứ: "Yesterday I prepared...", không phải "I prepare" hay "I am prepare".', fix: toPast },
  { re: WRONG_PAST_TEST, vi: 'Động từ bất quy tắc không thêm -ed: read → read, go → went, buy → bought, write → wrote, send → sent, teach → taught, think → thought, make → made, run → ran.', fix: (s) => s.replace(WRONG_PAST_RE, (w) => keepCase(w, WRONG_PAST[w.toLowerCase()])) },
  { re: /\bdid (setup|set up)\b/i, vi: 'Quá khứ của "set up" vẫn là "set up" (I set up my laptop), không dùng "did setup".', fix: (s) => s.replace(/\bdid (setup|set up)\b/gi, 'set up') },
  { re: /\b(to|will|'ll|can|could|should|must|please|let's) setup\b/i, vi: '"setup" (viết liền) là danh từ; động từ là "set up" (I need to set up my laptop).', fix: (s) => s.replace(/\b(to|will|'ll|can|could|should|must|please|let's) setup\b/gi, '$1 set up') },
  { vi: 'Thiếu trợ động từ trước "not": "it doesn\'t block me", "she isn\'t here", "I\'m not going" (không nói "it not block", "she not here").', fix: fixMissingNot },
  { vi: 'Sau am / is / are dùng V-ing (I am doing) hoặc bỏ am / is / are (I do). Không nói "I am do".', fix: fixAmDo },
  { vi: 'Thiếu am / is / are trước V-ing: "I am going to...", không phải "I going to...".', fix: fixMissingBe },
  { vi: '"because" + câu có động từ (because it is under NDA); trước danh từ dùng "because of" (because of the NDA).', fix: fixBecause },
  { re: /\bmore (better|easier|faster|bigger)\b/i, vi: 'Không dùng "more" với so sánh hơn đã có -er: nói "better", không phải "more better".', fix: (s) => s.replace(/\bmore (better|easier|faster|bigger)\b/gi, '$1') },
  { re: /\bdiscuss about\b/i, vi: '"discuss" không đi với "about": discuss the bug.', fix: (s) => s.replace(/\bdiscuss about\b/gi, 'discuss') },
  { re: /\bexplain me\b/i, vi: 'Nói "explain it to me", không phải "explain me".', fix: (s) => s.replace(/\bexplain me\b/gi, 'explain it to me') },
  { re: /\bvery like\b/i, vi: 'Nói "really like", không nói "very like".', fix: (s) => s.replace(/\bvery like\b/gi, 'really like') },
  // "I go now" (đi ngay bây giờ) → dùng tiếp diễn hoặc will; câu kiểu "I go now" rất hay gặp khi dịch từ "em đi đây"
  { re: /\bI go (?:now|right now|first|home now)\b/i, vi: 'Việc sắp làm ngay: nói "I\'m going now" hoặc "I\'ll go now", không dùng "I go now".', fix: (s) => s.replace(/\bI go (now|right now|first|home now)\b/gi, (_m, w) => `I'm going ${w}`) },
  // "Thank you for remind me" → sau giới từ "for" động từ thêm -ing
  {
    re: /\b(?:thanks?|thank you)(?: so much| a lot)? for (?:remind|help|send|check|share|invite|support|review|explain|join|call|update|reply|answer|listen|wait|cover|let)\b/i,
    vi: 'Sau giới từ "for", động từ thêm -ing: "Thank you for reminding me", không phải "for remind".',
    fix: (s) =>
      s.replace(/\b((?:thanks?|thank you)(?: so much| a lot)? for )(remind|help|send|check|share|invite|support|review|explain|join|call|update|reply|answer|listen|wait|cover|let)\b/gi, (_m, a, v: string) => {
        const lower = v.toLowerCase();
        const ing = lower === 'let' ? 'letting' : lower.endsWith('e') ? lower.slice(0, -1) + 'ing' : lower + 'ing';
        return a + ing;
      }),
  },
  { re: /\bsame same\b/i, vi: '"same same" là cách nói kiểu Việt/Thái; nói "the same" hoặc "similar".', fix: (s) => s.replace(/\b(the\s+)?same same\b/gi, (m) => keepCase(m, 'the same')) },
  { re: /\ba (?!one\b|once\b|eu|us|an\b)([aeio]\w+)\b/i, vi: 'Trước nguyên âm dùng "an" (an email, an error).', fix: (s) => s.replace(/\ba (?!one\b|once\b|eu|us|an\b)([aeio]\w+)\b/gi, 'an $1') },
  { re: /\bhelp me (?:to )?check\b/i, soft: true, vi: 'Mẹo: "help me check" đúng nhưng nghe như dịch từ tiếng Việt; người bản xứ hay nói "Could you take a look at...?" hoặc "Could you check...?".' },
];

function fixApostrophes(s: string) {
  return s.replace(/\b(dont|cant|wont|didnt|doesnt|isnt|im|ive|youre|thats|whats)\b/gi, (w) => ({ dont: "don't", cant: "can't", wont: "won't", didnt: "didn't", doesnt: "doesn't", isnt: "isn't", im: "I'm", ive: "I've", youre: "you're", thats: "that's", whats: "what's" } as Record<string, string>)[w.toLowerCase()] ?? w);
}
function grammarErrorsIn(s: string) {
  return GRAMMAR.filter((r) => !r.soft && hits(r, s)).length;
}

function capitalizeFirst(s: string) {
  return s.replace(/^\s*([a-z])/, (m) => m.toUpperCase());
}

// ---------- Tiếng Việt ----------
const VN_WORDS = new Set('em anh chi khong ko roi duoc dc nhe nha voi hom qua lam minh toi cua nhung nay sao gi oi dang cai xong viec ngay mai chua biet muon phai thi la va cho tu den sau truoc ban da se co ah a vay the'.split(' '));
const VN_STRONG = new Set('em anh khong ko roi duoc dc nhe nha hom lam minh toi cua nhung sao oi dang cai xong viec chua biet muon phai thi va cung'.split(' '));
function isVietnamese(t: string) {
  if (/[\u1EA0-\u1EF9ăđơưĂĐƠƯ]/.test(t)) return true;
  if ((t.normalize('NFD').match(/[\u0300-\u0323]/g) ?? []).length >= 3) return true;
  const w = t.toLowerCase().split(/[^a-z]+/).filter(Boolean);
  if (w.length < 2) return false;
  const vn = w.filter((x) => VN_WORDS.has(x)).length;
  const strong = w.filter((x) => VN_STRONG.has(x)).length;
  return strong >= 2 && vn / w.length >= 0.4;
}

// ---------- Tên riêng / username trong kịch bản: không tính vào độ đúng trọng tâm ----------
const AMBIGUOUS_NAMES = new Set(['bank', 'hope', 'han', 'kim', 'v', 'rm']);
const nameParts = [...new Set(Object.values(NPCS).flatMap((n) => [n.name, ...n.name.split(/\s+/), n.name.normalize('NFD').replace(/[\u0300-\u036f]/g, '')]))]
  .filter((p) => p.length >= 2)
  .sort((a, b) => b.length - a.length);
const esc = (s: string) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
const NAME_ANY = new RegExp(String.raw`(^|[^\w-])(?:${nameParts.filter((p) => !AMBIGUOUS_NAMES.has(p.toLowerCase())).map(esc).join('|')})(?![\w-])`, 'gi');
const NAME_CAP = new RegExp(String.raw`(^|[^\w-])(?:${nameParts.filter((p) => AMBIGUOUS_NAMES.has(p.toLowerCase())).map(esc).join('|')})(?![\w-])`, 'g');
function forMatch(s: string) {
  return fixApostrophes(s)
    .replace(/\b(username|user name|handle|login|github id|id)(\s*(?:is|:)\s*)([\w.-]+)/gi, '$1$2 zzid ')
    .replace(/[A-Za-z0-9]+(?:[-_.][A-Za-z0-9]+)+/g, (w) => (/\d|_/.test(w) ? ' zzid ' : w))
    .replace(/\b(hi|hello|hey|dear|thanks|thank you)(\s*,?\s+)[A-Z][a-z]+\b/g, '$1$2')
    .replace(NAME_ANY, '$1 ')
    .replace(NAME_CAP, '$1 ');
}

const matchesKey = (k: string, mine: Set<string>) => mine.has(k) || [...mine].some((w) => w.length > 4 && k.length > 4 && (w.startsWith(k.slice(0, 5)) || k.startsWith(w.slice(0, 5))));

interface Fit {
  fit: number;
  keys: string[];
  covered: string[];
}
function fitOf(input: string, mine: Set<string>, choiceText: string): Fit {
  const c = forMatch(choiceText);
  const keys = [...new Set(content(c))];
  const covered = keys.filter((k) => matchesKey(k, mine));
  const coverage = keys.length ? covered.length / keys.length : 1;
  const choiceKeys = new Set(keys);
  // phần ý của người chơi nằm trong đáp án (câu ngắn nhưng đúng ý)
  const contain = mine.size >= 2 ? [...mine].filter((w) => matchesKey(w, choiceKeys)).length / mine.size : 0;
  const sim = similarity(input, c);
  return { fit: Math.max(sim, 0.9 * coverage, 0.5 * contain + 0.5 * coverage), keys, covered };
}

const GRAMMAR_EXPLAIN = /ngữ pháp|quá khứ|hiện tại hoàn thành|động từ|nguyên mẫu|chia động từ|viết hoa/i;
const isBad = (c: Choice) => !!c.retry || c.score < 8;
/** trọng số theo điểm: đáp án tốt (>= 20) tính đủ, đáp án tạm được tối đa 0.5 */
const weightOf = (c: Choice) => (c.score >= 20 ? 1 : Math.min(0.5, c.score / 25));

export function reviewWriting(text: string, choices: Choice[], channel: Channel, ctx: ReviewContext = {}): WritingReview {
  const t = text.trim();
  const great = choices.reduce((b, c) => (c.score > b.score ? c : b), choices[0]);
  const pros: string[] = [];
  const cons: string[] = [];
  const casual = channel === 'slack';
  const wc = words(t).length;

  // 0. Viết tiếng Việt: nhắc viết bằng tiếng Anh, không chấm ngữ pháp
  if (isVietnamese(t)) {
    return {
      quality: 0,
      grade: 'wrong',
      pros: ['Bạn đã hiểu tình huống và dám trả lời, đó là bước đầu tiên!'],
      cons: ['Bạn đang viết tiếng Việt, hãy thử viết bằng tiếng Anh nhé. Xem câu gợi ý bên dưới để tham khảo.'],
      suggestion: great.text,
      nearest: great,
    };
  }

  // 1. Đúng trọng tâm: so với MỌI đáp án trong kịch bản (bỏ tên riêng / username)
  const input = forMatch(t);
  const mine = new Set(content(input));
  const fits = choices.map((c) => fitOf(input, mine, c.text));
  // đáp án sai chỉ vì ngữ pháp (vd. "Yesterday I am setup...") thì ý vẫn đúng: tính như đáp án tốt nhất, ngữ pháp chấm riêng
  const grammarBad = choices.map((c) => isBad(c) && GRAMMAR_EXPLAIN.test(c.explain_vi) && grammarErrorsIn(c.text) > 0);
  let okIdx = -1;
  let okKey = -1;
  let badIdx = -1;
  choices.forEach((c, i) => {
    if (isBad(c) && !grammarBad[i]) {
      if (badIdx < 0 || fits[i].fit > fits[badIdx].fit) badIdx = i;
      return;
    }
    // ưu tiên nhẹ cho đáp án tốt khi gần ngang nhau
    const key = fits[i].fit + (grammarBad[i] || c.score >= 20 ? 0.06 : 0) + 0.001 * c.score;
    if (key > okKey) {
      okKey = key;
      okIdx = i;
    }
  });
  // gõ y hệt một đáp án trong kịch bản (kể cả mạo từ / giới từ): chấm đúng đáp án đó, không gộp vào câu tốt gần giống
  const raw = (x: string) => x.toLowerCase().replace(/[’']/g, "'").replace(/[^a-z0-9'\s]/g, ' ').replace(/\s+/g, ' ').trim();
  const exact = choices.findIndex((c) => raw(c.text) === raw(t));
  if (exact >= 0 && !isBad(choices[exact])) {
    okIdx = exact;
  } else if (exact >= 0) {
    badIdx = exact;
    okIdx = -1;
  }
  const okFit = okIdx >= 0 ? fits[okIdx].fit : 0;
  // giống một câu sai trong kịch bản (rõ ràng hơn mọi câu đúng)
  const badMatch = badIdx >= 0 && fits[badIdx].fit >= 0.3 && fits[badIdx].fit > okFit + 0.02;
  const okChoice = okIdx >= 0 ? choices[okIdx] : great;
  const nearest = badMatch ? choices[badIdx] : okIdx >= 0 && grammarBad[okIdx] ? great : okChoice;
  const ref = okIdx >= 0 ? fits[okIdx] : fitOf(input, mine, great.text);
  let relevance = okIdx >= 0 ? (grammarBad[okIdx] ? 1 : weightOf(okChoice)) * okFit : 0;
  const covered = ref.covered;
  const missing = ref.keys.filter((k) => !covered.includes(k) && k !== 'zzid');
  const shownKeys = covered.filter((k) => k !== 'zzid');

  if (badMatch) {
    relevance = Math.min(relevance, 0.25);
    cons.push(choices[badIdx].explain_vi);
  } else if (okFit >= 0.45) {
    pros.push(shownKeys.length ? `Đúng trọng tâm, có nhắc tới ý chính: ${shownKeys.slice(0, 3).map((w) => `"${w}"`).join(', ')}.` : 'Trả lời đúng trọng tâm câu hỏi.');
    // gần với một đáp án "tạm được": nói luôn vì sao chưa tốt nhất
    if (okChoice.score < 20 && !grammarBad[okIdx] && okChoice.explain_vi) cons.push(okChoice.explain_vi);
  } else if (okFit > 0.2) {
    cons.push(missing.length ? `Mới trả lời được một phần. Có thể nhắc thêm: ${missing.slice(0, 3).map((w) => `"${w}"`).join(', ')}.` : 'Mới trả lời được một phần. Xem câu gợi ý để biết cần nói thêm gì.');
  } else {
    cons.push('Câu trả lời chưa đúng trọng tâm. Đọc lại câu hỏi và trả lời thẳng vào điều người kia cần.');
  }

  // 2. Ngữ pháp
  let corrected = t;
  let grammarErrors = 0;
  for (const r of GRAMMAR) {
    if (hits(r, t)) {
      if (r.soft) {
        cons.push(r.vi);
        continue;
      }
      grammarErrors++;
      // nếu kịch bản đã giải thích lỗi này thì không nhắc lại
      if (!badMatch) cons.push(r.vi);
      if (r.fix) corrected = r.fix(corrected);
    }
  }
  // sửa tiếp tới khi ổn định (một lỗi sửa xong có thể lộ ra lỗi khác), để câu đã sửa không bị sửa lần hai
  for (let k = 0, prev = ''; k < 4 && prev !== corrected; k++) {
    prev = corrected;
    for (const r of GRAMMAR) if (r.fix && !r.soft && hits(r, corrected)) corrected = r.fix(corrected);
  }
  // liệt kê từ khóa, không có câu (không có động từ chia)
  const tw = words(t);
  const fn = tw.filter((w) => STOP.has(w)).length / Math.max(1, tw.length);
  // (danh sách có dấu phẩy / hai chấm / nhiều câu là ghi chú kiểu note, vẫn chấp nhận)
  const salad = wc >= 5 && !/[:,;]|[.!?]\s+\S/.test(t) && ((!hasFiniteVerb(t) && fn < 0.2) || fn === 0);
  if (salad) cons.push('Đây mới là danh sách từ khóa, chưa thành câu. Viết câu hoàn chỉnh có chủ ngữ + động từ (I fixed..., I can..., It doesn\'t...).');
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
  let toneIssues = 0;
  if (/[!?]{2,}/.test(t)) {
    cons.push('Dùng nhiều dấu "!!!" hay "???" nghe thiếu chuyên nghiệp, một dấu là đủ.');
    corrected = corrected.replace(/([!?])[!?]+/g, '$1');
  }
  const noAcr = t.replace(ACRONYMS, '');
  const letters = noAcr.replace(/[^A-Za-z]/g, '');
  const shouting = (noAcr.match(/\b[A-Z]{4,}\b/g) ?? []).length >= 2 || (letters.length >= 12 && letters.replace(/[^A-Z]/g, '').length / letters.length > 0.6);
  if (shouting) {
    toneIssues++;
    cons.push('Viết in hoa cả từ giống như đang hét, nên tránh.');
  }
  if (grammarErrors === 0 && wc >= 4 && !salad) pros.push('Không thấy lỗi ngữ pháp phổ biến.');

  // 3. Giọng điệu theo kênh
  if (POLITE.test(t)) pros.push('Lịch sự, có lời cảm ơn hoặc cách nhờ vả nhẹ nhàng.');
  if (RUDE.test(t)) {
    toneIssues++;
    cons.push('Giọng hơi cộc, giống ra lệnh. Thêm "Could you..." hoặc "please" cho mềm hơn.');
  }
  // chỉ đòi lời chào / câu kết khi câu mẫu là một email đầy đủ (không phải câu trả lời ngắn trong cùng luồng)
  const GREET = /^\s*(hi|hello|dear)\b/i;
  const fullEmail = channel === 'email' && GREET.test(great.text) && (nearest === great || GREET.test(nearest.text));
  if (channel === 'email' && SLANG.test(t)) {
    toneIssues++;
    cons.push('Email công việc nên tránh viết tắt / slang (gonna, pls, btw...).');
  }
  if (fullEmail) {
    if (!/^\s*(hi|hello|dear|good (morning|afternoon))\b/i.test(t)) {
      toneIssues++;
      const who = ctx.recipient?.split(/\s+/)[0] || great.text.match(/^\s*(?:hi|hello|dear)\s+([A-Z][\w-]*)/i)?.[1] || 'team';
      cons.push(`Email nên mở đầu bằng lời chào, ví dụ "Hi ${who},".`);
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
  if (/\?/.test(nearest.text) && /\?/.test(t) && !badMatch) pros.push('Có đặt câu hỏi tiếp để làm rõ, rất chủ động.');

  // Tổng điểm
  let quality = relevance - 0.12 * grammarErrors - 0.12 * toneIssues - (salad ? 0.35 : 0) + (POLITE.test(t) ? 0.05 : 0) - (wc <= 3 ? 0.1 : 0);
  quality = Math.max(0, Math.min(1, quality));
  const grade = badMatch || quality < 0.3 ? 'wrong' : quality >= 0.55 && grammarErrors === 0 && toneIssues === 0 && !salad && (okChoice.score >= 20 || grammarBad[okIdx]) ? 'great' : 'ok';
  // điểm khớp với xếp loại: chưa "great" thì không để điểm ở mức great
  if (grade !== 'great') quality = Math.min(quality, 0.54);
  if (!pros.length) pros.push('Bạn đã dám tự viết, đó là bước quan trọng nhất!');

  // danh sách từ khóa mà chỉ sửa hoa / dấu chấm thì không phải "câu đã sửa"
  const changed = corrected.trim() !== t && !(salad && grammarErrors === 0) ? corrected.trim() : undefined;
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
