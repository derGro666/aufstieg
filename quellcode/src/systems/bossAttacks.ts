import type { Step } from '../data/bosses';
import { hazard, type Hazard } from './hazards';
import { range, type Rng } from './rng';
import { wrapDelta } from './physics';
import { wrapIn, arenaMid, arenaRight, clampIn, type Arena } from './arena';
import { breakPlat, type ArenaPlat } from './arenaPlatforms';

/** Was ein Angriff vom Runner braucht. Der BossRunner implementiert das. */
export interface BossBody {
  x: number; y: number; r: number; tx: number; ty: number; hurts: boolean;
  hy: number; // Schwebehöhe (Welt-y)
  chain: boolean; // Kette von oben (Pendel, auch Splitter)
}

export interface Mark { x: number; w: number; kind: 'shadow' | 'cross'; }
export interface DiveLine { x0: number; y0: number; x1: number; y1: number; }

export interface ArenaApi {
  floorY: number;
  readonly topY: number; // Oberkante des Kampfbereichs
  readonly arena?: Arena;
  rng: Rng;
  playerX(): number;
  playerY(): number;
  spawn(h: Hazard): void;
  event(name: 'stomp' | 'warn' | 'shoot' | 'phase' | 'dive' | 'smash'): void;
  platforms?(): ArenaPlat[];
  rebuildPlatforms?(hold: number): void;
}

export interface AttackEnv {
  api: ArenaApi;
  arena: Arena;
  bodies: BossBody[];
  extra: number; // Endlos-Stufe
  sp: number; // Phasentempo
  phase: number;
  shooter: number;
  rng: Rng;
  marks: Map<object, Mark>;
  lines: Map<object, DiveLine>;
  mem: { gap: number | null };
  warn(w: number): number;
  body(i: number): BossBody;
  homeX(i: number): number;
  script(fn: (t: number) => boolean | void): void;
  flash(w: number): void;
  vuln(sec: number): void;
}

type S<K extends Step['a']> = Extract<Step, { a: K }>;

const fallVy = (env: AttackEnv, fall: number, fromY: number): number => -(fromY - env.api.floorY) / (fall / env.sp);

function homeOf(env: AttackEnv, b: BossBody): void {
  b.tx = env.homeX(env.bodies.indexOf(b));
  b.ty = b.hy;
  b.hurts = false;
  b.chain = false;
}

function waves(env: AttackEnv, b: BossBody, o: { h: number; w: number; speed: number; active: number; loop?: boolean; label: string; x?: number }): void {
  const a = env.arena, floor = env.api.floorY;
  for (const dir of [-1, 1]) {
    const x = (o.x ?? b.x) + dir * b.r;
    const toEdge = dir < 0 ? x - a.left : arenaRight(a) - x;
    env.api.spawn(hazard('wave', {
      x, vx: dir * o.speed, y0: floor, y1: floor + o.h, w: o.w, active: o.active, wrap: !!o.loop,
      travel: o.loop ? a.width : Math.max(10, toEdge), label: o.label,
    }));
  }
}

function fallBullet(env: AttackEnv, x: number, warn: number, fall: number, r: number, label: string, big = true): Hazard {
  const y = env.api.topY + 20;
  const h = hazard('bullet', { x, y, vy: fallVy(env, fall, y), r, warn, big, label });
  env.api.spawn(h);
  return h;
}

/** x mit Mindestabstand zu den bisherigen. */
function spread(env: AttackEnv, n: number, first: number | null, minGap: number, margin: number): number[] {
  const a = env.arena;
  const xs: number[] = first === null ? [] : [first];
  while (xs.length < n) {
    let x = 0;
    for (let k = 0; k < 14; k++) { x = range(env.rng, a.left + margin, arenaRight(a) - margin); if (xs.every(o => Math.abs(o - x) >= minGap)) break; }
    xs.push(x);
  }
  return xs;
}

// ───────────────────────── Boss 1 ─────────────────────────

