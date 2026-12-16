// "Sức sống" của văn phòng: NPC chào khi bạn đi ngang, nhìn quanh, hiện biểu cảm;
// đồng nghiệp quay sang tán gẫu với nhau; bạn có thể bắt chuyện với bất kỳ ai.
import { aloneInCeoSuite } from './routineLogic';
import Phaser from 'phaser';
import banter from '../content/banter.json';
import { T, type Dir } from './art';
import { SPRITE_H as CHAR_H } from './crew';
import { ShuffleBag, faceToward, neighborPairs } from './funLogic';
import type { Line, OfficeFun, Speaker } from './fun';
import type { P } from './pathfinding';

export type Emote = 'bang' | 'question' | 'dots' | 'note' | 'zzz' | 'idea' | 'sweat' | 'wave';
const EMOTES: Emote[] = ['bang', 'question', 'dots', 'note', 'zzz', 'idea', 'sweat', 'wave'];

/** Biểu cảm đặc trưng theo tính cách */
const SIGNATURE: Record<string, Emote[]> = {
  rm: ['idea', 'sweat'],
  jin: ['note', 'wave'],
  suga: ['zzz', 'dots'],
  jhope: ['bang', 'note'],
  jimin: ['note', 'idea'],
  v: ['question', 'idea'],
  jungkook: ['idea', 'bang'],
  bank: ['dots'],
  copter: ['dots', 'question'],
};

export interface LifeNpc {
  id: string;
  x: number;
  y: number;
  homeDir: Dir;
  sprite: Phaser.GameObjects.Sprite;
}
export interface LifeExtra {
  sprite: Phaser.GameObjects.Sprite;
  /** "Linh · QA" */
  name?: string;
  homeDir: Dir;
  seated: boolean;
}

interface LifeOptions {
  npcs: () => LifeNpc[];
  extras: LifeExtra[];
  npcSpeaker: (id: string) => Speaker;
  fun: OfficeFun;
  playerTile: () => P;
  blocked: () => boolean;
}

const tileOf = (s: Phaser.GameObjects.Sprite): P => ({ x: Math.floor(s.x / T), y: Math.floor((s.y - 1) / T) });
const dist = (a: P, b: P) => Math.abs(a.x - b.x) + Math.abs(a.y - b.y);
const pick = <X>(xs: readonly X[]) => xs[Math.floor(Math.random() * xs.length)];

export class OfficeLife {
  /** ai đang bận (đang tán gẫu / đang chào) thì không tự nhìn quanh */
  private busy = new Set<Phaser.GameObjects.Sprite>();
  /** đang rời chỗ ngồi đi loanh quanh (xem routine.ts) */
  private away = new Set<Phaser.GameObjects.Sprite>();
  private greeted = new Map<string, number>();
  private facingPlayer = new Set<string>();
  private extraBag = 0;
  private tags: (Phaser.GameObjects.Text | null)[] = [];

  constructor(
    private readonly scene: Phaser.Scene,
    private readonly o: LifeOptions,
  ) {}

  start() {
    this.makeEmoteTexture();
    this.tags = this.o.extras.map((e) => {
      if (!e.name) return null;
      const t = this.scene.add
        .text(0, 0, e.name, {
          fontFamily: '"Be Vietnam Pro", system-ui, sans-serif',
          fontSize: '4px',
          fontStyle: '700',
          color: '#ffffff',
          backgroundColor: 'rgba(36,28,58,0.55)',
          padding: { x: 1.5, y: 0.5 },
          resolution: 12,
        })
        .setOrigin(0.5, 0)
        .setDepth(4998)
        .setAlpha(0);
      t.texture.setFilter(Phaser.Textures.FilterMode.LINEAR);
      return t;
    });
    for (const n of this.o.npcs()) this.scene.time.delayedCall(800 + Math.random() * 4000, () => this.npcIdle(n));
    this.o.extras.forEach((e) => e.seated && this.scene.time.delayedCall(Math.random() * 6000, () => this.extraIdle(e)));
    this.scene.time.addEvent({ delay: 9000, loop: true, callback: () => this.coworkerChat() });
    this.scene.time.addEvent({ delay: 23000, startAt: 12000, loop: true, callback: () => this.npcChat() });
  }

