import { describe, it, expect } from 'vitest';
import { pickTarget, hitDamage, contact, makeEnemy, enemyHp, updateEnemy, distToRay } from './combat';
import { mulberry32 } from './rng';
import { STOMP_CLIMB_MULT } from '../config/constants';
import { computeStats } from './stats';
import { charDef } from '../data/characters';

const rng = mulberry32(1);

describe('Zielwahl', () => {
  it('nächster Gegner in Reichweite, sonst keiner', () => {
    const ts = [{ x: 100, y: 300, r: 20, boss: false, id: 1 }, { x: 300, y: 200, r: 20, boss: false, id: 2 }];
    expect(pickTarget(270, 100, 450, ts)?.id).toBe(2);
    expect(pickTarget(270, 100, 50, ts)).toBeNull();
  });
  it('Boss hat Vorrang', () => {
    const ts = [{ x: 280, y: 120, r: 20, boss: false, id: 1 }, { x: 270, y: 450, r: 46, boss: true, id: 9 }];
    expect(pickTarget(270, 100, 450, ts)?.id).toBe(9);
  });
  it('Reichweite zählt über den Rand (Wrap)', () => {
    const ts = [{ x: 530, y: 100, r: 20, boss: false, id: 1 }];
    expect(pickTarget(10, 100, 50, ts)?.id).toBe(1);
  });
  it('Funke: Reichweite 0 = ganzer Bildschirm', () => {
    expect(pickTarget(0, 0, 0, [{ x: 500, y: 1100, r: 20, boss: false, id: 3 }])?.id).toBe(3);
  });
});

describe('Schaden', () => {
  it('Fokus und Ermüdung multiplizieren', () => {
    const r = hitDamage(10, { focus: 0.5, tired: true, tiredMult: 1.5, critChance: 0, rng });
    expect(r.dmg).toBeCloseTo(22.5);
  });
  it('Gegnerleben: Pip braucht in Abschnitt 1 vier Schüsse', () => {
    expect(enemyHp(0)).toBe(40);
    expect(enemyHp(4)).toBe(120);
  });
  it('Kritisch verdoppelt', () => {
    expect(hitDamage(10, { focus: 0, tired: false, tiredMult: 1.5, critChance: 1, rng }).dmg).toBe(20);
  });
});

describe('Berührung', () => {
  it('von oben fallend = draufspringen, von der Seite = Treffer', () => {
    const e = makeEnemy('schwebling', 270, 500, 0, rng);
    expect(contact(e, 270, 515, 530, -400)).toBe('stomp');
    expect(contact(e, 270, 470, 465, 300)).toBe('hurt');
    expect(contact(e, 100, 500, 500, -400)).toBe('none');
  });
  it('Stachelkugel kann man nicht draufspringen', () => {
    const e = makeEnemy('stachel', 270, 500, 3, rng);
    expect(contact(e, 270, 515, 530, -400)).toBe('hurt');
    expect(e.hp).toBe(Infinity);
  });
  it('Schütze schießt alle 2,5 s nach unten, nur sichtbar', () => {
    const e = makeEnemy('schuetze', 270, 500, 2, rng);
    let shots = 0;
    for (let i = 0; i < 120 * 10; i++) if (updateEnemy(e, 1 / 120, true)) shots++;
    expect(shots).toBeGreaterThanOrEqual(3);
    expect(shots).toBeLessThanOrEqual(5);
    const off = makeEnemy('schuetze', 270, 500, 2, rng);
    for (let i = 0; i < 120 * 10; i++) expect(updateEnemy(off, 1 / 120, false)).toBeNull();
  });
  it('Strahl trifft alles in der Linie', () => {
    expect(distToRay(100, 100, 0, 0, 1, 1)).toBeCloseTo(0);
    expect(distToRay(-50, -50, 0, 0, 1, 1)).toBe(Infinity);
  });
});

describe('Aufsprung beim Klettern (×4)', () => {
  const jumps = (char: string, section0: number) =>
    Math.ceil(enemyHp(section0) / (computeStats(charDef(char as 'pip'), {}, {}).stompDamage * STOMP_CLIMB_MULT));
  it('Pip tötet Schwebling in Abschnitt 1–3 mit einem Sprung, Abschnitt 4–5 mit zwei', () => {
    expect([0, 1, 2].map(s => jumps('pip', s))).toEqual([1, 1, 1]);
    expect([3, 4].map(s => jumps('pip', s))).toEqual([2, 2]);
  });
  it('Brocken tötet in allen Abschnitten mit einem Sprung', () => {
    expect([0, 1, 2, 3, 4].map(s => jumps('brocken', s))).toEqual([1, 1, 1, 1, 1]);
  });
  it('Aufsprung auf Bosse bleibt 20 / 60', () => {
    expect(computeStats(charDef('pip'), {}, {}).stompDamage).toBe(20);
    expect(computeStats(charDef('brocken'), {}, {}).stompDamage).toBe(60);
  });
});
