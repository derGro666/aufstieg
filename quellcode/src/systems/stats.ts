import { SIDE_MAX } from '../config/constants';
import type { CharacterDef } from '../data/characters';
import type { UpgradeId } from '../data/upgrades';

export type PerkStacks = Record<string, number>;
export type UpgradeLevels = Partial<Record<UpgradeId, number>>;

/** Alle Werte eines Runs, berechnet aus Charakter, Perks und Werkstatt. */
export interface RunStats {
  damage: number;
  rate: number; // Schüsse pro Sekunde
  range: number; // 0 = ganzer Bildschirm
  pierce: number; // zusätzliche Ziele pro Geschoss
  doubleEvery: number; // 0 = aus, sonst jeder n-te Schuss doppelt
  critChance: number;
  focusTime: number;
  focusBonus: number;
  stompDamage: number;
  stompShock: number; // Schaden der Schockwelle beim Draufspringen
  maxHearts: number;
  invuln: number; // Zusatzzeit
  shield: boolean;
  secondLife: boolean;
  springMult: number; // Höhe
  jumpMult: number; // Sprunghöhe Klettern
  sideMult: number;
  rescue: boolean;
  magnet: number; // Radius
  coinMult: number;
  interest: number;
  homing: boolean;
  beamWidth: number;
  drones: number;
  pellets: number;
}

const n = (o: PerkStacks | UpgradeLevels, k: string) => (o as Record<string, number | undefined>)[k] ?? 0;

export function computeStats(c: CharacterDef, perks: PerkStacks, up: UpgradeLevels): RunStats {
  let dmgMult = (1 + 0.25 * n(perks, 'wucht')) * (1 + 0.05 * n(up, 'schaden'));
  if (n(perks, 'treffsicher')) dmgMult *= 1.15;
  if (n(perks, 'breitstrahl')) dmgMult *= 1.2;
  let range = c.range * (1 + 0.2 * n(perks, 'weitblick'));
  if (n(perks, 'grosserRing')) range *= 1.4;
  const dbl = n(perks, 'doppelschuss');
  return {
    damage: c.damage * dmgMult,
    rate: c.rate * (1 + 0.2 * n(perks, 'schnellfeuer')) * (1 + 0.04 * n(up, 'feuerrate')),
    range,
    pierce: n(perks, 'durchschlag'),
    doubleEvery: dbl ? 5 - dbl : 0,
    critChance: 0.15 * n(perks, 'kritisch'),
    focusTime: Math.max(0.1, c.focusTime - 0.1 * n(perks, 'ruhigeHand')),
    focusBonus: c.focusBonus + 0.5 * n(perks, 'ruhigeHand'),
    stompDamage: c.stompDamage,
    stompShock: 20 * n(perks, 'stampfer'),
    maxHearts: c.hearts + n(up, 'herz') + n(perks, 'zaehigkeit'),
    invuln: 0.5 * n(perks, 'atempause'),
    shield: n(perks, 'schild') > 0,
    secondLife: n(perks, 'zweitesLeben') > 0,
    springMult: 1 + 0.2 * n(perks, 'federkraft'),
    jumpMult: c.climbJumpMult,
    sideMult: c.sideMult * (1 + 0.15 * n(perks, 'flinkheit')),
    rescue: n(perks, 'rettungsfeder') > 0,
    magnet: n(perks, 'magnet') ? 120 * (1 + 0.25 * (n(perks, 'magnet') - 1)) : 0,
    coinMult: (1 + 0.25 * n(perks, 'glueckspilz')) * (1 + 0.1 * n(up, 'muenzwert')),
    interest: 0.1 * n(perks, 'zinsen'),
    homing: n(perks, 'treffsicher') > 0,
    beamWidth: n(perks, 'breitstrahl') ? 2 : 1,
    drones: c.weapon === 'drones' ? 2 + n(perks, 'dritteDrohne') : 0,
    pellets: c.weapon === 'spread' ? 3 + 2 * n(perks, 'faecher') : 1,
  };
}

// ───────────────────────── Perk-Karten mit Werten (vorher → nachher) ─────────────────────────

