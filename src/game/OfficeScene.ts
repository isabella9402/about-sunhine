import Phaser from 'phaser';
import {
  DIRS, PROPS, T, drawClock, drawPainting, drawWorldClocks, drawWorldMap, drawFloorTile, drawKanban, drawMarker, drawYouTag,
  drawNeon, drawPoster, outlineRegion, drawSign, drawWall, drawWindow, type Dir,
} from './art';
import { CHIBI, CHIBI_WALK, chibiFrame, chibiPal, chibiSheet } from './chibi';
import { CREW_SCALE, CREW, LOOKS, NOT_FOR_EXTRAS, SPRITE_H, crewFrames, crewUrl, walkFrames } from './crew';
import { setAmbienceRoom } from '../speech/ambience';
import { EXTRAS, MAP_H, MAP_W, NPC_LAYOUT, PLAYER_DESK, PLAYER_START, PROPS_LAYOUT, WALL_ROWS, floorAt } from './map';
import { findPath, type P } from './pathfinding';
import { DELTA, buildGrid, canTalkFrom, talkSpots, walkable, type Grid } from './grid';
import { DPR, baseZoomFor, clampZoom, fitZoomFor, snapZoom } from './camera';
import { WALL_DECOR } from './wallDecor';
import { MISSIONS, NPCS } from '../content';
import { useGame } from '../store/gameStore';
import { navTargetNpc, npcStatus, progressOf } from '../systems/missions';
import { bus } from '../bus';
import { OfficeFun, type Speaker } from './fun';
import { OfficeLife } from './life';
import { OfficeRoutine } from './routine';
import { NpcRoutine } from './npcRoutine';
import { officePois } from './routineLogic';
import { extraNames, hashString } from './funLogic';
import { guideLevelFor } from '../systems/progression';
import { EXTRAS as FUN, VIBE_COLOR, vibeOf, type Line } from '../content/extras';

const STEP_MS = 150;
/** đồ phẳng / gắn tường không cần bóng */
/** Độ ồn tiếng nền theo phòng: phòng kín yên tĩnh hơn khu làm việc chung */
const ROOM_LEVEL: Partial<Record<string, number>> = { ceo: 0.35, hr: 0.5, lib: 0.4, meeting: 0.55, pantry: 0.85, chill: 1, lobby: 0.6 };
const NO_SHADOW = new Set(['glassH', 'glassV', 'screen', 'screenBoard', 'server']);

interface NpcObj {
  id: string;
  x: number;
  y: number;
  homeDir: Dir;
  sprite: Phaser.GameObjects.Sprite;
  marker: Phaser.GameObjects.Image;
  label: Phaser.GameObjects.Text;
  look: string;
  home: P;
  /** vị trí bảng tên / dấu nhiệm vụ khi ngồi ở chỗ (người sau quầy để bảng tên trên đầu) */
  labelHome: { y: number; originY: number };
  markerHomeY: number;
  bob: { v: number };
}

/** Đang gõ / thao tác trong ô nhập, thanh trượt… của giao diện React */
const isTyping = (t: EventTarget | null) => t instanceof HTMLElement && (t.isContentEditable || ['INPUT', 'TEXTAREA', 'SELECT'].includes(t.tagName));

const dirBetween = (from: P, to: P): Dir => {
  const dx = to.x - from.x;
  const dy = to.y - from.y;
  if (Math.abs(dx) > Math.abs(dy)) return dx > 0 ? 'right' : 'left';
  return dy > 0 ? 'down' : 'up';
};

/** Đồng nghiệp làm nền dùng các ngoại hình chưa thuộc về nhân vật chính */
const EXTRA_LOOKS = LOOKS.filter((l) => !NOT_FOR_EXTRAS.includes(l) && !Object.values(NPCS).some((n) => n.look === l));

const BOBA_KEY = 'office-quest-boba';

export class OfficeScene extends Phaser.Scene {
  private grid!: Grid;
  private npcs = new Map<string, NpcObj>();
  private player!: Phaser.GameObjects.Sprite;
  private playerLabel?: Phaser.GameObjects.Text;
  /** nhãn YOU trên ghế của người chơi; ẩn khi đang ngồi */
  private youTag?: Phaser.GameObjects.Image;
  private seated = false;
  private sitHinted = false;
  /* ---- bàn của bạn: capybara, ly trà sữa, biển neon, đồ được thưởng khi thăng chức ---- */
  private deskO?: { x: number; y: number };
  private neonO?: { x: number; y: number };
  private neonGlow?: Phaser.GameObjects.Rectangle;
  private bobaMask?: Phaser.GameObjects.Rectangle;
  private bobaSips = 0;
  /** giờ (phút trong ngày) lần cuối có ly mới */
  private bobaFrom = 540;
  private bobaRefilled = false;
  private upgrades?: Phaser.GameObjects.Graphics;
  private capy?: Phaser.GameObjects.Sprite;
  private lastSitLine = -1e9;
  private lineBags = new Map<string, Line[]>();
  private extraSprites: Phaser.GameObjects.Sprite[] = [];
  private extraLooks: string[] = [];
  private fun?: OfficeFun;
  private life?: OfficeLife;
  private pendingExtra: number | null = null;
  private tile: P = { x: PLAYER_START.x, y: PLAYER_START.y };
  private dir: Dir = PLAYER_START.dir;
  private moving = false;
  private path: P[] = [];
  private pendingNpc: string | null = null;
  private pendingTries = 0;
  private npcRoutine?: NpcRoutine;
  private target!: Phaser.GameObjects.Rectangle;
  private keys!: Record<string, Phaser.Input.Keyboard.Key>;
  private unsub: (() => void)[] = [];
  // camera: kéo để xem bản đồ, chụm/lăn chuột để zoom
  private baseZoom = 2;
  private following = true;
  private drag: { x: number; y: number; sx: number; sy: number; moved: boolean } | null = null;
  private pinch: { dist: number; zoom: number } | null = null;
  /* ---- mũi tên chỉ đường tới NPC của task chính khi họ ở ngoài màn hình ---- */
  /** NPC của task chính tiếp theo (cập nhật cùng dấu "!" trên đầu) */
  private navNpc: string | null = null;
  private navArrow?: Phaser.GameObjects.Image;
  private navLabel?: Phaser.GameObjects.Text;
  private navShown: string | null = null;
  private navBob = { v: 0 };

  constructor() {
    super('office');
  }

  preload() {
    for (const look of LOOKS) this.load.image(`crew-${look}`, crewUrl(look));
  }

  /** Vẽ lại bảng sprite chibi của người chơi theo hồ sơ (da, tóc, áo, kính) */
  private makePlayerTexture() {
    if (this.textures.exists('player-chibi')) this.textures.remove('player-chibi');
    const tex = this.textures.addCanvas('player-chibi', chibiSheet(chibiPal(useGame.getState().profile)))!;
    tex.setFilter(Phaser.Textures.FilterMode.NEAREST);
    DIRS.forEach((d, r) => {
      for (let i = 0; i < CHIBI.cols; i++) tex.add(chibiFrame(d, i), 0, i * CHIBI.frameW, r * CHIBI.frameH, CHIBI.frameW, CHIBI.frameH);
      this.anims.remove(`walk-player-${d}`);
      this.anims.create({ key: `walk-player-${d}`, frames: CHIBI_WALK.map((i) => ({ key: 'player-chibi', frame: chibiFrame(d, i) })), frameRate: 9, repeat: -1 });
    });
  }

  /** Sprite nhân vật office-crew, chân đặt ở đáy ô */
  private crewSprite(look: string, dir: Dir) {
    return this.add.sprite(0, 0, `crew-${look}`, `${dir}-0`).setOrigin(0.5, CREW.footY / CREW.frameH).setScale(CREW_SCALE);
  }

