// Những thứ cho văn phòng "có hồn": bong bóng thoại hài hước và một con bug bò khắp nơi để người chơi giẫm.
// Phần logic thuần nằm ở funLogic.ts để kiểm thử bằng property test (không cần Phaser).
import { DPR } from './camera';
import Phaser from 'phaser';
import banter from '../content/banter.json';
import { useGame } from '../store/gameStore';
import { T } from './art';
import { SPRITE_H as CHAR_H } from './crew';
import type { Grid } from './grid';
import type { P } from './pathfinding';
import { ShuffleBag, bubblePlacement, bugSpawn, bugStep, stackBox } from './funLogic';

export interface Line {
  en: string;
  vi: string;
}

export interface Speaker {
  key: string;
  sprite: Phaser.GameObjects.Sprite;
  /** đẩy bong bóng cao hơn (khi trên đầu đã có bảng tên) */
  lift: number;
  /** tên hiện ở đầu bong bóng (đồng nghiệp không có bảng tên trên bản đồ) */
  name?: string;
}

interface FunOptions {
  grid: Grid;
  speakers: () => Speaker[];
  playerTile: () => P;
  blocked: () => boolean;
  showVi: () => boolean;
  toast: (text: string) => void;
}

const FONT = '"Be Vietnam Pro", system-ui, sans-serif';

export class OfficeFun {
  private lastAmbient = -1e9;
  private recent: string[] = [];
  private focusUntil = -1e9;
  private fading = new Set<Phaser.GameObjects.Container>();
  private bags = new Map<string, ShuffleBag<Line>>();
  private squashBag = new ShuffleBag(banter.squash);
  private bubbles: Phaser.GameObjects.Container[] = [];
  private meta = new Map<Phaser.GameObjects.Container, { bw: number; bh: number; sprite: Phaser.GameObjects.Sprite; flip: boolean }>();
  /** đặt lại vị trí bong bóng mỗi khung hình (tránh bị HUD che) */
  private placers = new Map<Phaser.GameObjects.Container, () => void>();
  private bug?: Phaser.GameObjects.Sprite;
  private bugAt: P | null = null;
  private squashed = 0;

  constructor(
    private readonly scene: Phaser.Scene,
    private readonly o: FunOptions,
  ) {}

  start() {
    this.makeBugTexture();
    this.scene.time.addEvent({ delay: 5200, loop: true, callback: () => this.chatter() });
  }

  /** gọi mỗi khung hình */
  update() {
    if (this.o.blocked()) this.clearBubbles();
    this.placers.forEach((place) => place());
    const p = this.o.playerTile();
    if (this.bug?.visible && this.bugAt && this.bugAt.x === p.x && this.bugAt.y === p.y) this.squash();
  }

  /* ----------------------------- bong bóng ----------------------------- */
  private lineFor(key: string): Line {
    let bag = this.bags.get(key);
    if (!bag) {
      const lines = key === 'extra' ? banter.extras : (banter.npc as Record<string, Line[]>)[key];
      bag = new ShuffleBag(lines ?? banter.extras);
      this.bags.set(key, bag);
    }
    return bag.next();
  }

  private chatter() {
    if (this.o.blocked() || this.bubbles.length >= 2) return;
    const view = this.scene.cameras.main.worldView;
    const near = this.o.speakers().filter((s) => s.sprite.active && view.contains(s.sprite.x, s.sprite.y - CHAR_H / 2));
    if (!near.length) return;
    const s = near[Math.floor(Math.random() * near.length)];
    this.bubble(s, this.lineFor(s.key), { ambient: true });
  }

