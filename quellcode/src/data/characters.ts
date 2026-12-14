export type CharId = 'pip' | 'brocken' | 'funke' | 'schwarm' | 'feder';
export type WeaponKind = 'shot' | 'ring' | 'beam' | 'drones' | 'spread';

export interface CharacterDef {
  id: CharId;
  name: string;
  role: string;
  weapon: WeaponKind;
  weaponName: string;
  damage: number;
  rate: number; // Schüsse pro Sekunde
  range: number; // E, 0 = ganzer Bildschirm
  hearts: number;
  passive: string;
  stompDamage: number;
  focusTime: number;
  focusBonus: number;
  climbJumpMult: number; // Sprunghöhe beim Klettern
  sideMult: number;
  unlock: { coins: number; boss?: number; section?: number; text: string };
  /** Perks, die bei diesem Charakter nicht wirken. */
  excludePerks: string[];
  ownPerk: string;
  /** Eigene Farbe (normal / Dark Mode), Begleiter (Drohnen) optional. */
  color: string;
  neon: string;
  companion?: string;
  companionNeon?: string;
}

export const CHARACTERS: CharacterDef[] = [
  { id: 'pip', name: 'Pip', role: 'Allrounder', weapon: 'shot', weaponName: 'Einzelschuss',
    damage: 10, rate: 3, range: 450, hearts: 3, passive: 'keine',
    stompDamage: 20, focusTime: 0.4, focusBonus: 0.5, climbJumpMult: 1, sideMult: 1,
    unlock: { coins: 0, text: 'Start' }, excludePerks: [], ownPerk: 'treffsicher',
    color: '#4CBF6B', neon: '#39FF6A' },
  { id: 'brocken', name: 'Brocken', role: 'Nahkampf', weapon: 'ring', weaponName: 'Schockring',
    damage: 35, rate: 1.6, range: 110, hearts: 5, passive: 'Aufsprung-Schaden 60 statt 20, auch auf Bosse',
    stompDamage: 60, focusTime: 0.4, focusBonus: 0.5, climbJumpMult: 1, sideMult: 1,
    unlock: { coins: 300, text: '300 Münzen' }, excludePerks: ['durchschlag', 'doppelschuss'], ownPerk: 'grosserRing',
    color: '#3A6BB0', neon: '#2E9BFF' },
  { id: 'funke', name: 'Funke', role: 'Fernkampf', weapon: 'beam', weaponName: 'Strahl',
    damage: 18, rate: 1.5, range: 0, hearts: 2, passive: 'Fokus nach 0,2 s statt 0,4 s und +100 % statt +50 %',
    stompDamage: 20, focusTime: 0.2, focusBonus: 1.0, climbJumpMult: 1, sideMult: 1,
    unlock: { coins: 500, boss: 2, text: 'Boss 2 besiegt, 500 Münzen' }, excludePerks: ['weitblick', 'durchschlag'], ownPerk: 'breitstrahl',
    color: '#FFD000', neon: '#FFF21F' },
  { id: 'schwarm', name: 'Schwarm', role: 'Drohnen', weapon: 'drones', weaponName: '2 Drohnen',
    damage: 6, rate: 2, range: 350, hearts: 3, passive: 'Eine Drohne fängt alle 8 s ein Geschoss ab',
    stompDamage: 20, focusTime: 0.4, focusBonus: 0.5, climbJumpMult: 1, sideMult: 1,
    unlock: { coins: 800, text: '800 Münzen' }, excludePerks: [], ownPerk: 'dritteDrohne',
    color: '#E5393B', neon: '#FF2B3A', companion: '#FF8CC6', companionNeon: '#FF3DD5' },
  { id: 'feder', name: 'Feder', role: 'Beweglich', weapon: 'spread', weaponName: 'Schrotschuss',
    damage: 7, rate: 1.5, range: 250, hearts: 3, passive: '+20 % Sprunghöhe beim Klettern, +15 % Seitentempo',
    stompDamage: 20, focusTime: 0.4, focusBonus: 0.5, climbJumpMult: 1.2, sideMult: 1.15,
    unlock: { coins: 800, section: 3, text: 'Abschnitt 3 erreicht, 800 Münzen' }, excludePerks: [], ownPerk: 'faecher',
    color: '#4A2A80', neon: '#B54DFF' },
];

export function charDef(id: CharId): CharacterDef {
  return CHARACTERS.find(c => c.id === id) ?? CHARACTERS[0];
}

