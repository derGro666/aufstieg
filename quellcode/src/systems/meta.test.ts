import { describe, it, expect } from 'vitest';
import { computeStats } from './stats';
import { drawPerks, eligiblePerks, rollRarity } from './perks';
import { upgradeCost, buyState, buyUpgrade, charState, buyChar, nextGoal, upgradeDef } from './progression';
import { defaultSave, migrate, SAVE_VERSION } from './save';
import { charDef } from '../data/characters';
import { PERKS } from '../data/perks';
import { mulberry32 } from './rng';

const pip = charDef('pip');

describe('Werte', () => {
  it('Pip ohne Perks hat Tabellenwerte', () => {
    const s = computeStats(pip, {}, {});
    expect(s.damage).toBe(10); expect(s.rate).toBe(3); expect(s.range).toBe(450); expect(s.maxHearts).toBe(3);
  });
  it('Perks und Werkstatt wirken multiplikativ', () => {
    const s = computeStats(pip, { wucht: 2, schnellfeuer: 1, zaehigkeit: 2 }, { schaden: 10, herz: 1 });
    expect(s.damage).toBeCloseTo(10 * 1.5 * 1.5);
    expect(s.rate).toBeCloseTo(3.6);
    expect(s.maxHearts).toBe(6);
  });
  it('Fokus: Funke schneller und stärker, Ruhige Hand verbessert', () => {
    expect(computeStats(charDef('funke'), {}, {}).focusBonus).toBe(1);
    const s = computeStats(pip, { ruhigeHand: 1 }, {});
    expect(s.focusBonus).toBe(1); expect(s.focusTime).toBeCloseTo(0.3);
  });
  it('Charakterwerte', () => {
    expect(computeStats(charDef('brocken'), {}, {}).stompDamage).toBe(60);
    expect(computeStats(charDef('schwarm'), { dritteDrohne: 1 }, {}).drones).toBe(3);
    expect(computeStats(charDef('feder'), {}, {}).pellets).toBe(3);
  });
});

describe('Perk-Ziehung', () => {
  it('Funke bekommt weder Weitblick noch Durchschlag, keine fremden Charakter-Perks', () => {
    const ids = eligiblePerks(charDef('funke'), {}).map(p => p.id);
    expect(ids).not.toContain('weitblick');
    expect(ids).not.toContain('durchschlag');
    expect(ids).toContain('breitstrahl');
    expect(ids).not.toContain('dritteDrohne');
  });
  it('Stapelgrenzen: Zähigkeit bis 2, episch einmal, sonst 3', () => {
    const ids = eligiblePerks(pip, { zaehigkeit: 2, schild: 1, wucht: 3, kritisch: 2 }).map(p => p.id);
    expect(ids).not.toContain('zaehigkeit');
    expect(ids).not.toContain('schild');
    expect(ids).not.toContain('wucht');
    expect(ids).toContain('kritisch');
  });
  it('3 verschiedene Karten, 4 mit Upgrade', () => {
    const rng = mulberry32(5);
    for (let i = 0; i < 500; i++) {
      const d = drawPerks(rng, 'boss', pip, {}, i % 2 ? 4 : 3);
      expect(d.length).toBe(i % 2 ? 4 : 3);
      expect(new Set(d.map(p => p.id)).size).toBe(d.length);
    }
  });
  it('Seltenheit folgt der Quelle', () => {
    const rng = mulberry32(9);
    const count = (src: 'chest' | 'boss') => {
      const c = { common: 0, rare: 0, epic: 0 };
      for (let i = 0; i < 20000; i++) c[rollRarity(rng, src)]++;
      return c;
    };
    const ch = count('chest'), bo = count('boss');
    expect(ch.common / 20000).toBeCloseTo(0.75, 1);
    expect(ch.epic / 20000).toBeCloseTo(0.03, 1);
    expect(bo.rare / 20000).toBeCloseTo(0.35, 1);
    expect(bo.epic / 20000).toBeCloseTo(0.10, 1);
  });
  it('fast leerer Pool liefert, was übrig ist', () => {
    const owned: Record<string, number> = {};
    for (const p of PERKS) owned[p.id] = p.max;
    owned.wucht = 2;
    const d = drawPerks(mulberry32(1), 'chest', pip, owned, 3);
    expect(d.map(p => p.id)).toEqual(['wucht']);
  });
});

describe('Werkstatt', () => {
  it('Kosten steigen mit 1,45, Aufzug fest', () => {
    expect(upgradeCost(upgradeDef('schaden'), 0)).toBe(50);
    expect(upgradeCost(upgradeDef('schaden'), 1)).toBe(75);
    expect(upgradeCost(upgradeDef('schaden'), 3)).toBe(150);
    expect(upgradeCost(upgradeDef('aufzug'), 1)).toBe(1500);
  });
  it('kaufen, Deckel, Aufzug erst nach Boss', () => {
    const s = defaultSave(); s.coins = 100000;
    for (let i = 0; i < 12; i++) buyUpgrade(s, 'schaden');
    expect(s.upgrades.schaden).toBe(10);
    expect(buyState(s, 'schaden')).toBe('max');
    expect(buyState(s, 'aufzug')).toBe('locked');
    s.maxBoss = 1;
    expect(buyUpgrade(s, 'aufzug')).toBe(true);
    expect(buyState(s, 'aufzug')).toBe('locked');
  });
  it('erster Run mit ca. 100 Münzen reicht für zwei Upgrades', () => {
    const s = defaultSave(); s.coins = 100;
    expect(buyUpgrade(s, 'schaden')).toBe(true);
    expect(buyUpgrade(s, 'feuerrate')).toBe(true);
  });
  it('Charaktere freischalten', () => {
    const s = defaultSave(); s.coins = 600;
    expect(charState(s, charDef('funke'))).toBe('locked');
    expect(buyChar(s, charDef('brocken'))).toBe(true);
    expect(s.chars).toContain('brocken');
    expect(charState(s, charDef('brocken'))).toBe('owned');
  });
  it('Todesbildschirm nennt das nächste Ziel', () => {
    const s = defaultSave(); s.coins = 13;
    expect(nextGoal(s)).toBe('Noch 37 Münzen bis Schaden Stufe 1');
  });
});

describe('Speicherstand', () => {
  it('übernimmt Rekord aus dem ersten Prototyp', () => {
    const s = migrate(null, { best: '321', steered: '1' });
    expect(s.best).toBe(321); expect(s.hints.steer).toBe(true); expect(s.v).toBe(SAVE_VERSION);
  });
  it('füllt fehlende Felder auf und behält vorhandene', () => {
    const s = migrate({ v: 1, coins: 55, settings: { sound: false } });
    expect(s.coins).toBe(55); expect(s.settings.sound).toBe(false); expect(s.settings.shake).toBe(true);
    expect(s.chars).toContain('pip');
  });
});
