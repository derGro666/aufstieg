import { PERKS, RARITY_ODDS, type PerkDef, type Rarity } from '../data/perks';
import type { CharacterDef } from '../data/characters';
import type { Rng } from './rng';
import type { PerkStacks } from './stats';

/** Perks, die dieser Charakter noch bekommen kann (Pool-Filter und Stapelgrenzen). */
export function eligiblePerks(c: CharacterDef, owned: PerkStacks): PerkDef[] {
  return PERKS.filter(p =>
    !c.excludePerks.includes(p.id) &&
    (!p.only || p.only === c.id) &&
    (owned[p.id] ?? 0) < p.max);
}

export function rollRarity(rng: Rng, source: 'chest' | 'boss'): Rarity {
  const o = RARITY_ODDS[source];
  const r = rng();
  if (r < o.epic) return 'epic';
  if (r < o.epic + o.rare) return 'rare';
  return 'common';
}

/** Zieht bis zu count verschiedene Perks: Seltenheit je Karte nach Quelle, bei leerem Topf eine andere. */
export function drawPerks(rng: Rng, source: 'chest' | 'boss', c: CharacterDef, owned: PerkStacks, count: number): PerkDef[] {
  const pool = eligiblePerks(c, owned);
  const out: PerkDef[] = [];
  for (let i = 0; i < count; i++) {
    const left = pool.filter(p => !out.includes(p));
    if (!left.length) break;
    const rarity = rollRarity(rng, source);
    let cand = left.filter(p => p.rarity === rarity);
    if (!cand.length) cand = left.filter(p => p.rarity === 'common');
    if (!cand.length) cand = left;
    out.push(cand[Math.floor(rng() * cand.length)]);
  }
  return out;
}

/** Zufälliger gewöhnlicher Perk (Startperk, Aufzug). */
export function randomCommon(rng: Rng, c: CharacterDef, owned: PerkStacks): PerkDef | null {
  const cand = eligiblePerks(c, owned).filter(p => p.rarity === 'common');
  return cand.length ? cand[Math.floor(rng() * cand.length)] : null;
}