function stomp(env: AttackEnv, s: S<'stomp'>): void {
  const api = env.api, a = env.arena;
  const b = env.body(s.body ?? 0);
  const warn = env.warn(s.warn), fall = 0.16, sit = s.sit ?? 0.5;
  let locked = api.playerX();
  let landed = false;
  const key = {};
  api.event('warn');
  env.flash(warn);
  env.script(t => {
    if (t < warn * 0.6) locked = api.playerX();
    if (t < warn) {
      b.tx = clampIn(locked, a, b.r);
      env.marks.set(key, { x: b.tx, w: b.r * 2, kind: 'shadow' });
    } else if (t < warn + fall) {
      b.x = b.tx;
      const k = (t - warn) / fall;
      b.y = b.hy + (api.floorY + b.r - b.hy) * k;
      b.ty = b.y;
      b.hurts = true;
    } else if (!landed) {
      landed = true;
      b.y = b.ty = api.floorY + b.r;
      env.marks.delete(key);
      waves(env, b, { h: 36, w: 26, speed: 340, active: 4, loop: s.loop, label: s.loop ? 'Umlaufende Welle: zweimal springen' : 'Bodenwelle: kurz vorher halten' });
      const nDeb = s.debris ? Math.min(4, s.debris + env.extra) : 0;
      if (nDeb) {
        const xs: number[] = [];
        for (let i = 0; i < nDeb; i++) {
          let x = 0;
          for (let k = 0; k < 14; k++) { x = range(env.rng, a.left + 30, arenaRight(a) - 30); if (Math.abs(wrapDelta(b.x, x, a.width)) >= 150 && xs.every(o => Math.abs(o - x) >= 110)) break; }
          xs.push(x);
          fallBullet(env, x, 0.8, 2.2, 14, 'Trümmerkugel: zwischen den Linien');
        }
      }
      api.event('stomp');
      env.vuln(sit);
    } else if (t < warn + fall + sit) {
      b.hurts = true;
    } else {
      b.hurts = false;
      b.ty = b.hy;
      return t >= warn + fall + sit + 0.5;
    }
    return false;
  });
}

function rain(env: AttackEnv, s: S<'rain'>): void {
  const api = env.api;
  const n = s.n + env.extra;
  const xs = spread(env, n, api.playerX(), 110, 30);
  const w = env.warn(s.warn);
  xs.forEach((x, i) => fallBullet(env, x, w + i * 0.12, s.fall, 13, 'Kugelregen: zwischen den Linien'));
  api.event('warn');
}

function hop(env: AttackEnv, s: S<'hop'>): void {
  const api = env.api, a = env.arena;
  const b = env.body(0);
  const n = Math.min(5, s.n + env.extra);
  const warn = env.warn(s.warn), fly = 0.35, sit = 0.2, per = warn + fly + sit;
  const key = {};
  let idx = -1, sx = b.x, tx = b.x, landed = false;
  api.event('warn');
  env.script(t => {
    const i = Math.floor(t / per);
    if (i >= n) { env.marks.delete(key); b.hurts = false; b.ty = b.hy; return true; }
    const l = t - i * per;
    if (i !== idx) {
      idx = i; landed = false; sx = b.x;
      const dx = Math.max(-240, Math.min(240, api.playerX() - b.x));
      tx = clampIn(b.x + dx, a, b.r); // nie über den Rand
      env.marks.set(key, { x: tx, w: b.r * 2, kind: 'shadow' });
      api.event('warn');
    }
    if (l < warn) {
      b.hurts = false;
      b.tx = sx; b.ty = api.floorY + b.r + 110;
    } else if (l < warn + fly) {
      const k = (l - warn) / fly;
      b.x = b.tx = sx + (tx - sx) * k;
      b.y = b.ty = api.floorY + b.r + 110 * (1 - k * k);
      b.hurts = false;
    } else {
      if (!landed) {
        landed = true;
        b.x = b.tx = tx; b.y = b.ty = api.floorY + b.r;
        env.marks.delete(key);
        waves(env, b, { h: 24, w: 22, speed: 280, active: 0.8, label: 'Hopser-Welle: kurz vorher halten' });
        api.event('stomp');
        env.vuln(sit);
      }
      b.hurts = true;
    }
    return false;
  });
}

// ───────────────────────── Boss 2 ─────────────────────────

const BANDS = { high: [64, 118], low: [0, 34], plat: [160, 230] } as const;