  /** đang tán gẫu / được bắt chuyện */
  isBusy(s: Phaser.GameObjects.Sprite) {
    return this.busy.has(s);
  }

  isAway(s: Phaser.GameObjects.Sprite) {
    return this.away.has(s);
  }

  setAway(s: Phaser.GameObjects.Sprite, on: boolean) {
    if (on) this.away.add(s);
    else this.away.delete(s);
  }

  /** Cho hai người nói chuyện với nhau; trả về thời gian cuộc nói chuyện (ms) */
  chat(people: { who: LifeExtra; sp: Speaker; other: LifeExtra }[], lines: (Line & { who: string })[]) {
    this.conversation(people, lines);
    return 2300 * lines.length + 1800;
  }

  /* ------------------------------ mỗi khung hình ------------------------------ */
  update() {
    if (this.o.blocked()) return;
    const me = this.o.playerTile();
    const now = this.scene.time.now;
    for (const n of this.o.npcs()) {
      if (this.away.has(n.sprite)) continue;
      const near = dist(n, me) <= 2;
      if (near && !this.facingPlayer.has(n.id) && !this.busy.has(n.sprite)) {
        this.facingPlayer.add(n.id);
        n.sprite.setFrame(`${faceToward(n, me)}-0`);
        if (now - (this.greeted.get(n.id) ?? -1e9) > 20000) {
          this.greeted.set(n.id, now);
          this.emote(n.sprite, 'wave', 0);
          this.hop(n.sprite);
        }
      } else if (near && this.facingPlayer.has(n.id) && !this.busy.has(n.sprite)) {
        n.sprite.setFrame(`${faceToward(n, me)}-0`);
      } else if (!near && this.facingPlayer.has(n.id)) {
        this.facingPlayer.delete(n.id);
        this.scene.time.delayedCall(900, () => !this.facingPlayer.has(n.id) && !this.busy.has(n.sprite) && n.sprite.setFrame(`${n.homeDir}-0`));
      }
    }
    // bảng tên mờ của đồng nghiệp hiện ra khi bạn lại gần
    this.o.extras.forEach((e, i) => {
      const tag = this.tags[i];
      if (!tag) return;
      tag.setPosition(Math.round(e.sprite.x), Math.round(e.sprite.y + 1));
      const show = dist(tileOf(e.sprite), me) <= 2;
      const target = show ? 1 : 0;
      if (tag.alpha !== target) tag.setAlpha(Phaser.Math.Clamp(tag.alpha + (show ? 0.15 : -0.15), 0, 1));
    });
    // đồng nghiệp ngồi cạnh lối đi ngước lên nhìn khi bạn đi qua
    for (const e of this.o.extras) {
      if (!e.seated || this.busy.has(e.sprite)) continue;
      const t = tileOf(e.sprite);
      if (dist(t, me) === 1) e.sprite.setFrame(`${faceToward(t, me)}-0`);
    }
  }

  /* ------------------------------ bắt chuyện ------------------------------ */
  /** Đồng nghiệp ở ngay cạnh người chơi (để bắt chuyện bằng phím / nút Talk), hoặc -1 */
  extraNear(me: P): number {
    return this.o.extras.findIndex((e) => dist(tileOf(e.sprite), me) === 1);
  }

  /** Đồng nghiệp đang đứng/ngồi ở ô (x, y) (hoặc phần đầu ở ô trên), hoặc -1 */
  extraAt(x: number, y: number): number {
    return this.o.extras.findIndex((e) => {
      const t = tileOf(e.sprite);
      return t.x === x && (t.y === y || t.y === y + 1);
    });
  }

