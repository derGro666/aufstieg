import { describe, it, expect } from 'vitest';
import { perkPreview, computeStats } from './stats';
import { migrate, defaultSave } from './save';
import { charDef } from '../data/characters';
import { PERKS } from '../data/perks';
import { BossRunner } from './bossRunner';
import { BOSSES } from '../data/bosses';
import { updateHazard } from './hazards';
import { arenaFor, topWorldY } from '../engine/camera';
import { mulberry32 } from './rng';
import { FIXED_DT } from '../config/constants';

describe('V4 Perk-Karten mit Werten', () => {
  it('Feuerrate 3,0 → 3,6 /s bei Schnellfeuer (Pip)', () => {
    expect(perkPreview('schnellfeuer', charDef('pip'), {}, {})).toBe('Feuerrate 3,0 → 3,6 /s');
  });
  it('zweite Stufe baut auf der ersten auf', () => {
    expect(perkPreview('schnellfeuer', charDef('pip'), { schnellfeuer: 1 }, {})).toBe('Feuerrate 3,6 → 4,2 /s');
  });
  it('jeder Perk hat eine Wertezeile', () => {
    for (const p of PERKS) {
      const c = charDef((p.only ?? 'pip') as 'pip');
      const t = perkPreview(p.id, c, {}, {});
      expect(t.length, p.id).toBeGreaterThan(3);
      expect(t, p.id).not.toContain('NaN');
    }
  });
  it('Flinkheit zeigt Seitentempo, Zähigkeit Herzen', () => {
    expect(perkPreview('flinkheit', charDef('pip'), {}, {})).toBe('Seitentempo 420 → 483 E/s');
    expect(perkPreview('zaehigkeit', charDef('pip'), {}, {})).toBe('Herzen 3 → 4');
    expect(computeStats(charDef('pip'), {}, {}).maxHearts).toBe(3);
  });
});

describe('V5 Messwerte und Erst-Hinweise im Speicherstand', () => {
  it('alter Stand bekommt hints.seen und bossStats', () => {
    const d = migrate({ v: 1, coins: 5, hints: { steer: true, boss: false, ios: false } });
    expect(d.hints.seen).toEqual([]);
    expect(d.bossStats).toEqual({});
    expect(d.coins).toBe(5);
    expect(defaultSave().bossStats).toEqual({});
  });
  it('vorhandene Messwerte bleiben erhalten', () => {
    const d = migrate({ v: 1, bossStats: { '0': { tries: 3, wins: 1, time: 40, deaths: { Bodenwelle: 2 } } }, hints: { seen: ['hop'] } });
    expect(d.bossStats['0'].deaths.Bodenwelle).toBe(2);
    expect(d.hints.seen).toEqual(['hop']);
  });
});

describe('Regen: Fallzeit statt Fallgeschwindigkeit', () => {
  function fallTime(H: number): number {
    const A = arenaFor(0.75), TOP = topWorldY(0, H, 0.75);
    const hz: ReturnType<typeof Object>[] = [];
    const api = { floorY: 0, topY: TOP, arena: A, rng: mulberry32(2), playerX: () => 270, playerY: () => 0, spawn: (h: unknown) => hz.push(h as never), event: () => { /* */ } };
    const b = new BossRunner(BOSSES[0], api);
    b.mode = 'attack';
    (b as unknown as { combo: unknown[] }).combo = [{ a: 'rain', n: 1, warn: 0.8, fall: 3.0, dur: 1.6 }];
    (b as unknown as { stepIdx: number }).stepIdx = -1;
    (b as unknown as { nextStep(): void }).nextStep();
    const h = hz[0] as unknown as import('./hazards').Hazard;
    let t = 0;
    while (h.y > 0 && t < 10) { updateHazard(h, FIXED_DT, { floorY: 0, topY: TOP, bottomY: -100, playerX: 270, arena: A }); t += FIXED_DT; }
    return t - h.warn;
  }
  it('bei H 900 und H 1.200 gleich lange bis zum Boden (3,0 s)', () => {
    const a = fallTime(900), b = fallTime(1200);
    expect(a).toBeCloseTo(3.0, 1);
    expect(b).toBeCloseTo(3.0, 1);
  });
});
