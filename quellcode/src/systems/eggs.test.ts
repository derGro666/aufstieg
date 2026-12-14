import { describe, it, expect } from 'vitest';
import { stepSize, sizeStage, sizeScale, konamiHit, KONAMI, body } from './eggs';

describe('Easter Eggs', () => {
  it('Größe wächst erst nach 2 vollen Runden, dann je Runde eine Stufe bis 5', () => {
    const n = 5;
    let s = 0;
    const stages: number[] = [];
    for (let i = 0; i < 50; i++) { s = stepSize(s, 1, n); if (s % n === 0) stages.push(sizeStage(s, n)); }
    expect(stages).toEqual([0, 0, 1, 2, 3, 4, 5]);
    expect(sizeStage(14, n)).toBe(0);
    expect(sizeStage(15, n)).toBe(1);
  });
  it('Nach links schrumpft die Figur wieder, nie unter 0', () => {
    let s = stepSize(0, 1, 5);
    for (let i = 0; i < 100; i++) s = stepSize(s, 1, 5);
    expect(s).toBe(39);
    for (let i = 0; i < 5; i++) s = stepSize(s, -1, 5);
    expect(sizeStage(s, 5)).toBe(4);
    for (let i = 0; i < 100; i++) s = stepSize(s, -1, 5);
    expect(s).toBe(0);
  });
  it('Skalierung 1,0 bis 1,75', () => {
    expect(sizeScale(0)).toBe(1);
    expect(sizeScale(5)).toBeCloseTo(1.75);
    expect(sizeScale(9)).toBeCloseTo(1.75);
    expect(body.scale).toBe(1);
  });
  it('Konami-Code wird erkannt', () => {
    expect(konamiHit(['x', ...KONAMI])).toBe(true);
    expect(konamiHit(KONAMI.slice(1))).toBe(false);
  });
});

import { defaultSave, revertTempChars, onLaunch, migrate } from './save';

describe('Test-Cheat Freischalten', () => {
  it('vorübergehende Charaktere verfallen nach der Runde, gekaufte bleiben', () => {
    const d = defaultSave();
    d.chars.push('brocken', 'funke');
    d.eggs.temp = ['funke'];
    d.char = 'funke';
    expect(revertTempChars(d)).toBe(true);
    expect(d.chars).toEqual(['pip', 'brocken']);
    expect(d.char).toBe('pip');
    expect(revertTempChars(d)).toBe(false);
  });
  it('Spielstart: Testmodus aus, Cheat-Charaktere weg', () => {
    const d = migrate({ settings: { test: true }, chars: ['pip', 'feder'], eggs: { steps: 3, dark: true, temp: ['feder'] } });
    onLaunch(d);
    expect(d.settings.test).toBe(false);
    expect(d.chars).toEqual(['pip']);
    expect(d.eggs.dark).toBe(true);
  });
});
