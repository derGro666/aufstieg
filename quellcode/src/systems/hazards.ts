import { PLAYER_HIT_HALF_W as HIT_W, PLAYER_H as BODY_H } from '../config/constants';
import { body } from './eggs';
import { wrapDelta } from './physics';
import { CLIMB_ARENA, wrapIn, arenaRight, type Arena } from './arena';

/**
 * Gefahren (Gegner- und Boss-Angriffe). Jede hat eine Ankündigung (warn) und danach eine aktive Phase.
 * Während der Ankündigung trifft sie nie.
 */
export type HazardKind = 'bullet' | 'wave' | 'laser' | 'zone' | 'blade';

export interface Hazard {
  kind: HazardKind;
  t: number; // Zeit seit Erzeugung
  warn: number; // Ankündigungsdauer
  active: number; // Dauer der aktiven Phase (Infinity: bis außerhalb)
  x: number; y: number; vx: number; vy: number; r: number;
  bounce: boolean; // Spiegelkugel: prallt von Rändern ab
  wrap: boolean; // Geschoss nutzt Screen-Wrap
  x0: number; x1: number; // Zone (Bodenbereich), Klinge (Bahn)
  y0: number; y1: number; // Höhenband (Klinge), Zonenhöhe
  w: number; // Laserbreite, Wellenbreite
  track: number; // Laser: so lange folgt die Zielmarke
  dead: boolean;
  big: boolean; // für Zeichnung
  hidden: boolean; // aktive Phase zeichnet der Boss-Körper selbst
  label: string; // Todesursache und Tipp
  dist: number; // bisheriger Laufweg (Wellen, wandernder Strahl)
  travel: number; // maximaler Laufweg (0 = unbegrenzt)
  blockedByCover: boolean; // wird von dicken Blöcken aufgehalten
}

export function hazard(kind: HazardKind, o: Partial<Hazard>): Hazard {
  return {
    kind, t: 0, warn: 0, active: Infinity, x: 0, y: 0, vx: 0, vy: 0, r: 10, bounce: false, wrap: false,
    x0: 0, x1: 0, y0: 0, y1: 0, w: 0, track: 0, dead: false, big: false, hidden: false, label: '', dist: 0, travel: 0, blockedByCover: false, ...o,
  };
}

export const isWarning = (h: Hazard) => h.t < h.warn;

export interface Blocker { x: number; y: number; w: number; h: number; } // Oberkante y, Dicke h
export interface ArenaBounds { floorY: number; topY: number; bottomY: number; playerX: number; arena?: Arena; blockers?: readonly Blocker[]; }

export function updateHazard(h: Hazard, dt: number, b: ArenaBounds): void {
  const a = b.arena ?? CLIMB_ARENA;
  h.t += dt;
  if (h.t >= h.warn + h.active) { h.dead = true; return; }
  if (h.kind === 'laser' && h.t < h.track) h.x = b.playerX;
  if (isWarning(h)) return;
  if (h.kind === 'bullet') {
    h.x += h.vx * dt;
    h.y += h.vy * dt;
    if (h.bounce) {
      if (h.x < a.left + h.r) { h.x = a.left + h.r; h.vx = Math.abs(h.vx); }
      if (h.x > arenaRight(a) - h.r) { h.x = arenaRight(a) - h.r; h.vx = -Math.abs(h.vx); }
      if (h.y < b.floorY + h.r) { h.y = b.floorY + h.r; h.vy = Math.abs(h.vy); }
      if (h.y > b.topY - h.r) { h.y = b.topY - h.r; h.vy = -Math.abs(h.vy); }
    } else if (h.wrap) {
      h.x = wrapIn(h.x, a);
    } else if (h.x < a.left - 40 || h.x > arenaRight(a) + 40) h.dead = true;
    if (h.y < b.bottomY - 60 || h.y > b.topY + 200) h.dead = true;
    if (h.blockedByCover && b.blockers) {
      for (const k of b.blockers) {
        if (h.y - h.r < k.y && h.y + h.r > k.y - k.h) {
          for (const o of [-a.width, 0, a.width]) if (h.x + o + h.r > k.x && h.x + o - h.r < k.x + k.w) { h.dead = true; break; }
        }
      }
    }
  } else if (h.kind === 'wave' || h.kind === 'blade' || (h.kind === 'laser' && h.vx !== 0)) {
    h.x += h.vx * dt;
    h.dist += Math.abs(h.vx) * dt;
    if (h.travel > 0 && h.dist >= h.travel) { h.dead = true; return; }
    if (h.wrap || h.kind === 'laser') h.x = wrapIn(h.x, a);
    else if (h.x < a.left - 80 || h.x > arenaRight(a) + 80) h.dead = true;
  }
}

/** Trifft die Gefahr die Figur (Mitte x, Füße y)? */
export function hitsPlayer(h: Hazard, px: number, py: number, arena: Arena = CLIMB_ARENA): boolean {
  if (isWarning(h) || h.dead) return false;
  const left = px - (HIT_W * body.scale), right = px + (HIT_W * body.scale);
  const bottom = py + 2, top = py + (BODY_H * body.scale) - 4;
  switch (h.kind) {
    case 'bullet': {
      const dx = h.wrap ? wrapDelta(px, h.x, arena.width) : h.x - px;
      const cx = Math.max(-(HIT_W * body.scale), Math.min((HIT_W * body.scale), dx));
      const cy = Math.max(bottom, Math.min(top, h.y));
      return (dx - cx) ** 2 + (h.y - cy) ** 2 < h.r * h.r;
    }
    case 'wave':
    case 'blade': {
      const dx = h.wrap ? wrapDelta(px, h.x, arena.width) : h.x - px;
      return Math.abs(dx) < h.w / 2 + (HIT_W * body.scale) && top > h.y0 && bottom < h.y1;
    }
    case 'laser':
      return Math.abs(wrapDelta(px, h.x, arena.width)) < h.w / 2 + (HIT_W * body.scale);
    case 'zone':
      return bottom < h.y1 && right > h.x0 && left < h.x1;
  }
}
