/** Easter Eggs: reine Logik, ohne Einfluss auf Spielwerte. */

export const SIZE_FREE_ROUNDS = 2; // so viele volle Runden nach rechts ohne Wirkung
export const SIZE_MAX_STAGE = 5;
export const SIZE_STEP = 0.15; // +15 % Größe je Stufe
export const UNLOCK_TAPS = 10;
export const TITLE_TAPS = 7;
export const COIN_TAPS = 5;
export const KONAMI = ['ArrowUp', 'ArrowUp', 'ArrowDown', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'ArrowLeft', 'ArrowRight', 'b', 'a'];

/** Gespeicherte Schritte nach rechts (links zählt zurück). Obergrenze knapp unter der nächsten Runde,
 *  damit nach Stufe 5 erst eine volle Runde nach links die Figur wieder verkleinert. */
export function stepSize(steps: number, dir: number, count: number): number {
  const max = (SIZE_FREE_ROUNDS + SIZE_MAX_STAGE + 1) * count - 1;
  return Math.max(0, Math.min(max, steps + dir));
}

/** Größenstufe 0–5: nach 2 vollen Runden wächst die Figur pro weiterer Runde um eine Stufe. */
export function sizeStage(steps: number, count: number): number {
  return Math.max(0, Math.min(SIZE_MAX_STAGE, Math.floor(steps / count) - SIZE_FREE_ROUNDS));
}

export function sizeScale(stage: number): number {
  return 1 + Math.max(0, Math.min(SIZE_MAX_STAGE, stage)) * SIZE_STEP;
}

/** Aktuelle Körpergröße des Spielers im Lauf (Sprite und Trefferfläche). */
export const body = { scale: 1 };

/** Prüft, ob die letzten Tasten den Konami-Code ergeben. */
export function konamiHit(buf: string[]): boolean {
  if (buf.length < KONAMI.length) return false;
  const tail = buf.slice(-KONAMI.length);
  return tail.every((k, i) => k.toLowerCase() === KONAMI[i].toLowerCase());
}

/** Regenbogenfarbe der Figur (nur Optik). */
export function rainbow(t: number): string {
  return `hsl(${Math.floor((t * 120) % 360)}, 85%, 66%)`;
}
