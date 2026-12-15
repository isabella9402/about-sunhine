import Phaser from 'phaser';
import {
  CHAR_H, CHAR_W, DIRS, PROPS, T, drawCharacterSheet, drawClock, drawFloorTile, drawKanban, drawMarker,
  drawNeon, drawPoster, drawSign, drawWall, drawWindow, pixelText, pixelTextWidth, type Dir,
} from './art';
import { MAP_H, MAP_W, NPC_LAYOUT, PLAYER_START, PROPS_LAYOUT, WALL_ROWS, floorAt } from './map';
import { findPath, type P } from './pathfinding';
import { NPCS } from '../content';
import type { CharacterPalette } from '../content/types';
import { useGame } from '../store/gameStore';
import { npcStatus } from '../systems/missions';
import { bus } from '../bus';

const PLAYER_PALETTE: CharacterPalette = {
  skin: '#f1c27d', hair: '#1a1a1a', shirt: '#5b6ee1', pants: '#2d2d44', hairStyle: 'short',
};
const STEP_MS = 150;
const DELTA: Record<Dir, P> = { down: { x: 0, y: 1 }, up: { x: 0, y: -1 }, left: { x: -1, y: 0 }, right: { x: 1, y: 0 } };

interface NpcObj {
  id: string;
  x: number;
  y: number;
  homeDir: Dir;
  sprite: Phaser.GameObjects.Sprite;
  marker: Phaser.GameObjects.Image;
  label: Phaser.GameObjects.Image;
}

const dirBetween = (from: P, to: P): Dir => {
  const dx = to.x - from.x;
  const dy = to.y - from.y;
  if (Math.abs(dx) > Math.abs(dy)) return dx > 0 ? 'right' : 'left';
  return dy > 0 ? 'down' : 'up';
};

export class OfficeScene extends Phaser.Scene {
  private solid: boolean[][] = [];
  private counter: boolean[][] = [];
  private npcs = new Map<string, NpcObj>();
  private npcAt = new Map<string, string>();
  private player!: Phaser.GameObjects.Sprite;
  private tile: P = { x: PLAYER_START.x, y: PLAYER_START.y };
  private dir: Dir = PLAYER_START.dir;
  private moving = false;
  private stepFlip = false;
  private path: P[] = [];
  private pendingNpc: string | null = null;
  private target!: Phaser.GameObjects.Rectangle;
  private keys!: Record<string, Phaser.Input.Keyboard.Key>;
  private unsub: (() => void)[] = [];
  // camera: kéo để xem bản đồ, chụm/lăn chuột để zoom
  private baseZoom = 2;
  private following = true;
  private drag: { x: number; y: number; sx: number; sy: number; moved: boolean } | null = null;
  private pinch: { dist: number; zoom: number } | null = null;

  constructor() {
    super('office');
  }

  create() {
    this.solid = Array.from({ length: MAP_H }, (_, y) => Array.from({ length: MAP_W }, () => y < WALL_ROWS));
    this.counter = Array.from({ length: MAP_H }, () => Array.from({ length: MAP_W }, () => false));

    this.makeTextures();
    this.add.image(0, 0, 'bg').setOrigin(0, 0).setDepth(-1000);
    this.placeProps();
    this.placeNpcs();

    this.player = this.add.sprite(0, 0, 'char-player', `${this.dir}-0`).setOrigin(0.5, 1);
    this.syncSprite(this.player, this.tile);

    this.target = this.add.rectangle(0, 0, T - 2, T - 2).setStrokeStyle(1, 0xffd166).setOrigin(0, 0).setVisible(false);
    this.tweens.add({ targets: this.target, alpha: 0.3, yoyo: true, repeat: -1, duration: 400 });

    this.setupInput();

    const cam = this.cameras.main;
    cam.setRoundPixels(true);
    cam.setBackgroundColor('#1b1f3a');
    cam.startFollow(this.player, true, 0.15, 0.15);
    this.scale.on('resize', this.onResize, this);
    this.onResize();

    this.refreshMarkers();
    this.unsub.push(
      useGame.subscribe((s, prev) => {
        if (s.completed !== prev.completed || s.day !== prev.day) this.refreshMarkers();
        if ((prev.activeMission || prev.idleNpc) && !s.activeMission && !s.idleNpc) this.resetNpcFacing();
      }),
    );
    this.unsub.push(bus.on('talk-request', () => this.tryTalk()));
    this.unsub.push(bus.on('map-overview', () => this.toggleOverview()));
    // Hủy đăng ký khi cảnh dừng hoặc game bị hủy (React StrictMode tạo/hủy game 2 lần ở bản dev)
    const cleanup = () => {
      this.unsub.forEach((u) => u());
      this.unsub = [];
    };
    this.events.once('shutdown', cleanup);
    this.events.once('destroy', cleanup);
    // Cổng debug cho test tự động (chỉ ở bản dev)
    if (import.meta.env.DEV) (window as unknown as { __office: OfficeScene }).__office = this;
  }

