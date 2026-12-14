import { body } from './eggs';
import {
  FIELD_W, ENEMY_BASE_HP, ENEMY_BULLET_SPEED, SHOOTER_INTERVAL, PLAYER_H, PLAYER_HIT_HALF_W,
} from '../config/constants';
import type { EnemyType } from '../data/sections';
import { wrapX, wrapDelta } from './physics';
import { hazard, type Hazard } from './hazards';
import type { Rng } from './rng';

export interface Enemy {
  type: EnemyType;
  x: number; y: number; baseY: number;
  hp: number; maxHp: number; r: number;
  t: number; dir: number; shootT: number;
  alive: boolean; flash: number;
}

/** Gegnerleben: 10 × (1 + 0,5 × (Abschnitt − 1)), Abschnitt 1-basiert. */
export function enemyHp(section0: number): number {
  return ENEMY_BASE_HP * (1 + 0.5 * section0);
}

export function makeEnemy(type: EnemyType, x: number, y: number, section0: number, rng: Rng): Enemy {
  const hp = type === 'stachel' ? Infinity : enemyHp(section0);
  return {
    type, x, y, baseY: y, hp, maxHp: hp, r: type === 'stachel' ? 24 : 22,
    t: rng() * 10, dir: rng() < 0.5 ? -1 : 1, shootT: SHOOTER_INTERVAL * (0.5 + rng() * 0.5), alive: true, flash: 0,
  };
}

export const SHOOTER_WARN = 0.5;

/** Bewegt einen Gegner; Schütze gibt ein Geschoss zurück. */
export function updateEnemy(e: Enemy, dt: number, onScreen: boolean): Hazard | null {
  e.t += dt;
  e.flash = Math.max(0, e.flash - dt);
  switch (e.type) {
    case 'schwebling': e.y = e.baseY + Math.sin(e.t * 2) * 8; break;
    case 'pendler': e.x = wrapX(e.x + e.dir * 120 * dt); e.y = e.baseY + Math.sin(e.t * 3) * 5; break;
    case 'stachel': e.y = e.baseY + Math.sin(e.t * 1.4) * 12; break;
    case 'schuetze':
      e.y = e.baseY + Math.sin(e.t * 1.5) * 6;
      if (onScreen) {
        e.shootT -= dt;
        if (e.shootT <= 0) {
          e.shootT = SHOOTER_INTERVAL;
          return hazard('bullet', { x: e.x, y: e.y - e.r, vy: -ENEMY_BULLET_SPEED, r: 9, wrap: false });
        }
      }
      break;
  }
  return null;
}

export type Contact = 'none' | 'stomp' | 'hurt';

/** Berührung Figur–Gegner. Draufspringen gilt, wenn die Figur fällt und die Füße über der Gegnermitte waren. */
export function contact(e: Enemy, px: number, py: number, prevPy: number, vy: number): Contact {
  const dx = wrapDelta(px, e.x);
  const hw = PLAYER_HIT_HALF_W * body.scale;
  const cy = Math.max(py, Math.min(py + PLAYER_H * body.scale, e.y));
  const cx = Math.max(-hw, Math.min(hw, dx));
  if ((dx - cx) ** 2 + (e.y - cy) ** 2 >= (e.r + 2) ** 2) return 'none';
  if (e.type !== 'stachel' && vy < 0 && prevPy >= e.y + e.r * 0.2) return 'stomp';
  return 'hurt';
}

export interface Target { x: number; y: number; r: number; boss: boolean; id: number; }

/** Zielwahl: nächster Gegner in Reichweite, Bosse haben Vorrang. range 0 = unbegrenzt. */
export function pickTarget(px: number, py: number, range: number, targets: readonly Target[], arenaW = FIELD_W): Target | null {
  let best: Target | null = null;
  let bestD = Infinity;
  for (const t of targets) {
    const d = Math.hypot(wrapDelta(px, t.x, arenaW), t.y - py) - t.r;
    if (range > 0 && d > range) continue;
    const score = d - (t.boss ? 100000 : 0);
    if (score < bestD) { bestD = score; best = t; }
  }
  return best;
}

export interface HitContext { focus: number; tired: boolean; tiredMult: number; critChance: number; rng: Rng; }

/** Schaden eines Treffers: Fokus und Ermüdung multiplikativ, Kritisch verdoppelt. */
export function hitDamage(base: number, ctx: HitContext): { dmg: number; crit: boolean } {
  let d = base * (1 + ctx.focus) * (ctx.tired ? ctx.tiredMult : 1);
  const crit = ctx.critChance > 0 && ctx.rng() < ctx.critChance;
  if (crit) d *= 2;
  return { dmg: d, crit };
}

/** Abstand eines Punkts zu einer Linie (für den durchschlagenden Strahl). */
export function distToRay(px: number, py: number, ox: number, oy: number, dx: number, dy: number): number {
  const len = Math.hypot(dx, dy) || 1;
  const ux = dx / len, uy = dy / len;
  const t = (px - ox) * ux + (py - oy) * uy;
  if (t < 0) return Infinity;
  return Math.abs((px - ox) * uy - (py - oy) * ux);
}

export const FIELD_HALF = FIELD_W / 2;