  /** Bong bóng nói. `ambient`: câu nói vu vơ, bỏ qua nếu đang có nhiều bong bóng để màn hình không rối */
  bubble(s: Speaker, line: Line, opts: { ambient?: boolean; focus?: boolean } = {}) {
    const dur = 3600 + line.en.length * 25;
    // bạn / đồ trên bàn đang nói: cả văn phòng "im" một nhịp, không chen câu vu vơ vào
    if (opts.focus) this.focusUntil = this.scene.time.now + dur;
    if (opts.ambient) {
      // câu vu vơ: tối đa ~1 câu mỗi 2,5 giây và không lặp lại câu vừa nói gần đây (đỡ "Got a sec?" ×4)
      const now = this.scene.time.now;
      if (this.bubbles.length >= 3 || now - this.lastAmbient < 2500 || this.recent.includes(line.en) || this.focused()) return;
      // người nói đang bị thẻ nhiệm vụ / HUD che thì thôi, bong bóng sẽ nằm sau UI
      const lim = hudLimits(this.scene, s.sprite.x - 4, s.sprite.x + 4);
      if (s.sprite.y > lim.bottom || s.sprite.y - CHAR_H < lim.top) return;
      this.lastAmbient = now;
      this.recent.push(line.en);
      if (this.recent.length > 40) this.recent.shift();
    }
    // mỗi người chỉ một bong bóng: câu mới thay câu cũ
    for (const b of [...this.bubbles]) if (this.meta.get(b)?.sprite === s.sprite) this.dropBubble(b);
    const wrap = { width: 86, useAdvancedWrap: true };
    const base = { fontFamily: FONT, resolution: 12, wordWrap: wrap };
    const en = this.scene.add.text(0, 0, line.en, { ...base, fontSize: '5px', fontStyle: '700', color: '#2a2238' }).setOrigin(0.5, 0);
    const parts: Phaser.GameObjects.GameObject[] = [];
    const who = s.name ? this.scene.add.text(0, 0, s.name, { ...base, fontSize: '4px', fontStyle: '800', color: '#c2410c' }).setOrigin(0.5, 0) : null;
    let h = en.height + (who ? who.height : 0);
    let w = Math.max(en.width, who?.width ?? 0);
    let vi: Phaser.GameObjects.Text | null = null;
    if (this.o.showVi()) {
      vi = this.scene.add.text(0, en.height + 1, line.vi, { ...base, fontSize: '4px', color: '#7a6f9a' }).setOrigin(0.5, 0);
      h += vi.height + 1;
      w = Math.max(w, vi.width);
    }
    const pad = 3;
    const bw = Math.ceil(w) + pad * 2;
    const bh = Math.ceil(h) + pad * 2;
    const g = this.scene.add.graphics();
    g.fillStyle(0x1e1638, 0.25).fillRoundedRect(-bw / 2 + 1, -bh - 3 + 1, bw, bh, 3);
    g.fillStyle(0xfffaf0, 1).fillRoundedRect(-bw / 2, -bh - 3, bw, bh, 3);
    g.lineStyle(1, 0x2a2238, 1).strokeRoundedRect(-bw / 2, -bh - 3, bw, bh, 3);
    g.fillStyle(0xfffaf0, 1).fillTriangle(-3, -3.5, 3, -3.5, 0, 0);
    g.lineStyle(1, 0x2a2238, 1).lineBetween(-3, -3, 0, 0).lineBetween(3, -3, 0, 0);
    let top = -bh - 3 + pad;
    if (who) {
      who.setY(top);
      top += who.height;
    }
    en.setY(top);
    parts.push(g, en);
    if (who) parts.push(who);
    if (vi) {
      vi.setY(en.y + en.height + 1);
      parts.push(vi);
    }
    for (const t of [en, vi, who]) if (t) t.texture.setFilter(Phaser.Textures.FilterMode.LINEAR);
    // giữ bong bóng trong bản đồ
    const x = Phaser.Math.Clamp(s.sprite.x, bw / 2 + 2, this.o.grid.w * T - bw / 2 - 2);
    const c = this.scene.add.container(x, 0, parts).setDepth(7000).setAlpha(0).setScale(0.6);
    const texts = [en, vi, who].filter((t): t is Phaser.GameObjects.Text => !!t).map((t) => ({ t, y: t.y }));
    let flipped: boolean | null = null;
    const place = () => {
      const above = s.sprite.y - CHAR_H - 1 - s.lift;
      // giữ bong bóng trong khung nhìn của camera (không bị cắt ở mép màn hình) và trong bản đồ
      const v = this.scene.cameras.main.worldView;
      const lo = Math.max(bw / 2 + 2, v.x + bw / 2 + 2);
      const hi = Math.min(this.o.grid.w * T - bw / 2 - 2, v.right - bw / 2 - 2);
      c.x = lo <= hi ? Phaser.Math.Clamp(s.sprite.x, lo, hi) : (lo + hi) / 2;
      // vướng HUD trên (nút góc, thanh trạng thái) thì lật xuống chân; dưới chân vướng thẻ nhiệm vụ thì giữ trên
      const lim = hudLimits(this.scene, c.x - bw / 2, c.x + bw / 2);
      const { y, flip } = bubblePlacement(s.sprite.y, above, bh, lim.top, lim.bottom);
      c.y = this.stack(c, c.x, y, bw, bh, flip);
      const m = this.meta.get(c);
      if (m) m.flip = flip;
      if (flip === flipped) return;
      flipped = flip;
      g.setScale(1, flip ? -1 : 1);
      for (const { t, y } of texts) t.setY(flip ? y + bh + 6 : y);
    };
    this.meta.set(c, { bw, bh, sprite: s.sprite, flip: false });
    place();
    this.placers.set(c, place);
    this.bubbles.push(c);
    this.scene.tweens.add({ targets: c, alpha: 1, scale: 1, duration: 180, ease: 'Back.out' });
    this.scene.time.delayedCall(dur, () => this.dropBubble(c));
  }