  tileOfExtra(i: number): P {
    return tileOf(this.o.extras[i].sprite);
  }

  talkToExtra(i: number, me: P) {
    const e = this.o.extras[i];
    const t = tileOf(e.sprite);
    e.sprite.setFrame(`${faceToward(t, me)}-0`);
    this.hop(e.sprite);
    const lines = banter.extras;
    this.extraBag = (this.extraBag + 1 + Math.floor(Math.random() * (lines.length - 1))) % lines.length;
    this.o.fun.bubble({ key: 'extra', sprite: e.sprite, lift: 0, name: e.name }, lines[this.extraBag], { ambient: true });
    this.lock(e.sprite, 4200, () => e.seated && !this.away.has(e.sprite) && e.sprite.setFrame(`${e.homeDir}-0`));
  }

  /* ------------------------------ hành vi tự phát ------------------------------ */
  private npcIdle(n: LifeNpc) {
    const again = () => this.scene.time.delayedCall(3500 + Math.random() * 5000, () => this.npcIdle(n));
    if (!n.sprite.active) return;
    if (this.o.blocked() || this.busy.has(n.sprite) || this.facingPlayer.has(n.id) || this.away.has(n.sprite)) return again();
    const r = Math.random();
    if (r < 0.35) {
      // nhìn sang trái/phải một chút
      const side: Dir = Math.random() < 0.5 ? 'left' : 'right';
      n.sprite.setFrame(`${side}-0`);
      this.lock(n.sprite, 1400 + Math.random() * 900, () => !this.facingPlayer.has(n.id) && n.sprite.setFrame(`${n.homeDir}-0`));
    } else if (r < 0.65) {
      this.emote(n.sprite, pick(SIGNATURE[n.id] ?? EMOTES), 0);
    } else {
      this.breathe(n.sprite);
    }
    again();
  }

  private extraIdle(e: LifeExtra) {
    if (!e.sprite.active) return;
    if (!this.o.blocked() && !this.busy.has(e.sprite) && Math.random() < 0.25) {
      this.emote(e.sprite, pick(['dots', 'idea', 'sweat', 'note', 'question'] as Emote[]), 0);
    }
    this.scene.time.delayedCall(5000 + Math.random() * 9000, () => this.extraIdle(e));
  }

  /** cặp đang nói chuyện trên màn hình nói tới lúc này */
  private talkUntil = 0;
  private chatBag?: ShuffleBag<Line[]>;

  private visible(s: Phaser.GameObjects.Sprite) {
    return this.scene.cameras.main.worldView.contains(s.x, s.y - CHAR_H / 2);
  }

  /** Hai đồng nghiệp ngồi cạnh nhau quay sang nói chuyện */
  private coworkerChat() {
    if (this.o.blocked()) return;
    const seated = this.o.extras.map((e, i) => ({ e, i })).filter(({ e }) => e.seated);
    const pairs = neighborPairs(seated.map(({ e }) => tileOf(e.sprite)))
      .map(([a, b]) => [seated[a].e, seated[b].e] as const)
      .filter(([a, b]) => this.visible(a.sprite) && !this.busy.has(a.sprite) && !this.busy.has(b.sprite));
    if (!pairs.length) return;
    const [a, b] = pick(pairs);
    const chat = (this.chatBag ??= new ShuffleBag(banter.chats as Line[][])).next();
    this.conversation([
      { who: a, sp: { key: 'extra', sprite: a.sprite, lift: 0, name: a.name }, other: b },
      { who: b, sp: { key: 'extra', sprite: b.sprite, lift: 0, name: b.name }, other: a },
    ], chat.map((l, k) => ({ ...l, who: k % 2 ? 'b' : 'a' })));
  }

