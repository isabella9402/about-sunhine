// Đồng nghiệp tự sinh hoạt: đứng dậy đi lấy nước, in tài liệu, ghé bàn nhau hỏi chuyện… rồi quay về chỗ.
import Phaser from 'phaser';
import banter from '../content/banter.json';
import { T, type Dir } from './art';
import type { Grid } from './grid';
import type { Line, OfficeFun } from './fun';
import type { LifeExtra, OfficeLife } from './life';
import type { P } from './pathfinding';
import { choosePlan, exitOf, nextStep, officePois, strollTiles, type Plan, type Poi, type RouteMemo } from './routineLogic';
import type { PropPlacement } from './map';

export interface RoutineExtra extends LifeExtra {
  look: string;
}

interface Mate {
  e: RoutineExtra;
  /** chỗ ngồi (hoặc chỗ đứng ban đầu với người không có bàn) */
  home: P;
  /** ô lối đi để đứng dậy / ngồi xuống */
  exit: P | null;
  state: 'home' | 'out';
  /** ô hiện tại khi đang đi (để người khác tránh) */
  at: P | null;
  /** đường đang đi (bám theo, không đổi ý mỗi bước) */
  memo: RouteMemo;
  /** ô đích đã giữ chỗ */
  goal: string | null;
  /** đang có người ghé bàn: đừng đứng dậy đi chỗ khác */
  pinned: boolean;
  /** người mình đang ghé thăm */
  visiting: Mate | null;
}

interface Options {
  grid: Grid;
  props: PropPlacement[];
  extras: RoutineExtra[];
  life: OfficeLife;
  fun: OfficeFun;
  playerTile: () => P;
  /** ô người khác (nhân vật chính) đang đứng */
  others?: () => P[];
  blocked: () => boolean;
}

const STEP_MS = 330;
const MAX_OUT = 9;
const key = (p: P) => `${p.x},${p.y}`;
const tileOf = (s: Phaser.GameObjects.Sprite): P => ({ x: Math.floor(s.x / T), y: Math.floor((s.y - 1) / T) });
const dirTo = (a: P, b: P): Dir => (b.x > a.x ? 'right' : b.x < a.x ? 'left' : b.y > a.y ? 'down' : 'up');
const pick = <X>(xs: readonly X[]) => xs[Math.floor(Math.random() * xs.length)];

export class OfficeRoutine {
  private mates: Mate[];
  private pois: Poi[];
  private strolls: P[];

  constructor(
    private readonly scene: Phaser.Scene,
    private readonly o: Options,
  ) {
    this.pois = officePois(o.props, o.grid);
    this.strolls = strollTiles(o.grid);
    this.mates = o.extras.map((e) => {
      const home = tileOf(e.sprite);
      return { e, home, exit: e.seated ? exitOf(home, e.homeDir, o.grid) : home, state: 'home', at: null, memo: {}, goal: null, pinned: false, visiting: null };
    });
  }

  start() {
    // người không có bàn thì đi luôn, người có bàn thỉnh thoảng mới đứng dậy
    this.mates.forEach((m) => !m.e.seated && this.scene.time.delayedCall(500 + Math.random() * 3000, () => this.goOut(m)));
    this.scene.time.addEvent({ delay: 2200, loop: true, callback: () => this.tick() });
  }

  /** Ô đồng nghiệp đang đứng hoặc định tới */
  occupied(): P[] {
    const out: P[] = [];
    for (const m of this.mates) {
      if (m.at) out.push(m.at);
      if (m.goal) {
        const [x, y] = m.goal.split(',').map(Number);
        out.push({ x, y });
      }
    }
    return out;
  }

  /** Ô đồng nghiệp đang đứng thật sự lúc này (đang đi ngoài chỗ ngồi), không tính ô định tới */
  here(): P[] {
    return this.mates.flatMap((m) => (m.at ? [m.at] : []));
  }