  /* ------------------------------ textures ------------------------------ */
  private canvasTex(key: string, w: number, h: number, draw: (c: CanvasRenderingContext2D) => void) {
    if (this.textures.exists(key)) this.textures.remove(key);
    const tex = this.textures.createCanvas(key, w, h)!;
    const ctx = tex.getContext();
    ctx.imageSmoothingEnabled = false;
    draw(ctx);
    tex.refresh();
    return tex;
  }

  private makeTextures() {
    // nền: tường + sàn + trang trí tường
    this.canvasTex('bg', MAP_W * T, MAP_H * T, (c) => {
      for (let y = WALL_ROWS; y < MAP_H; y++)
        for (let x = 0; x < MAP_W; x++) drawFloorTile(c, x * T, y * T, floorAt(x, y), x, y);
      drawWall(c, MAP_W);
      drawSign(c, 3 * T, 'HR', '#6d5ca3');
      drawWindow(c, 60, 32);
      drawNeon(c, 8 * T + 12, 'SUNSHINE', '#ff4d9d');
      drawKanban(c, 10 * T);
      drawClock(c, 14 * T + 2);
      drawWindow(c, 15 * T, 36);
      drawPoster(c, 278, 'SHIP IT', '#2b2d42', '#84dcc6');
      drawSign(c, 21 * T + 6, 'IT HELPDESK', '#2a6fdb');
      // viền khu vực
      c.fillStyle = 'rgba(0,0,0,0.08)';
      c.fillRect(0, 8 * T, 6 * T, 1);
      c.fillRect(18 * T, 8 * T, 6 * T, 1);
      c.fillRect(6 * T, 2 * T, 1, 6 * T);
      c.fillRect(18 * T, 2 * T, 1, 6 * T);
    });

    for (const [key, art] of Object.entries(PROPS)) this.canvasTex(`prop-${key}`, art.w, art.h, art.draw);

    const addCharTex = (key: string, pal: CharacterPalette) => {
      const tex = this.canvasTex(key, CHAR_W * 3, CHAR_H * 4, (c) => drawCharacterSheet(c, pal));
      DIRS.forEach((d, row) => [0, 1, 2].forEach((s) => tex.add(`${d}-${s}`, 0, s * CHAR_W, row * CHAR_H, CHAR_W, CHAR_H)));
    };
    addCharTex('char-player', PLAYER_PALETTE);
    for (const n of Object.values(NPCS)) addCharTex(`char-${n.id}`, n.palette);

    this.canvasTex('marker-main', 10, 12, (c) => drawMarker(c, 'main'));
    this.canvasTex('marker-side', 10, 12, (c) => drawMarker(c, 'side'));

    for (const n of Object.values(NPCS)) {
      const text = n.name.normalize('NFD').replace(/[̀-ͯ]/g, '').replace('đ', 'd').replace('Đ', 'D');
      const w = pixelTextWidth(text) + 4;
      this.canvasTex(`label-${n.id}`, w, 9, (c) => {
        c.fillStyle = 'rgba(27,31,58,0.85)';
        c.fillRect(1, 0, w - 2, 9);
        c.fillRect(0, 1, w, 7);
        pixelText(c, text, 2, 2, '#ffffff');
      });
    }
  }

  /* ------------------------------ world ------------------------------ */
  private placeProps() {
    for (const p of PROPS_LAYOUT) {
      const art = PROPS[p.art];
      const fw = p.fw ?? 1;
      const fh = p.fh ?? 1;
      const bottom = (p.y + fh) * T;
      const x = p.x * T + Math.round((fw * T - art.w) / 2);
      this.add.image(x, bottom, `prop-${p.art}`).setOrigin(0, 1).setDepth(bottom - 1);
      if (p.solid !== false)
        for (let dy = 0; dy < fh; dy++)
          for (let dx = 0; dx < fw; dx++) {
            this.solid[p.y + dy][p.x + dx] = true;
            if (p.counter) this.counter[p.y + dy][p.x + dx] = true;
          }
    }
  }

