import { ZONE_LEFT_END, ZONE_RIGHT_START } from '../config/constants';
import type { Steer } from '../systems/physics';

export type Zone = 'left' | 'mid' | 'right';

/** Ordnet einen Anteil der Breite (0..1) einer Zone zu: 0–44 % links, 44–56 % Mitte, 56–100 % rechts. */
export function zoneFor(frac: number): Zone {
  if (frac < ZONE_LEFT_END) return 'left';
  if (frac < ZONE_RIGHT_START) return 'mid';
  return 'right';
}

/**
 * Lenkrichtung aus allen gehaltenen Zonen (Finger und Tasten).
 * Mittelstreifen oder beide Hälften gleichzeitig → senkrecht (0).
 */
export function steerFrom(zones: Iterable<Zone>): Steer {
  let l = false, r = false, m = false;
  for (const z of zones) {
    if (z === 'left') l = true;
    else if (z === 'right') r = true;
    else m = true;
  }
  if (m || (l && r)) return 0;
  if (l) return -1;
  if (r) return 1;
  return 0;
}
