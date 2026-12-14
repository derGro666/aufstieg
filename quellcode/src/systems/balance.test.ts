import { describe, it, expect } from 'vitest';
import { Level } from './generator';
import { stepPlayer, makePhysics, wrapDelta, type Player, type Platform } from './physics';
import { blinkVisibleAt } from './blink';
import { FIXED_DT, SECTION_LEN, PLAYER_H, COIN_R, PLAYER_HIT_HALF_W } from '../config/constants';

/**
 * Messlauf mit einem einfachen Bot: Er lenkt immer zur höchsten Plattform, die er mit dem
 * aktuellen Sprung noch erreichen kann. So lässt sich prüfen, ob die Zeit bis zum Boss passt.
 */
function botRun(seed: number, section: number, maxTime = 300) {
  const lv = new Level(seed, section);
  const phys = makePhysics();
  const p: Player = { x: 270, y: lv.base, vx: 0, vy: 0 };
  let t = 0, cam = lv.base - 40, coins = 0;
  let target: Platform | null = null;
  while (t < maxTime) {
    for (const pl of lv.platforms) {
      if (pl.kind === 'moving') pl.x = pl.baseX + Math.sin(t * pl.speed + pl.phase) * pl.amp;
      if (pl.kind === 'blink') pl.solid = blinkVisibleAt(pl, t);
    }
    const apex = p.y + Math.max(0, p.vy) ** 2 / (2 * phys.gravity);
    if (!target || target.y > apex - 5 || (p.vy < 0 && target.y > p.y) || !target.solid) {
      target = null;
      for (const pl of lv.platforms) {
        if (!pl.solid || pl.kind === 'fragile' || pl.y > apex - 12 || pl.y < cam) continue;
        if (p.vy < 0 && pl.y > p.y) continue;
        // seitlich in der verbleibenden Zeit erreichbar?
        const down = Math.max(0, p.vy) / phys.gravity + Math.sqrt(2 * Math.max(0, apex - pl.y) / phys.gravity);
        if (Math.abs(wrapDelta(p.x, pl.x + pl.w / 2)) > phys.sideMax * down + pl.w / 2) continue;
        if (!target || pl.y > target.y) target = pl;
      }
    }
    let steer: -1 | 0 | 1 = 0;
    if (target) {
      const dx = wrapDelta(p.x, target.x + target.w / 2);
      if (Math.abs(dx) > 10) steer = dx > 0 ? 1 : -1;
    }
    const landed = stepPlayer(p, steer, lv.platforms, FIXED_DT, phys);
    if (landed) {
      if (landed.kind === 'boss' && lv.done) return { time: t, coins, died: false };
      if (landed.spring !== null && Math.abs(wrapDelta(landed.x + landed.spring, p.x)) < 20) p.vy = phys.jumpV * 1.9;
      target = null;
    }
    for (const c of lv.coins) {
      if (!c.taken && Math.abs(wrapDelta(p.x, c.x)) < PLAYER_HIT_HALF_W + COIN_R && Math.abs(c.y - (p.y + PLAYER_H / 2)) < PLAYER_H / 2 + COIN_R) { c.taken = true; coins++; }
    }
    cam = Math.max(cam, p.y - 0.45 * 1100);
    lv.ensure(cam + 1600);
    if (p.y + PLAYER_H < cam) return { time: t, coins, died: true, y: p.y - lv.base };
    t += FIXED_DT;
  }
  return { time: t, coins, died: true };
}

describe('Balancing-Messlauf', () => {
  it('Bot erreicht den Boss in Abschnitt 1 in 35–70 s (Mensch mit Kampf und Umwegen: ca. 60–90 s)', () => {
    const res = [];
    for (let s = 1; s <= 30; s++) res.push(botRun(s, 0));
    const ok = res.filter(r => !r.died);
    const avg = ok.reduce((a, r) => a + r.time, 0) / ok.length;
    const coins = ok.reduce((a, r) => a + r.coins, 0) / ok.length;
    console.log(`Abschnitt 1: ${ok.length}/30 geschafft, Ø ${avg.toFixed(1)} s, Ø ${coins.toFixed(0)} Münzen`);
    expect(ok.length).toBeGreaterThanOrEqual(27);
    expect(avg).toBeGreaterThan(35);
    expect(avg).toBeLessThan(70);
  }, 60000);

  it('alle Abschnitte sind für den Bot schaffbar', () => {
    for (let sec = 1; sec < 5; sec++) {
      const res = [];
      for (let s = 1; s <= 15; s++) res.push(botRun(s * 31, sec));
      const ok = res.filter(r => !r.died);
      const avg = ok.reduce((a, r) => a + r.time, 0) / Math.max(1, ok.length);
      console.log(`Abschnitt ${sec + 1}: ${ok.length}/15 geschafft, Ø ${avg.toFixed(1)} s`);
      expect(ok.length).toBeGreaterThanOrEqual(10);
    }
    expect(SECTION_LEN).toBe(12000);
  }, 60000);
});
