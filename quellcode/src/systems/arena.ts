import { FIELD_W } from '../config/constants';

/** Wrap-Bereich der Figur: Klettern 0..540, Bosskampf gezoomt z. B. −90..630. */
export interface Arena { left: number; width: number; }

export const CLIMB_ARENA: Arena = { left: 0, width: FIELD_W };

export const arenaRight = (a: Arena): number => a.left + a.width;
export const arenaMid = (a: Arena): number => a.left + a.width / 2;
/** Anteil 0..1 → x. */
export const at = (a: Arena, f: number): number => a.left + a.width * f;
/** x → Anteil 0..1. */
export const frac = (a: Arena, x: number): number => (x - a.left) / a.width;

export function wrapIn(x: number, a: Arena): number {
  return a.left + ((((x - a.left) % a.width) + a.width) % a.width);
}

export function clampIn(x: number, a: Arena, margin = 0): number {
  return Math.max(a.left + margin, Math.min(a.left + a.width - margin, x));
}
