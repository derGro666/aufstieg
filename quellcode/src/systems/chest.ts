import { wrapDelta } from './physics';

/** Berührt die Figur (Mitte x, Füße y, halbe Breite, Höhe) die Truhe auf der Plattform-Oberkante chestY? Truhe 44×34 E, 4 E Spielraum. */
export function chestTouch(px: number, py: number, hw: number, ph: number, cx: number, chestY: number): boolean {
  return Math.abs(wrapDelta(px, cx)) < hw + 22 + 4 && py < chestY + 34 + 4 && py + ph > chestY - 4;
}
