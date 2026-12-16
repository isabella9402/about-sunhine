// Nhân vật chính cũng rời chỗ: ghé bàn nhau nói chuyện (có kịch bản đúng tính cách), đi lấy nước, cà phê,
// đứng bảng trắng… rồi quay về. Ai đang có nhiệm vụ cho người chơi thì ở yên chỗ để dễ tìm,
// và nếu đang đi mà có nhiệm vụ mới thì quay về ngay.
import Phaser from 'phaser';
import banter from '../content/banter.json';
import { T, type Dir } from './art';
import { talkSpots, type Grid } from './grid';
import type { Line, OfficeFun, Speaker } from './fun';
import type { LifeExtra, OfficeLife } from './life';
import type { P } from './pathfinding';
import { nextStep, npcExit, type Poi, type RouteMemo } from './routineLogic';

export interface WalkingNpc {
  id: string;
  x: number;
  y: number;
  homeDir: Dir;
  sprite: Phaser.GameObjects.Sprite;
  look: string;
}

interface Skit {
  a: string;
  b: string;
  lines: (Line & { who: string })[];
}

interface Options {
  grid: Grid;
  pois: Poi[];
  npcs: WalkingNpc[];
  life: OfficeLife;
  fun: OfficeFun;
  speaker: (id: string) => Speaker;
  /** NPC rảnh (không có nhiệm vụ đang chờ người chơi) */
  free: (id: string) => boolean;
  playerTile: () => P;
  blocked: () => boolean;
  /** ô đồng nghiệp làm nền đang đứng/đi tới */
  occupied: () => P[];
  /** NPC vừa đổi ô (để cập nhật chỗ nói chuyện) */
  moved: (id: string, from: P, to: P) => void;
}

interface Walker {
  n: WalkingNpc;
  home: P;
  exit: P | null;
  state: 'home' | 'out' | 'returning';
  goal: string | null;
  /** đang có người ghé: đừng đi */
  pinned: boolean;
  visiting: Walker | null;
  lastOut: number;
  /** đường đang đi (bám theo, không đổi ý mỗi bước) */
  memo: RouteMemo;
}

const STEP_MS = 340;
const MAX_OUT = 6;
/** người trong phòng CEO không bị ghé bàn tự do (chỉ theo kịch bản) */
const PRIVATE_HOSTS = new Set(['bank', 'copter']);
const key = (p: P) => `${p.x},${p.y}`;
const dist = (a: P, b: P) => Math.abs(a.x - b.x) + Math.abs(a.y - b.y);
const dirTo = (a: P, b: P): Dir => {
  const dx = b.x - a.x;
  const dy = b.y - a.y;
  if (Math.abs(dx) >= Math.abs(dy) && dx !== 0) return dx > 0 ? 'right' : 'left';
  return dy > 0 ? 'down' : 'up';
};
const pick = <X>(xs: readonly X[]) => xs[Math.floor(Math.random() * xs.length)];

export const NPC_SKITS: Skit[] = [...(banter.npcVisits as Skit[]), ...(banter.npcChats as Skit[])];

export class NpcRoutine {
  private ws: Walker[];

  constructor(
    private readonly scene: Phaser.Scene,
    private readonly o: Options,
  ) {
    this.ws = o.npcs.map((n) => ({ n, home: { x: n.x, y: n.y }, exit: npcExit({ x: n.x, y: n.y }, n.homeDir, o.grid), state: 'home', goal: null, pinned: false, visiting: null, lastOut: -Math.random() * 1e4, memo: {} }));
  }

  start() {
    this.scene.time.addEvent({ delay: 2500, startAt: 1500, loop: true, callback: () => this.tick() });
  }

  /** Ô các NPC đang đứng ngoài chỗ ngồi (để đồng nghiệp tránh) */
  occupied(): P[] {
    return this.ws.filter((w) => w.state !== 'home').map((w) => ({ x: w.n.x, y: w.n.y }));
  }

  isOut(id: string) {
    return this.ws.some((w) => w.n.id === id && w.state !== 'home');
  }

