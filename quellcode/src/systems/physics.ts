import { body } from './eggs';
import {
  FIELD_W, GRAVITY, JUMP_V, SIDE_MAX, SIDE_ACCEL_TIME, SIDE_RELEASE_TIME,
  MAX_FALL_V, PLAYER_FOOT_HALF_W, HALF_MULT, PLATFORM_H,
} from '../config/constants';
import type { PlatKind } from '../data/sections';
import { CLIMB_ARENA, wrapIn, type Arena } from './arena';

/** Welt-Koordinaten: x nach rechts (0..FIELD_W), y nach oben (Höhe). */
export interface Player { x: number; y: number; vx: number; vy: number; grounded?: boolean; on?: Platform | null; }

/** Plattform: x = linke Kante, y = Oberkante, w = Breite. */
export interface Platform {
  x: number; y: number; w: number; h: number;
  kind: PlatKind;
  baseX: number; amp: number; speed: number; phase: number; // beweglich
  solid: boolean; // trägt gerade (blinkend sichtbar, nicht zerbrochen)
  broken: number; // > 0: Sekunden seit dem Zerbrechen
  spring: number | null; // Feder-Mitte relativ zu x
  main: boolean; // Teil des garantierten Hauptwegs
  chest: boolean;
}

export type Steer = -1 | 0 | 1;

export interface PhysicsParams {
  gravity: number;
  jumpV: number;
  sideMax: number;
  sideAccel: number;
  sideDecel: number;
  maxFallV: number;
}

export function makePhysics(jumpHeightMult = 1, sideMult = 1): PhysicsParams {
  const sideMax = SIDE_MAX * sideMult;
  return {
    gravity: GRAVITY,
    jumpV: JUMP_V * Math.sqrt(jumpHeightMult),
    sideMax,
    sideAccel: sideMax / SIDE_ACCEL_TIME,
    sideDecel: sideMax / SIDE_RELEASE_TIME,
    maxFallV: MAX_FALL_V,
  };
}

export const DEFAULT_PHYSICS: PhysicsParams = makePhysics();

export function plat(x: number, y: number, w: number, kind: PlatKind = 'normal', h = PLATFORM_H): Platform {
  return { x, y, w, h, kind, baseX: x, amp: 0, speed: 0, phase: 0, solid: true, broken: 0, spring: null, main: false, chest: false };
}

export function wrapX(x: number, w = FIELD_W): number {
  return ((x % w) + w) % w;
}

/** Vorzeichenbehafteter kürzester Abstand von a nach b mit Wrap. */
export function wrapDelta(a: number, b: number, w = FIELD_W): number {
  let d = wrapX(b, w) - wrapX(a, w);
  if (d > w / 2) d -= w;
  if (d < -w / 2) d += w;
  return d;
}

export function wrappedDist(a: number, b: number, w = FIELD_W): number {
  return Math.abs(wrapDelta(a, b, w));
}

export function overlapsX(px: number, hw: number, p: { x: number; w: number }, w = FIELD_W): boolean {
  for (const o of [-w, 0, w]) {
    const x = px + o;
    if (x + hw > p.x && x - hw < p.x + p.w) return true;
  }
  return false;
}

function approach(v: number, target: number, step: number): number {
  if (v < target) return Math.min(v + step, target);
  if (v > target) return Math.max(v - step, target);
  return v;
}

/** Seitliche Bewegung in der Luft: Anlauf beim Lenken, Abbau beim Loslassen. */
export function steerAir(p: Player, steer: Steer, dt: number, c: PhysicsParams, arena: Arena = CLIMB_ARENA): void {
  if (steer !== 0) {
    const target = steer * c.sideMax;
    const turning = Math.sign(p.vx) !== 0 && Math.sign(p.vx) !== steer;
    p.vx = approach(p.vx, target, (turning ? c.sideAccel + c.sideDecel : c.sideAccel) * dt);
  } else {
    p.vx = approach(p.vx, 0, c.sideDecel * dt);
  }
  p.x = arena === CLIMB_ARENA ? wrapX(p.x + p.vx * dt) : wrapIn(p.x + p.vx * dt, arena);
}

