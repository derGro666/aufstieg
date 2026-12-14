import { FIELD_W, BOSS_FLOOR_OFFSET, BOSS_TOP_SCREEN_Y } from '../config/constants';
import type { Arena } from '../systems/arena';

/**
 * Zoom-Kamera für den Bosskampf. Gezoomt wird nur die Welt-Ebene, um den Drehpunkt
 * (Mitte, Bossboden). "sy" ist die Bildschirm-y der Welt bei Zoom 1 (y nach unten).
 */
export const PIVOT_X = FIELD_W / 2;

export const pivotY = (H: number): number => H - BOSS_FLOOR_OFFSET;

export function worldToScreen(H: number, zoom: number, x: number, sy: number): { x: number; y: number } {
  const py = pivotY(H);
  return { x: PIVOT_X + (x - PIVOT_X) * zoom, y: py + (sy - py) * zoom };
}

export function screenToWorld(H: number, zoom: number, x: number, y: number): { x: number; sy: number } {
  const py = pivotY(H);
  return { x: PIVOT_X + (x - PIVOT_X) / zoom, sy: py + (y - py) / zoom };
}

/** Sichtbarer Bereich in Welt-x und "sy" (Bildschirm bei Zoom 1). */
export function visibleRange(H: number, zoom: number): { left: number; right: number; top: number; bottom: number } {
  const a = screenToWorld(H, zoom, 0, 0);
  const b = screenToWorld(H, zoom, FIELD_W, H);
  return { left: a.x, right: b.x, top: a.sy, bottom: b.sy };
}

/** Arena = sichtbare Breite: Der Bildschirmrand ist die Wrap-Kante. */
export function arenaFor(zoom: number): Arena {
  return { left: PIVOT_X - PIVOT_X / zoom, width: FIELD_W / zoom };
}

/** Welt-y der Oberkante des Kampfbereichs (Bildschirm-y 120). */
export function topWorldY(floorY: number, H: number, zoom: number): number {
  return floorY + (pivotY(H) - BOSS_TOP_SCREEN_Y) / zoom;
}

export const ease = (k: number): number => { const c = Math.max(0, Math.min(1, k)); return c * c * (3 - 2 * c); };