  private tick() {
    if (this.o.blocked()) return;
    // có nhiệm vụ mới cho người đang đi: gọi về
    for (const w of this.ws) if (w.state === 'out' && !this.o.free(w.n.id)) this.goHome(w);
    if (this.ws.filter((w) => w.state !== 'home').length >= MAX_OUT || Math.random() < 0.2) return;
    const me = this.o.playerTile();
    const ready = this.ws.filter(
      (w) => w.state === 'home' && w.exit && !w.pinned && this.o.free(w.n.id) && !this.o.life.isBusy(w.n.sprite) && dist(w.home, me) > 3,
    );
    if (!ready.length) return;
    // ưu tiên người ngồi lâu nhất chưa đi đâu, để ai cũng có lúc đi lại
    ready.sort((a, b) => a.lastOut - b.lastOut);
    const w = pick(ready.slice(0, 3));
    // Bank ít khi rời phòng
    if (w.n.id === 'bank' && Math.random() < 0.7) return;
    this.goOut(w);
  }

  private avoid(self: Walker) {
    const s = new Set<string>([key(this.o.playerTile())]);
    for (const p of this.o.occupied()) s.add(key(p));
    for (const w of this.ws) if (w !== self && w.state !== 'home') s.add(key(w.n));
    for (const w of this.ws) if (w !== self && w.goal) s.add(w.goal);
    return s;
  }

  private goOut(w: Walker) {
    const busy = this.avoid(w);
    if (busy.has(key(w.exit!))) return;
    const hostOk = (h: Walker) => h !== w && h.state === 'home' && !h.pinned && !this.o.life.isBusy(h.n.sprite);
    const spotNear = (h: Walker) => talkSpots(this.o.grid, h.home).filter((t) => !busy.has(key(t)));
    let goal: { tile: P; face: Dir } | null = null;
    let host: Walker | null = null;
    let skit: Skit | null = null;

    if (Math.random() < 0.6) {
      const scripted = NPC_SKITS.filter((s) => s.a === w.n.id).map((s) => ({ s, h: this.ws.find((x) => x.n.id === s.b) })).filter((x) => x.h && hostOk(x.h) && spotNear(x.h).length);
      if (scripted.length && Math.random() < 0.8) {
        const c = pick(scripted);
        host = c.h!;
        skit = c.s;
      } else {
        const hosts = this.ws.filter((h) => hostOk(h) && !PRIVATE_HOSTS.has(h.n.id) && spotNear(h).length);
        if (hosts.length) host = pick(hosts);
      }
      if (host) {
        const spots = spotNear(host).sort((a, b) => dist(a, w.n) - dist(b, w.n));
        goal = { tile: spots[0], face: dirTo(spots[0], host.home) };
      }
    }
    if (!goal) {
      const free = this.o.pois.filter((p) => !busy.has(key(p.tile)));
      if (!free.length) return;
      const kind = pick([...new Set(free.map((p) => p.kind))]);
      const poi = pick(free.filter((p) => p.kind === kind));
      goal = { tile: poi.tile, face: poi.face };
      host = null;
      skit = null;
      this.depart(w, goal, () => this.atPoi(w, poi));
      return;
    }
    const h = host!;
    h.pinned = true;
    w.visiting = h;
    this.depart(w, goal, () => this.atHost(w, h, skit));
  }

  private depart(w: Walker, goal: { tile: P; face: Dir }, arrive: () => void) {
    w.state = 'out';
    w.lastOut = this.scene.time.now;
    w.goal = key(goal.tile);
    this.o.life.setAway(w.n.sprite, true);
    this.stepTo(w, w.exit!, () =>
      this.walk(w, goal.tile, 10, () => {
        if (w.state !== 'out') return;
        if (key(w.n) !== w.goal) return this.goHome(w);
        this.face(w, goal.face);
        arrive();
      }),
    );
  }

  private atPoi(w: Walker, poi: Poi) {
    // câu riêng của từng nhân vật (RM ở máy in, Suga uống cà phê…) được ưu tiên hơn câu chung
    const own = ((banter as unknown as { npcActivities?: Record<string, Record<string, Line[]>> }).npcActivities?.[w.n.id]?.[poi.kind]) ?? [];
    const generic = (banter.activities as unknown as Record<string, Line[]>)[poi.kind] ?? [];
    const lines = own.length && Math.random() < 0.7 ? own : generic;
    this.scene.time.delayedCall(400, () => {
      if (this.o.blocked() || w.state !== 'out') return;
      this.o.life.emote(w.n.sprite, poi.kind === 'printer' ? 'sweat' : poi.kind === 'rest' ? 'zzz' : poi.kind === 'whiteboard' ? 'idea' : 'note', 0);
      if (lines.length && Math.random() < 0.6) this.o.fun.bubble(this.o.speaker(w.n.id), pick(lines), { ambient: true });
    });
    this.stay(w, 3000 + Math.random() * 3500);
  }

