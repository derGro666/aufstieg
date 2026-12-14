import { describe, it, expect } from 'vitest';
import { chestTouch } from './chest';
import { mouseZone } from '../engine/input';

describe('Truhe per Berührung', () => {
  it('trifft von oben, von der Seite und von unten (Kopf am Deckel)', () => {
    expect(chestTouch(100, 1000, 15, 44, 100, 1000)).toBe(true); // steht auf der Plattform
    expect(chestTouch(135, 1010, 15, 44, 100, 1000)).toBe(true); // seitlich
    expect(chestTouch(100, 1036, 15, 44, 100, 1000)).toBe(true); // Füße knapp über dem Deckel
    expect(chestTouch(100, 956, 15, 44, 100, 1000)).toBe(true); // Kopf berührt die Plattform von unten
  });
  it('trifft nicht aus der Ferne', () => {
    expect(chestTouch(170, 1000, 15, 44, 100, 1000)).toBe(false);
    expect(chestTouch(100, 1100, 15, 44, 100, 1000)).toBe(false);
    expect(chestTouch(100, 900, 15, 44, 100, 1000)).toBe(false);
  });
});

describe('Maussteuerung', () => {
  it('Linksklick links, Rechtsklick rechts, beide senkrecht', () => {
    expect(mouseZone(1)).toBe('left');
    expect(mouseZone(2)).toBe('right');
    expect(mouseZone(3)).toBe('mid');
    expect(mouseZone(0)).toBe(null);
  });
});
