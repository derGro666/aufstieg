import { describe, it, expect } from 'vitest';
import { zoneFor, steerFrom } from './zones';

describe('Touch-Zonen', () => {
  it('Grenzen 44 % und 56 %', () => {
    expect(zoneFor(0)).toBe('left');
    expect(zoneFor(0.439)).toBe('left');
    expect(zoneFor(0.44)).toBe('mid');
    expect(zoneFor(0.5)).toBe('mid');
    expect(zoneFor(0.559)).toBe('mid');
    expect(zoneFor(0.56)).toBe('right');
    expect(zoneFor(0.999)).toBe('right');
  });

  it('Lenkrichtung', () => {
    expect(steerFrom([])).toBe(0);
    expect(steerFrom(['left'])).toBe(-1);
    expect(steerFrom(['right'])).toBe(1);
    expect(steerFrom(['left', 'right'])).toBe(0);
    expect(steerFrom(['mid'])).toBe(0);
    expect(steerFrom(['left', 'mid'])).toBe(0);
    expect(steerFrom(['left', 'left'])).toBe(-1);
  });
});
