import {
  FIELD_W, PLAYER_H, CAMERA_FOLLOW, UNITS_PER_METER, HUD_H, RESTART_LOCK, SECTION_LEN, SECTION_COUNT,
  SPRING_MULT, STOMP_HEIGHT_MULT, COIN_R, ENEMY_COINS, ENEMY_HEART_CHANCE, INVULN_CLIMB, INVULN_BOSS,
  HITSTOP, BOSS_FLOOR_OFFSET, BOSS_CAMERA_PAN, BOSS_TIRED_MULT, BOSS_COINS, SUMMIT_COINS, MARKER_EVERY,
  COLOR_INK, COLOR_COIN, COLOR_DANGER, PLAYER_HIT_HALF_W, STOMP_CLIMB_MULT, BOSS_ZOOM_CHOICES, ZOOM_IN_TIME, ZOOM_OUT_TIME,
  BOSS_SIDE_MULT, BOSS_ZOOM,
} from '../config/constants';
import {
  stepPlayer, stepBoss, makePhysics, wrapDelta, overlapsX, type Player, type PhysicsParams, type Platform,
} from '../systems/physics';
import { CLIMB_ARENA, wrapIn, clampIn, arenaMid, type Arena } from '../systems/arena';
import { arenaFor, topWorldY, visibleRange, pivotY, PIVOT_X, ease } from '../engine/camera';
import {
  makeArenaPlats, updateArenaPlats, leavePlat, rebuildAll, crumbleAll, blockers, type ArenaPlat,
} from '../systems/arenaPlatforms';
import { Level } from '../systems/generator';
import { mulberry32, type Rng } from '../systems/rng';
import { computeStats, perkPreview, type PerkStacks, type RunStats } from '../systems/stats';
import { drawPerks, randomCommon } from '../systems/perks';
import { makeEnemy, updateEnemy, contact, pickTarget, hitDamage, distToRay, type Enemy, type Target } from '../systems/combat';
import { updateHazard, hitsPlayer, type Hazard } from '../systems/hazards';
import { BossRunner, type ArenaApi } from '../systems/bossRunner';
import type { Step } from '../data/bosses';
import { nextGoal } from '../systems/progression';
import { BOSSES } from '../data/bosses';
import { charDef, type CharacterDef } from '../data/characters';
import { sectionDef, shade, type SectionDef } from '../data/sections';
import { RARITY_COLOR, RARITY_NAME, perkDef, type PerkDef } from '../data/perks';
import { CHALLENGES } from '../data/challenges';
import { vibrate } from '../engine/audio';
import { roundRect, text, drawButton, hitButton, wrapLines, type Button } from '../engine/ui';
import {
  drawBackground, drawPlatform, drawCharacter, drawEnemy, drawBossBody, drawHazard, drawCoin, drawHeart, drawChest,
  drawSpring, blinkVisible, playerColor, companionColor, WV, drawArenaPlat, setWorldView, drawMarks, drawArenaEdges,
} from '../render/shapes';
import { Effects } from '../render/effects';
import { chestTouch } from '../systems/chest';
import { setTheme, setLightText } from '../render/dark';
import { body, sizeStage, sizeScale } from '../systems/eggs';
import { CHARACTERS } from '../data/characters';
import type { App, RunOptions, Screen } from './app';

type State = 'climb' | 'bossPan' | 'boss' | 'bossWin' | 'perk' | 'dead' | 'summit' | 'paused';

interface Shot {
  x: number; y: number; vx: number; vy: number; life: number; dmg: number; crit: boolean;
  pierce: number; hit: Set<number>; homing: number | null; small: boolean;
}

interface Drone { a: number; cd: number; x: number; y: number; }

/** Tagesseed aus dem lokalen Datum. */
export function dailySeed(date: string): number {
  let h = 2166136261;
  for (let i = 0; i < date.length; i++) { h ^= date.charCodeAt(i); h = Math.imul(h, 16777619); }
  return h >>> 0;
}

export function todayString(): string {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
}

export class Run implements Screen {
  state: State = 'climb';
  private pausedFrom: State = 'climb';
  readonly seed: number;
  level!: Level;
  player: Player = { x: FIELD_W / 2, y: 0, vx: 0, vy: 0 };
  private prevX = 0; private prevY = 0; private prevPy = 0;
  camY = 0; private prevCamY = 0;
  private maxY = 0;
  private egg42 = false;
  private chestPending = false;
  private time = 0;
  private stateT = 0;
  private hitstop = 0;
  private timeScale = 1;

  // Figur und Werte
  readonly char: CharacterDef;
  perks: PerkStacks = {};
  stats!: RunStats;
  private phys!: PhysicsParams;
  private bossPhys!: PhysicsParams;
  hearts = 3;
  private invuln = 0;
  private shieldReady = false;
  private shieldT = 0;
  private secondLifeUsed = false;
  private rescueUsedIn = -1;
  private squash = 0;
  private standT = 0;
  private steer: -1 | 0 | 1 = 0;
  private godMode = false;

  // Welt
  enemies: Enemy[] = [];
  hazards: Hazard[] = [];
  private shots: Shot[] = [];
  private drones: Drone[] = [];
  private interceptT = 0;
  private fireCd = 0;
  private shotCount = 0;
  private enemyIds = new WeakMap<Enemy, number>();
  private nextId = 1;
  private fx = new Effects();
  private rng: Rng;
  private perkRng: Rng;
  private lastMarker = 0;
  private springAnim = new Map<Platform, number>();

  // Boss
  boss: BossRunner | null = null;
  private bossIdx = 0;
  private bossStage = 0;
  private floorY = 0;
  private panFrom = 0;
  private bossHitsTaken = 0;
  private summitShown = false;
  // Zoom und Arena (Bosskampf)
  arena: Arena = CLIMB_ARENA;
  zoom = 1;
  private prevZoom = 1;
  private zoomAnim: { from: number; to: number; t: number; dur: number } | null = null;
  private bossZoom = BOSS_ZOOM;
  private bossPlats: ArenaPlat[] = [];
  private bossTime = 0;
  private godUsed = false;
  private hint: { text: string; t: number } | null = null;
  private lastDeathLabel = '';

  // Münzen und Run-Werte
  coins = 0; // inkl. Münzwert
  private banked = 0;
  private lastCoinY = 0;
  private stomps = 0;
  private challengesDone: string[] = [];
  private deathCause = '';
  private deathInfo: { meters: number; newBest: boolean; near: number; goal: string | null; earned: number; dailyBest: boolean } | null = null;
  private countsForRecord: boolean;
  private cheated = false;

  // Perk-Wahl
  private choices: PerkDef[] = [];
  private choiceSource: 'chest' | 'boss' = 'chest';
  private rerolls = 1;
  private afterPerk: (() => void) | null = null;
  private perkTitle = '';

  // Darstellung
  private section: SectionDef;
  private prevSection: SectionDef | null = null;
  private sectionFade = 0;
  private banner: { text: string; sub: string; t: number } | null = null;
  private buttons: Button[] = [];
  private debug = false;
  private fps = 60;
  private copyNote = '';

  constructor(private readonly app: App, readonly opts: RunOptions) {
    // Easter Egg: Größe aus der Charakterauswahl (nur Sprite und Trefferfläche, keine Werte)
    body.scale = sizeScale(sizeStage(app.save.eggs.steps, CHARACTERS.length));
    const save = app.save;
    this.char = charDef(save.char);
    this.seed = opts.daily ? dailySeed(todayString()) : (Math.random() * 0xffffffff) >>> 0;
    this.rng = mulberry32(this.seed ^ 0x5bd1e995);
    this.perkRng = mulberry32(this.seed ^ 0x27d4eb2d);
    this.countsForRecord = opts.startSection === 0;
    this.rerolls = 1 + (save.upgrades.neuwurf ?? 0);
    // Startperk und Aufzug-Perks
    if (save.upgrades.startperk) this.grantCommon();
    for (let i = 0; i < opts.startSection; i++) { this.grantCommon(); this.grantCommon(); }
    this.bossZoom = save.settings.bossZoom ?? BOSS_ZOOM;
    this.recompute();
    this.hearts = this.stats.maxHearts;
    this.shieldReady = this.stats.shield;
    this.section = sectionDef(opts.startSection);
    this.startLevel(opts.startSection);
    save.runs++;
    app.persist();
    if (opts.startSection > 0) this.showBanner(`Abschnitt ${opts.startSection + 1}: ${this.section.name}`, `Aufzug: ${opts.startSection * 2} Perks erhalten`);
    else this.showBanner(`Abschnitt 1: ${this.section.name}`, opts.daily ? `Tageslauf ${todayString().split('-').reverse().join('.')}` : '');
  }

  private startLevel(section: number): void {
    this.level = new Level(this.seed, section, { springMult: 1 + 0.2 * (this.app.save.upgrades.federglueck ?? 0) });
    const base = this.level.base;
    this.player = { x: FIELD_W / 2, y: base, vx: 0, vy: 0 };
    this.prevX = this.player.x; this.prevY = this.prevPy = base;
    this.camY = base - 40; this.prevCamY = this.camY;
    this.maxY = base;
    this.lastCoinY = base;
    this.lastMarker = Math.floor(base / MARKER_EVERY);
    this.enemies = []; this.hazards = []; this.shots = [];
    this.setupDrones();
  }

  private grantCommon(): void {
    const p = randomCommon(this.perkRng, this.char, this.perks);
    if (p) this.perks[p.id] = (this.perks[p.id] ?? 0) + 1;
  }

  private recompute(): void {
    this.stats = computeStats(this.char, this.perks, this.app.save.upgrades);
    this.phys = makePhysics(this.stats.jumpMult, this.stats.sideMult);
    this.bossPhys = makePhysics(1, this.stats.sideMult * BOSS_SIDE_MULT);
    this.setupDrones();
  }

  private setupDrones(): void {
    while (this.drones.length < this.stats.drones) this.drones.push({ a: this.drones.length * 2, cd: 0.3, x: this.player.x, y: this.player.y });
  }

  private showBanner(t: string, sub: string): void { this.banner = { text: t, sub, t: 0 }; }

  private get H(): number { return this.app.view.fieldH; }
  private wd(a: number, b: number): number { return wrapDelta(a, b, this.arena.width); }
  private wx(x: number): number { return wrapIn(x, this.arena); }
  private meters(): number { return Math.floor(this.maxY / UNITS_PER_METER); }
  private sfx(n: Parameters<App['sound']['play']>[0], p = 0): void { this.app.sound.play(n, p); }
  private buzz(ms: number | number[]): void { vibrate(this.app.save.settings.vibration, ms); }