  /** Đang ra khỏi chỗ ngồi */
  isOut(s: Phaser.GameObjects.Sprite) {
    return this.mates.some((m) => m.e.sprite === s && m.state === 'out');
  }

  private tick() {
    if (this.o.blocked()) return;
    const out = this.mates.filter((m) => m.state === 'out' && m.e.seated === false && m.exit !== m.home).length;
    if (out >= MAX_OUT || Math.random() < 0.15) return;
    const ready = this.mates.filter((m) => m.state === 'home' && m.exit && !m.pinned && !this.o.life.isBusy(m.e.sprite));
    if (ready.length) this.goOut(pick(ready));
  }

  private taken() {
    const t = new Set<string>();
    for (const m of this.mates) if (m.goal) t.add(m.goal);
    return t;
  }

  private goOut(m: Mate) {
    const visitable = this.mates.map((x, i) => ({ x, i })).filter(({ x }) => x.state === 'home' && x.e.seated && x.exit && !x.pinned).map(({ i }) => i);
    const plan = choosePlan(Math.random, this.mates.indexOf(m), this.pois, this.taken(), visitable, this.strolls);
    if (!plan) return;
    const goal = this.goalOf(plan);
    if (!goal || !m.exit) return;
    m.state = 'out';
    m.goal = key(goal.tile);
    if (plan.kind === 'visit') {
      m.visiting = this.mates[plan.who];
      m.visiting.pinned = true;
    }
    this.o.life.setAway(m.e.sprite, true);
    const leave = (then: () => void) => {
      if (!m.e.seated) return then();
      // đứng dậy khỏi ghế ra lối đi
      m.e.seated = false;
      this.stepTo(m, m.exit!, then);
    };
    leave(() => this.walk(m, [goal.tile], () => this.arrive(m, plan, goal.face)));
  }

  private goalOf(plan: Plan): { tile: P; face: Dir } | null {
    if (plan.kind === 'poi') return { tile: plan.poi.tile, face: plan.poi.face };
    if (plan.kind === 'stroll') return { tile: plan.tile, face: pick(['left', 'right', 'up', 'down'] as Dir[]) };
    const other = this.mates[plan.who];
    if (!other.exit) return null;
    return { tile: other.exit, face: dirTo(other.exit, other.home) };
  }

  /** Đi từng ô tới đích; gặp người chắn thì đợi một chút rồi tìm đường khác */
  private walk(m: Mate, goals: P[], done: () => void, tries = 0) {
    if (!m.e.sprite.active) return;
    const from = tileOf(m.e.sprite);
    if (goals.some((g) => g.x === from.x && g.y === from.y)) return done();
    const avoid = new Set<string>([key(this.o.playerTile())]);
    for (const x of this.mates) if (x !== m && x.at) avoid.add(key(x.at));
    for (const p of this.o.others?.() ?? []) avoid.add(key(p));
    if (this.o.life.isBusy(m.e.sprite) || this.o.blocked()) {
      // đang bị người chơi bắt chuyện, hoặc đang mở hộp thoại: đứng yên chờ
      this.idle(m);
      this.scene.time.delayedCall(700, () => this.walk(m, goals, done, tries));
      return;
    }
    const next = nextStep(from, goals, this.o.grid, avoid, m.memo, tries);
    if (!next || next === 'wait') {
      // bị chắn hẳn: đợi rồi thử lại, quá lâu thì bỏ cuộc và về chỗ
      if (tries > 8) return done();
      // đứng chờ thì đứng yên (không "đi tại chỗ" trông như bị giật/lag)
      this.idle(m);
      this.scene.time.delayedCall(next ? 450 : 600, () => this.walk(m, goals, done, tries + 1));
      return;
    }
    m.memo.prev = from;
    this.stepTo(m, next, () => this.walk(m, goals, done, 0));
  }