  private atHost(w: Walker, h: Walker, skit: Skit | null) {
    const lines: (Line & { who: string })[] = skit
      ? skit.lines
      : (pick(banter.activities.visit as Line[][]) as Line[]).map((l, k) => ({ ...l, who: k % 2 ? 'b' : 'a' }));
    const asExtra = (x: Walker): LifeExtra => ({ sprite: x.n.sprite, homeDir: x.n.homeDir, seated: x.state === 'home' });
    const ms = this.o.life.chat(
      [
        { who: asExtra(w), sp: this.o.speaker(w.n.id), other: asExtra(h) },
        { who: asExtra(h), sp: this.o.speaker(h.n.id), other: asExtra(w) },
      ],
      lines,
    );
    this.stay(w, ms + 600);
  }

  /** Ở lại một lúc; nếu có nhiệm vụ mới thì về sớm */
  private stay(w: Walker, ms: number) {
    const until = this.scene.time.now + ms;
    const check = () => {
      if (w.state !== 'out') return;
      if (this.scene.time.now >= until || !this.o.free(w.n.id)) return this.goHome(w);
      this.scene.time.delayedCall(500, check);
    };
    this.scene.time.delayedCall(500, check);
  }

  private goHome(w: Walker) {
    if (w.state === 'returning' || w.state === 'home') return;
    w.state = 'returning';
    w.goal = null;
    if (w.visiting) w.visiting.pinned = false;
    w.visiting = null;
    this.walk(w, w.exit!, Infinity, () =>
      this.stepTo(w, w.home, () => {
        w.state = 'home';
        this.face(w, w.n.homeDir);
        this.o.life.setAway(w.n.sprite, false);
      }),
    );
  }

  /** Đi từng ô tới đích; gặp người chắn thì đợi rồi tìm đường khác */
  private walk(w: Walker, goal: P, maxTries: number, done: () => void, tries = 0) {
    if (!w.n.sprite.active) return;
    if (w.n.x === goal.x && w.n.y === goal.y) return done();
    // đang đi chơi mà có nhiệm vụ mới: quay về
    if (w.state === 'out' && !this.o.free(w.n.id)) return this.goHome(w);
    if (this.o.blocked() || this.o.life.isBusy(w.n.sprite)) {
      this.idle(w);
      this.scene.time.delayedCall(600, () => this.walk(w, goal, maxTries, done, tries));
      return;
    }
    const avoid = this.avoid(w);
    avoid.delete(key(goal));
    const from = { x: w.n.x, y: w.n.y };
    const next = nextStep(from, [goal], this.o.grid, avoid, w.memo, tries);
    if (!next || next === 'wait') {
      if (tries >= maxTries) return done();
      this.idle(w);
      this.scene.time.delayedCall(next ? 450 : 600, () => this.walk(w, goal, maxTries, done, tries + 1));
      return;
    }
    w.memo.prev = from;
    this.stepTo(w, next, () => this.walk(w, goal, maxTries, done, 0));
  }

  private stepTo(w: Walker, to: P, then: () => void) {
    const s = w.n.sprite;
    const from = { x: w.n.x, y: w.n.y };
    w.n.x = to.x;
    w.n.y = to.y;
    this.o.moved(w.n.id, from, to);
    this.scene.tweens.killTweensOf(s);
    s.anims.play(`walk-${w.n.look}-${dirTo(from, to)}`, true);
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

  private idle(w: Walker) {
    const s = w.n.sprite;
    if (!s.anims.isPlaying) return;
    const d = (s.anims.currentAnim?.key.split('-').pop() ?? 'down') as Dir;
    s.anims.stop();
    s.setFrame(`${d}-0`);
  }

  private face(w: Walker, d: Dir) {
    w.n.sprite.anims.stop();
    w.n.sprite.setFrame(`${d}-0`);
  }
}