  pause(): void {
    if (this.state === 'climb' || this.state === 'boss' || this.state === 'bossPan') {
      this.pausedFrom = this.state;
      this.state = 'paused';
    }
  }

  // ───────────────────────── Ablauf ─────────────────────────

  update(dtRaw: number): void {
    const keys = this.app.input.consumeKeys();
    const taps = this.app.input.consumeTaps();
    this.app.input.consumeSwipes();
    this.handleKeys(keys);
    const dt = dtRaw * this.timeScale;
    this.time += dt;
    this.stateT += dt;
    this.fx.update(dt);
    if (this.hint) { this.hint.t += dt; if (this.hint.t > 4) this.hint = null; }
    if (this.state === 'climb' || this.state === 'bossPan' || this.state === 'boss' || this.state === 'bossWin') this.tickZoom(dt);
    if (this.banner) { this.banner.t += dt; if (this.banner.t > 2.6) this.banner = null; }
    this.sectionFade = Math.max(0, this.sectionFade - dt / 1.2);

    // Menü-Tipps
    for (const t of taps) {
      const b = hitButton(this.buttons, t.x, t.y);
      if (b) { this.sfx('click'); b.action(); this.app.input.releaseAll(); return; }
      if ((this.state === 'climb' || this.state === 'boss' || this.state === 'bossPan') && t.x > FIELD_W - 76 && t.y < HUD_H) { this.pause(); return; }
      if (this.state === 'paused') { /* nur Knöpfe */ }
    }
    if (this.state === 'dead' && keys.some(k => k === ' ' || k === 'Enter') && this.stateT > RESTART_LOCK) { this.restart(); return; }

    if (this.hitstop > 0) { this.hitstop -= dtRaw; return; }

    switch (this.state) {
      case 'climb': this.updateClimb(dt); break;
      case 'bossPan': this.updateBossPan(dt); break;
      case 'boss': this.updateBoss(dt); break;
      case 'bossWin': this.updateBossWin(dt); break;
      default: break;
    }
  }

  /** Testmodus: Zoomstärke für den nächsten Boss umschalten (0,67 / 0,75 / 0,8 / 1,0). */
  private cycleZoom(): void {
    const i = BOSS_ZOOM_CHOICES.findIndex(z => Math.abs(z - this.bossZoom) < 0.001);
    this.bossZoom = BOSS_ZOOM_CHOICES[(i + 1) % BOSS_ZOOM_CHOICES.length];
    this.app.save.settings.bossZoom = this.bossZoom;
    this.app.persist();
  }

  private cheatedGod(): boolean { return this.godUsed; }

  private startZoom(to: number, dur: number): void {
    this.zoomAnim = { from: this.zoom, to, t: 0, dur };
  }

  private tickZoom(dt: number): void {
    this.prevZoom = this.zoom;
    const z = this.zoomAnim;
    if (!z) return;
    z.t += dt;
    const k = Math.min(1, z.t / z.dur);
    this.zoom = z.from + (z.to - z.from) * ease(k);
    if (k >= 1) { this.zoom = z.to; this.zoomAnim = null; }
  }

  private handleKeys(keys: string[]): void {
    for (const k of keys) {
      if (k === 'F1') this.debug = !this.debug;
      if (k === 'Escape' || k === 'p' || k === 'P') {
        if (this.state === 'paused') this.resume(); else this.pause();
      }
      if (!this.debug) continue;
      if (k === 'b' || k === 'B') this.debugBoss();
      if (k >= '1' && k <= '5') this.debugSection(Number(k) - 1);
      if (k === 'h' || k === 'H') { this.godMode = !this.godMode; this.cheated = true; this.godUsed = true; }
      if (k === 'm' || k === 'M') { this.app.save.coins += 1000; this.app.persist(); this.fx.text(this.player.x, this.player.y + 80, '+1000', COLOR_COIN); }
      if (k === 't' || k === 'T') this.timeScale = this.timeScale === 1 ? 3 : 1;
    }
  }

  private resume(): void {
    this.state = this.pausedFrom;
    this.app.input.releaseAll();
  }

  private restart(): void { this.app.startRun(this.opts); }

  // ───────────────────────── Klettern ─────────────────────────

  private updatePlatforms(): void {
    for (const p of this.level.platforms) {
      if (p.kind === 'moving') p.x = p.baseX + Math.sin(this.time * p.speed + p.phase) * p.amp;
      else if (p.kind === 'blink') p.solid = blinkVisible(p, this.time);
    }
  }

  private updateClimb(dt: number): void {
    const p = this.player;
    const H = this.H;
    this.steer = this.app.input.steer();
    if (this.steer !== 0 && !this.app.save.hints.steer) { this.app.save.hints.steer = true; this.app.persist(); }
    this.updatePlatforms();
    for (const pl of this.level.platforms) if (pl.broken > 0) pl.broken += dt;
    for (const [pl, t] of this.springAnim) { const n = t - dt * 4; if (n <= 0) this.springAnim.delete(pl); else this.springAnim.set(pl, n); }

    this.prevX = p.x; this.prevY = p.y; this.prevPy = p.y; this.prevCamY = this.camY;
    const landed = stepPlayer(p, this.steer, this.level.platforms, dt, this.phys);
    if (landed) this.onLand(landed);
    this.squash = Math.max(0, this.squash - dt * 6);
    this.invuln = Math.max(0, this.invuln - dt);
    this.tickShield(dt);

    // Kamera nur nach oben
    this.camY = Math.max(this.camY, p.y - CAMERA_FOLLOW * H);
    if (p.y > this.maxY) {
      this.maxY = p.y;
      const mk = Math.floor(this.maxY / MARKER_EVERY);
      if (mk > this.lastMarker) {
        this.lastMarker = mk;
        this.sfx('marker');
        this.fx.text(FIELD_W / 2, mk * MARKER_EVERY + 30, `${(mk * MARKER_EVERY) / UNITS_PER_METER} m`, COLOR_INK, 30);
      }
      // Easter Egg: bei 42 m ein kurzer Gruß (nur Text und Funken)
      if (!this.egg42 && this.meters() >= 42) {
        this.egg42 = true;
        if (this.meters() < 50) this.fx.text(p.x, p.y + 90, '42 – die Antwort!', '#7B61FF', 22);
        if (this.meters() < 50) this.fx.burst(p.x, p.y + 30, 12, '#7B61FF', 200, 4);
      }
    }
    this.level.ensure(this.camY + H + (this.zoom < 1 ? 900 : 400));
    this.level.prune(this.camY - 300);

    // Gegner erscheinen kurz über dem Bildschirm
    while (this.level.spawns.length && this.level.spawns[0].y < this.camY + H + 80) {
      const s = this.level.spawns.shift()!;
      const e = makeEnemy(s.type, s.x, s.y, s.section, this.rng);
      this.enemyIds.set(e, this.nextId++);
      this.enemies.push(e);
    }
    for (const e of this.enemies) {
      const onScreen = e.y > this.camY + 40 && e.y < this.camY + H - HUD_H;
      const shot = updateEnemy(e, dt, onScreen);
      if (shot) this.hazards.push(shot);
      if (!e.alive) continue;
      const c = contact(e, p.x, p.y, this.prevPy, p.vy);
      if (c === 'stomp') this.stompEnemy(e);
      else if (c === 'hurt') this.hurt(e.type === 'stachel' ? 'Stachelkugel' : e.type === 'schuetze' ? 'Schütze' : e.type === 'pendler' ? 'Pendler' : 'Schwebling');
    }
    this.enemies = this.enemies.filter(e => e.alive && e.y > this.camY - 200);

    this.updateHazards(dt, this.camY - 100, this.camY + H, false);
    this.updateCoins(dt);
    this.touchChests();
    this.fireWeapons(dt, this.climbTargets());
    this.updateShots(dt);
    this.checkChallenges();

    // Tod unter dem unteren Rand (oder Rettungsfeder)
    if (p.y + PLAYER_H * body.scale < this.camY) {
      if (this.stats.rescue && this.rescueUsedIn !== this.level.section) {
        this.rescueUsedIn = this.level.section;
        p.y = this.camY + 10;
        p.vy = this.phys.jumpV * Math.sqrt(SPRING_MULT * SPRING_MULT * this.stats.springMult);
        this.sfx('spring');
        this.fx.burst(p.x, p.y, 16, '#FFFFFF', 300);
        this.fx.text(p.x, p.y + 60, 'Rettungsfeder!', COLOR_INK);
      } else {
        this.die('Abgestürzt');
      }
    }
  }

  private onLand(pl: Platform): void {
    const p = this.player;
    this.squash = 1;
    const meters = (p.y - this.level.base) / SECTION_LEN;
    if (pl.kind === 'boss' && this.level.done && pl.y === this.level.floorY && this.state === 'climb') {
      this.startBoss(pl);
      return;
    }
    if (this.chestPending) { this.chestPending = false; this.openPerks('chest', 'Truhe geöffnet', () => { this.state = 'climb'; }); }
    if (pl.kind === 'fragile') {
      pl.solid = false;
      pl.broken = 0.0001;
      this.fx.burst(p.x, pl.y, 8, COLOR_INK, 160, 4);
    }
    if (pl.spring !== null && Math.abs(wrapDelta(pl.x + pl.spring, p.x)) < 20) {
      p.vy = this.phys.jumpV * Math.sqrt(SPRING_MULT * SPRING_MULT * this.stats.springMult);
      this.springAnim.set(pl, 1);
      this.sfx('spring');
      this.buzz(15);
      return;
    }
    this.sfx('jump', Math.min(1, meters));
  }

  private tickShield(dt: number): void {
    if (this.stats.shield && !this.shieldReady) {
      this.shieldT -= dt;
      if (this.shieldT <= 0) { this.shieldReady = true; this.sfx('shield'); }
    }
    this.interceptT = Math.max(0, this.interceptT - dt);
  }

  private stompEnemy(e: Enemy): void {
    const p = this.player;
    p.vy = this.phys.jumpV * Math.sqrt(STOMP_HEIGHT_MULT);
    this.squash = 1;
    this.stomps++;
    this.sfx('stomp');
    this.buzz(20);
    this.damageEnemy(e, this.stats.stompDamage * STOMP_CLIMB_MULT, false);
    if (this.stats.stompShock > 0) {
      this.fx.ring(p.x, p.y, 130, '#FFFFFF');
      for (const o of this.enemies) if (o !== e && o.alive && Math.hypot(wrapDelta(p.x, o.x), o.y - p.y) < 130 + o.r) this.damageEnemy(o, this.stats.stompShock * STOMP_CLIMB_MULT, false);
    }
  }