const f = (v: number, d = 0): string => v.toFixed(d).replace('.', ',');
const pct = (v: number): string => `${Math.round(v * 100)} %`;

type Fmt = (b: RunStats, a: RunStats) => string;
const arrow = (label: string, b: string, a: string): string => `${label} ${b} → ${a}`;

const PREVIEW: Record<string, Fmt> = {
  schnellfeuer: (b, a) => arrow('Feuerrate', f(b.rate, 1), `${f(a.rate, 1)} /s`),
  wucht: (b, a) => arrow('Schaden', f(b.damage, 1), f(a.damage, 1)),
  weitblick: (b, a) => (b.range === 0 ? 'Reichweite: ganzer Bildschirm (bleibt)' : arrow('Reichweite', f(b.range), `${f(a.range)} E`)),
  durchschlag: (b, a) => arrow('Ziele pro Schuss', f(1 + b.pierce), f(1 + a.pierce)),
  doppelschuss: (b, a) => arrow('Doppelschuss', b.doubleEvery ? `jeder ${b.doubleEvery}.` : 'aus', `jeder ${a.doubleEvery}. Schuss`),
  kritisch: (b, a) => arrow('Krit-Chance', pct(b.critChance), pct(a.critChance)),
  ruhigeHand: (b, a) => `Fokus +${pct(b.focusBonus)} → +${pct(a.focusBonus)}, ${f(b.focusTime, 1)} → ${f(a.focusTime, 1)} s`,
  stampfer: (b, a) => arrow('Schockwelle', f(b.stompShock), `${f(a.stompShock)} (Klettern ×4)`),
  zaehigkeit: (b, a) => arrow('Herzen', f(b.maxHearts), f(a.maxHearts)),
  atempause: (b, a) => arrow('Schutzzeit nach Treffer', `+${f(b.invuln, 1)}`, `+${f(a.invuln, 1)} s`),
  schild: () => 'Schild: aus → blockt 1 Treffer, lädt in 20 s',
  zweitesLeben: () => 'Zweites Leben: aus → 1× bereit',
  federkraft: (b, a) => arrow('Federhöhe', `×${f(b.springMult, 1)}`, `×${f(a.springMult, 1)}`),
  flinkheit: (b, a) => arrow('Seitentempo', f(SIDE_MAX * b.sideMult), `${f(SIDE_MAX * a.sideMult)} E/s`),
  rettungsfeder: () => 'Rettungsfeder: aus → 1 Absturz pro Abschnitt',
  magnet: (b, a) => arrow('Magnet-Radius', f(b.magnet), `${f(a.magnet)} E`),
  glueckspilz: (b, a) => arrow('Münzwert', `×${f(b.coinMult, 2)}`, `×${f(a.coinMult, 2)}`),
  zinsen: (b, a) => arrow('Zinsen nach Boss', pct(b.interest), pct(a.interest)),
  treffsicher: (b, a) => arrow('Schaden', f(b.damage, 1), `${f(a.damage, 1)} + Lenkung`),
  grosserRing: (b, a) => arrow('Ringreichweite', f(b.range), `${f(a.range)} E`),
  breitstrahl: (b, a) => `Strahl ×${b.beamWidth} → ×${a.beamWidth} breit, Schaden ${f(b.damage, 1)} → ${f(a.damage, 1)}`,
  dritteDrohne: (b, a) => arrow('Drohnen', f(b.drones), f(a.drones)),
  faecher: (b, a) => arrow('Kugeln pro Schuss', f(b.pellets), f(a.pellets)),
};

/** Konkrete Werte eines Perks: aktueller Wert → Wert nach dem Nehmen (leer, wenn unbekannt). */
export function perkPreview(id: string, c: CharacterDef, perks: PerkStacks, up: UpgradeLevels): string {
  const fmt = PREVIEW[id];
  if (!fmt) return '';
  const before = computeStats(c, perks, up);
  const after = computeStats(c, { ...perks, [id]: (perks[id] ?? 0) + 1 }, up);
  return fmt(before, after);
}
