import {
  FIELD_W, SECTION_LEN, PLATFORM_W_START, PLATFORM_W_END, PLATFORM_H, HALF_PLATFORM_H, BOSS_FLOOR_H,
  GAP_START_MIN, GAP_START_MAX, GAP_END_MIN, GAP_END_MAX, GAP_AFTER_HALF, REACH_AFTER_HALF,
  SIDE_REACH_START, SIDE_REACH_END, EXTRA_CHANCE_START, EXTRA_CHANCE_END, SPRING_CHANCE,
  COIN_GROUP_EVERY, MOVING_AMP_MIN, MOVING_AMP_MAX, CHEST_AT,
  ENEMY_SPACING_START, ENEMY_SPACING_END, ENEMY_MIN_SPACING,
} from '../config/constants';
import { sectionDef, type EnemyType, type PlatKind } from '../data/sections';
import { mulberry32, range, type Rng } from './rng';
import { plat, wrapX, wrappedDist, type Platform } from './physics';

const lerp = (a: number, b: number, t: number) => a + (b - a) * t;
const clamp = (v: number, a: number, b: number) => Math.max(a, Math.min(b, v));

export interface Coin { x: number; y: number; taken: boolean; }
export interface EnemySpawn { type: EnemyType; x: number; y: number; section: number; }

/** Fortschritt 0..1 innerhalb des Abschnitts (Anfang leicht, Ende schwer). */
export function progressIn(y: number, base: number): number {
  return clamp((y - base) / SECTION_LEN, 0, 1);
}

/** Mitte einer Plattform in Ruhelage. */
export const centerOf = (p: Platform) => p.baseX + p.w / 2;

/** Größter seitlicher Abstand (mit Wrap) zwischen allen Lagen zweier Plattformen. */
export function maxReachBetween(a: Platform, b: Platform): number {
  let m = 0;
  for (const da of [-a.amp, a.amp]) for (const db of [-b.amp, b.amp]) {
    m = Math.max(m, wrappedDist(centerOf(a) + da, centerOf(b) + db));
  }
  return m;
}

/** Erlaubter seitlicher Abstand von prev zur nächsten Hauptweg-Plattform. */
export function reachLimit(prev: Platform, t: number): number {
  return prev.kind === 'half' ? REACH_AFTER_HALF : lerp(SIDE_REACH_START, SIDE_REACH_END, t);
}

/** Erlaubter senkrechter Abstand. */
export function gapLimits(prev: Platform, t: number): [number, number] {
  let max = lerp(GAP_START_MAX, GAP_END_MAX, t);
  let min = lerp(GAP_START_MIN, GAP_END_MIN, t);
  if (prev.kind === 'half') { max = Math.min(max, GAP_AFTER_HALF); min = Math.min(min, 70); }
  return [min, max];
}

function pickMainKind(rng: Rng, section: number, t: number): PlatKind {
  const d = sectionDef(section);
  const ph = lerp(d.half[0], d.half[1], t);
  const pm = lerp(d.moving[0], d.moving[1], t);
  const r = rng();
  if (r < ph) return 'half';
  if (r < ph + pm) return 'moving';
  return 'normal';
}

/** Baut eine Plattform; bewegliche schwingen um baseX mit Amplitude amp. */
export function buildPlatform(kind: PlatKind, cx: number, y: number, w: number, amp = 0, rng?: Rng): Platform {
  const h = kind === 'half' ? HALF_PLATFORM_H : PLATFORM_H;
  const c = clamp(cx, w / 2 + amp, FIELD_W - w / 2 - amp);
  const p = plat(c - w / 2, y, w, kind, h);
  p.amp = amp;
  if (kind === 'moving' && rng) {
    p.speed = range(rng, 1.1, 1.8);
    p.phase = range(rng, 0, Math.PI * 2);
  }
  if (kind === 'blink' && rng) p.phase = range(rng, 0, 10);
  return p;
}

/**
 * Nächste Plattform des Hauptwegs (nur verlässliche Arten: normal, beweglich, Halbsprung).
 * Garantiert: senkrecht ≤ 240 E (nach Halbsprung ≤ 120 E), seitlich in jeder Lage ≤ Reichweite.
 */
export function nextMainPlatform(rng: Rng, prev: Platform, section: number, base: number, springMult = 1): Platform {
  const t = progressIn(prev.y, base);
  const [gmin, gmax] = gapLimits(prev, t);
  const y = prev.y + range(rng, gmin, gmax);
  const tn = progressIn(y, base);
  const kind = pickMainKind(rng, section, tn);
  let w = lerp(PLATFORM_W_START, PLATFORM_W_END, tn);
  if (kind === 'half') w *= 0.75;
  const limit = reachLimit(prev, t);
  let amp = kind === 'moving' ? range(rng, MOVING_AMP_MIN, MOVING_AMP_MAX) : 0;
  amp = Math.min(amp, Math.max(0, (limit - prev.amp - 50) / 1));
  let result: Platform | null = null;
  for (let i = 0; i < 10 && !result; i++) {
    const spread = Math.max(0, limit - prev.amp - amp) * (1 - i / 10);
    const cand = buildPlatform(kind, wrapX(centerOf(prev) + range(rng, -spread, spread)), y, w, amp, rng);
    if (maxReachBetween(prev, cand) <= limit) result = cand;
  }
  if (!result) {
    // Notlösung: direkt über der vorigen Plattform, ohne Bewegung
    result = buildPlatform(kind === 'moving' ? 'normal' : kind, centerOf(prev), y, w, 0, rng);
  }
  result.main = true;
  if (result.kind === 'normal' && rng() < SPRING_CHANCE * springMult) result.spring = range(rng, 14, result.w - 14);
  return result;
}