  create() {
    this.grid = buildGrid();

    this.makeTextures();
    this.add.image(0, 0, 'bg').setOrigin(0, 0).setDepth(-1000);
    this.placeProps();
    this.ambient();
    this.placeNpcs();
    this.placeExtras();

    this.makePlayerTexture();
    this.player = this.add.sprite(0, 0, 'player-chibi', chibiFrame(this.dir, 0)).setOrigin(0.5, CHIBI.footY / CHIBI.frameH);
    this.syncSprite(this.player, this.tile);
    this.makePlayerLabel();

    // tên ngẫu nhiên cho đồng nghiệp, cố định theo người chơi
    const names = extraNames(hashString(useGame.getState().profile?.name ?? 'sunshine'), EXTRAS.length).map((x) => `${x.name} · ${x.role}`);
    this.fun = new OfficeFun(this, {
      grid: this.grid,
      speakers: () => [
        ...[...this.npcs.keys()].map((id) => this.npcSpeaker(id)),
        ...this.extraSprites.map((sprite, i) => ({ key: 'extra', sprite, lift: 0, name: names[i] })),
      ],
      playerTile: () => this.tile,
      blocked: () => this.isBlocked(),
      showVi: () => {
        const s = useGame.getState();
        return guideLevelFor(s.stage, s.settings.guide) === 'always';
      },
      toast: (t) => useGame.getState().toast(t, 'info'),
    });
    this.fun.start();

    const lifeExtras = EXTRAS.map((e, i) => ({ sprite: this.extraSprites[i], homeDir: e.dir, seated: !e.walkTo, name: names[i] }));
    this.life = new OfficeLife(this, {
      npcs: () => [...this.npcs.values()],
      extras: lifeExtras,
      npcSpeaker: (id) => this.npcSpeaker(id),
      fun: this.fun,
      playerTile: () => this.tile,
      blocked: () => this.isBlocked(),
    });
    this.life.start();
    // đồng nghiệp tự đứng dậy đi lấy nước, in tài liệu, ghé bàn nhau… rồi quay về chỗ
    const routine = new OfficeRoutine(this, {
      grid: this.grid,
      others: () => this.npcRoutine?.occupied() ?? [],
      props: PROPS_LAYOUT,
      extras: lifeExtras.map((x, i) => Object.assign(x, { look: this.extraLooks[i] })),
      life: this.life,
      fun: this.fun,
      playerTile: () => this.tile,
      blocked: () => this.isBlocked(),
    });
    routine.start();
    this.crowd = () => [...routine.here(), ...(this.npcRoutine?.occupied() ?? [])];
    // nhân vật chính cũng đi lại, ghé bàn nhau nói chuyện
    this.npcRoutine = new NpcRoutine(this, {
      grid: this.grid,
      pois: officePois(PROPS_LAYOUT, this.grid),
      npcs: [...this.npcs.values()],
      life: this.life,
      fun: this.fun,
      speaker: (id) => this.npcSpeaker(id),
      free: (id) => {
        const s = useGame.getState();
        return npcStatus(id, progressOf(s)) === 'idle' && s.idleNpc !== id;
      },
      playerTile: () => this.tile,
      blocked: () => this.isBlocked(),
      occupied: () => routine.occupied(),
      moved: (id, from, to) => {
        if (this.grid.npcAt.get(`${from.x},${from.y}`) === id) this.grid.npcAt.delete(`${from.x},${from.y}`);
        this.grid.npcAt.set(`${to.x},${to.y}`, id);
      },
    });
    this.npcRoutine.start();

    this.target = this.add.rectangle(0, 0, T - 2, T - 2).setStrokeStyle(1, 0xffd166).setOrigin(0, 0).setVisible(false);
    this.tweens.add({ targets: this.target, alpha: 0.3, yoyo: true, repeat: -1, duration: 400 });

    this.setupInput();
    this.makeNavArrow();

    const cam = this.cameras.main;
    cam.setRoundPixels(true);
    cam.setBackgroundColor('#1b1f3a');
    cam.startFollow(this.player, true, 0.15, 0.15);
    this.scale.on('resize', this.onResize, this);
    this.time.addEvent({ delay: 400, loop: true, callback: () => this.measureHud() });
    this.onResize();

    this.refreshMarkers();
    this.drawUpgrades();
    this.loadBoba();
    this.unsub.push(
      useGame.subscribe((s, prev) => {
        if (s.completed !== prev.completed || s.day !== prev.day || s.xp !== prev.xp || s.stage !== prev.stage) this.refreshMarkers();
        if (s.profile !== prev.profile) this.refreshPlayerLook();
        if (s.clock !== prev.clock || s.day !== prev.day) this.tickBoba(s.day !== prev.day);
        if (s.stage !== prev.stage) this.drawUpgrades();
        if ((prev.activeMission || prev.idleNpc) && !s.activeMission && !s.idleNpc) this.resetNpcFacing();
      }),
    );
    this.unsub.push(bus.on('talk-request', () => this.tryTalk()));
    this.unsub.push(bus.on('map-overview', () => this.toggleOverview()));
    this.unsub.push(bus.on('go-to', (id) => this.goTo(id as string)));
    this.unsub.push(
      bus.on('slack', (id) => {
        const n = this.npcs.get(id as string);
        if (n) this.life?.emote(n.sprite, 'dots', this.npcSpeaker(n.id).lift);
      }),
    );
    // Hủy đăng ký khi cảnh dừng hoặc game bị hủy (React StrictMode tạo/hủy game 2 lần ở bản dev)
    const cleanup = () => {
      this.unsub.forEach((u) => u());
      this.unsub = [];
    };
    this.events.once('shutdown', cleanup);
    this.events.once('destroy', cleanup);
    // báo cho PhaserGame: văn phòng đã dựng xong, giờ mới được cho vòng lặp ngủ
    this.game.events.emit('office-ready');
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
      for (const d of WALL_DECOR) {
        if (d.kind === 'sign') drawSign(c, d.cx, d.text, d.bg, d.fg);
        else if (d.kind === 'neon') drawNeon(c, d.cx, d.text, d.col);
        else if (d.kind === 'poster') drawPoster(c, d.x, d.text, d.bg, d.fg);
        else if (d.kind === 'window') drawWindow(c, d.x, d.w);
        else if (d.kind === 'kanban') drawKanban(c, d.x);
        else if (d.kind === 'painting') drawPainting(c, d.x, d.w);
        else if (d.kind === 'worldclocks') drawWorldClocks(c, d.x);
        else if (d.kind === 'worldmap') drawWorldMap(c, d.x, d.w);
        else drawClock(c, d.x);
      }
      // ánh sáng & bóng: bóng dưới chân tường, gờ chuyển phòng, vệt nắng từ cửa sổ
      const wy = WALL_ROWS * T;
      for (let k = 0; k < 6; k++) {
        c.fillStyle = `rgba(40,28,70,${0.16 - k * 0.025})`;
        c.fillRect(0, wy + k, MAP_W * T, 1);
      }
      c.fillStyle = 'rgba(40,28,70,0.16)';
      for (let y = WALL_ROWS; y < MAP_H; y++)
        for (let x = 0; x < MAP_W; x++) {
          const f = floorAt(x, y);
          if (x > 0 && floorAt(x - 1, y) !== f) c.fillRect(x * T, y * T, 1, T);
          if (y > WALL_ROWS && floorAt(x, y - 1) !== f) c.fillRect(x * T, y * T, T, 1);
        }
      for (const d of WALL_DECOR) {
        if (d.kind !== 'window') continue;
        const g = c.createLinearGradient(0, wy, 0, wy + 44);
        g.addColorStop(0, 'rgba(255,244,200,0.34)');
        g.addColorStop(1, 'rgba(255,244,200,0)');
        c.fillStyle = g;
        c.beginPath();
        c.moveTo(d.x, wy);
        c.lineTo(d.x + d.w, wy);
        c.lineTo(d.x + d.w + 14, wy + 44);
        c.lineTo(d.x + 10, wy + 44);
        c.closePath();
        c.fill();
      }
    });

    for (const [key, art] of Object.entries(PROPS))
      this.canvasTex(`prop-${key}`, art.w + 2, art.h + 2, (c) => {
        c.translate(1, 1);
        art.draw(c);
        c.setTransform(1, 0, 0, 1, 0, 0);
        if (!art.noOutline) outlineRegion(c, 0, 0, art.w + 2, art.h + 2);
      });

    // khung hình cho sprite office-crew (4 hướng × đứng yên + 8 bước) và hoạt ảnh đi bộ
    for (const look of LOOKS) {
      const tex = this.textures.get(`crew-${look}`);
      tex.setFilter(Phaser.Textures.FilterMode.LINEAR);
      for (const f of crewFrames()) tex.add(f.name, 0, f.x, f.y, CREW.frameW, CREW.frameH);
      for (const d of DIRS)
        this.anims.create({ key: `walk-${look}-${d}`, frames: walkFrames(d).map((frame) => ({ key: `crew-${look}`, frame })), frameRate: 18, repeat: -1 });
    }

    this.canvasTex('marker-main', 10, 12, (c) => drawMarker(c, 'main'));
    this.canvasTex('marker-side', 10, 12, (c) => drawMarker(c, 'side'));
    this.canvasTex('tag-you', 19, 11, (c) => drawYouTag(c));

  }

  /* ------------------------------ world ------------------------------ */
  private placeProps() {
    for (const p of PROPS_LAYOUT) {
      const art = PROPS[p.art];
      const fw = p.fw ?? 1;
      const fh = p.fh ?? 1;
      const bottom = (p.y + fh) * T;
      const x = p.x * T + Math.round((fw * T - art.w) / 2);
      this.add.image(x - 1, bottom + 1, `prop-${p.art}`).setOrigin(0, 1).setDepth(bottom - 1);
      // bóng đổ mềm dưới chân đồ vật cho có chiều sâu
      if (!NO_SHADOW.has(p.art)) {
        this.add.ellipse(x + art.w / 2, bottom - 1, art.w + 2, 5, 0x1e1638, 0.16).setDepth(-500);
      }
    }
  }

  /** Gốc trên-trái (pixel) của các đồ vật cùng loại */
  private propOrigins(art: string) {
    return PROPS_LAYOUT.filter((p) => p.art === art).map((p) => {
      const a = PROPS[p.art];
      const bottom = (p.y + (p.fh ?? 1)) * T;
      return { x: p.x * T + Math.round(((p.fw ?? 1) * T - a.w) / 2), y: bottom - a.h };
    });
  }

  /** Chi tiết sống động: hơi cà phê, đèn server nhấp nháy, màn hình máy game */
  private ambient() {
    for (const o of this.propOrigins('coffeeCounter')) {
      this.time.addEvent({
        delay: 450,
        loop: true,
        callback: () => {
          const px = this.add.rectangle(o.x + 9 + Math.round(Math.random() * 2), o.y + 10, 1, 1, 0xffffff, 0.8).setDepth(6000);
          this.tweens.add({ targets: px, y: px.y - 8, x: px.x + (Math.random() < 0.5 ? -1 : 1), alpha: 0, duration: 1500, onComplete: () => px.destroy() });
        },
      });
    }
    for (const o of this.propOrigins('server'))
      for (let i = 0; i < 6; i++) {
        const led = this.add.rectangle(o.x + 4, o.y + 5 + i * 4, 1, 1, i % 2 ? 0x66ff99 : 0x29b6f6).setOrigin(0, 0).setDepth(o.y + 40);
        this.tweens.add({ targets: led, alpha: 0.15, yoyo: true, repeat: -1, duration: 180 + ((i * 137) % 400), delay: i * 90 });
      }
    // quầng sáng ấm của đèn cây trong phòng CEO
    for (const o of this.propOrigins('floorLamp')) {
      const glow = this.add.ellipse(o.x + 5, o.y + 6, 22, 14, 0xffc860, 0.07).setDepth(o.y + 40).setBlendMode(Phaser.BlendModes.ADD);
      this.tweens.add({ targets: glow, fillAlpha: 0.12, yoyo: true, repeat: -1, duration: 1800 });
    }
    for (const o of this.propOrigins('espressoBar')) {
      this.time.addEvent({
        delay: 600,
        loop: true,
        callback: () => {
          const px = this.add.rectangle(o.x + 9, o.y + 8, 1, 1, 0xffffff, 0.7).setDepth(6000);
          this.tweens.add({ targets: px, y: px.y - 7, alpha: 0, duration: 1400, onComplete: () => px.destroy() });
        },
      });
    }
    // bàn của bạn: đèn RGB dưới gầm đổi màu, biển neon nhấp nháy, nhãn YOU lơ lửng
    for (const o of this.propOrigins('deskGenZ')) {
      this.deskO = o;
      this.bobaMask = this.add.rectangle(o.x + 19, o.y + 5, 4, 0, 0xf8f8ff, 0.95).setOrigin(0, 0).setDepth(o.y + 31);
      this.upgrades = this.add.graphics().setDepth(o.y + 31);
      this.capy = this.add.sprite(o.x + 3, o.y + SPRITE_H - 2, '__DEFAULT').setVisible(false);
      const under = this.add.ellipse(o.x + 12, o.y + 27, 30, 8, 0xff5fd2, 0.35).setDepth(-499).setBlendMode(Phaser.BlendModes.ADD);
      const led = this.add.rectangle(o.x + 4, o.y + 20, 14, 1, 0xff5fd2, 1).setOrigin(0, 0).setDepth(o.y + 31);
      const hues = [0xff5fd2, 0x8a6bff, 0x4dd2ff, 0x4dff88, 0xffe14d, 0xff9f1c];
      let k = 0;
      this.time.addEvent({
        delay: 700,
        loop: true,
        callback: () => {
          k = (k + 1) % hues.length;
          under.setFillStyle(hues[k], this.seated ? 0.6 : 0.35);
          led.setFillStyle(hues[k], 1);
        },
      });
    }
    for (const o of this.propOrigins('neonVibe')) {
      this.neonO = o;
      const glow = this.add.rectangle(o.x - 2, o.y - 2, 20, 15, VIBE_COLOR[vibeOf(useGame.getState().profile?.vibe).id], 0.1).setOrigin(0, 0).setDepth(o.y + 40).setBlendMode(Phaser.BlendModes.ADD);
      this.tweens.add({ targets: glow, fillAlpha: 0.28, yoyo: true, repeat: -1, duration: 1100, ease: 'Sine.inOut' });
      this.neonGlow = glow;
    }
    {
      const tag = this.add.image(PLAYER_DESK.x * T + T / 2, PLAYER_DESK.y * T + 3, 'tag-you').setOrigin(0.5, 1).setDepth(5000);
      this.tweens.add({ targets: tag, y: tag.y - 3, yoyo: true, repeat: -1, duration: 700, ease: 'Sine.inOut' });
      this.youTag = tag;
      // đang ngồi làm việc: phím RGB lóe sáng theo nhịp gõ
      const keys = [0xff4d6d, 0xffe14d, 0x4dff88, 0x4dd2ff, 0x8a6bff, 0xff5fd2];
      this.time.addEvent({
        delay: 140,
        loop: true,
        callback: () => {
          if (!this.seated || Math.random() < 0.35) return;
          const kx = PLAYER_DESK.x * T + 2 + Math.floor(Math.random() * 12);
          const ky = (PLAYER_DESK.y + 1) * T - 3;
          const px = this.add.rectangle(kx, ky, 1, 1, keys[Math.floor(Math.random() * keys.length)], 1).setDepth(ky + 40).setBlendMode(Phaser.BlendModes.ADD);
          this.tweens.add({ targets: px, y: ky - 3, alpha: 0, duration: 380, onComplete: () => px.destroy() });
        },
      });
    }
    for (const o of this.propOrigins('arcade')) {
      const glow = this.add.rectangle(o.x + 4, o.y + 8, 10, 7, 0x7ff5e6, 0).setOrigin(0, 0).setDepth(o.y + 40).setBlendMode(Phaser.BlendModes.ADD);
      this.tweens.add({ targets: glow, fillAlpha: 0.45, yoyo: true, repeat: -1, duration: 700 });
    }
  }

  /** Đồng nghiệp làm nền: người ngồi thì thỉnh thoảng gõ phím / quay sang, người đi tuần thì đi qua lại */
  private placeExtras() {
    // không để đồng nghiệp nào trùng ngoại hình với người chơi
    const extraLooks = EXTRA_LOOKS;
    EXTRAS.forEach((e, i) => {
      const look = extraLooks[i % extraLooks.length];
      this.extraLooks.push(look);
      const sprite = this.crewSprite(look, e.dir);
      this.syncSprite(sprite, e);
      this.extraSprites.push(sprite);
      // ngồi ở bàn: thỉnh thoảng quay sang bên / gõ phím (khi đứng dậy đi lại thì routine.ts lo)
      const idle = () => {
        if (!sprite.active) return;
        if (this.life?.isBusy(sprite) || this.life?.isAway(sprite) || e.walkTo) {
          this.time.delayedCall(2000, idle);
          return;
        }
        if (Math.random() < 0.3) {
          sprite.setFrame(`${Math.random() < 0.5 ? 'left' : 'right'}-0`);
          this.time.delayedCall(1200 + Math.random() * 1500, () => sprite.active && !this.life?.isAway(sprite) && sprite.setFrame(`${e.dir}-0`));
        } else {
          this.tweens.add({ targets: sprite, y: sprite.y - 1, yoyo: true, repeat: 3, duration: 110 });
        }
        this.time.delayedCall(1800 + Math.random() * 4000, idle);
      };
      this.time.delayedCall(Math.random() * 3000, idle);
    });
  }

  /** Bảng tên và dấu nhiệm vụ đi theo nhân vật chính khi họ rời chỗ */
  private syncNpcTags() {
    // đang nói chuyện: tên người đối diện đã có trên hộp thoại, ẩn bảng tên của họ và của bạn để khỏi chồng lên người kia
    const st = useGame.getState();
    const talking = st.activeMission ? MISSIONS[st.activeMission]?.npc : st.idleNpc;
    this.playerLabel?.setAlpha(talking ? 0 : 1);
    for (const n of this.npcs.values()) {
      n.label.setAlpha(n.id === talking ? 0 : 1);
      const atHome = !this.npcRoutine?.isOut(n.id);
      const x = Math.round(n.sprite.x);
      if (atHome) {
        n.label.setOrigin(0.5, n.labelHome.originY).setPosition(x, n.labelHome.y);
        n.marker.setPosition(x, n.markerHomeY + n.bob.v);
      } else {
        n.label.setOrigin(0.5, 0).setPosition(x, Math.round(n.sprite.y + 1));
        n.marker.setPosition(x, Math.round(n.sprite.y - SPRITE_H - 3 + n.bob.v));
      }
    }
    // bảng tên hai người đứng/ngồi sát nhau (V và Jungkook, Suga và Copter) không đè lên nhau: đẩy sang hai bên
    const ls = [...this.npcs.values()].map((n) => n.label).filter((l) => l.visible);
    for (let i = 0; i < ls.length; i++)
      for (let j = i + 1; j < ls.length; j++) {
        const a = ls[i], b = ls[j];
        const top = (l: Phaser.GameObjects.Text) => l.y - l.originY * l.displayHeight;
        if (Math.abs(top(a) - top(b)) >= Math.min(a.displayHeight, b.displayHeight)) continue;
        const over = (a.displayWidth + b.displayWidth) / 2 + 1 - Math.abs(a.x - b.x);
        if (over <= 0) continue;
        const dir = a.x <= b.x ? -1 : 1;
        a.x = Math.round(a.x + (dir * over) / 2);
        b.x = Math.round(b.x - (dir * over) / 2);
      }
  }

  private placeNpcs() {
    for (const n of NPC_LAYOUT) {
      const sprite = this.crewSprite(NPCS[n.id].look, n.dir);
      this.syncSprite(sprite, n);
      // Người ngồi sau quầy (ô ngay dưới là quầy): bảng tên lên trên đầu để không đè lên quầy
      // ngồi sau quầy: bảng tên đặt trên đầu. Dãy Web quay mặt xuống vẫn để bảng tên trên mặt bàn:
      // đặt lên đầu thì chen vào lối đi, trùng với bảng tên dãy sau lưng (RM/V) càng khó đọc hơn
      const behindCounter = !!this.grid.counter[n.y + 1]?.[n.x];
      const headY = sprite.y - SPRITE_H;
      const label = this.add
        .text(sprite.x, sprite.y + 1, NPCS[n.id].name, {
          fontFamily: '"Be Vietnam Pro", system-ui, sans-serif',
          fontSize: '5px',
          fontStyle: '700',
          color: '#ffffff',
          backgroundColor: 'rgba(36,28,58,0.78)',
          padding: { x: 2, y: 0.5 },
          resolution: 12,
        })
        .setOrigin(0.5, behindCounter ? 1 : 0)
        .setDepth(4999);
      if (behindCounter) label.setY(headY);
      const markerY = behindCounter ? headY - label.height - 1 : headY - 3;
      const marker = this.add.image(sprite.x, markerY, 'marker-main').setOrigin(0.5, 1).setDepth(5000).setVisible(false);
      const bob = { v: 0 };
      this.tweens.add({ targets: bob, v: -3, yoyo: true, repeat: -1, duration: 500, ease: 'Sine.inOut' });
      label.texture.setFilter(Phaser.Textures.FilterMode.LINEAR);
      document.fonts?.ready.then(() => label.active && label.updateText());
      this.npcs.set(n.id, {
        id: n.id, x: n.x, y: n.y, homeDir: n.dir, sprite, marker, label, look: NPCS[n.id].look,
        home: { x: n.x, y: n.y }, labelHome: { y: label.y, originY: behindCounter ? 1 : 0 }, markerHomeY: markerY, bob,
      });
    }
  }

  private syncSprite(s: Phaser.GameObjects.Sprite, t: P) {
    s.setPosition(t.x * T + T / 2, t.y * T + T);
    s.setDepth(t.y * T + T);
  }

  private refreshMarkers() {
    const p = progressOf(useGame.getState());
    this.navNpc = navTargetNpc(p);
    for (const n of this.npcs.values()) {
      const st = npcStatus(n.id, p);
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
    // không "nuốt" phím của cả trang: ô nhập tên, thanh trượt, nút radio vẫn gõ / bấm phím bình thường
    this.keys = kb.addKeys('UP,DOWN,LEFT,RIGHT,W,A,S,D,SPACE,E,ENTER', false) as Record<string, Phaser.Input.Keyboard.Key>;
    kb.disableGlobalCapture();
    // khi đang đi lại trên bản đồ: phím mũi tên / Space không cuộn trang hay "bấm" lại nút vừa chạm
    const guard = (ev: KeyboardEvent) => {
      if (isTyping(ev.target) || this.isBlocked()) return;
      if (['Space', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight'].includes(ev.code)) ev.preventDefault();
    };
    window.addEventListener('keydown', guard);
    this.unsub.push(() => window.removeEventListener('keydown', guard));
    kb.on('keydown', (ev: KeyboardEvent) => {
      if (isTyping(ev.target)) return;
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
        if (!this.input.pointer1?.isDown && !this.input.pointer2?.isDown) {
          this.pinch = null;
          this.setZoomLevel(snapZoom(this.cameras.main.zoom, this.scale.gameSize.width, this.scale.gameSize.height));
        }
        this.drag = null;
        return;
      }
      const d = this.drag;
      this.drag = null;
      if (!d || d.moved) return;
      this.handleTap(p.worldX, p.worldY);
    });

    this.input.on('wheel', (_p: Phaser.Input.Pointer, _o: unknown, _dx: number, dy: number) => {
      const z = this.cameras.main.zoom;
      const { width: w, height: h } = this.scale.gameSize;
      this.setZoomLevel(z >= 2 * DPR ? snapZoom(z + (dy > 0 ? -DPR : DPR), w, h) : z * (dy > 0 ? 0.85 : 1.18));
    });
  }

  private handleTap(wx: number, wy: number) {
    {
      if (this.isBlocked()) return;
      const tx = Math.floor(wx / T);
      const ty = Math.floor(wy / T);
      if (tx < 0 || ty < 0 || tx >= MAP_W || ty >= MAP_H) return;
      // đồ trên bàn của bạn: vuốt capybara, hút trà sữa, chạm biển neon
      const d = this.deskO;
      const hit = (o: { x: number; y: number } | undefined, x: number, y: number, w: number, h: number) =>
        !!o && wx >= o.x + x - 2 && wx <= o.x + x + w + 2 && wy >= o.y + y - 2 && wy <= o.y + y + h + 2;
      if (hit(d, 0, 0, 6, 8)) return this.deskThing('capybara');
      if (hit(d, 19, 1, 4, 10)) return this.deskThing('boba');
      if (hit(this.neonO, 0, 0, 16, 11)) return this.deskThing('neon');
      // chạm vào ghế, nửa bàn hoặc nhãn YOU của mình: về chỗ ngồi
      if ((tx === PLAYER_DESK.x && ty >= PLAYER_DESK.y - 1 && ty <= PLAYER_DESK.y + 1) || (tx === PLAYER_DESK.x + 1 && ty === PLAYER_DESK.y + 1)) return this.goSit();
      // chạm vào NPC (hoặc phần đầu nhân vật ở ô phía trên)
      const npcId = this.grid.npcAt.get(`${tx},${ty}`) ?? this.grid.npcAt.get(`${tx},${ty + 1}`);
      if (npcId) return this.goTalk(npcId);
      // chạm vào đồng nghiệp: đi tới cạnh rồi bắt chuyện
      const ex = this.life?.extraAt(tx, ty) ?? -1;
      if (ex >= 0) {
        const et = this.life!.tileOfExtra(ex);
        if (Math.abs(et.x - this.tile.x) + Math.abs(et.y - this.tile.y) === 1) return this.chatExtra(ex);
        const spots = Object.values(DELTA).map((d) => ({ x: et.x + d.x, y: et.y + d.y })).filter((q) => this.walkable(q.x, q.y));
        const path = findPath(this.tile, spots, (x, y) => this.walkable(x, y), MAP_W, MAP_H);
        if (path) {
          this.path = path;
          this.pendingNpc = null;
          this.pendingExtra = ex;
          this.showTarget(path.length ? path[path.length - 1] : null);
        }
        return;
      }
      // chạm vào quầy có NPC phía sau
      if (this.grid.counter[ty]?.[tx]) {
        const behind = this.grid.npcAt.get(`${tx},${ty - 1}`);
        if (behind) return this.goTalk(behind);
      }
      const goal = this.walkable(tx, ty) ? { x: tx, y: ty } : null;
      if (!goal) return;
      const path = findPath(this.tile, [goal], (x, y) => this.walkable(x, y), MAP_W, MAP_H);
      if (path) {
        this.path = path;
        this.pendingNpc = null;
        this.pendingExtra = null;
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
    return s.screen !== 'play' || !!s.activeMission || !!s.idleNpc || s.panel !== 'none' || s.ceremony != null;
  }

  /** Người chơi đi được cả vào ghế của mình (ghế vẫn "cứng" với người khác) */
  /** Ô có người đang đi lại (đồng nghiệp, nhân vật chính rời chỗ): người chơi không đi xuyên qua */
  private crowd: () => { x: number; y: number }[] = () => [];
  private personAt(x: number, y: number) {
    return this.crowd().some((p) => p.x === x && p.y === y);
  }
  /** Lúc bắt đầu đứng chờ người khác đi qua (đang đi theo đường đã tìm) */
  private waitSince: number | null = null;

  private walkable(x: number, y: number) {
    return (x === PLAYER_DESK.x && y === PLAYER_DESK.y) || walkable(this.grid, x, y);
  }

  private atDesk(t: P = this.tile) {
    return t.x === PLAYER_DESK.x && t.y === PLAYER_DESK.y;
  }

  /** Đi về bàn của mình rồi ngồi xuống */
  private goSit() {
    if (this.atDesk()) return this.sit();
    const path = findPath(this.tile, [PLAYER_DESK], (x, y) => this.walkable(x, y), MAP_W, MAP_H);
    if (!path) return;
    this.path = path;
    this.pendingNpc = null;
    this.pendingExtra = null;
    this.showTarget(PLAYER_DESK);
  }

  private sit() {
    if (this.seated) return;
    this.seated = true;
    this.dir = 'down';
    this.stand();
    this.youTag?.setVisible(false);
    if (!this.sitHinted) {
      this.sitHinted = true;
      useGame.getState().toast('💻 Bạn đã về chỗ ngồi. Chạm capybara, ly trà sữa hoặc biển neon thử xem!', 'info');
    } else if (this.time.now - this.lastSitLine > 20000 && Math.random() < 0.6) {
      // ngồi xuống thì lẩm bẩm một câu đúng "vibe" của mình
      this.lastSitLine = this.time.now;
      const vibe = vibeOf(useGame.getState().profile?.vibe);
      this.time.delayedCall(350, () => this.seated && this.fun?.bubble(this.playerSpeaker(), this.nextLine(`sit-${vibe.id}`, vibe.sit), { focus: true }));
    }
  }

  private unsit() {
    if (!this.seated) return;
    this.seated = false;
    this.youTag?.setVisible(true);
  }

  private playerSpeaker(): Speaker {
    return { key: 'player', sprite: this.player, lift: this.playerLabel ? 7 : 0 };
  }

  /** Lấy câu tiếp theo trong túi xáo trộn (hết túi mới lặp lại) */
  private nextLine(key: string, pool: Line[]): Line {
    let bag = this.lineBags.get(key);
    if (!bag || !bag.length) {
      bag = Phaser.Utils.Array.Shuffle([...pool]);
      this.lineBags.set(key, bag);
    }
    return bag.pop() ?? pool[0];
  }

  /** Chạm đồ trên bàn: ở xa thì về chỗ trước, ở gần thì tương tác */
  private deskThing(kind: 'capybara' | 'boba' | 'neon') {
    if (Math.abs(this.tile.x - PLAYER_DESK.x) + Math.abs(this.tile.y - PLAYER_DESK.y) > 2) return this.goSit();
    const fun = this.fun;
    const d = this.deskO;
    if (!fun) return;
    if (kind === 'capybara' && d && this.capy) {
      for (let i = 0; i < 3; i++) {
        const h = this.add.text(d.x + 2 + i * 2, d.y + 2, '♥', { fontFamily: 'sans-serif', fontSize: '6px', color: '#ff5fa2', resolution: 8 }).setOrigin(0.5).setDepth(7002);
        this.tweens.add({ targets: h, y: h.y - 10 - i * 3, x: h.x + (i - 1) * 3, alpha: 0, delay: i * 120, duration: 900, onComplete: () => h.destroy() });
      }
      fun.bubble({ key: 'capy', sprite: this.capy, lift: 0, name: 'Capy' }, this.nextLine('capy', FUN.desk.capybara), { focus: true });
    } else if (kind === 'boba') {
      if (this.bobaLevel() <= 0) return fun.bubble(this.playerSpeaker(), this.nextLine('bobaEmpty', FUN.desk.bobaEmpty), { focus: true });
      this.bobaSips++;
      this.updateBobaMask();
      this.saveBoba();
      fun.bubble(this.playerSpeaker(), this.bobaLevel() <= 0 ? this.nextLine('bobaEmpty', FUN.desk.bobaEmpty) : this.nextLine('boba', FUN.desk.boba), { focus: true });
    } else if (kind === 'neon' && this.neonGlow) {
      this.tweens.add({ targets: this.neonGlow, scale: 1.08, yoyo: true, repeat: 2, duration: 90 });
      fun.bubble(this.playerSpeaker(), this.nextLine('neon', FUN.desk.neon), { focus: true });
    }
  }

  /** Trà sữa vơi dần theo giờ và theo từng ngụm; trưa có ly mới, sang ngày mới ly mới */
  private bobaLevel() {
    const hours = Math.max(0, (useGame.getState().clock - this.bobaFrom) / 60);
    return Math.max(0, 1 - this.bobaSips * 0.25 - hours * 0.08);
  }

  private updateBobaMask() {
    this.bobaMask?.setSize(4, Math.round(6 * (1 - this.bobaLevel())));
  }

  /** Ly trà sữa nhớ qua lần tải lại trang (cùng ngày): không rót lại ly trưa lần hai, không đầy lại từ 9 giờ */
  private loadBoba() {
    try {
      const b = JSON.parse(localStorage.getItem(BOBA_KEY) ?? 'null');
      if (b && b.day === useGame.getState().day) {
        this.bobaSips = b.sips;
        this.bobaFrom = b.from;
        this.bobaRefilled = b.refilled;
        return this.tickBoba(false);
      }
    } catch {
      /* bỏ qua: ly mới */
    }
    this.tickBoba(true);
  }

  private saveBoba() {
    try {
      localStorage.setItem(BOBA_KEY, JSON.stringify({ day: useGame.getState().day, sips: this.bobaSips, from: this.bobaFrom, refilled: this.bobaRefilled }));
    } catch {
      /* hết chỗ / chế độ riêng tư: không sao */
    }
  }

  private tickBoba(newDay: boolean) {
    const clock = useGame.getState().clock;
    if (newDay || clock < this.bobaFrom) {
      this.bobaSips = 0;
      this.bobaFrom = Math.min(clock, 540);
      this.bobaRefilled = false;
    } else if (!this.bobaRefilled && clock >= 12 * 60 + 30) {
      // giờ trưa: cả team order trà sữa
      this.bobaRefilled = true;
      this.bobaSips = 0;
      this.bobaFrom = clock;
      useGame.getState().toast('🧋 Lunch boba run! Ly trà sữa mới đã về bàn bạn.', 'info');
    }
    this.updateBobaMask();
    this.saveBoba();
  }

  /** Thăng chức là bàn có thêm đồ: chậu cây, cúp, tai nghe, bảng tên, tủ lạnh mini… */
  private drawUpgrades() {
    const g = this.upgrades;
    const d = this.deskO;
    if (!g || !d) return;
    const st = useGame.getState().stage;
    g.clear();
    const r = (x: number, y: number, w: number, h: number, c: number) => g.fillStyle(c, 1).fillRect(d.x + x, d.y + y, w, h);
    // mỗi món một chỗ trống riêng trên nửa bàn của bạn, không đè mặt người ngồi, biển neon hay ly trà sữa
    if (st >= 2) {
      // chậu sen đá: góc trái, dưới gấu capybara
      r(0, 11, 3, 2, 0xc8643c);
      r(0, 9, 1, 2, 0x4caf50);
      r(1, 8, 1, 3, 0x66c76a);
      r(2, 9, 1, 2, 0x4caf50);
    }
    if (st >= 3) {
      // cúp vàng "Bug Hunter" đặt trên nóc màn hình
      r(13, 8, 3, 2, 0xffd25f);
      r(14, 10, 1, 1, 0xd9a520);
      r(13, 11, 3, 1, 0x8a6a20);
    }
    if (st >= 4) {
      // tai nghe chống ồn trên giá, cạnh màn hình
      r(1, 15, 1, 5, 0x6a6478);
      r(0, 14, 3, 1, 0x2a2238);
      r(0, 15, 1, 2, 0xff5fd2);
      r(2, 15, 1, 2, 0xff5fd2);
      r(0, 20, 3, 1, 0x2a2238);
    }
    if (st >= 5) {
      // màn hình thứ hai (lưng màn hình nhỏ bên phải màn chính)
      r(18, 13, 6, 6, 0x3a3448);
      r(19, 14, 4, 4, 0x4a4458);
      r(20, 19, 2, 2, 0x6a6478);
    }
    if (st >= 6) {
      // bảng tên LEAD gắn mép trước bàn; lên Director thì thành bảng DIRECTOR mạ vàng, dài hơn
      const dir = st >= 10;
      r(2, 23, dir ? 12 : 10, 4, dir ? 0xb8860b : 0x2a1f4a);
      r(3, 24, dir ? 10 : 8, 2, dir ? 0xfff2a8 : 0xffd25f);
    }
    if (st >= 9) {
      // khung ảnh cả team treo mép trước bàn
      r(13, 21, 3, 4, 0x8a5a35);
      r(14, 22, 1, 2, 0x9fd3ff);
    }
    if (st >= 7) {
      // tủ lạnh mini dưới gầm bàn bên phải
      r(16, 21, 6, 8, 0xeef2ff);
      r(16, 24, 6, 1, 0xb8bfd6);
      r(21, 22, 1, 2, 0x8a90a8);
    }
    if (st >= 8) {
      // đèn bàn: ở mép giữa hai nửa bàn
      r(23, 10, 3, 1, 0x2a2238);
      r(24, 5, 1, 5, 0x6a6478);
      r(23, 4, 3, 1, 0x2a2238);
      r(23, 5, 3, 1, 0xffe08a);
    }
  }

  /** Các ô mà từ đó có thể nói chuyện với NPC */
  private talkSpots(n: NpcObj): P[] {
    return talkSpots(this.grid, n);
  }

  private canTalkFrom(t: P, n: NpcObj) {
    return canTalkFrom(this.grid, t, n);
  }

  private nearestNpc(): NpcObj | null {
    // ưu tiên NPC ở hướng đang nhìn
    const d = DELTA[this.dir];
    for (const k of [1, 2]) {
      const id = this.grid.npcAt.get(`${this.tile.x + d.x * k},${this.tile.y + d.y * k}`);
      if (id && this.canTalkFrom(this.tile, this.npcs.get(id)!)) return this.npcs.get(id)!;
    }
    for (const n of this.npcs.values()) if (this.canTalkFrom(this.tile, n)) return n;
    return null;
  }

  private goTalk(npcId: string, retry = false) {
    if (!retry) this.pendingTries = 0;
    const n = this.npcs.get(npcId)!;
    const spots = this.talkSpots(n);
    const path = findPath(this.tile, spots, (x, y) => this.walkable(x, y), MAP_W, MAP_H);
    if (!path) return;
    this.path = path;
    this.pendingNpc = npcId;
    this.pendingExtra = null;
    this.showTarget(path.length ? path[path.length - 1] : null);
  }

  /** Nút "🧭 Đi tới": tự đi tới ô cạnh NPC (đang đi lại thì tới chỗ họ đang đứng, lệch thì đuổi theo) rồi bắt chuyện,
   *  giống như chạm vào NPC trên bản đồ */
  private goTo(id: string) {
    const n = this.npcs.get(id);
    if (!n || this.isBlocked()) return;
    this.pendingTries = 0;
    if (!this.following) this.resumeFollowing();
    if (!this.moving && this.canTalkFrom(this.tile, n)) return this.talkTo(n);
    this.goTalk(id);
  }

  private tryTalk() {
    // đang nhìn về phía ghế của mình: ngồi xuống (ưu tiên hơn người ngồi cạnh)
    const f = DELTA[this.dir];
    if (this.tile.x + f.x === PLAYER_DESK.x && this.tile.y + f.y === PLAYER_DESK.y) return this.goSit();
    const n = this.nearestNpc();
    if (n) return this.talkTo(n);
    // không có NPC: bắt chuyện với đồng nghiệp đứng/ngồi ngay cạnh
    const e = this.life?.extraNear(this.tile) ?? -1;
    if (e >= 0) return this.chatExtra(e);
    // đứng cạnh ghế của mình: ngồi xuống
    if (Math.abs(this.tile.x - PLAYER_DESK.x) + Math.abs(this.tile.y - PLAYER_DESK.y) === 1) this.goSit();
  }

  private chatExtra(i: number) {
    const t = this.life!.tileOfExtra(i);
    this.dir = dirBetween(this.tile, t);
    this.stand();
    this.life!.talkToExtra(i, this.tile);
  }

  private talkTo(n: NpcObj) {
    this.dir = dirBetween(this.tile, n);
    this.stand();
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

  /** Dừng hoạt ảnh đi bộ, đứng yên nhìn theo hướng hiện tại */
  private stand() {
    this.player.anims.stop();
    this.player.setFrame(`${this.dir}-0`);
  }

  private step(dir: Dir) {
    if (!this.following) this.resumeFollowing();
    this.dir = dir;
    const d = DELTA[dir];
    const next = { x: this.tile.x + d.x, y: this.tile.y + d.y };
    if (!this.walkable(next.x, next.y) || this.personAt(next.x, next.y)) {
      this.stand();
      return false;
    }
    this.unsit();
    this.moving = true;
    this.player.anims.play(`walk-player-${dir}`, true);
    this.tile = next;
    this.player.setDepth(next.y * T + T);
    setAmbienceRoom(ROOM_LEVEL[floorAt(next.x, next.y)] ?? 1);
    this.tweens.add({
      targets: this.player,
      x: next.x * T + T / 2,
      y: next.y * T + T,
      duration: STEP_MS,
      onComplete: () => {
        this.moving = false;
        // đi tiếp ngay trong cùng khung hình (đợi tới update() sau sẽ có một khung đứng khựng ở mỗi ô)
        const held = this.isBlocked() ? null : this.heldDir();
        if (held) {
          this.path = [];
          this.pendingNpc = null;
          this.pendingExtra = null;
          this.showTarget(null);
          this.step(held);
          return;
        }
        const next = this.path[0];
        if (next && !this.isBlocked() && !this.personAt(next.x, next.y)) {
          this.path.shift();
          if (!this.step(dirBetween(this.tile, next))) this.path = [];
          if (!this.path.length && !this.pendingNpc) this.showTarget(null);
          return;
        }
        if (!this.path.length) {
          if (this.atDesk()) this.sit();
          else this.stand();
        }
      },
    });
    return true;
  }

  /** Bảng tên nhỏ trên đầu người chơi (nickname tự đặt) */
  private npcSpeaker(id: string): Speaker {
    const n = this.npcs.get(id)!;
    return { key: n.id, sprite: n.sprite, lift: (n.labelHome.originY === 1 && !this.npcRoutine?.isOut(n.id) ? n.label.height + 1 : 0) + (n.marker.visible ? 13 : 0) };
  }

  private makePlayerLabel() {
    this.playerLabel?.destroy();
    const name = useGame.getState().profile?.name;
    if (!name) return;
    this.playerLabel = this.add
      .text(this.player.x, this.player.y - SPRITE_H, name, {
        fontFamily: '"Be Vietnam Pro", system-ui, sans-serif',
        fontSize: '5px',
        fontStyle: '700',
        color: '#2a2238',
        backgroundColor: 'rgba(255,207,74,0.92)',
        padding: { x: 2, y: 0.5 },
        resolution: 12,
      })
      .setOrigin(0.5, 1)
      .setDepth(5001);
    this.playerLabel.texture.setFilter(Phaser.Textures.FilterMode.LINEAR);
    document.fonts?.ready.then(() => this.playerLabel?.active && this.playerLabel.updateText());
  }

  private refreshPlayerLook() {
    this.neonGlow?.setFillStyle(VIBE_COLOR[vibeOf(useGame.getState().profile?.vibe).id], this.neonGlow.fillAlpha);
    this.player.anims.stop();
    this.makePlayerTexture();
    this.player.setTexture('player-chibi', chibiFrame(this.dir, 0));
    this.makePlayerLabel();
  }

  update() {
    this.fun?.update();
    this.life?.update();
    this.playerLabel?.setPosition(Math.round(this.player.x), Math.round(this.player.y - SPRITE_H));
    this.syncNpcTags();
    this.updateNavArrow();
    if (this.isBlocked()) {
      this.path = [];
      this.pendingNpc = null;
      this.pendingExtra = null;
      this.showTarget(null);
      return;
    }
    if (this.moving) {
      // đang tự đi theo đường (chạm bản đồ / "Đi tới"): người vừa đứng cạnh lúc nãy không còn ở cạnh, ẩn nút "Talk to …" cũ
      if (this.path.length && useGame.getState().nearNpc) useGame.getState().setNearNpc(null);
      return;
    }

    const held = this.heldDir();
    if (held) {
      this.path = [];
      this.pendingNpc = null;
      this.pendingExtra = null;
      this.showTarget(null);
      this.step(held);
    } else if (this.path.length) {
      const next = this.path[0];
      if (this.personAt(next.x, next.y)) {
        // có người đi ngang: đứng chờ một chút, lâu quá thì tìm đường vòng
        if (this.waitSince === null) {
          this.waitSince = this.time.now;
          this.stand();
        }
        if (this.time.now - this.waitSince < 900) return;
        this.waitSince = null;
        const goal = this.path[this.path.length - 1];
        this.path = findPath(this.tile, [goal], (x, y) => this.walkable(x, y) && !this.personAt(x, y), MAP_W, MAP_H) ?? [];
        if (!this.path.length && !this.pendingNpc) this.showTarget(null);
        return;
      }
      this.waitSince = null;
      this.path.shift();
      if (!this.step(dirBetween(this.tile, next))) this.path = [];
      if (!this.path.length && !this.pendingNpc) this.showTarget(null);
    } else if (this.pendingNpc) {
      const n = this.npcs.get(this.pendingNpc)!;
      this.pendingNpc = null;
      if (this.canTalkFrom(this.tile, n)) this.talkTo(n);
      else if (this.pendingTries++ < 6) this.goTalk(n.id, true); // người đó vừa đi chỗ khác: đuổi theo
    } else if (this.pendingExtra !== null) {
      const i = this.pendingExtra;
      this.pendingExtra = null;
      const t = this.life?.tileOfExtra(i);
      if (t && Math.abs(t.x - this.tile.x) + Math.abs(t.y - this.tile.y) === 1) this.chatExtra(i);
    }

    if (!this.moving) {
      const near = this.nearestNpc()?.id ?? null;
      if (useGame.getState().nearNpc !== near) useGame.getState().setNearNpc(near);
    }
  }

  /* ------------------------------ chỉ đường ------------------------------ */
  /** Mũi tên + bảng tên ở mép màn hình. Vẽ theo px màn hình (scrollFactor 0, scale 1/zoom) nên luôn cùng cỡ dù zoom/chụm */
  private makeNavArrow() {
    const S = Math.round(34 * DPR);
    this.canvasTex('nav-arrow', S, S, (c) => {
      // đĩa tối (nổi trên mọi nền sàn) + mũi tên vàng chỉ sang phải, viền tối kiểu pixel art của game
      const m = S / 34;
      c.beginPath();
      c.arc(17 * m, 17 * m, 15.5 * m, 0, Math.PI * 2);
      c.fillStyle = 'rgba(27,31,58,0.82)';
      c.fill();
      c.lineWidth = 1.5 * m;
      c.strokeStyle = '#ffd166';
      c.stroke();
      c.beginPath();
      c.moveTo(28 * m, 17 * m);
      c.lineTo(10 * m, 8 * m);
      c.lineTo(14.5 * m, 17 * m);
      c.lineTo(10 * m, 26 * m);
      c.closePath();
      c.lineJoin = 'round';
      c.fillStyle = '#ffd166';
      c.fill();
    }).setFilter(Phaser.Textures.FilterMode.LINEAR);
    this.navArrow = this.add.image(0, 0, 'nav-arrow').setScrollFactor(0).setDepth(20000).setVisible(false);
    this.navLabel = this.add
      .text(0, 0, '', {
        fontFamily: '"Be Vietnam Pro", system-ui, sans-serif',
        fontSize: `${Math.round(11 * DPR)}px`,
        fontStyle: '800',
        color: '#ffd166',
        backgroundColor: 'rgba(27,31,58,0.88)',
        padding: { x: Math.round(5 * DPR), y: Math.round(2 * DPR) },
      })
      .setOrigin(0.5)
      .setScrollFactor(0)
      .setDepth(20000)
      .setVisible(false);
    this.navLabel.texture.setFilter(Phaser.Textures.FilterMode.LINEAR);
    document.fonts?.ready.then(() => this.navLabel?.active && this.navLabel.updateText());
    this.tweens.add({ targets: this.navBob, v: 1, yoyo: true, repeat: -1, duration: 450, ease: 'Sine.inOut' });
  }

  private hideNav() {
    if (this.navArrow?.visible) {
      this.navArrow.setVisible(false);
      this.navLabel!.setVisible(false);
    }
  }

  /** Mỗi khung: NPC cần gặp nằm ngoài phần bản đồ nhìn thấy (giữa HUD trên và thẻ task dưới) thì hiện mũi tên ở mép
   *  chỉ về phía họ. Chỉ tính số, không tạo object mới. */
  private updateNavArrow() {
    const arrow = this.navArrow;
    const label = this.navLabel;
    if (!arrow || !label) return;
    const id = this.pendingNpc ?? this.navNpc;
    const n = id ? this.npcs.get(id) : undefined;
    if (!n || this.isBlocked()) return this.hideNav();
    const cam = this.cameras.main;
    const z = cam.zoom;
    const { width: w, height: h } = this.scale.gameSize;
    const top = this.hudPad;
    const bottom = h - this.hudPadBottom;
    // vị trí (px canvas) của thân NPC trên màn hình
    const sx = (n.sprite.x - cam.worldView.x) * z;
    const sy = (n.sprite.y - SPRITE_H * 0.6 - cam.worldView.y) * z;
    const inset = 6 * DPR;
    if (sx >= inset && sx <= w - inset && sy >= inset && sy <= h - inset) {
      // trong khung hình và không bị HUD / thẻ task che: đã thấy rồi (có dấu "!" trên đầu), không cần mũi tên
      const hr = this.hudRects;
      let covered = false;
      for (let i = 0; i < hr.length; i += 4) if (sx >= hr[i] && sx <= hr[i + 2] && sy >= hr[i + 1] && sy <= hr[i + 3]) covered = true;
      if (!covered) return this.hideNav();
    }
    if (this.navShown !== id) {
      this.navShown = id;
      label.setText(NPCS[n.id]?.name ?? n.id);
    }
    // giao tia (tâm vùng nhìn thấy → NPC) với khung lùi vào trong một khoảng
    const m = 24 * DPR;
    const l = m, r = w - m, t = top + m, b = Math.max(t, bottom - m);
    const cx = (l + r) / 2, cy = (t + b) / 2;
    const dx = sx - cx, dy = sy - cy;
    let k = Infinity;
    if (dx > 0) k = Math.min(k, (r - cx) / dx);
    else if (dx < 0) k = Math.min(k, (l - cx) / dx);
    if (dy > 0) k = Math.min(k, (b - cy) / dy);
    else if (dy < 0) k = Math.min(k, (t - cy) / dy);
    if (!Number.isFinite(k)) return this.hideNav();
    const len = Math.hypot(dx, dy) || 1;
    const ux = dx / len, uy = dy / len;
    const bob = this.navBob.v * 4 * DPR;
    const ax = cx + dx * k + ux * bob;
    const ay = cy + dy * k + uy * bob;
    // bảng tên nằm phía trong mũi tên, không tràn khỏi khung
    const hw = label.width / 2 + 4 * DPR, hh = label.height / 2 + 4 * DPR;
    const lx = Phaser.Math.Clamp(ax - ux * (20 * DPR + hw), hw, w - hw);
    const ly = Phaser.Math.Clamp(ay - uy * (18 * DPR + hh), top + hh, Math.max(top + hh, bottom - hh));
    // scrollFactor 0: camera vẫn phóng quanh tâm màn hình, đổi px màn hình → toạ độ trước khi phóng
    const ox = w / 2, oy = h / 2;
    arrow.setPosition(ox + (ax - ox) / z, oy + (ay - oy) / z).setRotation(Math.atan2(dy, dx)).setScale(1 / z).setVisible(true);
    label.setPosition(ox + (lx - ox) / z, oy + (ly - oy) / z).setScale(1 / z).setVisible(true);
  }

  /* ------------------------------ camera ------------------------------ */
  /** Zoom vừa khít để thấy toàn bộ văn phòng */
  private fitZoom() {
    const { width: w, height: h } = this.scale.gameSize;
    return fitZoomFor(w, h);
  }

  private setZoomLevel(z: number) {
    const { width: w, height: h } = this.scale.gameSize;
    const cam = this.cameras.main;
    const mid = cam.midPoint.clone();
    this.applyZoom(clampZoom(z, w, h));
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
    this.baseZoom = baseZoomFor(w, h);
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
    // Phía trên chừa đúng chiều cao HUD, phía dưới chừa thẻ nhiệm vụ / hộp thoại:
    // nhân vật ở hàng dưới cùng không bị thẻ nhiệm vụ che (lỗi trên điện thoại).
    const pad = this.hudPad / zoom;
    const padB = this.hudPadBottom / zoom;
    const bx = mw < vw ? -(vw - mw) / 2 : 0;
    const by = mh + pad + padB < vh ? -(vh - mh) / 2 : -pad;
    cam.setBounds(bx, by, Math.max(mw, vw), Math.max(mh + pad + padB, vh));
    // người chơi đứng giữa phần bản đồ còn nhìn thấy (giữa HUD trên và thẻ dưới), không phải giữa màn hình
    cam.setFollowOffset(0, -(padB - pad) / 2);
  }

  /** Chiều cao (px màn hình) phần HUD phía trên đè lên canvas */
  private hudPad = 0;
  /** Chiều cao (px màn hình) thẻ nhiệm vụ / hộp thoại phía dưới đè lên canvas */
  private hudPadBottom = 0;
  /** Khung (px canvas) các khối giao diện đè lên bản đồ: [x0, y0, x1, y1, …]; NPC nằm dưới đó coi như không nhìn thấy */
  private hudRects: number[] = [];
  private measureHud() {
    if (typeof document === 'undefined') return;
    const c = this.game.canvas.getBoundingClientRect();
    const rects: number[] = [];
    document.querySelectorAll('.player-card, .hud-buttons, .bottom-left .tc-row, .dialog-wrap .dialog').forEach((el) => {
      const r = el.getBoundingClientRect();
      if (r.width && r.height) rects.push((r.left - c.left) * DPR, (r.top - c.top) * DPR, (r.right - c.left) * DPR, (r.bottom - c.top) * DPR);
    });
    this.hudRects = rects;
    let bottom = 0;
    document.querySelectorAll('.player-card, .hud-buttons').forEach((el) => {
      const r = el.getBoundingClientRect();
      if (r.height) bottom = Math.max(bottom, r.bottom - c.top);
    });
    // chỉ tính khối phía dưới che gần hết bề ngang (điện thoại); trên máy tính thẻ nằm gọn một góc
    let low = 0;
    document.querySelectorAll('.bottom-left .task-card, .dialog-wrap .dialog').forEach((el) => {
      const r = el.getBoundingClientRect();
      if (r.height && r.width > c.width * 0.6) low = Math.max(low, c.bottom - r.top);
    });
    const pad = (Math.round(bottom) + 4) * DPR;
    const padB = Math.min(Math.round(low) + 6, c.height * 0.6) * DPR;
    if (Math.abs(pad - this.hudPad) > 2 || Math.abs(padB - this.hudPadBottom) > 2) {
      this.hudPad = pad;
      this.hudPadBottom = padB;
      this.applyZoom(this.cameras.main.zoom);
    }
  }
}