function swing(env: AttackEnv, s: S<'swing'>): void {
  const api = env.api, a = env.arena;
  const b = env.body(s.body ?? 0);
  const fromLeft = api.rng() < 0.5;
  const [lo, hi] = BANDS[s.band];
  const crossT = s.cross / env.sp;
  const warn = env.warn(s.warn);
  const stick = s.stick ? Math.max(0.6, s.stick - 0.1 * env.extra) : 0;
  const blade = hazard('blade', {
    x: fromLeft ? a.left - 60 : arenaRight(a) + 60,
    vx: (fromLeft ? 1 : -1) * (a.width + 120) / crossT,
    y0: api.floorY + lo, y1: api.floorY + hi, w: 96, warn, active: crossT + 0.2, big: s.band === 'high', hidden: true,
    label: s.band === 'plat' ? 'Plattform-Schwinger: am Boden stehen' : s.band === 'high' ? 'Schwinger: stehen bleiben' : 'Tiefer Schwinger: springen',
  });
  api.spawn(blade);
  b.tx = fromLeft ? a.left + 60 : arenaRight(a) - 60;
  b.chain = true;
  let stuckAt = -1, stuckSet = false;
  env.flash(warn);
  api.event('warn');
  env.script(t => {
    if (blade.t >= blade.warn && !blade.dead) {
      b.x = b.tx = Math.max(a.left - 40, Math.min(arenaRight(a) + 40, blade.x));
      b.y = b.ty = api.floorY + (lo + hi) / 2;
      return false;
    }
    if (!blade.dead) return false;
    if (stick > 0) {
      if (!stuckSet) {
        stuckSet = true;
        b.tx = fromLeft ? arenaRight(a) - b.r * 0.6 : a.left + b.r * 0.6;
        b.ty = api.floorY + b.r;
        stuckAt = t;
        env.vuln(stick);
      }
      b.hurts = false;
      if (t - stuckAt < stick) return false;
    }
    homeOf(env, b);
    return true;
  });
}

function cross(env: AttackEnv, s: S<'cross'>): void {
  const api = env.api, a = env.arena;
  const crossT = (s.cross * Math.pow(0.95, env.extra) < 0.8 ? 0.8 : s.cross * Math.pow(0.95, env.extra)) / env.sp;
  const warn = env.warn(s.warn);
  const highFromLeft = api.rng() < 0.5;
  const key = {};
  for (const fromLeft of [true, false]) {
    const high = fromLeft === highFromLeft;
    const [lo, hi] = high ? BANDS.high : BANDS.low;
    api.spawn(hazard('blade', {
      x: fromLeft ? a.left - 60 : arenaRight(a) + 60, vx: (fromLeft ? 1 : -1) * (a.width + 120) / crossT,
      y0: api.floorY + lo, y1: api.floorY + hi, w: 96, warn, active: crossT + 0.2, big: high,
      label: 'Kreuzschwinger: in der Mitte hoch springen',
    }));
  }
  env.marks.set(key, { x: arenaMid(a), w: 60, kind: 'cross' });
  env.flash(warn);
  api.event('warn');
  env.script(t => { if (t >= warn + crossT) { env.marks.delete(key); return true; } return false; });
}

function zoneAttack(env: AttackEnv, s: S<'blades'> | S<'charge'>): void {
  const api = env.api, a = env.arena;
  const left = api.playerX() < arenaMid(a);
  api.spawn(hazard('zone', {
    x0: left ? a.left - 100 : arenaMid(a), x1: left ? arenaMid(a) : arenaRight(a) + 100, y0: api.floorY, y1: api.floorY + 30,
    warn: env.warn(s.warn), active: s.active, big: s.a === 'charge',
    label: s.a === 'charge' ? 'Bodenladung: andere Hälfte oder Plattform' : 'Bodenklingen: andere Hälfte oder Plattform',
  }));
  api.event('warn');
}

// ───────────────────────── Boss 3 ─────────────────────────

function laser(env: AttackEnv, s: S<'laser'>): void {
  const api = env.api;
  const w = env.warn(s.warn);
  api.spawn(hazard('laser', { x: api.playerX(), w: 44, warn: w, track: w * 0.7, active: 0.45, label: 'Laser: seitlich raus' }));
  if (s.n > 1) {
    const off = wrapIn(api.playerX() + (api.rng() < 0.5 ? -1 : 1) * range(api.rng, 130, 190), env.arena);
    api.spawn(hazard('laser', { x: off, w: 44, warn: w, track: 0, active: 0.45, label: 'Doppellaser: seitlich raus' }));
  }
  env.flash(w);
  api.event('warn');
}