  /** Hai NPC có "tình huống" với nhau (vd. Copter báo lịch cho Bank) */
  private npcChat() {
    if (this.o.blocked()) return;
    const npcs = new Map(this.o.npcs().map((n) => [n.id, n]));
    // chỉ có hai người trong phòng CEO → Bank tranh thủ thả thính Copter
    const others = [...this.o.npcs().filter((n) => n.id !== 'bank' && n.id !== 'copter').map((n) => tileOf(n.sprite)), ...this.o.extras.map((e) => tileOf(e.sprite))];
    const alone = aloneInCeoSuite(this.o.playerTile(), others);
    const pool = alone && Math.random() < 0.7 ? banter.privateChats : banter.npcChats;
    const options = pool.filter((c) => {
      const a = npcs.get(c.a);
      const b = npcs.get(c.b);
      return a && b && !this.away.has(a.sprite) && !this.away.has(b.sprite) && this.visible(a.sprite) && !this.busy.has(a.sprite) && !this.busy.has(b.sprite) && !this.facingPlayer.has(c.a) && !this.facingPlayer.has(c.b);
    });
    if (!options.length) return;
    const c = pick(options);
    const a = npcs.get(c.a)!;
    const b = npcs.get(c.b)!;
    const asExtra = (n: LifeNpc): LifeExtra => ({ sprite: n.sprite, homeDir: n.homeDir, seated: true });
    this.conversation([
      { who: asExtra(a), sp: this.o.npcSpeaker(a.id), other: asExtra(b) },
      { who: asExtra(b), sp: this.o.npcSpeaker(b.id), other: asExtra(a) },
    ], c.lines);
  }

  private conversation(
    people: { who: LifeExtra; sp: Speaker; other: LifeExtra }[],
    lines: (Line & { who: string })[],
  ) {
    const gap = 2300;
    const total = gap * lines.length + 1800;
    // trên màn hình chỉ một cặp đang nói chuyện thành lời; cặp khác cùng lúc thì "nói thầm" (chỉ hiện dấu ...)
    const now = this.scene.time.now;
    const onScreen = people.some((p) => this.visible(p.who.sprite));
    const quiet = onScreen && (this.talkUntil > now || this.o.fun.focused());
    if (onScreen && !quiet) this.talkUntil = now + total - 1500;
    for (const p of people) {
      p.who.sprite.setFrame(`${faceToward(tileOf(p.who.sprite), tileOf(p.other.sprite))}-0`);
      this.lock(p.who.sprite, total, () => !this.away.has(p.who.sprite) && p.who.sprite.setFrame(`${p.who.homeDir}-0`));
    }
    lines.forEach((l, k) =>
      this.scene.time.delayedCall(k * gap, () => {
        if (this.o.blocked()) return;
        const p = people[l.who === 'a' ? 0 : 1];
        this.hop(p.who.sprite);
        if (quiet || this.o.fun.focused()) this.emote(p.who.sprite, 'dots', 0);
        else this.o.fun.bubble(p.sp, l);
      }),
    );
  }

  /* ------------------------------ hiệu ứng nhỏ ------------------------------ */
  private lock(s: Phaser.GameObjects.Sprite, ms: number, after?: () => void) {
    this.busy.add(s);
    this.scene.time.delayedCall(ms, () => {
      this.busy.delete(s);
      if (s.active && !this.o.blocked()) after?.();
    });
  }

  private hop(s: Phaser.GameObjects.Sprite) {
    if (this.scene.tweens.isTweening(s)) return; // đang đi bộ thì thôi
    const y = s.y;
    this.scene.tweens.add({ targets: s, y: y - 2, duration: 90, yoyo: true, ease: 'Quad.out', onComplete: () => s.setY(y) });
  }

  private breathe(s: Phaser.GameObjects.Sprite) {
    if (this.scene.tweens.isTweening(s)) return;
    const y = s.y;
    this.scene.tweens.add({ targets: s, y: y - 1, duration: 420, yoyo: true, repeat: 1, ease: 'Sine.inOut', onComplete: () => s.setY(y) });
  }

