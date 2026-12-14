import { BLINK_PERIOD, BLINK_ON } from '../config/constants';
import type { Platform } from './physics';

/** Blinkende Plattform: im Takt sichtbar/unsichtbar, trägt nur sichtbar. */
export function blinkVisibleAt(p: Platform, time: number): boolean {
  return ((time + p.phase) % BLINK_PERIOD) < BLINK_PERIOD * BLINK_ON;
}