  /** Bong bóng mới đè lên bong bóng cũ gần đó thì xếp chồng (thường: lên trên; lật: xuống dưới), không che nhau */
  private stack(c: Phaser.GameObjects.Container, x: number, y: number, bw: number, bh: number, flip: boolean) {
    const older = [...this.fading, ...this.bubbles.slice(0, Math.max(0, this.bubbles.indexOf(c)))].flatMap((b) => {
      const m = this.meta.get(b);
      return m && b.active ? [{ x: b.x, y: b.y, bw: m.bw, bh: m.bh, flip: m.flip }] : [];
    });
    return stackBox(x, y, bw, bh, flip, older);
  }

  /** bạn hoặc đồ trên bàn vừa nói (câu vu vơ và cặp nói chuyện tạm nhường) */
  focused() {
    return this.scene.time.now < this.focusUntil;
  }

  private dropBubble(c: Phaser.GameObjects.Container) {
    if (!c.active || this.fading.has(c)) return;
    this.placers.delete(c);
    // giữ meta tới khi mờ hẳn để bong bóng mới vẫn xếp né bong bóng đang mờ
    this.fading.add(c);
    this.scene.tweens.add({
      targets: c, alpha: 0, y: c.y - 4, duration: 220,
      onComplete: () => {
        this.fading.delete(c);
        this.meta.delete(c);
        c.destroy();
      },
    });
    this.bubbles = this.bubbles.filter((b) => b !== c);
  }

  private clearBubbles() {
    this.bubbles.forEach((b) => b.destroy());
    this.fading.forEach((b) => b.destroy());
    this.fading.clear();
    this.placers.clear();
    this.meta.clear();
    this.bubbles = [];
  }

  /* ------------------------------ con bug ------------------------------ */
  private makeBugTexture() {
    if (this.scene.textures.exists('bug')) return;
    const tex = this.scene.textures.createCanvas('bug', 18, 7)!;
    const c = tex.getContext();
    const px = (x: number, y: number, w: number, h: number, col: string) => {
      c.fillStyle = col;
      c.fillRect(x, y, w, h);
    };
    for (const f of [0, 1]) {
      const o = f * 9;
      // chân (đổi nhịp giữa 2 khung)
      for (const lx of f ? [3, 5] : [2, 4, 6]) px(o + lx, 0, 1, 1, '#2a2238'), px(o + lx, 6, 1, 1, '#2a2238');
      px(o + 1, 1, 7, 5, '#2a2238');
      px(o + 2, 1, 5, 5, '#3f9d55');
      px(o + 2, 1, 5, 1, '#78cf7a');
      px(o + 4, 1, 1, 5, '#2f7d46');
      px(o + 7, 2, 2, 3, '#2a2238');
      px(o + 8, 2, 1, 1, '#ffffff');
      px(o + 8, 4, 1, 1, '#ffffff');
      px(o + 3, 2, 1, 1, '#ffd166');
      px(o + 5, 4, 1, 1, '#ffd166');
    }
    tex.refresh();
    tex.add('0', 0, 0, 0, 9, 7);
    tex.add('1', 0, 9, 0, 9, 7);
  }