/**
 * Ein fester Physikschritt beim Klettern: Auto-Sprung auf Einweg-Plattformen.
 * Gibt die Plattform zurück, auf der gelandet (und sofort abgesprungen) wurde.
 */
export function stepPlayer(
  p: Player, steer: Steer, platforms: readonly Platform[], dt: number,
  c: PhysicsParams = DEFAULT_PHYSICS,
): Platform | null {
  steerAir(p, steer, dt, c);
  const prevY = p.y;
  p.vy = Math.max(p.vy - c.gravity * dt, -c.maxFallV);
  p.y += p.vy * dt;

  if (p.vy < 0) {
    let best: Platform | null = null;
    for (const pl of platforms) {
      if (!pl.solid) continue;
      if (prevY >= pl.y && p.y <= pl.y && overlapsX(p.x, PLAYER_FOOT_HALF_W * body.scale, pl)) {
        if (!best || pl.y > best.y) best = pl;
      }
    }
    if (best) {
      p.y = best.y;
      p.vy = c.jumpV * (best.kind === 'half' ? HALF_MULT : 1);
      return best;
    }
  }
  return null;
}

export type BossStepEvent = 'jump' | 'land' | null;

export interface BossStepOpts {
  arena?: Arena;
  platforms?: readonly Platform[];
  /** Figur verlässt eine Plattform durch Absprung (auch gehaltene Landung). */
  onLeave?: (pl: Platform) => void;
}

/**
 * Bosssteuerung: Gesprungen wird nur, solange gedrückt wird. Am Boden läuft die Figur nicht.
 * held = irgendeine Zone oder Taste gedrückt; steer = Richtung (0 = senkrecht).
 * Arena-Plattformen sind Einweg: gehaltene Landung = Sprung, losgelassen = stehen.
 */
export function stepBoss(
  p: Player, steer: Steer, held: boolean, floorY: number, dt: number, c: PhysicsParams, o: BossStepOpts = {},
): BossStepEvent {
  const arena = o.arena ?? CLIMB_ARENA;
  const plats = o.platforms ?? [];
  if (p.grounded) {
    const on = p.on ?? null;
    if (on && !on.solid) {
      p.on = null; p.grounded = false; p.vy = 0; // Plattform weg: Figur fällt
    } else {
      p.vx = 0;
      p.y = on ? on.y : floorY;
      if (held) {
        p.grounded = false;
        p.vy = c.jumpV;
        p.on = null;
        if (on) o.onLeave?.(on);
        return 'jump';
      }
      return null;
    }
  }
  const prevY = p.y;
  steerAir(p, held ? steer : 0, dt, c, arena);
  p.vy = Math.max(p.vy - c.gravity * dt, -c.maxFallV);
  p.y += p.vy * dt;
  if (p.vy < 0) {
    let best: Platform | null = null;
    for (const pl of plats) {
      if (!pl.solid) continue;
      if (prevY >= pl.y && p.y <= pl.y && overlapsX(p.x, PLAYER_FOOT_HALF_W * body.scale, pl, arena.width)) {
        if (!best || pl.y > best.y) best = pl;
      }
    }
    if (best || p.y <= floorY) {
      p.y = best ? best.y : floorY;
      if (held) {
        p.vy = c.jumpV;
        p.on = null;
        if (best) o.onLeave?.(best);
        return 'jump';
      }
      p.vy = 0;
      p.vx = 0;
      p.grounded = true;
      p.on = best;
      return 'land';
    }
  }
  return null;
}

export function jumpHeight(c: PhysicsParams = DEFAULT_PHYSICS): number {
  return (c.jumpV * c.jumpV) / (2 * c.gravity);
}