function ring(env: AttackEnv, s: S<'ring'>): void {
  const api = env.api, a = env.arena;
  const b = env.body(0);
  const n = s.n + 4 * env.extra;
  const w = env.warn(s.warn);
  // Lücke zielt auf einen Bodenpunkt 80–220 E neben der Figur
  let side = api.rng() < 0.5 ? -1 : 1;
  let gx = api.playerX() + side * range(api.rng, 80, 220);
  if (gx < a.left + 40 || gx > arenaRight(a) - 40) { side = -side; gx = api.playerX() + side * range(api.rng, 80, 220); }
  gx = clampIn(gx, a, 40);
  const aim = Math.atan2(api.floorY + 10 - b.y, gx - b.x);
  for (let i = 0; i < n; i++) {
    if (i === 0 || i === 1 || i === n - 1) continue;
    const ang = aim + (i / n) * Math.PI * 2;
    api.spawn(hazard('bullet', { x: b.x, y: b.y, vx: Math.cos(ang) * s.speed * env.sp, vy: Math.sin(ang) * s.speed * env.sp, r: 11, warn: w, label: 'Kugelring: in die Lücke gehen' }));
  }
  env.flash(w);
  api.event('warn');
}

const DROP_SPACING = 48;

function dropRow(env: AttackEnv, gapCenter: number, missing: number, warn: number, fall: number): void {
  const a = env.arena;
  const n = Math.round(a.width / DROP_SPACING);
  const sp = a.width / n;
  const idx = Math.round((gapCenter - a.left - sp / 2) / sp);
  const first = idx - Math.floor((missing - 1) / 2);
  const skip = new Set<number>();
  for (let k = 0; k < missing; k++) skip.add(((first + k) % n + n) % n);
  const y = env.api.topY - 10;
  for (let i = 0; i < n; i++) {
    if (skip.has(i)) continue;
    env.api.spawn(hazard('bullet', { x: a.left + sp / 2 + sp * i, y, vy: fallVy(env, fall, y), r: 12, warn, big: true, blockedByCover: false, label: 'Tränenvorhang: in die Lücke' }));
  }
}

function curtain(env: AttackEnv, s: S<'curtain'>): void {
  const api = env.api, a = env.arena;
  const b = env.body(0);
  const w = env.warn(s.warn);
  const missing = Math.max(2, 3 - env.extra);
  const side = api.rng() < 0.5 ? -1 : 1;
  const gc = wrapIn(api.playerX() + side * range(api.rng, 80, 260), a);
  b.tx = arenaMid(a); b.ty = api.topY - b.r - 6;
  const key = {};
  env.marks.set(key, { x: gc, w: missing * 48 + 20, kind: 'shadow' });
  dropRow(env, gc, missing, w, s.fall);
  let second = !s.double;
  env.flash(w);
  api.event('warn');
  env.script(t => {
    if (!second && t >= 1.0) {
      second = true;
      const gc2 = wrapIn(gc + (api.rng() < 0.5 ? -1 : 1) * range(api.rng, 150, 250), a);
      env.marks.set(key, { x: gc2, w: missing * 48 + 20, kind: 'shadow' });
      dropRow(env, gc2, missing, w, s.fall);
      api.event('warn');
    }
    if (t >= w + (s.double ? 1.0 : 0) + 0.2) { env.marks.delete(key); homeOf(env, b); return true; }
    return false;
  });
}

function glow(env: AttackEnv, s: S<'glow'>): void {
  const api = env.api, a = env.arena;
  const b = env.body(0);
  const w = env.warn(s.warn);
  const active = Math.min(2.3, s.active + 0.3 * env.extra);
  api.rebuildPlatforms?.(w + active + 0.3);
  b.tx = arenaMid(a); b.ty = api.floorY + 310;
  api.spawn(hazard('zone', {
    x0: a.left - 100, x1: arenaRight(a) + 100, y0: api.floorY, y1: api.floorY + 30, warn: w, active, big: true,
    label: 'Bodenglut: auf eine Plattform',
  }));
  if (s.laser) {
    const w2 = w + 0.8;
    api.spawn(hazard('laser', { x: api.playerX(), w: 44, warn: w2, track: w2 * 0.7, active: 0.45, label: 'Laser: zur nächsten Plattform' }));
  }
  env.flash(w);
  api.event('warn');
  env.script(t => { if (t >= w + active + 0.2) { homeOf(env, b); return true; } return false; });
}