  private damageEnemy(e: Enemy, dmg: number, crit: boolean): void {
    if (!e.alive || e.hp === Infinity) return;
    e.hp -= dmg;
    e.flash = 0.08;
    if (crit) this.fx.text(e.x, e.y + 30, 'Krit!', COLOR_DANGER, 18);
    if (e.hp <= 0) {
      e.alive = false;
      this.sfx('kill');
      this.fx.burst(e.x, e.y, 14, COLOR_DANGER, 260);
      this.addCoins(ENEMY_COINS, e.x, e.y);
      if (this.rng() < ENEMY_HEART_CHANCE && this.hearts < this.stats.maxHearts) {
        this.hearts++;
        this.fx.text(e.x, e.y + 40, '+1 Herz', '#FF4D6D');
      }
    } else this.sfx('hit');
  }

  private addCoins(n: number, x: number, y: number): void {
    const v = n * this.stats.coinMult;
    this.coins += v;
    this.fx.burst(x, y, Math.min(8, 2 + n), COLOR_COIN, 180, 4);
    if (n > 1) this.fx.text(x, y + 30, `+${Math.round(v)}`, '#B07D00', 18);
  }

  private updateCoins(dt: number): void {
    const p = this.player;
    const pcx = p.x, pcy = p.y + PLAYER_H * body.scale / 2;
    for (const c of this.level.coins) {
      if (c.taken) continue;
      const dx = wrapDelta(pcx, c.x), dy = c.y - pcy;
      const d = Math.hypot(dx, dy);
      if (this.stats.magnet > 0 && d < this.stats.magnet) {
        const k = Math.min(1, (700 * dt) / Math.max(1, d));
        c.x = wrapIn(c.x - dx * k, CLIMB_ARENA);
        c.y -= dy * k;
      }
      if (Math.abs(dx) < PLAYER_HIT_HALF_W * body.scale + COIN_R && Math.abs(dy) < PLAYER_H * body.scale / 2 + COIN_R) {
        c.taken = true;
        this.coins += this.stats.coinMult;
        this.lastCoinY = p.y;
        this.sfx('coin');
        this.fx.burst(c.x, c.y, 4, COLOR_COIN, 120, 3);
      }
    }
  }

  /** Truhe wird bei Berührung eingesammelt (auch von unten oder seitlich); die Perk-Wahl öffnet bei der nächsten Landung. */
  private touchChests(): void {
    const p = this.player;
    const hw = PLAYER_HIT_HALF_W * body.scale, ph = PLAYER_H * body.scale;
    for (const pl of this.level.platforms) {
      if (!pl.chest) continue;
      const cx = pl.x + pl.w / 2;
      if (chestTouch(p.x, p.y, hw, ph, cx, pl.y)) this.takeChest(pl);
    }
  }

  private takeChest(pl: Platform): void {
    pl.chest = false;
    this.chestPending = true;
    const cx = pl.x + pl.w / 2;
    this.sfx('chest');
    this.buzz(30);
    this.fx.burst(cx, pl.y + 20, 20, COLOR_COIN, 260);
    this.fx.text(cx, pl.y + 60, 'Truhe!', '#B07D00', 20);
  }

  private climbTargets(): Target[] {
    const out: Target[] = [];
    for (const e of this.enemies) {
      if (!e.alive || e.hp === Infinity) continue;
      if (e.y < this.camY + 10 || e.y > this.camY + this.H - HUD_H) continue;
      out.push({ x: e.x, y: e.y, r: e.r, boss: false, id: this.enemyIds.get(e) ?? 0 });
    }
    return out;
  }

  private enemyById(id: number): Enemy | undefined {
    return this.enemies.find(e => this.enemyIds.get(e) === id);
  }

  // ───────────────────────── Waffen ─────────────────────────

  private fireWeapons(dt: number, targets: Target[]): void {
    const p = this.player;
    const st = this.stats;
    const ox = p.x, oy = p.y + PLAYER_H * body.scale * 0.55;
    if (this.char.weapon === 'drones') {
      this.drones.forEach((d, i) => {
        d.a += dt * 2.6;
        const ang = d.a + (i * Math.PI * 2) / this.drones.length;
        d.x = this.wx(ox + Math.cos(ang) * 46);
        d.y = oy + 20 + Math.sin(ang) * 22;
        d.cd -= dt;
        if (d.cd > 0) return;
        const t = pickTarget(d.x, d.y, st.range, targets, this.arena.width);
        if (!t) return;
        d.cd = 1 / (st.rate);
        this.spawnShot(d.x, d.y, t, 760, st.damage, st.range, true, true);
      });
      return;
    }
    this.fireCd -= dt;
    if (this.fireCd > 0) return;
    const t = pickTarget(ox, oy, st.range, targets, this.arena.width);
    if (!t) return;
    this.fireCd = 1 / st.rate;
    this.shotCount++;
    const doubled = st.doubleEvery > 0 && this.shotCount % st.doubleEvery === 0;
    switch (this.char.weapon) {
      case 'shot':
        this.spawnShot(ox, oy, t, 1000, st.damage, st.range, st.homing, false);
        if (doubled) this.spawnShot(ox, oy, t, 1000, st.damage, st.range, st.homing, false, 0.12);
        this.sfx('shoot');
        break;
      case 'spread': {
        const n = st.pellets;
        for (let i = 0; i < n; i++) {
          const off = (i - (n - 1) / 2) * (0.42 / Math.max(1, n - 1)) * 2;
          this.spawnShot(ox, oy, t, 900, st.damage, st.range, false, true, off);
          if (doubled) this.spawnShot(ox, oy, t, 900, st.damage, st.range, false, true, off + 0.06);
        }
        this.sfx('shoot');
        break;
      }
      case 'ring': {
        this.fx.ring(ox, oy, st.range, '#FFFFFF');
        this.sfx('ring');
        for (const tt of targets) {
          if (Math.hypot(this.wd(ox, tt.x), tt.y - oy) - tt.r <= st.range) this.applyHit(tt, st.damage);
        }
        break;
      }
      case 'beam': {
        const dx = this.wd(ox, t.x), dy = t.y - oy;
        const len = Math.hypot(dx, dy) || 1;
        const reach = 1600;
        this.fx.beam(ox, oy, ox + (dx / len) * reach, oy + (dy / len) * reach, 10 * st.beamWidth);
        this.sfx('beam');
        for (const tt of targets) {
          const rel = distToRay(ox + this.wd(ox, tt.x), tt.y, ox, oy, dx, dy);
          if (rel <= tt.r + 10 * st.beamWidth) this.applyHit(tt, st.damage);
        }
        if (doubled) for (const tt of targets) if (tt.id === t.id) this.applyHit(tt, st.damage);
        break;
      }
      default: break;
    }
  }

  private spawnShot(x: number, y: number, t: Target, speed: number, dmg: number, range: number, homing: boolean, small: boolean, angOff = 0): void {
    const a = Math.atan2(t.y - y, this.wd(x, t.x)) + angOff;
    const r = range > 0 ? range * 1.25 : 1600;
    this.shots.push({
      x, y, vx: Math.cos(a) * speed, vy: Math.sin(a) * speed, life: r / speed, dmg, crit: false,
      pierce: this.stats.pierce, hit: new Set(), homing: homing ? t.id : null, small,
    });
  }

  private currentTargets(): Target[] {
    return this.state === 'boss' ? this.bossTargets() : this.climbTargets();
  }

  private updateShots(dt: number): void {
    const targets = this.currentTargets();
    for (const s of this.shots) {
      if (s.homing !== null) {
        const t = targets.find(q => q.id === s.homing);
        if (t) {
          const sp = Math.hypot(s.vx, s.vy);
          const want = Math.atan2(t.y - s.y, this.wd(s.x, t.x));
          const cur = Math.atan2(s.vy, s.vx);
          let d = want - cur;
          while (d > Math.PI) d -= Math.PI * 2;
          while (d < -Math.PI) d += Math.PI * 2;
          const na = cur + Math.max(-8 * dt, Math.min(8 * dt, d));
          s.vx = Math.cos(na) * sp; s.vy = Math.sin(na) * sp;
        }
      }
      s.x = this.wx(s.x + s.vx * dt);
      s.y += s.vy * dt;
      s.life -= dt;
      for (const t of targets) {
        if (s.life <= 0 || s.hit.has(t.id)) continue;
        if (Math.hypot(this.wd(s.x, t.x), t.y - s.y) < t.r + (s.small ? 5 : 7)) {
          s.hit.add(t.id);
          this.applyHit(t, s.dmg);
          s.pierce--;
          if (s.pierce < 0) s.life = 0;
        }
      }
    }
    this.shots = this.shots.filter(s => s.life > 0);
  }

  private focusActive(): boolean {
    return this.state === 'boss' && !!this.player.grounded && this.standT >= this.stats.focusTime;
  }

  private applyHit(t: Target, base: number): void {
    const tired = !!this.boss && t.boss && this.boss.vulnerable;
    const r = hitDamage(base, {
      focus: t.boss && this.focusActive() ? this.stats.focusBonus : 0,
      tired, tiredMult: BOSS_TIRED_MULT, critChance: this.stats.critChance, rng: this.rng,
    });
    if (t.boss && this.boss) {
      this.boss.damage(r.dmg);
      this.sfx('hit');
      if (r.crit) this.fx.text(t.x, t.y + t.r + 10, 'Krit!', COLOR_DANGER, 18);
      this.fx.burst(t.x + (Math.random() - 0.5) * t.r, t.y - t.r * 0.5, 2, '#FFFFFF', 140, 3);
    } else {
      const e = this.enemyById(t.id);
      if (e) this.damageEnemy(e, r.dmg, r.crit);
    }
  }

  // ───────────────────────── Gefahren und Treffer ─────────────────────────

