export interface ChallengeDef { id: string; text: string; color: string; colorName: string; }

/** Herausforderungen schalten Farben für die Figur frei. */
export const CHALLENGES: ChallengeDef[] = [
  { id: 'boss1clean', text: 'Boss 1 ohne Treffer', color: '#BDF2D5', colorName: 'Minze' },
  { id: 'boss2clean', text: 'Boss 2 ohne Treffer', color: '#D9C8F5', colorName: 'Lavendel' },
  { id: 'nocoin1000', text: '1.000 m ohne Münze', color: '#FFE08A', colorName: 'Sonne' },
  { id: 'stomp10', text: '10 Gegner in einem Run per Draufspringen', color: '#FFB4A2', colorName: 'Koralle' },
  { id: 'section3', text: 'Abschnitt 3 erreichen', color: '#A8DAFF', colorName: 'Himmel' },
  { id: 'summit', text: 'Den Gipfel erreichen', color: '#FFD23F', colorName: 'Gipfelgold' },
];

export const DEFAULT_COLOR = '#FFFFFF';