  private placeNpcs() {
    for (const n of NPC_LAYOUT) {
      const sprite = this.add.sprite(0, 0, `char-${n.id}`, `${n.dir}-0`).setOrigin(0.5, 1);
      this.syncSprite(sprite, n);
      const marker = this.add.image(sprite.x, sprite.y - CHAR_H - 3, 'marker-main').setOrigin(0.5, 1).setDepth(5000).setVisible(false);
      this.tweens.add({ targets: marker, y: marker.y - 3, yoyo: true, repeat: -1, duration: 500, ease: 'Sine.inOut' });
      const label = this.add.image(sprite.x, sprite.y + 1, `label-${n.id}`).setOrigin(0.5, 0).setDepth(4999).setAlpha(0.9);
      this.npcs.set(n.id, { id: n.id, x: n.x, y: n.y, homeDir: n.dir, sprite, marker, label });
      this.npcAt.set(`${n.x},${n.y}`, n.id);
      this.solid[n.y][n.x] = true;
    }
  }

  private syncSprite(s: Phaser.GameObjects.Sprite, t: P) {
    s.setPosition(t.x * T + T / 2, t.y * T + T);
    s.setDepth(t.y * T + T);
  }

  private refreshMarkers() {
    const { day, completed } = useGame.getState();
    for (const n of this.npcs.values()) {
      const st = npcStatus(n.id, { day, completed });
      n.marker.setVisible(st !== 'idle');
      if (st !== 'idle') n.marker.setTexture(`marker-${st}`);
    }
  }

  private resetNpcFacing() {
    for (const n of this.npcs.values()) n.sprite.setFrame(`${n.homeDir}-0`);
  }

  /* ------------------------------ input ------------------------------ */
  private setupInput() {
    const kb = this.input.keyboard!;
    this.keys = kb.addKeys('UP,DOWN,LEFT,RIGHT,W,A,S,D,SPACE,E,ENTER') as Record<string, Phaser.Input.Keyboard.Key>;
    kb.on('keydown', (ev: KeyboardEvent) => {
      if (['Space', 'KeyE', 'Enter'].includes(ev.code) && !this.isBlocked()) this.tryTalk();
    });

    this.input.on('pointerdown', (p: Phaser.Input.Pointer) => {
      const cam = this.cameras.main;
      const p1 = this.input.pointer1;
      const p2 = this.input.pointer2;
      if (p1?.isDown && p2?.isDown) {
        this.pinch = { dist: Phaser.Math.Distance.Between(p1.x, p1.y, p2.x, p2.y), zoom: cam.zoom };
        this.drag = null;
        return;
      }
      this.drag = { x: p.x, y: p.y, sx: cam.scrollX, sy: cam.scrollY, moved: false };
    });

    this.input.on('pointermove', (p: Phaser.Input.Pointer) => {
      const cam = this.cameras.main;
      const p1 = this.input.pointer1;
      const p2 = this.input.pointer2;
      if (this.pinch && p1?.isDown && p2?.isDown) {
        const d = Phaser.Math.Distance.Between(p1.x, p1.y, p2.x, p2.y);
        this.setZoomLevel(this.pinch.zoom * (d / Math.max(1, this.pinch.dist)));
        return;
      }
      if (!this.drag || !p.isDown) return;
      const dx = p.x - this.drag.x;
      const dy = p.y - this.drag.y;
      if (!this.drag.moved && Math.hypot(dx, dy) < 8) return;
      if (!this.drag.moved) {
        this.drag.moved = true;
        this.stopFollowing();
        this.drag.sx = cam.scrollX;
        this.drag.sy = cam.scrollY;
        this.drag.x = p.x;
        this.drag.y = p.y;
        return;
      }
      cam.setScroll(this.drag.sx - dx / cam.zoom, this.drag.sy - dy / cam.zoom);
    });

    this.input.on('pointerup', (p: Phaser.Input.Pointer) => {
      if (this.pinch) {
        // giữ trạng thái pinch đến khi nhấc hết ngón tay
        if (!this.input.pointer1?.isDown && !this.input.pointer2?.isDown) this.pinch = null;
        this.drag = null;
        return;
      }
      const d = this.drag;
      this.drag = null;
      if (!d || d.moved) return;
      this.handleTap(p.worldX, p.worldY);
    });

    this.input.on('wheel', (_p: Phaser.Input.Pointer, _o: unknown, _dx: number, dy: number) => {
      this.setZoomLevel(this.cameras.main.zoom * (dy > 0 ? 0.85 : 1.18));
    });
  }

