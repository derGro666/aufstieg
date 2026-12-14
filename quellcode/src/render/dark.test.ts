import { describe, it, expect } from 'vitest';
import { darkColor, neon } from './dark';

const parts = (c: string) => c.slice(5, -1).split(',').map(x => parseFloat(x));

describe('Dark Mode (Neon)', () => {
  it('Hintergrund dunkel (nicht tiefschwarz), Tinte neon-cyan mit Leuchten', () => {
    { const l = parts(darkColor('#FFF4E0'))[2]; expect(l).toBeGreaterThanOrEqual(10); expect(l).toBeLessThan(16); }
    const ink = neon('#2B2D42');
    expect(parts(ink.c)[0]).toBe(185);
    expect(ink.glow).toBe(true);
  });
  it('halbdurchsichtige Abdunklung bleibt dunkel', () => {
    expect(parts(darkColor('rgba(43,45,66,0.78)'))[2]).toBeLessThan(12);
  });
  it('Gefahren bleiben rot/orange, Münzen gelb, Pastell-Orange wird Magenta', () => {
    for (const c of ['#FF4D4D', '#FF8A3D']) { const h = parts(darkColor(c))[0]; expect(h < 30).toBe(true); }
    const coin = parts(darkColor('#FFC233'))[0];
    expect(coin).toBeGreaterThan(35); expect(coin).toBeLessThan(55);
    expect(parts(darkColor('#FFB38A'))[0]).toBe(300);
  });
  it('doppelte Umrechnung ändert nichts', () => {
    const a = darkColor('#2B2D42');
    expect(darkColor(a)).toBe(a);
  });
});
