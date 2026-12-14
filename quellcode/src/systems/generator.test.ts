import { describe, it, expect } from 'vitest';
import { Level, nextMainPlatform, centerOf, maxReachBetween, progressIn } from './generator';
import { mulberry32 } from './rng';
import { jumpHeight, plat, type Platform } from './physics';
import { FIELD_W, GAP_END_MAX, GAP_AFTER_HALF, SECTION_LEN, MAX_SIDE_DIST, REACH_AFTER_HALF, ENEMY_MIN_SPACING } from '../config/constants';

/** Prüft den Hauptweg eines ganzen Abschnitts. */
function checkSection(seed: number, section: number) {
  const lv = new Level(seed, section);
  lv.ensure(Infinity);
  const main = lv.platforms.filter(p => p.main).sort((a, b) => a.y - b.y);
  for (let i = 1; i < main.length; i++) {
    const a = main[i - 1], b = main[i];
    const dy = b.y - a.y;
    if (dy <= 0 || dy > GAP_END_MAX + 1e-6) throw new Error(`Seed ${seed}/${section}: Lücke ${dy}`);
    if (a.kind === 'half' && dy > GAP_AFTER_HALF + 1e-6) throw new Error(`Seed ${seed}/${section}: nach Halbsprung ${dy}`);
    const reach = maxReachBetween(a, b);
    if (reach > MAX_SIDE_DIST) throw new Error(`Seed ${seed}/${section}: seitlich ${reach}`);
    if (a.kind === 'half' && b.kind !== 'boss' && reach > REACH_AFTER_HALF + 1e-6) throw new Error(`Seed ${seed}/${section}: seitlich nach Halbsprung ${reach}`);
    if (b.kind === 'fragile' || b.kind === 'blink') throw new Error(`Seed ${seed}: unsichere Art im Hauptweg`);
    if (b.x - b.amp < -1e-6 || b.x + b.w + b.amp > FIELD_W + 1e-6) throw new Error(`Seed ${seed}: außerhalb`);
  }
  return { lv, main };
}

describe('Generator', () => {
  it('gleicher Seed baut gleiches Level', () => {
    const a = new Level(123), b = new Level(123);
    a.ensure(5000); b.ensure(5000);
    expect(a.platforms).toEqual(b.platforms);
    expect(a.coins).toEqual(b.coins);
  });

  it('Hauptweg ist über 10.000 Seeds in allen Abschnitten erreichbar', () => {
    for (let seed = 1; seed <= 10000; seed++) checkSection(seed, (seed % 7)); // 0–4 plus Endlos 5, 6
  }, 60000);

  it('Abschnitt endet mit Bossboden in voller Breite bei 1.200 m', () => {
    const { lv, main } = checkSection(42, 0);
    const floor = main[main.length - 1];
    expect(floor.kind).toBe('boss');
    expect(floor.w).toBe(FIELD_W);
    expect(floor.y).toBe(SECTION_LEN);
    expect(lv.done).toBe(true);
  });

  it('genau eine Truhe pro Abschnitt, bei ca. 50 %, abseits vom Hauptweg', () => {
    for (let s = 1; s < 200; s++) {
      const lv = new Level(s, s % 5); lv.ensure(Infinity);
      const chests = lv.platforms.filter(p => p.chest);
      expect(chests.length).toBe(1);
      expect(progressIn(chests[0].y, lv.base)).toBeGreaterThan(0.49);
      expect(progressIn(chests[0].y, lv.base)).toBeLessThan(0.53);
      expect(chests[0].main).toBe(false);
    }
  });

  it('ca. 80 Münzen pro Abschnitt in Gruppen', () => {
    let total = 0;
    for (let s = 1; s <= 50; s++) { const lv = new Level(s); lv.ensure(Infinity); total += lv.coins.length; }
    expect(total / 50).toBeGreaterThan(65);
    expect(total / 50).toBeLessThan(95);
  });

  it('Gegner: genug Abstand, Dichte steigt, nur erlaubte Typen', () => {
    for (let s = 1; s <= 200; s++) {
      const lv = new Level(s, 0); lv.ensure(Infinity);
      const sp = lv.spawns;
      for (let i = 1; i < sp.length; i++) expect(sp[i].y - sp[i - 1].y).toBeGreaterThanOrEqual(ENEMY_MIN_SPACING - 1);
      expect(sp.every(e => e.type === 'schwebling')).toBe(true);
    }
    const lv = new Level(3, 0); lv.ensure(Infinity);
    const first = lv.spawns.filter(e => e.y < SECTION_LEN / 2).length;
    const second = lv.spawns.filter(e => e.y >= SECTION_LEN / 2).length;
    expect(second).toBeGreaterThanOrEqual(first);
  });

  it('wird nach oben schwerer: Plattformen schmaler', () => {
    const lv = new Level(9);
    lv.ensure(Infinity);
    const main = lv.platforms.filter(p => p.main && p.kind === 'normal');
    const avgW = (ps: Platform[]) => ps.reduce((s, p) => s + p.w, 0) / ps.length;
    expect(avgW(main.filter(p => p.y > 0 && p.y < 2000))).toBeGreaterThan(avgW(main.filter(p => p.y > SECTION_LEN - 2000 && p.y < SECTION_LEN)));
  });

  it('neue Plattformarten erscheinen in ihrem Abschnitt', () => {
    const kinds = (s: number) => { const lv = new Level(77, s); lv.ensure(Infinity); return new Set(lv.platforms.map(p => p.kind)); };
    expect(kinds(0).has('moving')).toBe(false);
    expect(kinds(1).has('moving')).toBe(true);
    expect(kinds(2).has('fragile')).toBe(true);
    expect(kinds(3).has('half')).toBe(true);
    expect(kinds(4).has('blink')).toBe(true);
  });

  it('nächster Abschnitt beginnt auf dem Bossboden', () => {
    const lv = new Level(5); lv.ensure(Infinity);
    const floor = lv.platforms.find(p => p.kind === 'boss')!;
    lv.beginSection(1, floor);
    lv.ensure(floor.y + 3000);
    expect(lv.platforms.some(p => p.y > floor.y)).toBe(true);
    expect(lv.base).toBe(SECTION_LEN);
  });

  it('nextMainPlatform hält 80 % der Sprunghöhe', () => {
    const rng = mulberry32(1);
    let prev = plat(222, 0, 96);
    for (let i = 0; i < 500; i++) {
      const n = nextMainPlatform(rng, prev, 4, 0);
      expect(n.y - prev.y).toBeLessThanOrEqual(jumpHeight() * 0.8 + 1);
      expect(centerOf(n)).toBeGreaterThan(0);
      prev = n;
    }
  });
});