  private stepTo(m: Mate, to: P, then: () => void) {
    const s = m.e.sprite;
    const from = tileOf(s);
    const d = dirTo(from, to);
    m.at = to;
    // dừng mọi tween khác đang kéo sprite (nhún khi gõ phím, quay người…) để bước đi không bị giật ngược
    this.scene.tweens.killTweensOf(s);
    s.anims.play(`walk-${m.e.look}-${d}`, true);
    this.scene.tweens.add({
      targets: s,
      x: to.x * T + T / 2,
      y: to.y * T + T,
      duration: STEP_MS,
      onUpdate: () => s.setDepth(s.y),
      onComplete: () => {
        s.setDepth(to.y * T + T);
        then();
      },
    });
  }

  /** Dừng hoạt ảnh đi, giữ hướng đang nhìn */
  private idle(m: Mate) {
    const s = m.e.sprite;
    if (!s.anims.isPlaying) return;
    const d = (s.anims.currentAnim?.key.split('-').pop() ?? 'down') as Dir;
    s.anims.stop();
    s.setFrame(`${d}-0`);
  }

  private stop(m: Mate, face: Dir) {
    m.e.sprite.anims.stop();
    m.e.sprite.setFrame(`${face}-0`);
  }

  private arrive(m: Mate, plan: Plan, face: Dir) {
    this.stop(m, face);
    const sp = { key: 'extra', sprite: m.e.sprite, lift: 0, name: m.e.name };
    let stay = 3500 + Math.random() * 3500;
    if (plan.kind === 'stroll') {
      // đi dạo: dừng chút, ngó nghiêng rồi đi tiếp
      stay = 800 + Math.random() * 1500;
      if (Math.random() < 0.3) this.scene.time.delayedCall(300, () => !this.o.blocked() && this.o.life.emote(m.e.sprite, pick(['note', 'idea', 'dots'] as const), 0));
    } else if (plan.kind === 'poi') {
      const lines = (banter.activities as unknown as Record<string, Line[]>)[plan.poi.kind] ?? [];
      this.scene.time.delayedCall(400, () => {
        if (this.o.blocked()) return;
        this.o.life.emote(m.e.sprite, plan.poi.kind === 'printer' ? 'sweat' : plan.poi.kind === 'rest' ? 'zzz' : plan.poi.kind === 'whiteboard' ? 'idea' : plan.poi.kind === 'call' ? 'dots' : 'note', 0);
        if (lines.length && Math.random() < 0.55) this.o.fun.bubble(sp, pick(lines), { ambient: true });
      });
    } else {
      // ghé bàn đồng nghiệp: người kia quay ra nói chuyện
      const other = this.mates[plan.who];
      const pair = pick(banter.activities.visit as Line[][]);
      stay = this.o.life.chat(
        [
          { who: m.e, sp, other: other.e },
          { who: other.e, sp: { key: 'extra', sprite: other.e.sprite, lift: 0, name: other.e.name }, other: m.e },
        ],
        pair.map((l, k) => ({ ...l, who: k % 2 ? 'b' : 'a' })),
      );
    }
    this.scene.time.delayedCall(stay, () => this.goHome(m));
  }

  private goHome(m: Mate) {
    m.goal = null;
    if (m.visiting) m.visiting.pinned = false;
    m.visiting = null;
    // người không có bàn: đi tiếp chỗ khác
    if (!m.exit || m.exit === m.home) {
      m.state = 'home';
      this.o.life.setAway(m.e.sprite, false);
      this.scene.time.delayedCall(1500 + Math.random() * 3000, () => this.goOut(m));
      return;
    }
    this.walk(m, [m.exit], () => {
      // ngồi lại vào ghế
      this.stepTo(m, m.home, () => {
        m.at = null;
        m.state = 'home';
        m.e.seated = true;
        this.stop(m, m.e.homeDir);
        this.o.life.setAway(m.e.sprite, false);
      });
    });
  }
}

