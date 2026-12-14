import { describe, it, expect } from 'vitest';
import { stepPlayer, stepBoss, jumpHeight, wrapX, wrappedDist, wrapDelta, overlapsX, plat, makePhysics, DEFAULT_PHYSICS, type Player } from './physics';
import { FIXED_DT, FIELD_W, SIDE_MAX } from '../config/constants';

const floor = plat(0, 0, FIELD_W);

describe('Sprung', () => {
  it('Sprunghöhe liegt bei ca. 300 E', () => {
    expect(jumpHeight()).toBeGreaterThan(295);
    expect(jumpHeight()).toBeLessThan(305);
  });

  it('simulierte Gipfelhöhe und Flugzeit passen zur Tabelle', () => {
    const p: Player = { x: 270, y: 0, vx: 0, vy: DEFAULT_PHYSICS.jumpV };
    let maxY = 0, t = 0, landed = false;
    while (t < 3 && !landed) {
      landed = stepPlayer(p, 0, [floor], FIXED_DT) !== null;
      maxY = Math.max(maxY, p.y);
      t += FIXED_DT;
    }
    expect(landed).toBe(true);
    expect(maxY).toBeGreaterThan(295);
    expect(maxY).toBeLessThan(305);
    expect(t).toBeGreaterThan(1.22);
    expect(t).toBeLessThan(1.32);
    expect(p.vy).toBe(DEFAULT_PHYSICS.jumpV); // Auto-Sprung nach Landung
  });
});

describe('Einweg-Plattformen', () => {
  const pl = plat(200, 100, 96);

  it('von unten durchspringen, nicht hängen bleiben', () => {
    const p: Player = { x: 248, y: 50, vx: 0, vy: 900 };
    const hit = stepPlayer(p, 0, [pl], 0.1);
    expect(hit).toBeNull();
    expect(p.y).toBeGreaterThan(100);
  });

  it('von oben fallend landen und abspringen', () => {
    const p: Player = { x: 248, y: 104, vx: 0, vy: -500 };
    const hit = stepPlayer(p, 0, [pl], FIXED_DT);
    expect(hit).toBe(pl);
    expect(p.y).toBe(100);
    expect(p.vy).toBe(DEFAULT_PHYSICS.jumpV);
  });

  it('neben der Plattform fällt man vorbei', () => {
    const p: Player = { x: 100, y: 104, vx: 0, vy: -500 };
    expect(stepPlayer(p, 0, [pl], FIXED_DT)).toBeNull();
  });

  it('bei mehreren gekreuzten Plattformen zählt die oberste', () => {
    const low = plat(200, 95, 96);
    const p: Player = { x: 248, y: 104, vx: 0, vy: -1200 };
    expect(stepPlayer(p, 0, [low, pl], FIXED_DT)).toBe(pl);
  });
});

describe('Lenken und Screen-Wrap', () => {
  it('erreicht volles Seitentempo nach ca. 0,12 s', () => {
    const p: Player = { x: 270, y: 500, vx: 0, vy: 0 };
    for (let i = 0; i < Math.ceil(0.12 / FIXED_DT); i++) stepPlayer(p, 1, [], FIXED_DT);
    expect(p.vx).toBeCloseTo(SIDE_MAX, 0);
  });

  it('baut nach Loslassen in ca. 0,15 s ab', () => {
    const p: Player = { x: 270, y: 500, vx: SIDE_MAX, vy: 0 };
    for (let i = 0; i < Math.ceil(0.15 / FIXED_DT); i++) stepPlayer(p, 0, [], FIXED_DT);
    expect(Math.abs(p.vx)).toBeLessThan(1);
  });

  it('rechts raus, links rein', () => {
    const p: Player = { x: FIELD_W - 2, y: 500, vx: SIDE_MAX, vy: 0 };
    stepPlayer(p, 1, [], FIXED_DT);
    expect(p.x).toBeLessThan(10);
    expect(wrapX(-5)).toBe(FIELD_W - 5);
  });

  it('Landung klappt auch über die Kante hinweg', () => {
    const edgePlat = plat(0, 100, 80);
    // Figurmitte rechts am Rand, Füße ragen links wieder herein
    expect(overlapsX(FIELD_W - 5, 16, edgePlat)).toBe(true);
    expect(wrappedDist(530, 10)).toBe(20);
  });
});

describe('Plattformarten', () => {
  it('Halbsprung gibt ca. 150 E Höhe', () => {
    const p: Player = { x: 248, y: 104, vx: 0, vy: -500 };
    stepPlayer(p, 0, [plat(200, 100, 70, 'half', 26)], FIXED_DT);
    expect(p.vy * p.vy / 3000).toBeGreaterThan(140);
    expect(p.vy * p.vy / 3000).toBeLessThan(160);
  });
  it('nicht tragende Plattform (unsichtbar/zerbrochen) lässt durchfallen', () => {
    const q = plat(200, 100, 96, 'blink');
    q.solid = false;
    const p: Player = { x: 248, y: 104, vx: 0, vy: -500 };
    expect(stepPlayer(p, 0, [q], FIXED_DT)).toBeNull();
  });
  it('Feder-Charakter springt 20 % höher', () => {
    expect(jumpHeight(makePhysics(1.2)) / jumpHeight()).toBeCloseTo(1.2, 5);
  });
  it('wrapDelta nimmt den kurzen Weg', () => {
    expect(wrapDelta(530, 10)).toBe(20);
    expect(wrapDelta(10, 530)).toBe(-20);
  });
});

describe('Bosssteuerung', () => {
  const c = makePhysics();
  it('ohne Drücken bleibt die Figur nach der Landung stehen', () => {
    const p: Player = { x: 270, y: 5, vx: 100, vy: -200 };
    let ev = null;
    for (let i = 0; i < 10 && !ev; i++) ev = stepBoss(p, 0, false, 0, FIXED_DT, c);
    expect(ev).toBe('land');
    expect(p.grounded).toBe(true);
    expect(p.vx).toBe(0);
    const x = p.x;
    for (let i = 0; i < 100; i++) stepBoss(p, 1, false, 0, FIXED_DT, c);
    expect(p.x).toBe(x);
    expect(p.y).toBe(0);
  });
  it('Halten springt sofort, Richtung lenkt in der Luft', () => {
    const p: Player = { x: 270, y: 0, vx: 0, vy: 0, grounded: true };
    expect(stepBoss(p, 1, true, 0, FIXED_DT, c)).toBe('jump');
    for (let i = 0; i < 30; i++) stepBoss(p, 1, true, 0, FIXED_DT, c);
    expect(p.x).toBeGreaterThan(280);
  });
  it('Dauersprung, solange gehalten', () => {
    const p: Player = { x: 270, y: 0, vx: 0, vy: 0, grounded: true };
    let jumps = 0;
    for (let i = 0; i < 120 * 3; i++) if (stepBoss(p, 0, true, 0, FIXED_DT, c) === 'jump') jumps++;
    expect(jumps).toBeGreaterThanOrEqual(2);
    expect(p.x).toBe(270);
  });
  it('feste Sprunghöhe 300 E', () => {
    expect(jumpHeight(c)).toBeCloseTo(300.8, 0);
  });
});
