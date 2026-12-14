export type UpgradeId = 'herz' | 'schaden' | 'feuerrate' | 'muenzwert' | 'federglueck' | 'neuwurf' | 'startperk' | 'vierteKarte' | 'aufzug';

export interface UpgradeDef {
  id: UpgradeId;
  name: string;
  max: number;
  text: string;
  base: number;
  fixed?: number[]; // feste Preise (Aufzug)
}

export const UPGRADES: UpgradeDef[] = [
  { id: 'herz', name: 'Herz', max: 3, text: '+1 Start-Herz', base: 150 },
  { id: 'schaden', name: 'Schaden', max: 10, text: '+5 % Schaden', base: 50 },
  { id: 'feuerrate', name: 'Feuerrate', max: 10, text: '+4 % Feuerrate', base: 50 },
  { id: 'muenzwert', name: 'Münzwert', max: 5, text: '+10 % Münzen', base: 80 },
  { id: 'federglueck', name: 'Federglück', max: 3, text: '+20 % Federn', base: 60 },
  { id: 'neuwurf', name: 'Neu würfeln', max: 2, text: '+1 Neuwurf pro Run', base: 200 },
  { id: 'startperk', name: 'Startperk', max: 1, text: 'Run beginnt mit einem gewöhnlichen Perk', base: 400 },
  { id: 'vierteKarte', name: 'Vierte Karte', max: 1, text: 'Perk-Wahl mit 4 statt 3 Karten', base: 1500 },
  { id: 'aufzug', name: 'Aufzug', max: 3, text: 'Start in Abschnitt 2 / 3 / 4', base: 600, fixed: [600, 1500, 3000] },
];

export const COST_GROWTH = 1.45;
