import { describe, it, expect } from 'vitest';
import { worldToScreen, screenToWorld, arenaFor, topWorldY, visibleRange, pivotY, ease } from './camera';
import { CLIMB_ARENA, wrapIn, at, frac, clampIn } from '../systems/arena';

describe('Zoom-Kamera', () => {
  it('Welt → Bildschirm → Welt ergibt den Ausgangspunkt', () => {
    for (const z of [0.67, 0.75, 0.8, 1]) {
      const s = worldToScreen(1200, z, 123, 456);
      const w = screenToWorld(1200, z, s.x, s.y);
      expect(w.x).toBeCloseTo(123);
      expect(w.sy).toBeCloseTo(456);
    }
  });

  it('der Drehpunkt (Bossboden-Mitte) bleibt beim Zoomen fest', () => {
    const py = pivotY(1200);
    for (const z of [0.67, 0.75, 1]) {
      const s = worldToScreen(1200, z, 270, py);
      expect(s.x).toBeCloseTo(270);
      expect(s.y).toBeCloseTo(py);
    }
  });

  it('Arena = sichtbare Breite: arenaFor(0,75) = {−90, 720}, Rand = Bildschirmrand', () => {
    const a = arenaFor(0.75);
    expect(a.left).toBeCloseTo(-90);
    expect(a.width).toBeCloseTo(720);
    expect(worldToScreen(1200, 0.75, a.left, 0).x).toBeCloseTo(0);
    expect(worldToScreen(1200, 0.75, a.left + a.width, 0).x).toBeCloseTo(540);
    expect(arenaFor(1)).toEqual({ left: 0, width: 540 });
  });

  it('sichtbare Höhe über dem Boden: ca. 1.330 E bei H 1.200 und 930 E bei H 900', () => {
    expect(topWorldY(0, 1200, 0.75)).toBeCloseTo(1333, 0);
    expect(topWorldY(0, 900, 0.75)).toBeCloseTo(933, 0);
  });

  it('sichtbarer Bereich wächst beim Auszoomen', () => {
    const a = visibleRange(1200, 1), b = visibleRange(1200, 0.75);
    expect(a.left).toBeCloseTo(0);
    expect(b.left).toBeCloseTo(-90);
    expect(b.right - b.left).toBeGreaterThan(a.right - a.left);
  });

  it('Übergangskurve geht weich von 0 nach 1', () => {
    expect(ease(0)).toBe(0); expect(ease(1)).toBe(1); expect(ease(0.5)).toBeCloseTo(0.5);
  });
});

describe('Arena-Helfer', () => {
  it('wrapIn, Anteil und Klemme', () => {
    const a = arenaFor(0.75);
    expect(wrapIn(631, a)).toBeCloseTo(-89);
    expect(wrapIn(-91, a)).toBeCloseTo(629);
    expect(at(a, 0.5)).toBeCloseTo(270);
    expect(frac(a, 270)).toBeCloseTo(0.5);
    expect(clampIn(900, a, 50)).toBeCloseTo(580);
    expect(wrapIn(541, CLIMB_ARENA)).toBe(1);
  });
});
