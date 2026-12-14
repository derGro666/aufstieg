import { UPGRADES, COST_GROWTH, type UpgradeDef, type UpgradeId } from '../data/upgrades';
import { CHARACTERS, type CharacterDef } from '../data/characters';
import type { SaveData } from './save';

export function upgradeDef(id: UpgradeId): UpgradeDef {
  return UPGRADES.find(u => u.id === id)!;
}

export function level(save: SaveData, id: UpgradeId): number {
  return save.upgrades[id] ?? 0;
}

/** Kosten der nächsten Stufe (level = aktuelle Stufe). Jede Stufe kostet das 1,45-Fache, Aufzug fest. */
export function upgradeCost(def: UpgradeDef, lvl: number): number {
  if (def.fixed) return def.fixed[Math.min(lvl, def.fixed.length - 1)];
  return Math.round((def.base * Math.pow(COST_GROWTH, lvl)) / 5) * 5;
}

export type BuyState = 'ok' | 'max' | 'coins' | 'locked';

export function buyState(save: SaveData, id: UpgradeId): BuyState {
  const def = upgradeDef(id);
  const lvl = level(save, id);
  if (lvl >= def.max) return 'max';
  // Aufzug Stufe n wird erst frei, wenn Boss n besiegt wurde
  if (id === 'aufzug' && save.maxBoss < lvl + 1) return 'locked';
  if (save.coins < upgradeCost(def, lvl)) return 'coins';
  return 'ok';
}

export function buyUpgrade(save: SaveData, id: UpgradeId): boolean {
  if (buyState(save, id) !== 'ok') return false;
  save.coins -= upgradeCost(upgradeDef(id), level(save, id));
  save.upgrades[id] = level(save, id) + 1;
  return true;
}

export type CharState = 'owned' | 'ok' | 'coins' | 'locked';

export function charState(save: SaveData, c: CharacterDef): CharState {
  if (save.chars.includes(c.id)) return 'owned';
  if (c.unlock.boss && save.maxBoss < c.unlock.boss) return 'locked';
  if (c.unlock.section && save.maxSection < c.unlock.section) return 'locked';
  if (save.coins < c.unlock.coins) return 'coins';
  return 'ok';
}

export function buyChar(save: SaveData, c: CharacterDef): boolean {
  if (charState(save, c) !== 'ok') return false;
  save.coins -= c.unlock.coins;
  save.chars.push(c.id);
  return true;
}

/** Nächstes erreichbares Ziel für den Todesbildschirm, z. B. „Noch 37 Münzen bis Schaden Stufe 4“. */
export function nextGoal(save: SaveData): string | null {
  let best: { missing: number; text: string } | null = null;
  for (const def of UPGRADES) {
    const lvl = level(save, def.id);
    if (lvl >= def.max) continue;
    if (def.id === 'aufzug' && save.maxBoss < lvl + 1) continue;
    const cost = upgradeCost(def, lvl);
    const missing = cost - save.coins;
    const text = missing <= 0 ? `${def.name} Stufe ${lvl + 1} ist bezahlbar!` : `Noch ${missing} Münzen bis ${def.name} Stufe ${lvl + 1}`;
    if (!best || missing < best.missing) best = { missing, text };
  }
  for (const c of CHARACTERS) {
    const st = charState(save, c);
    if (st !== 'coins' && st !== 'ok') continue;
    const missing = c.unlock.coins - save.coins;
    const text = missing <= 0 ? `${c.name} ist freischaltbar!` : `Noch ${missing} Münzen bis ${c.name}`;
    if (!best || missing < best.missing) best = { missing, text };
  }
  return best?.text ?? null;
}