  private updateHazards(dt: number, bottomY: number, topY: number, boss: boolean): void {
    const p = this.player;
    const bounds = {
      floorY: boss ? this.floorY : bottomY, topY, bottomY, playerX: p.x, arena: this.arena,
      blockers: boss ? blockers(this.bossPlats) : undefined,
    };
    for (const h of this.hazards) {
      updateHazard(h, dt, bounds);
      if (h.dead) continue;
      // Schwarm: eine Drohne fängt alle 8 s ein Geschoss ab
      if (this.char.weapon === 'drones' && h.kind === 'bullet' && this.interceptT <= 0 && h.t >= h.warn &&
        Math.hypot(this.wd(p.x, h.x), h.y - (p.y + 22)) < 70) {
        h.dead = true;
        this.interceptT = 8;
        this.fx.burst(h.x, h.y, 10, '#FFFFFF', 200);
        this.sfx('shield');
        continue;
      }
      if (hitsPlayer(h, p.x, p.y, this.arena)) {
        const name = this.boss ? `${this.boss.def.name}` : 'Schütze';
        const what = h.label ? h.label.split(':')[0] : h.kind === 'wave' ? 'Bodenwelle' : h.kind === 'laser' ? 'Laser' : h.kind === 'zone' ? 'Bodenzacken' : h.kind === 'blade' ? 'Schwinger' : this.boss ? 'Geschoss' : 'Kugel';
        this.lastDeathLabel = what;
        if (this.hurt(`${name}: ${what}`) && h.kind === 'bullet') h.dead = true;
      }
    }
    this.hazards = this.hazards.filter(h => !h.dead);
  }

  /** Treffer: kostet ein Herz (Schild blockt), danach Unverwundbarkeit. */
  private hurt(cause: string): boolean {
    if (this.invuln > 0 || this.godMode) return false;
    const boss = this.state === 'boss';
    if (this.shieldReady) {
      this.shieldReady = false;
      this.shieldT = 20;
      this.invuln = 0.6;
      this.sfx('shield');
      this.fx.ring(this.player.x, this.player.y + 22, 60, '#7FC8F8');
      return true;
    }
    this.hearts--;
    this.invuln = (boss ? INVULN_BOSS : INVULN_CLIMB) + this.stats.invuln;
    if (boss) { this.hitstop = HITSTOP; this.bossHitsTaken++; }
    this.sfx('hurt');
    this.buzz([40, 30, 40]);
    if (this.app.save.settings.shake) this.fx.addShake(12);
    if (boss && !this.lastDeathLabel) this.lastDeathLabel = 'Körper';
    this.fx.burst(this.player.x, this.player.y + 22, 12, COLOR_DANGER, 240);
    if (this.hearts <= 0) {
      if (this.stats.secondLife && !this.secondLifeUsed) {
        this.secondLifeUsed = true;
        this.hearts = 1;
        this.invuln = 2;
        this.fx.text(this.player.x, this.player.y + 70, 'Zweites Leben!', COLOR_INK, 24);
        this.sfx('perk');
      } else this.die(cause);
    }
    return true;
  }

  // ───────────────────────── Boss ─────────────────────────

  private bossTop(): number { return topWorldY(this.floorY, this.H, this.bossZoom); }

  private startBoss(floor: Platform): void {
    this.state = 'bossPan';
    this.stateT = 0;
    this.floorY = floor.y;
    this.panFrom = this.camY;
    this.enemies = [];
    this.hazards = [];
    this.shots = [];
    this.bossHitsTaken = 0;
    this.player.grounded = false;
    this.player.on = null;
    const s = this.level.section;
    if (s < SECTION_COUNT) { this.bossIdx = s; this.bossStage = 0; }
    else {
      const cycle = Math.floor((s - SECTION_COUNT) / SECTION_COUNT);
      const order = [0, 1, 2, 3, 4];
      const r = mulberry32(this.seed + cycle * 7919);
      for (let i = order.length - 1; i > 0; i--) { const j = Math.floor(r() * (i + 1)); [order[i], order[j]] = [order[j], order[i]]; }
      this.bossIdx = order[(s - SECTION_COUNT) % SECTION_COUNT];
      this.bossStage = s - SECTION_COUNT + 1;
    }
    // Zoom-Übergang: Arena-Breite gilt ab Beginn (die Figur steht ohnehin in 0..540)
    const z = BOSSES[this.bossIdx].zoom ?? this.bossZoom;
    this.bossZoom = z;
    this.arena = arenaFor(z);
    this.startZoom(z, ZOOM_IN_TIME);
    this.bossPlats = [];
    this.bossTime = 0;
    this.lastDeathLabel = '';
    this.bumpBossStat(s => { s.tries++; });
    this.sfx('boom');
  }

  private bumpBossStat(fn: (s: { tries: number; wins: number; time: number; deaths: Record<string, number> }) => void): void {
    if (this.godUsed) return;
    const st = this.app.save.bossStats;
    const k = String(this.bossIdx);
    const e = st[k] ?? (st[k] = { tries: 0, wins: 0, time: 0, deaths: {} });
    fn(e);
    this.app.persist();
  }

  private arenaApi(): ArenaApi {
    const self = this;
    return {
      floorY: this.floorY,
      get topY() { return self.bossTop(); },
      get arena() { return self.arena; },
      rng: this.rng,
      playerX: () => this.player.x,
      playerY: () => this.player.y,
      spawn: h => this.hazards.push(h),
      platforms: () => this.bossPlats,
      rebuildPlatforms: hold => rebuildAll(this.bossPlats, hold),
      event: e => {
        if (e === 'warn') this.sfx('warn');
        else if (e === 'stomp') { this.sfx('boom'); if (this.app.save.settings.shake) this.fx.addShake(10); this.buzz(30); }
        else if (e === 'phase') { this.sfx('phase'); this.showBanner('Phase ' + (this.boss?.phase ?? 2), this.boss?.phaseText ?? 'Der Boss wird schneller'); }
        else if (e === 'shoot') this.sfx('shoot');
        else if (e === 'dive' || e === 'smash') this.sfx('boom');
      },
    };
  }

  private updateBossPan(dt: number): void {
    const k = Math.min(1, this.stateT / BOSS_CAMERA_PAN);
    const e = k * k * (3 - 2 * k);
    this.prevCamY = this.camY;
    this.camY = this.panFrom + (this.floorY - BOSS_FLOOR_OFFSET - this.panFrom) * e;
    this.movePlayerBoss(dt);
    if (this.stateT >= ZOOM_IN_TIME) {
      this.state = 'boss';
      this.stateT = 0;
      const def = BOSSES[this.bossIdx];
      this.boss = new BossRunner(def, this.arenaApi(), this.bossStage);
      this.boss.onStep = st => this.maybeHint(st);
      this.bossPlats = def.arena ? makeArenaPlats(def.arena, this.arena, this.floorY) : [];
      this.showBanner(this.bossStage ? `${def.name} +${this.bossStage}` : def.name, def.teaches);
      if (this.bossPlats.length) this.showHint('plat', 'Loslassen über einer Plattform = draufstehen');
    }
  }

  private showHint(id: string, text: string): void {
    const seen = this.app.save.hints.seen;
    if (seen.includes(id)) return;
    seen.push(id);
    this.app.persist();
    this.hint = { text, t: 0 };
  }

  private maybeHint(st: Step): void {
    const h = this.boss?.def.firstHint;
    if (h && h.step === st.a) this.showHint(h.id, h.text);
  }

  private movePlayerBoss(dt: number): void {
    const p = this.player;
    this.prevX = p.x; this.prevY = p.y; this.prevPy = p.y;
    const held = this.app.input.held();
    this.steer = this.app.input.steer();
    updateArenaPlats(this.bossPlats, dt, this.time, this.arena, p);
    if (Math.abs(p.x - this.prevX) > 0) this.prevX = p.x; // Mitfahren auf beweglichen Plattformen ohne Ruckeln
    const ev = stepBoss(p, this.steer, held, this.floorY, dt, this.bossPhys, { arena: this.arena, platforms: this.bossPlats, onLeave: leavePlat });
    if (ev === 'jump') { this.sfx('jump', 0.3); this.squash = 0.6; this.standT = 0; }
    if (ev === 'land') this.squash = 1;
    if (p.grounded && !held) this.standT += dt; else this.standT = 0;
    this.squash = Math.max(0, this.squash - dt * 6);
    this.invuln = Math.max(0, this.invuln - dt);
    this.tickShield(dt);
  }

  private bossTargets(): Target[] {
    if (!this.boss || this.boss.mode === 'intro' || this.boss.mode === 'dead') return [];
    return this.boss.bodies.map((b, i) => ({ x: b.x, y: b.y, r: b.r, boss: true, id: -1 - i }));
  }

  private updateBoss(dt: number): void {
    const boss = this.boss!;
    const p = this.player;
    this.prevCamY = this.camY;
    this.bossTime += dt;
    this.movePlayerBoss(dt);
    boss.update(dt);
    // Aufsprung auf den Boss (vor allem im Ermüdungsfenster)
    for (const b of boss.bodies) {
      const top = b.y + b.r * 0.6;
      if (p.vy < 0 && this.prevPy >= top && p.y <= top + 4 && Math.abs(this.wd(p.x, b.x)) < b.r + 8 && boss.mode !== 'intro') {
        p.vy = this.bossPhys.jumpV * 1.05;
        p.y = top;
        this.sfx('stomp');
        this.buzz(25);
        this.applyHit({ x: b.x, y: b.y, r: b.r, boss: true, id: -1 }, this.stats.stompDamage);
        if (this.stats.stompShock) this.applyHit({ x: b.x, y: b.y, r: b.r, boss: true, id: -1 }, this.stats.stompShock);
        this.fx.burst(p.x, p.y, 10, '#FFFFFF', 200);
      } else if (b.hurts && Math.hypot(this.wd(p.x, b.x), b.y - (p.y + 22)) < b.r + 16) {
        this.lastDeathLabel = 'Körper';
        this.hurt(`${boss.def.name}: Körper`);
      }
    }
    this.updateHazards(dt, this.floorY + 40, this.bossTop(), true); // Kugeln erlöschen am Boden
    this.fireWeapons(dt, this.bossTargets());
    this.updateShots(dt);
    if (this.state !== 'boss') return;
    if (boss.mode === 'dead') {
      this.state = 'bossWin';
      this.stateT = 0;
      this.hazards = [];
      crumbleAll(this.bossPlats);
      this.sfx('bossdie');
      this.buzz([60, 40, 60]);
      for (const b of boss.bodies) this.fx.burst(b.x, b.y, 40, COLOR_INK, 380, 7);
      if (this.app.save.settings.shake) this.fx.addShake(14);
      const t = this.bossTime;
      this.bumpBossStat(s => { s.wins++; s.time += t; });
    }
  }

