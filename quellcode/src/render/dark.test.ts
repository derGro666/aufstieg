import { describe, it, expect } from 'vitest';
import { darkColor } from './dark';

const light = (c: string) => parseFloat(c.split(',')[2]);

describe('Dark Mode', () => {
  it('Hintergrund wird dunkel, Tinte hell', () => {
    expect(light(darkColor('#FFF4E0'))).toBeLessThan(15);
    expect(light(darkColor('#2B2D42'))).toBeGreaterThan(70);
    expect(light(darkColor('rgba(43,45,66,0.12)'))).toBeGreaterThan(70);
  });
  it('Signalfarben bleiben', () => {
    for (const c of ['#FF4D4D', '#FF8A3D', '#FFC233', '#FF4D6D']) expect(darkColor(c)).toBe(c);
  });
  it('doppelte Umrechnung ändert nichts', () => {
    const a = darkColor('#2B2D42');
    expect(darkColor(a)).toBe(a);
  });
});