  private spawnBug() {
    const at = bugSpawn(this.o.grid, this.o.playerTile());
    if (!at) return;
    this.bugAt = at;
    if (!this.bug) {
      this.bug = this.scene.add.sprite(0, 0, 'bug', '0').setOrigin(0.5, 0.5);
      this.scene.time.addEvent({ delay: 650, loop: true, callback: () => this.crawl() });
    }
    this.bug.setVisible(true).setAlpha(1).setScale(1);
    this.bug.setPosition(at.x * T + T / 2, at.y * T + T / 2 + 2).setDepth(at.y * T + 1);
  }

  private crawl() {
    const bug = this.bug;
    if (!bug?.visible || !this.bugAt || this.o.blocked()) return;
    bug.setFrame(bug.frame.name === '0' ? '1' : '0');
    if (Math.random() < 0.35) return; // thỉnh thoảng đứng lại "suy nghĩ"
    const next = bugStep(this.o.grid, this.bugAt);
    if (next.x !== this.bugAt.x) bug.setFlipX(next.x < this.bugAt.x);
    this.bugAt = next;
    this.scene.tweens.add({ targets: bug, x: next.x * T + T / 2, y: next.y * T + T / 2 + 2, duration: 600 });
    bug.setDepth(next.y * T + 1);
  }

  private squash() {
    const bug = this.bug!;
    this.bugAt = null;
    this.squashed++;
    useGame.getState().recordBug();
    this.scene.tweens.killTweensOf(bug);
    // vệt "splat" xanh + chữ nổi
    for (let k = 0; k < 6; k++) {
      const a = (k / 6) * Math.PI * 2;
      const d = this.scene.add.rectangle(bug.x, bug.y, 1, 1, k % 2 ? 0x78cf7a : 0x3f9d55).setDepth(6500);
      this.scene.tweens.add({ targets: d, x: bug.x + Math.cos(a) * 6, y: bug.y + Math.sin(a) * 4, alpha: 0, duration: 450, onComplete: () => d.destroy() });
    }
    const pop = this.scene.add
      .text(bug.x, bug.y - 6, 'SQUASH!', { fontFamily: FONT, fontSize: '5px', fontStyle: '800', color: '#ffcf4a', stroke: '#2a2238', strokeThickness: 1.5, resolution: 12 })
      .setOrigin(0.5, 1)
      .setDepth(7001);
    this.scene.tweens.add({ targets: pop, y: pop.y - 8, alpha: 0, duration: 900, ease: 'Sine.out', onComplete: () => pop.destroy() });
    this.scene.tweens.add({ targets: bug, scaleY: 0.2, alpha: 0, duration: 260, onComplete: () => bug.setVisible(false) });
    this.o.toast(`🐛 ${this.squashBag.next()} (${this.squashed})`);
    this.scene.time.delayedCall(7000, () => this.spawnBug());
  }
}

/**
 * Giới hạn trên/dưới (toạ độ thế giới) cho bong bóng nằm ở khoảng x0..x1:
 * top = đáy HUD trên (thẻ người chơi, nút góc) hoặc mép trên màn hình;
 * bottom = đỉnh thẻ nhiệm vụ / hộp thoại hoặc mép dưới màn hình.
 */
function hudLimits(scene: Phaser.Scene, x0: number, x1: number): { top: number; bottom: number } {
  const cam = scene.cameras.main;
  const v = cam.worldView;
  let top = v.y + 1;
  let bottom = v.bottom - 1;
  if (typeof document === 'undefined') return { top, bottom };
  const canvas = scene.game.canvas.getBoundingClientRect();
  const toX = (px: number) => v.x + ((px - canvas.left) * DPR) / cam.zoom;
  const toY = (px: number) => v.y + ((px - canvas.top) * DPR) / cam.zoom;
  const hit = (r: DOMRect) => r.width > 0 && r.height > 0 && toX(r.right) >= x0 && toX(r.left) <= x1;
  document.querySelectorAll('.player-card, .hud-buttons').forEach((el) => {
    const r = el.getBoundingClientRect();
    if (hit(r)) top = Math.max(top, toY(r.bottom) + 1);
  });
  document.querySelectorAll('.bottom-left .task-card, .talk-btn').forEach((el) => {
    const r = el.getBoundingClientRect();
    if (hit(r)) bottom = Math.min(bottom, toY(r.top) - 1);
  });
  return { top, bottom };
}