export interface LevelOptions { springMult?: number; }

/** Level-Generator über einen Seed. Erzeugt abschnittsweise bis zum Bossboden. */
export class Level {
  platforms: Platform[] = [];
  coins: Coin[] = [];
  spawns: EnemySpawn[] = [];
  section = 0;
  base = 0;
  floorY = SECTION_LEN;
  done = false; // Bossboden erzeugt
  private readonly rng: Rng;
  private last!: Platform;
  private chestPlaced = false;
  private nextCoinY = 0;
  private nextEnemyY = 0;
  private readonly springMult: number;

  constructor(readonly seed: number, section = 0, opts: LevelOptions = {}) {
    this.rng = mulberry32(seed ^ (section * 0x9e3779b1));
    this.springMult = opts.springMult ?? 1;
    const base = section * SECTION_LEN;
    const start = plat(0, base, FIELD_W, 'normal', BOSS_FLOOR_H);
    start.main = true;
    this.platforms.push(start);
    this.beginSection(section, start);
  }

  /** Startet einen Abschnitt auf einer durchgehenden Plattform (Start oder Bossboden). */
  beginSection(index: number, floor: Platform): void {
    this.section = index;
    this.base = floor.y;
    this.floorY = floor.y + SECTION_LEN;
    this.done = false;
    this.chestPlaced = false;
    this.last = { ...floor, x: FIELD_W / 2 - PLATFORM_W_START / 2, baseX: FIELD_W / 2 - PLATFORM_W_START / 2, w: PLATFORM_W_START, kind: 'normal', amp: 0 };
    this.nextCoinY = this.base + range(this.rng, 250, 500);
    this.nextEnemyY = this.base + range(this.rng, 900, 1500);
  }

  get chestY(): number { return this.base + SECTION_LEN * CHEST_AT; }

  ensure(yTop: number): void {
    while (!this.done && this.last.y < yTop) this.step();
  }

  private step(): void {
    const prev = this.last;
    const next = nextMainPlatform(this.rng, prev, this.section, this.base, this.springMult);
    if (next.y >= this.floorY) {
      const floor = plat(0, this.floorY, FIELD_W, 'boss', BOSS_FLOOR_H);
      floor.main = true;
      this.platforms.push(floor);
      this.last = floor;
      this.done = true;
      return;
    }
    const t = progressIn(next.y, this.base);
    const def = sectionDef(this.section);

    // Zusatzplattform: Abwechslung, nie Pflichtweg (hier landen zerbrechliche und blinkende)
    if (next.y - prev.y > 90 && this.rng() < lerp(EXTRA_CHANCE_START, EXTRA_CHANCE_END, t) + (def.fragile + def.blink) * 0.25) {
      const y = lerp(prev.y, next.y, range(this.rng, 0.35, 0.65));
      const cx = wrapX(centerOf(next) + FIELD_W / 2 + range(this.rng, -110, 110));
      const r = this.rng();
      const kind: PlatKind = r < def.blink ? 'blink' : r < def.blink + def.fragile ? 'fragile' : 'normal';
      this.platforms.push(buildPlatform(kind, cx, y, next.kind === 'half' ? next.w / 0.75 : next.w, 0, this.rng));
    }

    // Truhe bei 50 %: auf einer eigenen Plattform, ein kleiner Umweg vom Hauptweg
    if (!this.chestPlaced && next.y >= this.chestY) {
      const side = this.rng() < 0.5 ? -1 : 1;
      const cx = wrapX(centerOf(next) + side * range(this.rng, 170, 230));
      const c = buildPlatform('normal', cx, next.y + range(this.rng, 10, 40), 84);
      c.chest = true;
      this.platforms.push(c);
      this.chestPlaced = true;
    }

    // Münzen in Gruppen zu 3 bis 5, als Bogen über einer Hauptweg-Plattform
    if (next.y >= this.nextCoinY) {
      const n = 3 + Math.floor(this.rng() * 3);
      const cx = centerOf(next);
      for (let i = 0; i < n; i++) {
        const k = n === 1 ? 0.5 : i / (n - 1);
        this.coins.push({ x: wrapX(cx + (i - (n - 1) / 2) * 30), y: next.y + 70 + Math.sin(Math.PI * k) * 34, taken: false });
      }
      this.nextCoinY += COIN_GROUP_EVERY * range(this.rng, 0.75, 1.25);
    }

    // Gegner: Dichte steigt im Abschnitt, nie direkt auf dem Hauptweg
    if (next.y >= this.nextEnemyY && this.nextEnemyY < this.floorY - 900) {
      const y = (prev.y + next.y) / 2 + 30;
      let bestX = 0, bestD = -1;
      for (let i = 0; i < 10; i++) {
        const x = range(this.rng, 40, FIELD_W - 40);
        const d = Math.min(wrappedDist(x, centerOf(prev)) - prev.amp, wrappedDist(x, centerOf(next)) - next.amp);
        if (d > bestD) { bestD = d; bestX = x; }
      }
      const types = def.enemies;
      // Der neue Gegnertyp des Abschnitts kommt etwas häufiger
      const type = this.rng() < 0.35 ? types[types.length - 1] : types[Math.floor(this.rng() * types.length)];
      this.spawns.push({ type, x: bestX, y, section: this.section });
      this.nextEnemyY += Math.max(ENEMY_MIN_SPACING, lerp(ENEMY_SPACING_START, ENEMY_SPACING_END, t) * range(this.rng, 0.8, 1.2));
    }

    this.platforms.push(next);
    this.last = next;
  }

  prune(yBottom: number): void {
    this.platforms = this.platforms.filter(p => p.y >= yBottom);
    this.coins = this.coins.filter(c => c.y >= yBottom && !c.taken);
  }
}