  private updateBossWin(dt: number): void {
    this.movePlayerBoss(dt);
    if (this.stateT < 1.3) return;
    const save = this.app.save;
    const boss = this.boss!;
    // Unter der Abdeckung: Figur in 40..500 klemmen und auf den Boden setzen (vor dem Arenawechsel)
    const p = this.player;
    p.x = clampIn(p.x, this.arena, 0);
    p.x = Math.max(40, Math.min(500, p.x));
    p.y = this.floorY; p.vx = 0; p.vy = 0; p.grounded = true; p.on = null;
    this.prevX = p.x; this.prevY = p.y; this.prevPy = p.y;
    // Belohnung: Münzen, Zinsen, +1 Herz
    const base = this.bossStage ? 200 + 40 * this.bossStage : BOSS_COINS[this.bossIdx];
    this.addCoins(base, FIELD_W / 2, this.floorY + 300);
    if (this.stats.interest > 0) {
      const extra = this.coins * this.stats.interest;
      this.coins += extra;
      this.fx.text(FIELD_W / 2, this.floorY + 360, `Zinsen +${Math.round(extra)}`, '#B07D00', 20);
    }
    this.hearts = Math.min(this.stats.maxHearts, this.hearts + 1);
    // Fortschritt und Herausforderungen
    if (!this.cheated) {
      save.maxBoss = Math.max(save.maxBoss, Math.min(5, this.bossIdx + 1));
      if (this.bossHitsTaken === 0 && !this.bossStage) {
        if (this.bossIdx === 0) this.completeChallenge('boss1clean');
        if (this.bossIdx === 1) this.completeChallenge('boss2clean');
      }
    }
    this.bank();
    const wasSummit = this.level.section === SECTION_COUNT - 1 && !this.summitShown;
    this.boss = null;
    this.bossPlats = [];
    this.openPerks('boss', `${boss.def.name} besiegt!`, () => {
      if (wasSummit) this.showSummit(); else this.nextSection();
    });
  }

  private nextSection(): void {
    const floor = this.level.platforms.find(p => p.kind === 'boss' && p.y === this.floorY);
    if (!floor) { this.state = 'climb'; return; }
    floor.kind = 'normal';
    this.prevSection = this.section;
    this.sectionFade = 1;
    this.level.beginSection(this.level.section + 1, floor);
    this.section = sectionDef(this.level.section);
    const p = this.player;
    p.grounded = false;
    p.on = null;
    p.vy = this.phys.jumpV;
    this.arena = CLIMB_ARENA; // Arena wieder 540 breit, Zoom geht in 0,8 s zurück auf 1
    this.startZoom(1, ZOOM_OUT_TIME);
    this.state = 'climb';
    this.stateT = 0;
    const n = this.level.section + 1;
    if (!this.cheated && this.countsForRecord) {
      this.app.save.maxSection = Math.max(this.app.save.maxSection, Math.min(SECTION_COUNT, n));
    }
    if (n >= 3 && !this.cheated) this.completeChallenge('section3');
    this.showBanner(this.level.section < SECTION_COUNT ? `Abschnitt ${n}: ${this.section.name}` : this.section.name,
      this.section.newKind && this.section.newKind !== 'normal' ? newKindText(this.section.newKind) : '');
    this.app.persist();
  }

  private showSummit(): void {
    this.summitShown = true;
    this.state = 'summit';
    this.stateT = 0;
    const save = this.app.save;
    if (!save.summit && !this.cheated) {
      save.summit = true;
      this.coins += SUMMIT_COINS;
      this.completeChallenge('summit');
    }
    this.bank();
    this.sfx('perk');
  }

  // ───────────────────────── Perks ─────────────────────────

  private openPerks(source: 'chest' | 'boss', title: string, after: () => void): void {
    const count = this.app.save.upgrades.vierteKarte ? 4 : 3;
    this.choices = drawPerks(this.perkRng, source, this.char, this.perks, count);
    this.choiceSource = source;
    this.perkTitle = title;
    this.afterPerk = after;
    if (!this.choices.length) {
      this.coins += 20;
      this.fx.text(this.player.x, this.player.y + 60, 'Alle Perks voll: +20 Münzen', '#B07D00', 20);
      after();
      return;
    }
    this.state = 'perk';
    this.stateT = 0;
    this.app.input.releaseAll();
  }

  private pickPerk(p: PerkDef): void {
    this.perks[p.id] = (this.perks[p.id] ?? 0) + 1;
    const oldMax = this.stats.maxHearts;
    this.recompute();
    if (p.id === 'zaehigkeit') this.hearts = Math.min(this.stats.maxHearts, this.hearts + (this.stats.maxHearts - oldMax));
    if (p.id === 'schild') { this.shieldReady = true; }
    this.sfx('perk');
    const after = this.afterPerk;
    this.afterPerk = null;
    after?.();
  }

  private reroll(): void {
    if (this.rerolls <= 0) return;
    this.rerolls--;
    const count = this.app.save.upgrades.vierteKarte ? 4 : 3;
    this.choices = drawPerks(this.perkRng, this.choiceSource, this.char, this.perks, count);
  }

  // ───────────────────────── Tod und Fortschritt ─────────────────────────

  private bank(): void {
    const total = Math.floor(this.coins);
    const add = total - this.banked;
    if (add > 0) { this.app.save.coins += add; this.banked = total; }
    this.app.persist();
  }

  private completeChallenge(id: string): void {
    const save = this.app.save;
    if (save.challenges.includes(id)) return;
    const c = CHALLENGES.find(q => q.id === id);
    if (!c) return;
    save.challenges.push(id);
    if (!save.colors.includes(c.color)) save.colors.push(c.color);
    this.challengesDone.push(c.text);
    this.showBanner('Herausforderung geschafft!', `${c.text} – Farbe ${c.colorName} frei`);
    this.sfx('perk');
    this.app.persist();
  }

  private checkChallenges(): void {
    if (this.cheated) return;
    if (this.maxY - this.lastCoinY >= 10000) this.completeChallenge('nocoin1000');
    if (this.stomps >= 10) this.completeChallenge('stomp10');
  }

  private die(cause: string): void {
    if (this.state === 'dead') return;
    if (this.boss && cause !== 'Aufgegeben' && !this.cheatedGod()) {
      const label = this.lastDeathLabel || 'Körper';
      this.bumpBossStat(st => { st.deaths[label] = (st.deaths[label] ?? 0) + 1; });
    }
    this.state = 'dead';
    this.stateT = 0;
    this.deathCause = cause;
    this.sfx('death');
    this.buzz(120);
    this.fx.burst(this.player.x, Math.max(this.player.y, this.camY) + 22, 20, COLOR_INK, 300);
    const save = this.app.save;
    const m = this.meters();
    const prevBest = save.best;
    let newBest = false, dailyBest = false;
    if (this.countsForRecord && !this.cheated) {
      if (m > save.best) { save.best = m; newBest = true; }
      if (this.opts.daily) {
        const today = todayString();
        if (save.daily.date !== today) save.daily = { date: today, best: 0 };
        if (m > save.daily.best) { save.daily.best = m; dailyBest = true; }
      }
    }
    this.bank();
    this.app.roundEnd();
    const earned = Math.floor(this.coins);
    this.deathInfo = {
      meters: m, newBest, dailyBest,
      near: !newBest && prevBest > 0 && m >= prevBest * 0.9 ? prevBest - m : -1,
      goal: nextGoal(save), earned,
    };
  }

  // ───────────────────────── Debug ─────────────────────────

  private debugBoss(): void {
    if (this.state !== 'climb') return;
    this.cheated = true;
    this.level.ensure(Infinity);
    const floor = this.level.platforms.find(p => p.kind === 'boss');
    if (!floor) return;
    this.enemies = []; this.level.spawns = [];
    this.player.y = floor.y + 40;
    this.player.vy = -10;
    this.camY = floor.y - this.H * 0.45;
    this.prevCamY = this.camY;
    this.maxY = Math.max(this.maxY, floor.y);
  }

  private debugSection(n: number): void {
    this.cheated = true;
    this.state = 'climb';
    this.boss = null;
    this.section = sectionDef(n);
    this.startLevel(n);
  }

  // ───────────────────────── Zeichnen ─────────────────────────

