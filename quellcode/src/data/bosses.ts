import type { ArenaPlatDef } from '../systems/arenaPlatforms';

/**
 * Bossmuster als Daten: Jeder Boss ist eine Liste von Kombinationen aus Schritten.
 * Positionen sind immer Anteile der Arenabreite oder relativ zur Figur, nie feste 540er-Werte.
 * Dauern sind Rohwerte ohne Phasentempo (Zielbereich 5,5–9,5 s je Kombination).
 */
export type SwingBand = 'high' | 'low' | 'plat';

export type Step =
  | { a: 'wait'; dur: number }
  | { a: 'stomp'; warn: number; sit?: number; loop?: boolean; debris?: number; body?: number }
  | { a: 'rain'; n: number; warn: number; fall: number; dur: number }
  | { a: 'hop'; n: number; warn: number }
  | { a: 'swing'; band: SwingBand; warn: number; cross: number; dur: number; stick?: number; body?: number }
  | { a: 'cross'; warn: number; cross: number; dur: number }
  | { a: 'blades'; warn: number; active: number; dur: number }
  | { a: 'laser'; n: number; warn: number; dur: number }
  | { a: 'ring'; n: number; speed: number; warn: number; dur: number }
  | { a: 'curtain'; warn: number; fall: number; dur: number; double?: boolean }
  | { a: 'glow'; warn: number; active: number; dur: number; laser?: boolean }
  | { a: 'grid'; warn: number; dur: number; second?: boolean }
  | { a: 'aimed'; n: number; speed: number; warn: number; dur: number; body?: number }
  | { a: 'dive'; warn: number; dur: number; body?: number }
  | { a: 'dive2'; warn: number; dur: number }
  | { a: 'beam'; warn: number; dur: number; back?: boolean }
  | { a: 'swap'; dur: number }
  | { a: 'charge'; warn: number; active: number; dur: number }
  | { a: 'mirror'; n: number; speed: number; life: number; warn: number; dur: number }
  | { a: 'chase'; warn: number; gap: number; dur: number }
  | { a: 'par'; steps: Step[] };

export type BossShape = 'block' | 'pendel' | 'auge' | 'zwillinge' | 'kristall';

export interface BossDef {
  id: number; // 0–4
  name: string;
  shape: BossShape;
  teaches: string;
  r: number;
  combos: Step[][];
  combos2: Step[][]; // ab 50 % Leben
  combos3?: Step[][]; // Gipfelwächter ab 30 %
  phase3At?: number;
  arena?: ArenaPlatDef[];
  phaseText?: string[]; // [Phase 2, Phase 3]
  bodies?: number[]; // Körperzahl je Phase
  tiredAt: 'here' | 'mid'; // Ermüdung an Ort und Stelle oder in der Mitte
  splitR?: number; // Radius der Splitter
  zoom?: number;
  firstHint?: { step: Step['a']; id: string; text: string };
}

const W = (dur: number): Step => ({ a: 'wait', dur });

/** Dauer eines Schritts (roh, ohne Phasentempo). */
export function stepDuration(s: Step): number {
  switch (s.a) {
    case 'stomp': return s.warn + 0.16 + (s.sit ?? 0.5) + 0.5;
    case 'hop': return s.n * (s.warn + 0.35 + 0.2);
    case 'par': return Math.max(...s.steps.map(stepDuration));
    default: return s.dur;
  }
}

export const comboDuration = (c: Step[]): number => c.reduce((t, s) => t + stepDuration(s), 0);

const plat = (f: number, h: number, w: number, kind: ArenaPlatDef['kind'], extra: Partial<ArenaPlatDef> = {}): ArenaPlatDef => ({ f, h, w, kind, ...extra });

