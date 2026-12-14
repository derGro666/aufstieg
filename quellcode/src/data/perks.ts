export type Rarity = 'common' | 'rare' | 'epic';
export type PerkGroup = 'Angriff' | 'Abwehr' | 'Bewegung' | 'Münzen';

export interface PerkDef {
  id: string;
  name: string;
  group: PerkGroup;
  rarity: Rarity;
  max: number;
  text: string;
  /** Nur für diesen Charakter (Charakter-Perk). */
  only?: string;
}

export const PERKS: PerkDef[] = [
  { id: 'schnellfeuer', name: 'Schnellfeuer', group: 'Angriff', rarity: 'common', max: 3, text: '+20 % Feuerrate' },
  { id: 'wucht', name: 'Wucht', group: 'Angriff', rarity: 'common', max: 3, text: '+25 % Schaden' },
  { id: 'weitblick', name: 'Weitblick', group: 'Angriff', rarity: 'common', max: 3, text: '+20 % Reichweite' },
  { id: 'durchschlag', name: 'Durchschlag', group: 'Angriff', rarity: 'rare', max: 3, text: 'Geschosse treffen 1 Ziel mehr' },
  { id: 'doppelschuss', name: 'Doppelschuss', group: 'Angriff', rarity: 'rare', max: 3, text: 'Jeder 4. Schuss feuert doppelt' },
  { id: 'kritisch', name: 'Kritisch', group: 'Angriff', rarity: 'rare', max: 3, text: '15 % Chance auf doppelten Schaden' },
  { id: 'ruhigeHand', name: 'Ruhige Hand', group: 'Angriff', rarity: 'rare', max: 3, text: 'Fokus +50 %, lädt 0,1 s schneller' },
  { id: 'stampfer', name: 'Stampfer', group: 'Angriff', rarity: 'rare', max: 3, text: 'Draufspringen löst eine Schockwelle aus (20 Schaden)' },
  { id: 'zaehigkeit', name: 'Zähigkeit', group: 'Abwehr', rarity: 'rare', max: 2, text: '+1 maximales Herz, sofort geheilt' },
  { id: 'atempause', name: 'Atempause', group: 'Abwehr', rarity: 'common', max: 3, text: '+0,5 s Unverwundbarkeit nach Treffer' },
  { id: 'schild', name: 'Schild', group: 'Abwehr', rarity: 'epic', max: 1, text: 'Blockt einen Treffer, lädt in 20 s nach' },
  { id: 'zweitesLeben', name: 'Zweites Leben', group: 'Abwehr', rarity: 'epic', max: 1, text: 'Einmal: Tod durch Herzen wird zu 1 Herz' },
  { id: 'federkraft', name: 'Federkraft', group: 'Bewegung', rarity: 'common', max: 3, text: 'Federn tragen +20 % höher' },
  { id: 'flinkheit', name: 'Flinkheit', group: 'Bewegung', rarity: 'common', max: 3, text: '+15 % Seitentempo' },
  { id: 'rettungsfeder', name: 'Rettungsfeder', group: 'Bewegung', rarity: 'epic', max: 1, text: 'Fängt einen Absturz pro Abschnitt ab' },
  { id: 'magnet', name: 'Magnet', group: 'Münzen', rarity: 'common', max: 3, text: 'Münzen werden aus 120 E angezogen' },
  { id: 'glueckspilz', name: 'Glückspilz', group: 'Münzen', rarity: 'common', max: 3, text: '+25 % Münzen' },
  { id: 'zinsen', name: 'Zinsen', group: 'Münzen', rarity: 'rare', max: 3, text: 'Nach jedem Boss +10 % der Run-Münzen' },
  // Charakter-Perks (je einer, selten)
  { id: 'treffsicher', name: 'Treffsicher', group: 'Angriff', rarity: 'rare', max: 1, only: 'pip', text: 'Schüsse lenken ins Ziel, +15 % Schaden' },
  { id: 'grosserRing', name: 'Großer Ring', group: 'Angriff', rarity: 'rare', max: 1, only: 'brocken', text: 'Schockring +40 % Reichweite' },
  { id: 'breitstrahl', name: 'Breitstrahl', group: 'Angriff', rarity: 'rare', max: 1, only: 'funke', text: 'Strahl doppelt so breit, +20 % Schaden' },
  { id: 'dritteDrohne', name: 'Dritte Drohne', group: 'Angriff', rarity: 'rare', max: 1, only: 'schwarm', text: 'Eine dritte Drohne kämpft mit' },
  { id: 'faecher', name: 'Fächer', group: 'Angriff', rarity: 'rare', max: 1, only: 'feder', text: '+2 Kugeln pro Schrotschuss' },
];

export function perkDef(id: string): PerkDef {
  const p = PERKS.find(q => q.id === id);
  if (!p) throw new Error(`Perk unbekannt: ${id}`);
  return p;
}

export const RARITY_ODDS: Record<'chest' | 'boss', Record<Rarity, number>> = {
  chest: { common: 0.75, rare: 0.22, epic: 0.03 },
  boss: { common: 0.55, rare: 0.35, epic: 0.10 },
};

export const RARITY_NAME: Record<Rarity, string> = { common: 'gewöhnlich', rare: 'selten', epic: 'episch' };
export const RARITY_COLOR: Record<Rarity, string> = { common: '#8D99AE', rare: '#3A86FF', epic: '#B5179E' };