  private handleTap(wx: number, wy: number) {
    {
      if (this.isBlocked()) return;
      const tx = Math.floor(wx / T);
      const ty = Math.floor(wy / T);
      if (tx < 0 || ty < 0 || tx >= MAP_W || ty >= MAP_H) return;
      // chạm vào NPC (hoặc phần đầu nhân vật ở ô phía trên)
      const npcId = this.npcAt.get(`${tx},${ty}`) ?? this.npcAt.get(`${tx},${ty + 1}`);
      if (npcId) return this.goTalk(npcId);
      // chạm vào quầy có NPC phía sau
      if (this.counter[ty]?.[tx]) {
        const behind = this.npcAt.get(`${tx},${ty - 1}`);
        if (behind) return this.goTalk(behind);
      }
      const goal = this.walkable(tx, ty) ? { x: tx, y: ty } : null;
      if (!goal) return;
      const path = findPath(this.tile, [goal], (x, y) => this.walkable(x, y), MAP_W, MAP_H);
      if (path) {
        this.path = path;
        this.pendingNpc = null;
        this.showTarget(goal);
      }
    }
  }

  private showTarget(t: P | null) {
    if (!t) return this.target.setVisible(false);
    this.target.setPosition(t.x * T + 1, t.y * T + 1).setVisible(true);
  }

  private isBlocked() {
    const s = useGame.getState();
    return s.screen !== 'play' || !!s.activeMission || !!s.idleNpc || s.panel !== 'none';
  }

  private walkable(x: number, y: number) {
    return x >= 0 && y >= 0 && x < MAP_W && y < MAP_H && !this.solid[y][x];
  }

  /** Các ô mà từ đó có thể nói chuyện với NPC */
  private talkSpots(n: NpcObj): P[] {
    const spots: P[] = [];
    for (const d of Object.values(DELTA)) {
      const a = { x: n.x + d.x, y: n.y + d.y };
      if (this.walkable(a.x, a.y)) spots.push(a);
      else if (this.counter[a.y]?.[a.x]) {
        const b = { x: n.x + d.x * 2, y: n.y + d.y * 2 };
        if (this.walkable(b.x, b.y)) spots.push(b);
      }
    }
    return spots;
  }

  private canTalkFrom(t: P, n: NpcObj) {
    return this.talkSpots(n).some((s) => s.x === t.x && s.y === t.y);
  }

  private nearestNpc(): NpcObj | null {
    // ưu tiên NPC ở hướng đang nhìn
    const d = DELTA[this.dir];
    for (const k of [1, 2]) {
      const id = this.npcAt.get(`${this.tile.x + d.x * k},${this.tile.y + d.y * k}`);
      if (id && this.canTalkFrom(this.tile, this.npcs.get(id)!)) return this.npcs.get(id)!;
    }
    for (const n of this.npcs.values()) if (this.canTalkFrom(this.tile, n)) return n;
    return null;
  }

  private goTalk(npcId: string) {
    const n = this.npcs.get(npcId)!;
    const spots = this.talkSpots(n);
    const path = findPath(this.tile, spots, (x, y) => this.walkable(x, y), MAP_W, MAP_H);
    if (!path) return;
    this.path = path;
    this.pendingNpc = npcId;
    this.showTarget(path.length ? path[path.length - 1] : null);
  }

  private tryTalk() {
    const n = this.nearestNpc();
    if (n) this.talkTo(n);
  }

  private talkTo(n: NpcObj) {
    this.dir = dirBetween(this.tile, n);
    this.player.setFrame(`${this.dir}-0`);
    n.sprite.setFrame(`${dirBetween(n, this.tile)}-0`);
    this.path = [];
    this.pendingNpc = null;
    this.showTarget(null);
    bus.emit('interact', n.id);
  }

