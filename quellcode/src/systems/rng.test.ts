import { describe, it, expect } from 'vitest';
import { mulberry32, range } from './rng';

describe('rng', () => {
  it('gleicher Seed ergibt gleiche Folge', () => {
    const a = mulberry32(42), b = mulberry32(42);
    for (let i = 0; i < 100; i++) expect(a()).toBe(b());
  });
  it('anderer Seed ergibt andere Folge', () => {
    expect(mulberry32(1)()).not.toBe(mulberry32(2)());
  });
  it('Werte liegen in [0,1) und range hält die Grenzen', () => {
    const r = mulberry32(7);
    for (let i = 0; i < 10000; i++) {
      const v = r();
      expect(v).toBeGreaterThanOrEqual(0);
      expect(v).toBeLessThan(1);
      const x = range(r, -3, 5);
      expect(x).toBeGreaterThanOrEqual(-3);
      expect(x).toBeLessThan(5);
    }
  });
});