function grid(env: AttackEnv, s: S<'grid'>): void {
  const api = env.api, a = env.arena;
  const w = env.warn(s.warn);
  const n = Math.round(a.width / 90);
  const sp = a.width / n;
  const cands: number[] = [];
  for (let k = 0; k < n; k++) {
    const gc = a.left + sp * (k + 1);
    const d = s.second && env.mem.gap !== null ? Math.abs(wrapDelta(env.mem.gap, gc, a.width)) : Math.abs(wrapDelta(api.playerX(), gc, a.width));
    if (s.second && env.mem.gap !== null ? d >= 180 && d <= 270 : d <= 250) cands.push(k);
  }
  const k = cands.length ? cands[Math.floor(api.rng() * cands.length)] : 0;
  env.mem.gap = a.left + sp * (k + 1);
  for (let i = 0; i < n; i++) {
    if (i === k || i === (k + 1) % n) continue;
    api.spawn(hazard('laser', { x: a.left + sp * (i + 0.5), w: 56, warn: w, track: 0, active: 0.45, label: 'Gitter: durch die Lücke' }));
  }
  const key = {};
  env.marks.set(key, { x: env.mem.gap, w: sp * 2, kind: 'shadow' });
  env.flash(w);
  api.event('warn');
  env.script(t => { if (t >= w + 0.45) { env.marks.delete(key); return true; } return false; });
}

// ───────────────────────── Boss 4 ─────────────────────────

function aimed(env: AttackEnv, s: S<'aimed'>): void {
  const api = env.api;
  const b = env.body(s.body ?? env.shooter);
  const n = s.n + env.extra;
  const warn = env.warn(s.warn);
  let fired = 0;
  env.flash(warn);
  api.event('warn');
  env.script(t => {
    if (t >= warn + fired * 0.32 && fired < n) {
      const ang = Math.atan2(api.playerY() + 20 - b.y, api.playerX() - b.x);
      api.spawn(hazard('bullet', { x: b.x, y: b.y, vx: Math.cos(ang) * s.speed * env.sp, vy: Math.sin(ang) * s.speed * env.sp, r: 10, blockedByCover: true, label: 'Salve: ausweichen oder unter einen Block' }));
      fired++;
      api.event('shoot');
    }
    return fired >= n;
  });
}

const stunTime = (env: AttackEnv): number => Math.max(0.5, 0.8 - 0.1 * env.extra);

/** Ein Körper stürzt auf x (Ziel wird bis 65 % der Ankündigung nachgeführt). */
function diveBody(env: AttackEnv, b: BossBody, warn: number, target: () => number): void {
  const api = env.api, a = env.arena;
  const key = {};
  let tx = target();
  let state = 0, t0 = 0;
  const smashed = new Set<ArenaPlat>();
  env.script(t => {
    if (t < warn * 0.65) tx = target();
    if (t < warn) {
      env.lines.set(key, { x0: b.x, y0: b.y, x1: clampIn(tx, a, b.r), y1: api.floorY });
      return false;
    }
    if (state === 0) {
      state = 1; t0 = t;
      env.lines.delete(key);
      b.hurts = true;
      b.tx = clampIn(tx, a, b.r);
      b.ty = api.floorY + b.r;
      api.event('dive');
    }
    if (state === 1) {
      // Block im Weg wird zerschlagen
      for (const pl of api.platforms?.() ?? []) {
        if (pl.def.kind !== 'half' || pl.state !== 'idle' || smashed.has(pl)) continue;
        const inX = [-a.width, 0, a.width].some(o => b.x + o + b.r > pl.x && b.x + o - b.r < pl.x + pl.w);
        if (inX && b.y - b.r < pl.y && b.y + b.r > pl.y - pl.h) { breakPlat(pl); smashed.add(pl); api.event('smash'); }
      }
      if (b.y - b.r < api.floorY + 6 || t > t0 + 0.6) {
        state = 2; t0 = t;
        b.y = b.ty = api.floorY + b.r;
        b.hurts = false;
        waves(env, b, { h: 24, w: 22, speed: 300, active: 0.7, label: 'Sturzwelle: kurz vorher halten' });
        api.event('stomp');
        env.vuln(stunTime(env));
      }
      return false;
    }
    if (t < t0 + stunTime(env)) { b.hurts = false; return false; } // benommen
    homeOf(env, b);
    return true;
  });
}

function dive(env: AttackEnv, s: S<'dive'>): void {
  const b = env.body(s.body ?? (env.shooter + 1) % env.bodies.length);
  const warn = env.warn(s.warn);
  env.flash(warn);
  env.api.event('warn');
  diveBody(env, b, warn, () => env.api.playerX());
}