  /* ------------------------------ movement ------------------------------ */
  private heldDir(): Dir | null {
    const k = this.keys;
    if (k.LEFT.isDown || k.A.isDown) return 'left';
    if (k.RIGHT.isDown || k.D.isDown) return 'right';
    if (k.UP.isDown || k.W.isDown) return 'up';
    if (k.DOWN.isDown || k.S.isDown) return 'down';
    return null;
  }

  private step(dir: Dir) {
    if (!this.following) this.resumeFollowing();
    this.dir = dir;
    const d = DELTA[dir];
    const next = { x: this.tile.x + d.x, y: this.tile.y + d.y };
    if (!this.walkable(next.x, next.y)) {
      this.player.setFrame(`${dir}-0`);
      return false;
    }
    this.moving = true;
    this.stepFlip = !this.stepFlip;
    this.player.setFrame(`${dir}-${this.stepFlip ? 1 : 2}`);
    this.tile = next;
    this.player.setDepth(next.y * T + T);
    this.tweens.add({
      targets: this.player,
      x: next.x * T + T / 2,
      y: next.y * T + T,
      duration: STEP_MS,
      onComplete: () => {
        this.moving = false;
        if (!this.heldDir() && !this.path.length) this.player.setFrame(`${this.dir}-0`);
      },
    });
    return true;
  }

  update() {
    if (this.isBlocked()) {
      this.path = [];
      this.pendingNpc = null;
      this.showTarget(null);
      return;
    }
    if (this.moving) return;

    const held = this.heldDir();
    if (held) {
      this.path = [];
      this.pendingNpc = null;
      this.showTarget(null);
      this.step(held);
    } else if (this.path.length) {
      const next = this.path.shift()!;
      if (!this.step(dirBetween(this.tile, next))) this.path = [];
      if (!this.path.length && !this.pendingNpc) this.showTarget(null);
    } else if (this.pendingNpc) {
      const n = this.npcs.get(this.pendingNpc)!;
      this.pendingNpc = null;
      if (this.canTalkFrom(this.tile, n)) this.talkTo(n);
    }

    if (!this.moving) {
      const near = this.nearestNpc()?.id ?? null;
      if (useGame.getState().nearNpc !== near) useGame.getState().setNearNpc(near);
    }
  }

  /* ------------------------------ camera ------------------------------ */
  /** Zoom vừa khít để thấy toàn bộ văn phòng */
  private fitZoom() {
    const { width: w, height: h } = this.scale.gameSize;
    return Math.min(w / (MAP_W * T), h / (MAP_H * T));
  }

  private setZoomLevel(z: number) {
    const zoom = Phaser.Math.Clamp(z, Math.min(this.fitZoom(), this.baseZoom), 6);
    const cam = this.cameras.main;
    const mid = cam.midPoint.clone();
    this.applyZoom(zoom);
    if (!this.following) cam.centerOn(mid.x, mid.y);
  }

  private stopFollowing() {
    if (!this.following) return;
    this.following = false;
    this.cameras.main.stopFollow();
  }

  private resumeFollowing() {
    this.following = true;
    this.cameras.main.startFollow(this.player, true, 0.15, 0.15);
  }

  private toggleOverview() {
    const cam = this.cameras.main;
    const fit = Math.min(this.fitZoom(), this.baseZoom);
    if (cam.zoom > fit + 0.01) {
      this.stopFollowing();
      this.applyZoom(fit);
      cam.centerOn((MAP_W * T) / 2, (MAP_H * T) / 2);
    } else {
      this.applyZoom(this.baseZoom);
      this.resumeFollowing();
    }
  }

  private onResize() {
    const { width: w, height: h } = this.scale.gameSize;
    this.baseZoom = Math.max(2, Math.floor(Math.min(w / (T * 20), h / (T * 13))));
    this.applyZoom(this.baseZoom);
  }

  private applyZoom(zoom: number) {
    const { width: w, height: h } = this.scale.gameSize;
    const cam = this.cameras.main;
    cam.setZoom(zoom);
    const vw = w / zoom;
    const vh = h / zoom;
    const mw = MAP_W * T;
    const mh = MAP_H * T;
    // Nếu bản đồ nhỏ hơn màn hình, mở rộng vùng giới hạn để bản đồ nằm giữa.
    const bx = mw < vw ? -(vw - mw) / 2 : 0;
    const by = mh < vh ? -(vh - mh) / 2 : 0;
    cam.setBounds(bx, by, Math.max(mw, vw), Math.max(mh, vh));
  }
}