  render(ctx: CanvasRenderingContext2D, alpha: number, frameDt: number): void {
    if (frameDt > 0) this.fps += (1 / frameDt - this.fps) * 0.05;
    const H = this.H;
    const moving = this.state === 'climb' || this.state === 'boss' || this.state === 'bossPan' || this.state === 'bossWin';
    const a = moving && this.hitstop <= 0 ? alpha : 1;
    const camY = this.prevCamY + (this.camY - this.prevCamY) * a;
    const p = this.player;
    const zoom = this.prevZoom + (this.zoom - this.prevZoom) * a;
    const vr = visibleRange(H, zoom);
    setWorldView(vr, zoom);
    const aw = this.arena.width;
    let px = p.x;
    if (Math.abs(p.x - this.prevX) < aw / 2) px = this.prevX + (p.x - this.prevX) * a;
    const py = this.prevY + (p.y - this.prevY) * a;
    const sy = (y: number) => H - (y - camY);
    WV.floor = this.arena !== CLIMB_ARENA && this.floorY > 0 ? sy(this.floorY) : vr.bottom;
    this.buttons = [];

    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.fillStyle = COLOR_INK;
    ctx.fillRect(0, 0, ctx.canvas.width, ctx.canvas.height);
    this.app.view.apply(ctx);
    ctx.save();
    ctx.beginPath();
    ctx.rect(0, 0, FIELD_W, H);
    ctx.clip();
    ctx.save();
    if (this.fx.shake > 0) ctx.translate((Math.random() - 0.5) * this.fx.shake, (Math.random() - 0.5) * this.fx.shake);

    // Hintergrund mit weichem Wechsel der Palette
    drawBackground(ctx, H, camY, this.section.bg, this.section.shape);
    if (this.sectionFade > 0 && this.prevSection) {
      ctx.globalAlpha = this.sectionFade;
      drawBackground(ctx, H, camY, this.prevSection.bg, this.prevSection.shape);
      ctx.globalAlpha = 1;
    }
    const accent = this.section.accent;

    // Welt-Ebene: im Bosskampf gezoomt um die Bossboden-Mitte (Hintergrund, HUD und Menüs bleiben in Feldkoordinaten)
    ctx.save();
    if (zoom !== 1) {
      const pyy = pivotY(H);
      ctx.translate(PIVOT_X, pyy); ctx.scale(zoom, zoom); ctx.translate(-PIVOT_X, -pyy);
    }
    const inBossView = this.arena !== CLIMB_ARENA || zoom < 0.999;
    if (inBossView && this.floorY > 0) {
      // Bossboden als massiver Sockel über die ganze Arenabreite, deckt Kletterreste darunter ab
      const fy = sy(this.floorY);
      ctx.fillStyle = COLOR_INK;
      ctx.fillRect(vr.left - 20, fy, vr.right - vr.left + 40, vr.bottom - fy + 40);
      ctx.fillStyle = accent;
      ctx.fillRect(vr.left - 20, fy + 5, vr.right - vr.left + 40, 4);
    }

    // Höhenmarken alle 500 m und Rekordlinie
    const first = Math.floor((camY - (vr.bottom - H)) / MARKER_EVERY);
    for (let m = first; m <= first + Math.ceil((vr.bottom - vr.top) / MARKER_EVERY) + 2; m++) {
      if (m <= 0) continue;
      const y = sy(m * MARKER_EVERY);
      ctx.strokeStyle = shade(accent, -0.1);
      ctx.globalAlpha = 0.5;
      ctx.lineWidth = 2;
      ctx.setLineDash([12, 10]);
      ctx.beginPath(); ctx.moveTo(vr.left, y); ctx.lineTo(vr.right, y); ctx.stroke();
      ctx.setLineDash([]);
      ctx.globalAlpha = 0.8;
      text(ctx, `${(m * MARKER_EVERY) / UNITS_PER_METER} m`, FIELD_W - 12, y - 14, 16, shade(accent, -0.3), 'right', 700);
      ctx.globalAlpha = 1;
    }
    const best = this.app.save.best;
    if (best > 0 && this.countsForRecord) {
      const y = sy(best * UNITS_PER_METER);
      if (y > vr.top && y < vr.bottom) {
        ctx.fillStyle = COLOR_INK;
        ctx.globalAlpha = 0.55;
        ctx.fillRect(vr.left, y, vr.right - vr.left, 2);
        text(ctx, 'Rekord', 12, y - 12, 15, COLOR_INK, 'left', 700);
        ctx.globalAlpha = 1;
      }
    }

    // Plattformen, Truhe, Münzen
    for (const pl of this.level.platforms) {
      const y = sy(pl.y);
      if (y < vr.top - 60 || y > vr.bottom + 60) continue;
      drawPlatform(ctx, pl, y, this.time, accent);
      if (pl.spring !== null && this.springAnim.has(pl)) drawSpring(ctx, pl.x + pl.spring, y, this.springAnim.get(pl)!);
      if (pl.chest) drawChest(ctx, pl.x + pl.w / 2, y, this.time);
    }
    for (const pl of this.bossPlats) drawArenaPlat(ctx, pl, sy(pl.y), this.time, accent);
    for (const c of this.level.coins) {
      if (c.taken) continue;
      const y = sy(c.y);
      if (y > vr.top - 20 && y < vr.bottom + 20) drawCoin(ctx, c.x, y, this.time);
    }

    // Gegner
    for (const e of this.enemies) {
      const y = sy(e.y);
      if (y < vr.top - 60 || y > vr.bottom + 60) continue;
      for (const o of [-FIELD_W, 0, FIELD_W]) if (e.x + o > -40 && e.x + o < FIELD_W + 40) drawEnemy(ctx, e, e.x + o, y);
    }

    // Boss
    if (this.arena !== CLIMB_ARENA) {
      const edgeAlpha = this.state === 'bossPan' ? 1 : this.boss && this.boss.mode === 'intro' ? 1 : 0;
      drawArenaEdges(ctx, sy(this.floorY), this.time, edgeAlpha);
    }
    if (this.boss) {
      const boss = this.boss;
      drawMarks(ctx, boss.shadows, sy(this.floorY), this.time);
      for (const l of boss.diveLines) {
        ctx.strokeStyle = COLOR_DANGER; ctx.lineWidth = 3 / zoom; ctx.setLineDash([10, 8]);
        ctx.globalAlpha = 0.5 + 0.4 * Math.sin(this.time * 20);
        ctx.beginPath(); ctx.moveTo(l.x0, sy(l.y0)); ctx.lineTo(l.x1, sy(l.y1)); ctx.stroke();
        ctx.setLineDash([]); ctx.globalAlpha = 1;
      }
      const topSy = sy(this.bossTop());
      for (const b of boss.bodies) {
        drawBossBody(ctx, boss.def.shape, b, b.x, sy(b.y), {
          tired: boss.tired, flash: boss.flashValue, hit: boss.hitFlash, t: this.time, lookX: px, lookY: sy(py + 20),
          pivotX: arenaMid(this.arena), pivotY: topSy, phase: boss.phase,
        });
        if (boss.vulnerable && !boss.tired) {
          ctx.strokeStyle = COLOR_COIN; ctx.lineWidth = 4 / zoom; ctx.globalAlpha = 0.6 + 0.3 * Math.sin(this.time * 12);
          ctx.beginPath(); ctx.arc(b.x, sy(b.y), b.r + 8, 0, Math.PI * 2); ctx.stroke(); ctx.globalAlpha = 1;
        }
      }
      if (boss.tired) text(ctx, 'Erschöpft!', boss.bodies[0].x, sy(boss.bodies[0].y + boss.bodies[0].r + 34), 20 / zoom, COLOR_INK);
    }

    // Gefahren
    for (const h of this.hazards) drawHazard(ctx, h, sy, H, this.time);

    // Eigene Schüsse und Effekte
    ctx.fillStyle = '#FFFFFF';
    ctx.strokeStyle = COLOR_INK;
    ctx.lineWidth = 2;
    for (const s of this.shots) {
      ctx.beginPath(); ctx.arc(s.x, sy(s.y), s.small ? 4.5 : 6, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
    }
    for (const b of this.fx.beams) {
      ctx.strokeStyle = '#FFFFFF';
      ctx.globalAlpha = Math.min(1, b.life * 8);
      ctx.lineWidth = b.w;
      ctx.lineCap = 'round';
      ctx.beginPath(); ctx.moveTo(b.x0, sy(b.y0)); ctx.lineTo(b.x1, sy(b.y1)); ctx.stroke();
      ctx.strokeStyle = COLOR_INK; ctx.lineWidth = 2; ctx.globalAlpha *= 0.4; ctx.stroke();
      ctx.globalAlpha = 1;
    }
    for (const r of this.fx.rings) {
      ctx.strokeStyle = r.color; ctx.lineWidth = 5; ctx.globalAlpha = Math.min(1, r.life * 5);
      ctx.beginPath(); ctx.arc(r.x, sy(r.y), r.r, 0, Math.PI * 2); ctx.stroke();
      ctx.strokeStyle = COLOR_INK; ctx.lineWidth = 1.5; ctx.stroke();
      ctx.globalAlpha = 1;
    }

    // Figur (am Rand doppelt für den Wrap), blinkt bei Unverwundbarkeit
    if (this.state !== 'dead' || this.stateT < 0.05) {
      const blinkOff = this.invuln > 0 && Math.floor(this.time * 14) % 2 === 0;
      if (!blinkOff) {
        const footY = sy(py);
        if (this.arena !== CLIMB_ARENA && !p.grounded) {
          // Bodenschatten unter der Figur, solange sie in der Luft ist
          let surf = this.floorY;
          for (const pl of this.bossPlats) if (pl.solid && pl.y <= py + 1 && pl.y > surf && overlapsX(px, 14, pl, aw)) surf = pl.y;
          const fall = Math.min(0.6, (py - surf) / 500);
          ctx.fillStyle = `rgba(43,45,66,${0.28 - fall * 0.2})`;
          ctx.beginPath(); ctx.ellipse(px, sy(surf) - 1, 20 * (1 - fall), 6, 0, 0, Math.PI * 2); ctx.fill();
        }
        for (const o of [-aw, 0, aw]) {
          const x = px + o;
          if (x + 40 < vr.left || x - 40 > vr.right) continue;
          drawCharacter(ctx, this.char.id, x, footY, {
            vx: p.vx, vy: p.grounded ? 0 : p.vy, squash: this.squash, color: playerColor(this.char, this.app.save.color, this.app.save.eggs.dark), dark: this.app.save.eggs.dark, scale: body.scale,
            focus: this.focusActive() ? 1 : 0, blink: Math.sin(this.time * 0.9) > 0.985,
          });
        }
        if (this.shieldReady) {
          ctx.strokeStyle = '#7FC8F8'; ctx.lineWidth = 3; ctx.globalAlpha = 0.7;
          ctx.beginPath(); ctx.arc(px, footY - 22 * body.scale, 34 * body.scale, 0, Math.PI * 2); ctx.stroke(); ctx.globalAlpha = 1;
        }
      }
      for (const d of this.drones) {
        ctx.fillStyle = companionColor(this.char, this.app.save.eggs.dark); ctx.strokeStyle = COLOR_INK; ctx.lineWidth = 2.5;
        ctx.beginPath(); ctx.arc(d.x, sy(d.y), 8, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
        ctx.fillStyle = COLOR_INK; ctx.beginPath(); ctx.arc(d.x, sy(d.y), 2.5, 0, Math.PI * 2); ctx.fill();
      }
    }

    // Partikel und Texte
    for (const q of this.fx.particles) {
      ctx.globalAlpha = Math.max(0, q.life / q.max);
      ctx.fillStyle = q.color;
      ctx.fillRect(q.x - q.size / 2, sy(q.y) - q.size / 2, q.size, q.size);
    }
    ctx.globalAlpha = 1;
    for (const t of this.fx.texts) {
      ctx.globalAlpha = Math.min(1, t.life * 2);
      text(ctx, t.text, t.x, sy(t.y), t.size / zoom, t.color);
    }
    ctx.globalAlpha = 1;
    if (this.arena === CLIMB_ARENA && zoom < 0.999) {
      // Beim Rückzoomen: Randstreifen außerhalb 0..540 leicht abgedunkelt
      ctx.fillStyle = 'rgba(43,45,66,0.35)';
      ctx.fillRect(vr.left - 20, vr.top - 20, -vr.left + 20, vr.bottom - vr.top + 40);
      ctx.fillRect(FIELD_W, vr.top - 20, vr.right - FIELD_W + 20, vr.bottom - vr.top + 40);
    }
    ctx.restore(); // Zoom

    // Lenk-Anzeige unten
    if ((this.state === 'climb' || this.state === 'boss') && this.app.input.isTouching()) {
      ctx.fillStyle = 'rgba(43,45,66,0.18)';
      if (this.steer < 0) ctx.fillRect(0, H - 8, FIELD_W * 0.44, 8);
      else if (this.steer > 0) ctx.fillRect(FIELD_W * 0.56, H - 8, FIELD_W * 0.44, 8);
      else ctx.fillRect(FIELD_W * 0.44, H - 8, FIELD_W * 0.12, 8);
    }
    ctx.restore(); // Wackeln

    this.drawHud(ctx);
    this.drawHints(ctx);
    if (this.banner) this.drawBanner(ctx);
    setTheme('menu'); // Menüs im Dark Mode neon-grün
    setLightText(this.state !== 'climb' && this.state !== 'boss');
    if (this.state === 'perk') this.drawPerkPick(ctx);
    if (this.state === 'paused') this.drawPause(ctx);
    if (this.state === 'dead') this.drawDeath(ctx);
    if (this.state === 'summit') this.drawSummit(ctx);
    if (this.debug) this.drawDebug(ctx);
    ctx.restore();
  }

  private drawHud(ctx: CanvasRenderingContext2D): void {
    ctx.fillStyle = shade(this.section.bg, 0.4);
    ctx.globalAlpha = 0.9;
    ctx.fillRect(0, 0, FIELD_W, HUD_H);
    ctx.globalAlpha = 1;
    // Herzen links
    const n = this.stats.maxHearts;
    const s = n > 5 ? 20 : 24;
    for (let i = 0; i < n; i++) drawHeart(ctx, 22 + i * (s + 6), HUD_H / 2 - s * 0.45, s, i < this.hearts);
    if (this.shieldReady) {
      ctx.strokeStyle = '#3A86FF'; ctx.lineWidth = 3;
      ctx.beginPath(); ctx.arc(22 + n * (s + 6) + 4, HUD_H / 2, 9, 0, Math.PI * 2); ctx.stroke();
    }
    // Höhe Mitte
    text(ctx, `${this.meters()} m`, FIELD_W / 2, HUD_H / 2 - (this.opts.daily ? 6 : 0), 32, COLOR_INK);
    if (this.opts.daily) text(ctx, 'Tageslauf', FIELD_W / 2, HUD_H - 10, 13, COLOR_INK, 'center', 600);
    // Münzen rechts
    drawCoin(ctx, FIELD_W - 128, HUD_H / 2, this.time, 10);
    text(ctx, `${Math.floor(this.coins)}`, FIELD_W - 112, HUD_H / 2 + 1, 22, COLOR_INK, 'left');
    // Pause-Knopf
    ctx.fillStyle = COLOR_INK;
    roundRect(ctx, FIELD_W - 56, 12, 44, 40, 10);
    ctx.fill();
    ctx.fillStyle = '#FFFFFF';
    ctx.fillRect(FIELD_W - 41, 23, 5, 18);
    ctx.fillRect(FIELD_W - 32, 23, 5, 18);

    // Boss-Lebensleiste
    if (this.boss && this.state !== 'perk') {
      const b = this.boss;
      const y = HUD_H + 8;
      ctx.fillStyle = 'rgba(43,45,66,0.85)';
      roundRect(ctx, 16, y, FIELD_W - 32, 26, 13); ctx.fill();
      const k = b.hp / b.maxHp;
      ctx.fillStyle = b.tired ? '#FFC233' : COLOR_DANGER;
      roundRect(ctx, 19, y + 3, (FIELD_W - 38) * k, 20, 10); ctx.fill();
      ctx.fillStyle = 'rgba(255,255,255,0.4)';
      ctx.fillRect(16 + (FIELD_W - 32) / 2, y + 3, 2, 20);
      text(ctx, b.def.name + (this.bossStage ? ` +${this.bossStage}` : ''), FIELD_W / 2, y + 14, 15, '#FFFFFF');
      if (this.focusActive()) text(ctx, `Fokus +${Math.round(this.stats.focusBonus * 100)} %`, FIELD_W / 2, y + 44, 17, COLOR_INK);
    }
  }

  private drawHints(ctx: CanvasRenderingContext2D): void {
    const H = this.H;
    if (this.state === 'climb' && !this.app.save.hints.steer) {
      ctx.globalAlpha = 0.8 + 0.2 * Math.sin(this.time * 4);
      pill(ctx, FIELD_W / 2, H * 0.78, 'Links/rechts drücken zum Lenken', 22);
      ctx.globalAlpha = 1;
    }
    if (this.hint && this.state === 'boss') {
      ctx.globalAlpha = Math.min(1, (4 - this.hint.t) * 2, this.hint.t * 4 + 0.2);
      pill(ctx, FIELD_W / 2, H * 0.5, this.hint.text, 20);
      ctx.globalAlpha = 1;
    }
    if ((this.state === 'boss' || this.state === 'bossPan') && !this.app.save.hints.boss) {
      pill(ctx, FIELD_W / 2, H * 0.62, 'Halten = springen · Loslassen = stehen', 21);
      if (this.boss && this.boss.mode !== 'intro' && this.stateT > 6) { this.app.save.hints.boss = true; this.app.persist(); }
    }
  }

  private drawBanner(ctx: CanvasRenderingContext2D): void {
    const b = this.banner!;
    const a = Math.min(1, b.t * 4, (2.6 - b.t) * 3);
    ctx.globalAlpha = Math.max(0, a);
    const y = HUD_H + 110;
    ctx.fillStyle = COLOR_INK;
    roundRect(ctx, 30, y - 40, FIELD_W - 60, b.sub ? 86 : 64, 18);
    ctx.fill();
    text(ctx, b.text, FIELD_W / 2, y - 8, 28, '#FFFFFF');
    if (b.sub) text(ctx, b.sub, FIELD_W / 2, y + 26, 17, shade(this.section.accent, 0.4), 'center', 600);
    ctx.globalAlpha = 1;
  }

  private overlay(ctx: CanvasRenderingContext2D, a = 0.78): void {
    ctx.fillStyle = `rgba(43,45,66,${a})`;
    ctx.fillRect(0, 0, FIELD_W, this.H);
  }

  private drawPerkPick(ctx: CanvasRenderingContext2D): void {
    const H = this.H;
    this.overlay(ctx, 0.82);
    const n = this.choices.length;
    const cardH = Math.min(150, (H - 330) / n - 14);
    const top = Math.max(HUD_H + 40, (H - (n * (cardH + 14) + 170)) / 2);
    text(ctx, this.perkTitle, FIELD_W / 2, top + 10, 30, '#FFFFFF');
    text(ctx, this.choiceSource === 'boss' ? 'Boss-Belohnung: wähle einen Perk' : 'Wähle einen Perk', FIELD_W / 2, top + 48, 19, shade(this.section.accent, 0.5), 'center', 600);
    this.choices.forEach((p, i) => {
      const y = top + 80 + i * (cardH + 14);
      const x = 30, w = FIELD_W - 60;
      const pop = Math.min(1, Math.max(0, this.stateT * 5 - i * 0.6));
      ctx.globalAlpha = pop;
      ctx.fillStyle = '#FFFFFF';
      roundRect(ctx, x, y, w, cardH, 18); ctx.fill();
      ctx.fillStyle = RARITY_COLOR[p.rarity];
      roundRect(ctx, x, y, 12, cardH, 6); ctx.fill();
      perkIcon(ctx, p, x + 56, y + cardH / 2);
      const owned = this.perks[p.id] ?? 0;
      text(ctx, p.name, x + 100, y + 30, 24, COLOR_INK, 'left');
      text(ctx, `${RARITY_NAME[p.rarity]}${p.max > 1 ? ` · Stufe ${owned + 1}/${p.max}` : ''}`, x + w - 16, y + 30, 14, RARITY_COLOR[p.rarity], 'right', 700);
      const lines = wrapLines(ctx, p.text, w - 120, 17);
      lines.slice(0, 2).forEach((l, k) => text(ctx, l, x + 100, y + 58 + k * 21, 17, '#4A4E69', 'left', 500));
      const val = perkPreview(p.id, this.char, this.perks, this.app.save.upgrades);
      if (val) text(ctx, val, x + 100, y + cardH - 20, 17, shade(RARITY_COLOR[p.rarity], -0.15), 'left', 700);
      ctx.globalAlpha = 1;
      this.buttons.push({ x, y, w, h: cardH, label: '', action: () => this.pickPerk(p) });
    });
    const by = top + 80 + n * (cardH + 14) + 10;
    const rb: Button = { x: FIELD_W / 2 - 130, y: by, w: 260, h: 56, label: `Neu würfeln (${this.rerolls})`, kind: 'ghost', disabled: this.rerolls <= 0, action: () => this.reroll() };
    drawButton(ctx, rb, this.section.accent);
    this.buttons.push(rb);
  }

  private drawPause(ctx: CanvasRenderingContext2D): void {
    const H = this.H;
    this.overlay(ctx);
    text(ctx, 'Pause', FIELD_W / 2, H * 0.22, 52, '#FFFFFF');
    const perkList = Object.entries(this.perks).filter(([, v]) => v > 0).map(([k, v]) => `${perkDef(k).name}${v > 1 ? ' ' + v : ''}`);
    if (perkList.length) {
      const lines = wrapLines(ctx, perkList.join(' · '), FIELD_W - 80, 17);
      lines.slice(0, 4).forEach((l, i) => text(ctx, l, FIELD_W / 2, H * 0.29 + i * 24, 17, '#FFFFFF', 'center', 500));
    }
    const bw = 300, x = (FIELD_W - bw) / 2;
    let y = H * 0.42;
    const add = (b: Omit<Button, 'x' | 'y' | 'w' | 'h'>, h = 64) => {
      const btn = { ...b, x, y, w: bw, h } as Button;
      drawButton(ctx, btn, this.section.accent);
      this.buttons.push(btn);
      y += h + 14;
    };
    add({ label: 'Weiter', kind: 'secondary', action: () => this.resume() }, 72);
    add({ label: 'Aufgeben', kind: 'ghost', action: () => { this.state = 'climb'; this.die('Aufgegeben'); } });
    add({ label: 'Einstellungen', kind: 'ghost', action: () => this.app.toSettings(() => this.app.setScreen(this)) });
    if (this.app.save.settings.test) {
      text(ctx, 'Testmodus', FIELD_W / 2, y + 6, 18, '#FFC233');
      y += 24;
      const small = (label: string, action: () => void, col: number, row: number) => {
        const w = 150, h = 48;
        const b: Button = { x: FIELD_W / 2 - 160 + col * 170, y: y + row * 58, w, h, label, kind: 'ghost', action };
        drawButton(ctx, b, this.section.accent);
        this.buttons.push(b);
      };
      small('Boss sofort', () => { this.resume(); this.debugBoss(); }, 0, 0);
      small(this.godMode ? 'Unverw. aus' : 'Unverwundbar', () => { this.godMode = !this.godMode; this.cheated = true; this.godUsed = true; }, 1, 0);
      small('+1000 Münzen', () => { this.app.save.coins += 1000; this.app.persist(); }, 0, 1);
      small(this.timeScale > 1 ? 'Tempo ×1' : 'Tempo ×3', () => { this.timeScale = this.timeScale > 1 ? 1 : 3; }, 1, 1);
      const zl = `Zoom ${String(this.bossZoom).replace('.', ',')}`;
      const zb: Button = { x: FIELD_W / 2 - 160, y: y + 172, w: 320, h: 46, label: `${zl} (nächster Boss)`, kind: 'ghost', action: () => this.cycleZoom() };
      drawButton(ctx, zb, this.section.accent);
      this.buttons.push(zb);
      for (let i = 0; i < 5; i++) {
        const b: Button = { x: 40 + i * 94, y: y + 116, w: 82, h: 46, label: `Abs. ${i + 1}`, kind: 'ghost', action: () => { this.debugSection(i); } };
        drawButton(ctx, b, this.section.accent);
        this.buttons.push(b);
      }
    }
  }

  private drawDeath(ctx: CanvasRenderingContext2D): void {
    const H = this.H;
    const info = this.deathInfo;
    if (!info) return;
    this.overlay(ctx, Math.min(0.82, this.stateT * 3));
    if (this.stateT < 0.25) return;
    let y = H * 0.17;
    text(ctx, this.deathCause, FIELD_W / 2, y, 22, shade(this.section.accent, 0.5), 'center', 600);
    y += 70;
    text(ctx, `${info.meters} m`, FIELD_W / 2, y, 80, '#FFFFFF');
    y += 62;
    if (!this.countsForRecord) text(ctx, 'Aufzug-Run: zählt nicht für den Rekord', FIELD_W / 2, y, 18, '#FFFFFF', 'center', 500);
    else if (this.cheated) text(ctx, 'Testmodus: zählt nicht für den Rekord', FIELD_W / 2, y, 18, '#FFFFFF', 'center', 500);
    else if (info.newBest) text(ctx, 'Neuer Rekord!', FIELD_W / 2, y, 30, '#FFC233');
    else if (info.near >= 0) text(ctx, `Nur noch ${Math.max(1, info.near)} m!`, FIELD_W / 2, y, 30, '#FFC233');
    else text(ctx, `Rekord ${this.app.save.best} m`, FIELD_W / 2, y, 24, '#FFFFFF', 'center', 600);
    if (this.opts.daily) { y += 36; text(ctx, info.dailyBest ? 'Neuer Tagesbestwert!' : `Tagesbestwert ${this.app.save.daily.best} m`, FIELD_W / 2, y, 20, '#FFFFFF', 'center', 600); }
    y += 50;
    drawCoin(ctx, FIELD_W / 2 - 70, y, this.time, 13);
    text(ctx, `+${info.earned}  (${this.app.save.coins})`, FIELD_W / 2 - 50, y + 1, 26, '#FFFFFF', 'left');
    if (info.goal) { y += 40; text(ctx, info.goal, FIELD_W / 2, y, 18, '#FFFFFF', 'center', 500); }
    for (const c of this.challengesDone) { y += 30; text(ctx, `Geschafft: ${c}`, FIELD_W / 2, y, 16, '#BDF2D5', 'center', 600); }
    const ready = this.stateT >= RESTART_LOCK;
    const bw = 340, x = (FIELD_W - bw) / 2;
    let by = Math.max(y + 50, H * 0.6);
    const again: Button = { x, y: by, w: bw, h: 84, label: 'Nochmal', kind: 'secondary', disabled: !ready, action: () => this.restart() };
    drawButton(ctx, again, this.section.accent);
    this.buttons.push(again);
    by += 100;
    const ws: Button = { x, y: by, w: bw / 2 - 8, h: 60, label: 'Werkstatt', kind: 'ghost', disabled: !ready, action: () => this.app.toWorkshop(() => this.app.toTitle()) };
    const tt: Button = { x: x + bw / 2 + 8, y: by, w: bw / 2 - 8, h: 60, label: 'Titel', kind: 'ghost', disabled: !ready, action: () => this.app.toTitle() };
    drawButton(ctx, ws, this.section.accent); drawButton(ctx, tt, this.section.accent);
    this.buttons.push(ws, tt);
    if (this.opts.daily) {
      by += 76;
      const share: Button = { x, y: by, w: bw, h: 54, label: this.copyNote || 'Ergebnis kopieren', kind: 'ghost', disabled: !ready, action: () => this.share() };
      drawButton(ctx, share, this.section.accent);
      this.buttons.push(share);
    }
  }

  private share(): void {
    const d = todayString().split('-').reverse().join('.');
    const msg = `Aufstieg · Tageslauf ${d}: ${this.deathInfo?.meters ?? 0} m mit ${this.char.name}`;
    const done = () => { this.copyNote = 'Kopiert!'; };
    try {
      navigator.clipboard.writeText(msg).then(done, () => { this.copyNote = msg; });
    } catch { this.copyNote = msg; }
  }

  private drawSummit(ctx: CanvasRenderingContext2D): void {
    const H = this.H;
    this.overlay(ctx, 0.85);
    text(ctx, 'Gipfel erreicht!', FIELD_W / 2, H * 0.2, 44, '#FFFFFF');
    text(ctx, `${this.meters()} m`, FIELD_W / 2, H * 0.28, 34, '#FFC233');
    drawCharacter(ctx, this.char.id, FIELD_W / 2, H * 0.44, { vx: 0, vy: 300 * Math.sin(this.time * 4), squash: 0, color: playerColor(this.char, this.app.save.color, this.app.save.eggs.dark), dark: this.app.save.eggs.dark, scale: 2 });
    text(ctx, 'Belohnung: Farbe Gipfelgold und 500 Münzen', FIELD_W / 2, H * 0.5, 19, '#FFFFFF', 'center', 600);
    text(ctx, 'Der Endlosmodus ist frei: Bosse kehren stärker zurück.', FIELD_W / 2, H * 0.54, 17, '#FFFFFF', 'center', 500);
    const bw = 340, x = (FIELD_W - bw) / 2;
    const go: Button = { x, y: H * 0.62, w: bw, h: 80, label: 'Weiterklettern', kind: 'secondary', action: () => this.nextSection() };
    const tt: Button = { x, y: H * 0.62 + 96, w: bw, h: 60, label: 'Titel', kind: 'ghost', action: () => { this.die('Gipfel erreicht'); this.app.toTitle(); } };
    drawButton(ctx, go, this.section.accent); drawButton(ctx, tt, this.section.accent);
    this.buttons.push(go, tt);
  }

  private drawDebug(ctx: CanvasRenderingContext2D): void {
    const p = this.player;
    ctx.fillStyle = 'rgba(0,0,0,0.6)';
    ctx.fillRect(0, HUD_H + 40, 270, 150);
    ctx.fillStyle = '#fff';
    ctx.font = '14px monospace';
    ctx.textAlign = 'left';
    ctx.textBaseline = 'top';
    const lines = [
      `FPS ${this.fps.toFixed(0)}  Feld 540×${this.H}`,
      `Seed ${this.seed}  Abschnitt ${this.level.section + 1}`,
      `vx ${p.vx.toFixed(0)} vy ${p.vy.toFixed(0)} y ${p.y.toFixed(0)}`,
      `Plattf. ${this.level.platforms.length} Gegner ${this.enemies.length} Gef. ${this.hazards.length}`,
      `Boss ${this.boss ? `${this.boss.mode} ${this.boss.hp.toFixed(0)}` : '-'}`,
      `B Boss · 1–5 Abschnitt · H unverw. ${this.godMode ? 'an' : 'aus'}`,
      `M +1000 · T Tempo ×${this.timeScale}`,
    ];
    lines.forEach((l, i) => ctx.fillText(l, 8, HUD_H + 48 + i * 19));
  }
}

function newKindText(k: string): string {
  switch (k) {
    case 'moving': return 'Neu: bewegliche Plattformen (Pfeile)';
    case 'fragile': return 'Neu: zerbrechliche Plattformen (gestrichelt)';
    case 'half': return 'Neu: Halbsprung-Plattformen (dick, halbe Höhe)';
    case 'blink': return 'Neu: blinkende Plattformen (tragen nur sichtbar)';
    default: return '';
  }
}

function pill(ctx: CanvasRenderingContext2D, cx: number, cy: number, s: string, size: number): void {
  ctx.font = `600 ${size}px system-ui, sans-serif`;
  const w = ctx.measureText(s).width + 36;
  ctx.fillStyle = COLOR_INK;
  roundRect(ctx, cx - w / 2, cy - size, w, size * 2, size);
  ctx.fill();
  text(ctx, s, cx, cy + 1, size, '#FFFFFF', 'center', 600);
}

/** Einfaches Symbol pro Perk-Gruppe. */
function perkIcon(ctx: CanvasRenderingContext2D, p: PerkDef, x: number, y: number): void {
  ctx.fillStyle = RARITY_COLOR[p.rarity];
  ctx.beginPath(); ctx.arc(x, y, 30, 0, Math.PI * 2); ctx.fill();
  ctx.strokeStyle = '#FFFFFF';
  ctx.fillStyle = '#FFFFFF';
  ctx.lineWidth = 4;
  ctx.lineCap = 'round';
  ctx.beginPath();
  switch (p.group) {
    case 'Angriff':
      ctx.moveTo(x - 12, y + 12); ctx.lineTo(x + 12, y - 12); ctx.moveTo(x + 2, y - 12); ctx.lineTo(x + 12, y - 12); ctx.lineTo(x + 12, y - 2);
      ctx.stroke();
      break;
    case 'Abwehr':
      ctx.moveTo(x, y - 15); ctx.lineTo(x + 13, y - 9); ctx.lineTo(x + 11, y + 6); ctx.lineTo(x, y + 15); ctx.lineTo(x - 11, y + 6); ctx.lineTo(x - 13, y - 9); ctx.closePath();
      ctx.stroke();
      break;
    case 'Bewegung':
      ctx.moveTo(x - 12, y + 4); ctx.lineTo(x, y - 10); ctx.lineTo(x + 12, y + 4); ctx.moveTo(x - 12, y + 14); ctx.lineTo(x, y); ctx.lineTo(x + 12, y + 14);
      ctx.stroke();
      break;
    case 'Münzen':
      ctx.arc(x, y, 12, 0, Math.PI * 2); ctx.stroke();
      ctx.beginPath(); ctx.moveTo(x, y - 6); ctx.lineTo(x, y + 6); ctx.stroke();
      break;
  }
}

