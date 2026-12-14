export type PlatKind = 'normal' | 'moving' | 'fragile' | 'half' | 'blink' | 'boss';
export type EnemyType = 'schwebling' | 'pendler' | 'schuetze' | 'stachel';

export interface SectionDef {
  name: string;
  bg: string; // heller Pastellton
  shape: string; // große ruhige Formen, ca. 8 % Kontrast
  accent: string;
  newKind: PlatKind | null;
  /** Anteil beweglicher und Halbsprung-Plattformen im Hauptweg (Anfang, Ende des Abschnitts). */
  moving: [number, number];
  half: [number, number];
  /** Zusatzplattformen: Anteil zerbrechlich / blinkend. */
  fragile: number;
  blink: number;
  enemies: EnemyType[];
}

export const SECTIONS: SectionDef[] = [
  { name: 'Morgen', bg: '#FFF4E0', shape: '#F6E4C4', accent: '#FFB38A', newKind: 'normal',
    moving: [0, 0], half: [0, 0], fragile: 0, blink: 0, enemies: ['schwebling'] },
  { name: 'Wald', bg: '#DFF3E4', shape: '#C9E6D0', accent: '#5E8C5A', newKind: 'moving',
    moving: [0.25, 0.5], half: [0, 0], fragile: 0, blink: 0, enemies: ['schwebling', 'pendler'] },
  { name: 'Dämmerung', bg: '#ECE4F7', shape: '#DCD0EE', accent: '#8A63C9', newKind: 'fragile',
    moving: [0.2, 0.3], half: [0, 0], fragile: 0.7, blink: 0, enemies: ['schwebling', 'pendler', 'schuetze'] },
  { name: 'Nacht', bg: '#DCE3F0', shape: '#C8D2E5', accent: '#3A5BA0', newKind: 'half',
    moving: [0.2, 0.3], half: [0.15, 0.3], fragile: 0.4, blink: 0, enemies: ['schwebling', 'pendler', 'schuetze', 'stachel'] },
  { name: 'Gipfel', bg: '#F2F7FA', shape: '#DFEAF0', accent: '#4FC3D9', newKind: 'blink',
    moving: [0.25, 0.35], half: [0.15, 0.25], fragile: 0.3, blink: 0.6, enemies: ['schwebling', 'pendler', 'schuetze', 'stachel'] },
];

/** Endlosmodus „Über den Wolken“: alles gemischt, schwierige Arten steigen pro Stufe. */
export function endlessSection(stage: number): SectionDef {
  const hues = ['#FDEDEC', '#EAF4FB', '#FEF9E7', '#E8F8F5', '#F4ECF7', '#FBEEE6'];
  const bg = hues[(stage - 1) % hues.length];
  const s = Math.min(stage, 6);
  return {
    name: `Über den Wolken ${stage}`, bg, shape: shade(bg, -0.07), accent: '#7FA7C9', newKind: null,
    moving: [0.3, Math.min(0.55, 0.35 + 0.04 * s)], half: [0.15, Math.min(0.35, 0.2 + 0.03 * s)],
    fragile: 0.35, blink: 0.35, enemies: ['schwebling', 'pendler', 'schuetze', 'stachel'],
  };
}

export function sectionDef(index: number): SectionDef {
  return index < SECTIONS.length ? SECTIONS[index] : endlessSection(index - SECTIONS.length + 1);
}

/** Hellt (amount > 0) oder dunkelt (amount < 0) eine Hex-Farbe ab. */
export function shade(hex: string, amount: number): string {
  const n = parseInt(hex.slice(1), 16);
  const ch = [(n >> 16) & 255, (n >> 8) & 255, n & 255].map(c => {
    const v = amount < 0 ? c * (1 + amount) : c + (255 - c) * amount;
    return Math.round(Math.max(0, Math.min(255, v)));
  });
  return '#' + ch.map(c => c.toString(16).padStart(2, '0')).join('');
}