export const BOSSES: BossDef[] = [
  {
    id: 0, name: 'Der Block', shape: 'block', teaches: 'Über Bodenwellen springen', r: 56, tiredAt: 'here',
    phaseText: ['Wellen laufen jetzt um die Arena'],
    combos: [
      [{ a: 'stomp', warn: 0.85 }, W(0.5), { a: 'rain', n: 4, warn: 0.8, fall: 3.0, dur: 1.6 }, { a: 'stomp', warn: 0.85 }, W(0.6)],
      [{ a: 'hop', n: 3, warn: 0.65 }, W(0.4), { a: 'rain', n: 4, warn: 0.75, fall: 3.0, dur: 1.4 }, { a: 'stomp', warn: 0.8 }, W(0.5)],
    ],
    combos2: [
      [{ a: 'stomp', warn: 0.75 }, { a: 'stomp', warn: 0.65, loop: true }, W(0.6), { a: 'rain', n: 5, warn: 0.7, fall: 3.0, dur: 1.4 }, W(0.4)],
      [{ a: 'hop', n: 4, warn: 0.6 }, { a: 'stomp', warn: 0.7, loop: true, debris: 2 }, W(1.0)],
    ],
    firstHint: { step: 'hop', id: 'hop', text: 'Hopser: Nicht unter den Schatten stellen!' },
  },
  {
    id: 1, name: 'Das Pendel', shape: 'pendel', teaches: 'Im richtigen Moment stehen bleiben', r: 48, tiredAt: 'mid',
    phaseText: ['Die Klinge schwingt jetzt doppelt'],
    arena: [plat(0.25, 170, 120, 'moving', { amp: 60, period: 3.2, dir: 1 }), plat(0.75, 170, 120, 'moving', { amp: 60, period: 3.2, dir: -1 })],
    combos: [
      [{ a: 'swing', band: 'high', warn: 0.85, cross: 1.2, dur: 2.3 }, { a: 'blades', warn: 0.85, active: 1.3, dur: 2.4 }, { a: 'swing', band: 'plat', warn: 0.85, cross: 1.2, dur: 2.3 }, W(0.5)],
      [{ a: 'blades', warn: 0.85, active: 1.3, dur: 2.2 }, { a: 'swing', band: 'plat', warn: 0.85, cross: 1.2, dur: 2.1 }, { a: 'swing', band: 'high', warn: 0.85, cross: 1.2, dur: 2.1 }, W(0.6)],
    ],
    combos2: [
      [{ a: 'swing', band: 'low', warn: 0.75, cross: 1.1, dur: 2.9, stick: 1.0 }, { a: 'cross', warn: 0.8, cross: 1.3, dur: 2.6 }, { a: 'blades', warn: 0.75, active: 1.2, dur: 2.0 }, W(0.3)],
      [{ a: 'swing', band: 'plat', warn: 0.75, cross: 1.1, dur: 1.9 }, { a: 'cross', warn: 0.8, cross: 1.3, dur: 2.6 }, { a: 'swing', band: 'low', warn: 0.75, cross: 1.1, dur: 2.9, stick: 1.0 }, W(0.3)],
    ],
    firstHint: { step: 'cross', id: 'cross', text: 'Zwei Klingen: in der Mitte einmal hoch springen!' },
  },
  {
    id: 2, name: 'Das Auge', shape: 'auge', teaches: 'Seitlich ausweichen, Lücken lesen', r: 56, tiredAt: 'mid',
    phaseText: ['Das Auge sieht jetzt doppelt'],
    arena: [plat(0.2, 190, 110, 'fragile'), plat(0.5, 190, 110, 'fragile'), plat(0.8, 190, 110, 'fragile')],
    combos: [
      [{ a: 'laser', n: 1, warn: 0.9, dur: 1.8 }, { a: 'ring', n: 36, speed: 180, warn: 0.7, dur: 2.4 }, { a: 'laser', n: 1, warn: 0.85, dur: 1.8 }, W(0.8)],
      [{ a: 'curtain', warn: 0.9, fall: 2.8, dur: 3.4 }, { a: 'laser', n: 1, warn: 0.85, dur: 1.7 }, { a: 'glow', warn: 0.9, active: 2.0, dur: 3.2 }, W(0.4)],
    ],
    combos2: [
      [{ a: 'grid', warn: 0.9, dur: 1.6 }, { a: 'grid', warn: 0.7, dur: 1.6, second: true }, { a: 'ring', n: 40, speed: 190, warn: 0.6, dur: 1.8 }, { a: 'laser', n: 2, warn: 0.8, dur: 1.7 }, W(0.3)],
      [{ a: 'glow', warn: 0.9, active: 2.0, dur: 3.2, laser: true }, { a: 'curtain', warn: 0.9, fall: 2.8, dur: 3.8, double: true }, W(0.4)],
    ],
    firstHint: { step: 'glow', id: 'glow', text: 'Bodenglut: auf eine Plattform – loslassen über der Plattform!' },
  },
  {
    id: 3, name: 'Die Zwillinge', shape: 'zwillinge', teaches: 'Screen-Wrap als Fluchtweg', r: 40, tiredAt: 'here',
    bodies: [2, 2, 2], phaseText: ['Beide greifen jetzt gleichzeitig an'],
    arena: [plat(0.3, 140, 110, 'half'), plat(0.7, 140, 110, 'half')],
    combos: [
      [{ a: 'aimed', n: 3, speed: 340, warn: 0.7, dur: 1.9 }, { a: 'dive', warn: 0.85, dur: 2.4 }, { a: 'swap', dur: 0.3 }, { a: 'aimed', n: 3, speed: 340, warn: 0.7, dur: 1.9 }, { a: 'dive', warn: 0.85, dur: 2.2 }],
      [{ a: 'beam', warn: 0.9, dur: 3.6 }, { a: 'swap', dur: 0.3 }, { a: 'aimed', n: 4, speed: 340, warn: 0.7, dur: 2.0 }, { a: 'dive', warn: 0.85, dur: 2.2 }],
    ],
    combos2: [
      [{ a: 'par', steps: [{ a: 'aimed', n: 3, speed: 340, warn: 0.8, dur: 2.6 }, { a: 'dive', warn: 0.8, dur: 2.6 }] }, { a: 'swap', dur: 0.3 }, { a: 'beam', warn: 0.8, dur: 5.8, back: true }],
      [{ a: 'dive2', warn: 0.8, dur: 2.6 }, { a: 'par', steps: [{ a: 'aimed', n: 3, speed: 340, warn: 0.75, dur: 2.6 }, { a: 'dive', warn: 0.75, dur: 2.6 }] }, { a: 'swap', dur: 0.3 }, { a: 'aimed', n: 4, speed: 340, warn: 0.6, dur: 1.6 }],
    ],
    firstHint: { step: 'beam', id: 'beam', text: 'Lauf vor dem Strahl her – durch den Rand!' },
  },
  {
    id: 4, name: 'Der Gipfelwächter', shape: 'kristall', teaches: 'Alles zusammen', r: 58, tiredAt: 'mid', phase3At: 0.3,
    bodies: [1, 1, 3], splitR: 34, phaseText: ['Der Boden lädt sich auf', 'Der Wächter zerspringt!'],
    arena: [plat(0.125, 180, 110, 'blink', { group: 0 }), plat(0.375, 180, 110, 'blink', { group: 1 }), plat(0.625, 180, 110, 'blink', { group: 0 }), plat(0.875, 180, 110, 'blink', { group: 1 })],
    combos: [
      [{ a: 'charge', warn: 0.9, active: 1.6, dur: 2.0 }, { a: 'mirror', n: 2, speed: 220, life: 4.5, warn: 0.7, dur: 2.6 }, { a: 'laser', n: 1, warn: 0.9, dur: 2.0 }, W(0.6)],
      [{ a: 'laser', n: 1, warn: 0.85, dur: 1.6 }, { a: 'charge', warn: 0.9, active: 1.6, dur: 2.2 }, { a: 'laser', n: 1, warn: 0.8, dur: 1.6 }, { a: 'mirror', n: 2, speed: 220, life: 4, warn: 0.7, dur: 2.0 }],
    ],
    combos2: [
      [{ a: 'chase', warn: 0.8, gap: 0.45, dur: 2.8 }, { a: 'mirror', n: 3, speed: 240, life: 4.5, warn: 0.65, dur: 2.0 }, { a: 'laser', n: 2, warn: 0.75, dur: 1.8 }, W(0.4)],
      [{ a: 'mirror', n: 2, speed: 240, life: 4.5, warn: 0.65, dur: 1.6 }, { a: 'charge', warn: 0.8, active: 1.5, dur: 2.0 }, { a: 'laser', n: 2, warn: 0.75, dur: 1.8 }, { a: 'ring', n: 36, speed: 180, warn: 0.6, dur: 1.8 }],
    ],
    combos3: [
      [{ a: 'stomp', warn: 0.8, body: 0 }, { a: 'swing', band: 'high', warn: 0.75, cross: 1.1, dur: 2.0, body: 1 }, { a: 'par', steps: [{ a: 'laser', n: 1, warn: 0.8, dur: 2.2 }, { a: 'dive', warn: 0.8, dur: 2.2, body: 0 }] }, W(0.4)],
      [{ a: 'chase', warn: 0.8, gap: 0.45, dur: 2.8 }, { a: 'par', steps: [{ a: 'swing', band: 'low', warn: 0.75, cross: 1.1, dur: 2.2, body: 1 }, { a: 'laser', n: 1, warn: 0.8, dur: 2.0 }] }, { a: 'stomp', warn: 0.8, body: 0 }, W(0.3)],
    ],
  },
];