  emote(s: Phaser.GameObjects.Sprite, kind: Emote, lift: number) {
    const img = this.scene.add
      .image(s.x + 6, s.y - CHAR_H - 1 - lift, 'emote', kind)
      .setOrigin(0.5, 1)
      .setDepth(6900)
      .setScale(0.2);
    this.scene.tweens.add({ targets: img, scale: 1, duration: 200, ease: 'Back.out' });
    this.scene.tweens.add({ targets: img, y: img.y - 2, duration: 600, yoyo: true, repeat: 1, ease: 'Sine.inOut' });
    this.scene.tweens.add({ targets: img, alpha: 0, delay: 1700, duration: 300, onComplete: () => img.destroy() });
  }

  private makeEmoteTexture() {
    if (this.scene.textures.exists('emote')) return;
    const S = 11;
    const tex = this.scene.textures.createCanvas('emote', S * EMOTES.length, S)!;
    const c = tex.getContext();
    const px = (x: number, y: number, w: number, h: number, col: string) => {
      c.fillStyle = col;
      c.fillRect(x, y, w, h);
    };
    EMOTES.forEach((k, i) => {
      const o = i * S;
      // bong bóng nhỏ có đuôi
      px(o + 1, 0, 9, 1, '#2a2238');
      px(o, 1, 11, 7, '#2a2238');
      px(o + 1, 8, 9, 1, '#2a2238');
      px(o + 3, 9, 2, 1, '#2a2238');
      px(o + 3, 10, 1, 1, '#2a2238');
      px(o + 1, 1, 9, 7, '#fffaf0');
      px(o + 4, 8, 1, 1, '#fffaf0');
      const ink = { bang: '#e63946', question: '#5b6ee1', dots: '#2a2238', note: '#9b5de5', zzz: '#5b6ee1', idea: '#e8a317', sweat: '#3a86ff', wave: '#e8a317' }[k];
      const X = o + 3;
      if (k === 'bang') px(o + 5, 2, 1, 4, ink), px(o + 5, 7 - 0, 1, 1, ink);
      if (k === 'question') px(X, 2, 4, 1, ink), px(X + 3, 3, 1, 1, ink), px(X + 2, 4, 1, 1, ink), px(X + 1, 5, 1, 1, ink), px(X + 1, 7, 1, 1, ink);
      if (k === 'dots') [2, 5, 8].forEach((d) => px(o + d, 5, 1, 1, ink));
      if (k === 'note') px(X + 3, 2, 1, 4, ink), px(X + 4, 2, 1, 1, ink), px(X + 1, 5, 2, 2, ink);
      if (k === 'zzz') px(X, 2, 3, 1, ink), px(X + 1, 3, 1, 1, ink), px(X, 4, 3, 1, ink), px(X + 3, 5, 2, 1, ink), px(X + 4, 6, 1, 1, ink), px(X + 3, 7, 2, 1, ink);
      if (k === 'idea') px(X + 1, 2, 3, 3, ink), px(X, 3, 5, 1, ink), px(X + 2, 3, 1, 1, '#fff0b0'), px(X + 1, 6, 3, 1, '#9a93ad');
      if (k === 'sweat') px(X + 2, 2, 1, 1, ink), px(X + 1, 3, 3, 2, ink), px(X + 1, 5, 3, 1, ink), px(X + 1, 3, 1, 1, '#a8def2');
      if (k === 'wave') px(X, 4, 1, 3, ink), px(X + 1, 3, 1, 4, ink), px(X + 2, 2, 1, 5, ink), px(X + 3, 3, 1, 4, ink), px(X + 4, 5, 1, 1, ink), px(X + 1, 7, 3, 1, ink);
      tex.add(k, 0, o, 0, S, S);
    });
    tex.refresh();
  }
}