function dive2(env: AttackEnv, s: S<'dive2'>): void {
  const warn = env.warn(s.warn);
  let px = env.api.playerX();
  const lock = { v: px };
  env.script(t => { if (t < warn * 0.65) lock.v = env.api.playerX(); return t >= warn; });
  env.bodies.slice(0, 2).forEach((b, i) => diveBody(env, b, warn, () => lock.v + (i === 0 ? -120 : 120)));
  px = lock.v;
  env.flash(warn);
  env.api.event('warn');
}

function beam(env: AttackEnv, s: S<'beam'>): void {
  const api = env.api, a = env.arena;
  const dir = api.rng() < 0.5 ? -1 : 1;
  const warn = env.warn(s.warn);
  const spd = Math.min(360, 300 * env.sp * (1 + 0.08 * env.extra));
  const lap = a.width / spd;
  const bs = env.bodies.slice(0, 2);
  const mk = (px: number, d: number, off: number, wn: number, speed: number) => hazard('laser', {
    x: wrapIn(px - d * off, a), w: 44, warn: wn, track: 0, active: a.width / speed + 0.1, vx: d * speed, travel: a.width, big: true,
    label: 'Umlaufstrahl: vor ihm herlaufen, durch den Rand',
  });
  const first = mk(api.playerX(), dir, 150, warn, spd);
  api.spawn(first);
  env.flash(warn);
  api.event('warn');
  const place = (x: number) => {
    bs.forEach((b, i) => { b.tx = x; b.ty = i === 0 ? api.floorY + b.r + 8 : api.topY - b.r - 8; });
  };
  let phase = 0, second: Hazard | null = null, nd = -dir, t2 = 0, spd2 = 0;
  env.script(t => {
    if (phase === 0) {
      if (t < warn) { first.x = wrapIn(api.playerX() - dir * 150, a); place(first.x); }
      if (first.dead || t > warn + lap + 0.3) {
        if (!s.back) { bs.forEach(b => homeOf(env, b)); return true; }
        phase = 1; t2 = t; nd = -dir; spd2 = Math.min(360, 310 * env.sp * (1 + 0.08 * env.extra));
        second = mk(api.playerX(), nd, 170, Math.max(0.45, 0.45), spd2);
        api.spawn(second);
        env.flash(0.45);
        api.event('warn');
      }
    } else {
      const sec = second!;
      if (t - t2 < 0.45) { sec.x = wrapIn(api.playerX() - nd * 170, a); place(sec.x); }
      if (sec.dead || t - t2 > 0.45 + a.width / spd2 + 0.3) { bs.forEach(b => homeOf(env, b)); return true; }
    }
    return false;
  });
}

// ───────────────────────── Boss 5 ─────────────────────────

function mirror(env: AttackEnv, s: S<'mirror'>): void {
  const api = env.api;
  const b = env.body(0);
  const n = Math.min(5, s.n + env.extra);
  const w = env.warn(s.warn);
  for (let i = 0; i < n; i++) {
    const ang = -Math.PI / 2 + (i - (n - 1) / 2) * 0.9 + range(api.rng, -0.15, 0.15);
    api.spawn(hazard('bullet', { x: b.x, y: b.y, vx: Math.cos(ang) * s.speed * env.sp, vy: Math.sin(ang) * s.speed * env.sp, r: 18, bounce: true, warn: w, active: s.life, big: true, label: 'Spiegelkugel: ausweichen' }));
  }
  env.flash(w);
  api.event('warn');
}

function chase(env: AttackEnv, s: S<'chase'>): void {
  const api = env.api, a = env.arena;
  const w = env.warn(s.warn);
  const gap = Math.max(0.3, s.gap * Math.pow(0.9, env.extra));
  const q = a.width / 4;
  const fromRight = api.playerX() < arenaMid(a); // das Licht läuft auf die Figur zu
  for (let k = 0; k < 4; k++) {
    const i = fromRight ? 3 - k : k;
    api.spawn(hazard('zone', {
      x0: a.left + q * i, x1: a.left + q * (i + 1), y0: api.floorY, y1: api.floorY + 30,
      warn: w + k * gap, active: 0.8, big: true, label: 'Lauflicht: hinter das Licht springen',
    }));
  }
  env.flash(w);
  api.event('warn');
}

export type AttackFn = (env: AttackEnv, s: never) => void;

export const ATTACKS: Record<Exclude<Step['a'], 'wait' | 'swap' | 'par'>, AttackFn> = {
  stomp, rain, hop, swing, cross, blades: zoneAttack, charge: zoneAttack, laser, ring, curtain, glow, grid,
  aimed, dive, dive2, beam, mirror, chase,
} as never;

