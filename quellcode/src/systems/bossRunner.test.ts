import { describe, it, expect } from 'vitest';
import { BossRunner, type ArenaApi } from './bossRunner';
import { BOSSES, comboDuration, stepDuration } from '../data/bosses';
import { updateHazard, hitsPlayer, isWarning, type Hazard } from './hazards';
import { mulberry32 } from './rng';
import { arenaFor, topWorldY } from '../engine/camera';
import { arenaMid, arenaRight, wrapIn } from './arena';
import { makeArenaPlats, updateArenaPlats, blockers, type ArenaPlat } from './arenaPlatforms';
import { stepBoss, makePhysics, wrapDelta, type Player } from './physics';
import { FIXED_DT, BOSS_INTRO, BOSS_TIRED_HEIGHT, WARN_MIN, BOSS_ZOOM, BOSS_JUMP_V } from '../config/constants';

const ARENA = arenaFor(BOSS_ZOOM);
const TOP = topWorldY(0, 1200, BOSS_ZOOM);

function setup(def = BOSSES[0], o: { px?: number; py?: number; stage?: number; seed?: number; platforms?: boolean } = {}) {
  const hz: Hazard[] = [];
  const events: string[] = [];
  const st = { px: o.px ?? 270, py: o.py ?? 0, t: 0 };
  const plats: ArenaPlat[] = o.platforms && def.arena ? makeArenaPlats(def.arena, ARENA, 0) : [];
  const api: ArenaApi = {
    floorY: 0, topY: TOP, arena: ARENA, rng: mulberry32(o.seed ?? 3),
    playerX: () => st.px, playerY: () => st.py,
    spawn: h => hz.push(h), event: e => events.push(e),
    platforms: () => plats, rebuildPlatforms: () => { /* im Test egal */ },
  };
  const boss = new BossRunner(def, api, o.stage ?? 0);
  return { boss, hz, events, st, plats, api };
}

type Ctx = ReturnType<typeof setup>;

/** Läuft secs weiter; hook wird je Schritt aufgerufen (Figur bewegen, prüfen). */
function run(c: Ctx, secs: number, hook?: (t: number) => void): void {
  const n = Math.round(secs / FIXED_DT);
  for (let i = 0; i < n; i++) {
    c.st.t += FIXED_DT;
    const dummy: Player = { x: c.st.px, y: c.st.py, vx: 0, vy: 0, grounded: true };
    for (const p of c.plats) p.solid = true;
    updateArenaPlats(c.plats, FIXED_DT, c.st.t, ARENA, dummy);
    c.boss.update(FIXED_DT);
    for (const h of c.hz) if (!h.dead) updateHazard(h, FIXED_DT, { floorY: 0, topY: TOP, bottomY: -100, playerX: c.st.px, arena: ARENA, blockers: blockers(c.plats) });
    hook?.(c.st.t);
  }
}

const startAttack = (c: Ctx) => run(c, BOSS_INTRO + 0.02);

describe('Dauer und Aufbau', () => {
  it('alle Kombinationen aller Bosse dauern 5,5–9,5 s (stepDuration)', () => {
    const bad: string[] = [];
    for (const def of BOSSES) for (const combos of [def.combos, def.combos2, def.combos3 ?? []]) combos.forEach((cb, i) => {
      const d = comboDuration(cb);
      if (d < 5.5 || d > 9.5) bad.push(`${def.name} ${i} ${d.toFixed(2)}`);
    });
    expect(bad).toEqual([]);
  });

  it('par dauert so lang wie der längste Teilschritt', () => {
    expect(stepDuration({ a: 'par', steps: [{ a: 'wait', dur: 1 }, { a: 'wait', dur: 2.5 }, { a: 'wait', dur: 1.5 }] })).toBe(2.5);
  });

  it('Positionen sind Anteile der Arena: Zwillinge starten bei 28/72 %', () => {
    const { boss } = setup(BOSSES[3]);
    expect((boss.bodies[0].x - ARENA.left) / ARENA.width).toBeCloseTo(0.28);
    expect((boss.bodies[1].x - ARENA.left) / ARENA.width).toBeCloseTo(0.72);
  });
});

describe('Boss-Runner', () => {
  it('Einflug ohne Angriff, dann Kombination, dann Ermüdungsfenster', () => {
    const c = setup();
    run(c, BOSS_INTRO - 0.05);
    expect(c.boss.mode).toBe('intro');
    expect(c.hz.length).toBe(0);
    run(c, 0.1);
    expect(c.boss.mode).toBe('attack');
    let tiredAt = -1;
    for (let t = 0; t < 12 && tiredAt < 0; t += FIXED_DT) { run(c, FIXED_DT); if (c.boss.mode === 'tired') tiredAt = t; }
    expect(tiredAt).toBeGreaterThan(5.5);
    expect(tiredAt).toBeLessThan(9.5);
    run(c, 1);
    expect(c.boss.bodies[0].y - c.boss.bodies[0].r).toBeCloseTo(BOSS_TIRED_HEIGHT, -1);
    expect(c.boss.shadows.length).toBe(1); // Schatten am Boden zeigt den Landeort
    run(c, 2.1);
    expect(c.boss.mode).toBe('attack');
  });

  it('Phase 2 ab 50 %, Gipfelwächter Phase 3 ab 30 % mit 3 Splittern und gemeinsamem Leben', () => {
    const { boss } = setup(BOSSES[4]);
    boss.mode = 'attack';
    boss.damage(boss.maxHp * 0.5);
    expect(boss.phase).toBe(2);
    expect(boss.bodies.length).toBe(1);
    boss.damage(boss.maxHp * 0.2);
    expect(boss.phase).toBe(3);
    expect(boss.bodies.length).toBe(3);
    expect(boss.mode).toBe('split');
    const hp = boss.hp;
    boss.damage(10);
    expect(boss.hp).toBe(hp - 10); // ein Lebensbalken für alle
    boss.damage(boss.maxHp);
    expect(boss.mode).toBe('dead');
  });

  it('Phase 3: 0,8 s ohne Angriff, danach nur Kombinationen aus combos3, höchstens 3 Skripte gleichzeitig', () => {
    const c = setup(BOSSES[4], { seed: 11 });
    startAttack(c);
    c.boss.damage(c.boss.maxHp * 0.75);
    c.boss.damage(c.boss.maxHp * 0.22);
    expect(c.boss.phase).toBe(3);
    const before = c.hz.length;
    run(c, 0.7);
    expect(c.boss.mode).toBe('split');
    expect(c.hz.length).toBe(before);
    let maxScripts = 0;
    run(c, 30, () => { maxScripts = Math.max(maxScripts, (c.boss as unknown as { scripts: unknown[] }).scripts.length); });
    expect(c.hz.length).toBeGreaterThan(before + 5);
    expect(maxScripts).toBeLessThanOrEqual(3);
  });

  it('jede Gefahr wird mindestens 0,45 s angekündigt und trifft in der Ankündigung nie', () => {
    for (const def of BOSSES) for (const phase of [1, 2, 3]) {
      if (phase === 3 && !def.combos3) continue;
      const c = setup(def, { stage: 3, platforms: true, seed: 5 + phase });
      c.boss.phase = phase;
      if (phase === 3) (c.boss as unknown as { beginSplit(): void }).beginSplit();
      run(c, 45);
      expect(c.hz.length, def.name).toBeGreaterThan(5);
      for (const h of c.hz) {
        if (h.kind === 'wave' || (h.kind === 'bullet' && h.warn === 0)) continue; // Folge eines angekündigten Angriffs
        expect(h.warn, `${def.name} ${h.kind} ${h.label}`).toBeGreaterThanOrEqual(WARN_MIN - 1e-9);
      }
      const fresh = { ...c.hz[0], t: 0, dead: false };
      if (fresh.warn > 0) expect(isWarning(fresh) && !hitsPlayer(fresh, fresh.x, 0, ARENA)).toBe(true);
    }
  });

  it('Endlos: mehr Leben, kürzere Ankündigung', () => {
    const a = new BossRunner(BOSSES[0], setup().api, 0), b = new BossRunner(BOSSES[0], setup().api, 2);
    expect(b.maxHp).toBe(Math.round(a.maxHp * 1.8));
    expect(b.warn(0.8)).toBeCloseTo(0.8 * 0.81);
    expect(new BossRunner(BOSSES[0], setup().api, 10).warn(0.6)).toBe(WARN_MIN);
  });

  it('Endlos-Test: Stufe 3 für jeden Boss 40 s ohne Fehler, Strahl nie über 360 E/s', () => {
    for (const def of BOSSES) {
      const c = setup(def, { stage: 3, platforms: true, seed: 21 });
      expect(() => run(c, 40)).not.toThrow();
      for (const h of c.hz) if (h.kind === 'laser' && h.vx !== 0) expect(Math.abs(h.vx)).toBeLessThanOrEqual(360);
    }
    // auch in Phase 2 / 3 mit Endlos-Stufe
    const c = setup(BOSSES[3], { stage: 9, seed: 4 });
    c.boss.phase = 2;
    run(c, 40);
    for (const h of c.hz) if (h.kind === 'laser' && h.vx !== 0) expect(Math.abs(h.vx)).toBeLessThanOrEqual(360);
  });
});

describe('Boss 1 – Der Block', () => {
  it('Stampfen erzeugt zwei Bodenwellen bis zum Arenarand, über die man springen kann', () => {
    const c = setup(BOSSES[0]);
    run(c, BOSS_INTRO + 2);
    const waves = c.hz.filter(h => h.kind === 'wave');
    expect(waves.length).toBe(2);
    const w = { ...waves[0], dead: false, x: 200 };
    expect(hitsPlayer(w, 200, 0, ARENA)).toBe(true);
    expect(hitsPlayer(w, 200, 60, ARENA)).toBe(false); // in der Luft
    expect(waves.every(q => q.travel > 0 && q.travel <= ARENA.width)).toBe(true);
  });

  it('Hopser landen nie über dem Rand und kündigen ≥ 0,6 s an', () => {
    for (const px of [-80, 20, 270, 520, 620]) {
      const c = setup(BOSSES[0], { px, seed: px + 100 });
      (c.boss as unknown as { comboIdx: number }).comboIdx = 1; // P1-B beginnt mit Hopsern
      startAttack(c);
      let markSince = -1, longest = 0, hops = 0;
      run(c, 4.2, t => {
        const b = c.boss.bodies[0];
        expect(b.x).toBeGreaterThanOrEqual(ARENA.left + b.r - 1);
        expect(b.x).toBeLessThanOrEqual(arenaRight(ARENA) - b.r + 1);
        if (c.boss.shadows.length) { if (markSince < 0) markSince = t; longest = Math.max(longest, t - markSince); } else markSince = -1;
        hops = c.hz.filter(h => h.kind === 'wave').length;
      });
      expect(hops).toBeGreaterThanOrEqual(2);
      expect(longest).toBeGreaterThanOrEqual(0.6);
    }
  });

  it('umlaufende Welle erlischt nach genau einer Runde; jeder Punkt wird zweimal getroffen', () => {
    const c = setup(BOSSES[0]);
    c.boss.phase = 2;
    startAttack(c);
    run(c, 6);
    const loops = c.hz.filter(h => h.kind === 'wave' && h.wrap);
    expect(loops.length).toBe(2);
    for (const w of loops) {
      expect(w.dead).toBe(true);
      expect(w.dist).toBeGreaterThanOrEqual(ARENA.width - 1);
      expect(w.dist).toBeLessThan(ARENA.width + 10);
    }
  });

  it('Bot springt, wenn die Welle < 60 E entfernt ist, und wird nie getroffen', () => {
    for (const px of [-60, 100, 270, 400, 600]) {
      const c = setup(BOSSES[0], { px, seed: px + 7 });
      c.boss.phase = 2;
      startAttack(c);
      const phys = makePhysics();
      const p: Player = { x: px, y: 0, vx: 0, vy: 0, grounded: true, on: null };
      let hits = 0;
      run(c, 9, () => {
        let held = false;
        for (const h of c.hz) if (h.kind === 'wave' && !h.dead && h.t >= h.warn && Math.abs(wrapDelta(p.x, h.x, ARENA.width)) < 60 + 40) held = true;
        stepBoss(p, 0, held || !p.grounded && p.y > 20, 0, FIXED_DT, phys, { arena: ARENA });
        c.st.px = p.x; c.st.py = p.y;
        for (const h of c.hz) if (h.kind === 'wave' && hitsPlayer(h, p.x, p.y, ARENA)) hits++;
      });
      expect(hits, `px ${px}`).toBe(0);
    }
  });

  it('nach dem Stampfen sitzt der Block 0,5 s (verwundbar) und ist dabei gefährlich', () => {
    const c = setup(BOSSES[0]);
    startAttack(c);
    let sat = 0;
    run(c, 1.6, () => { if (c.boss.vulnerable && c.boss.bodies[0].hurts) sat += FIXED_DT; });
    expect(sat).toBeGreaterThan(0.4);
    expect(sat).toBeLessThan(0.6);
  });
});

describe('Boss 2 – Das Pendel', () => {
  it('Hohe Schwinger treffen Stehende (Boden und Plattform) nicht, im Sprung schon', () => {
    const c = setup(BOSSES[1], { platforms: true });
    startAttack(c);
    const blade = c.hz.find(h => h.kind === 'blade')!;
    const act = { ...blade, t: blade.warn + 0.01, x: 270 };
    expect(hitsPlayer(act, 270, 0, ARENA)).toBe(false);
    expect(hitsPlayer(act, 270, 170, ARENA)).toBe(false);
    expect(hitsPlayer(act, 270, 80, ARENA)).toBe(true);
  });

  it('Plattform-Schwinger trifft Plattform-Stehende, nicht Boden-Stehende', () => {
    const c = setup(BOSSES[1], { platforms: true });
    (c.boss as unknown as { comboIdx: number }).comboIdx = 1;
    startAttack(c);
    run(c, 2.4); // Bodenklingen, dann Plattform-Schwinger
    const blades = c.hz.filter(h => h.kind === 'blade');
    const plat = blades.find(h => h.y0 === 160)!;
    expect(plat).toBeTruthy();
    const act = { ...plat, t: plat.warn + 0.01, x: 270 };
    expect(hitsPlayer(act, 270, 170, ARENA)).toBe(true);
    expect(hitsPlayer(act, 270, 0, ARENA)).toBe(false);
  });

  it('Bodenklingen teilen an der Arena-Mitte', () => {
    const c = setup(BOSSES[1], { px: 100 });
    run(c, 12);
    const zones = c.hz.filter(h => h.kind === 'zone');
    expect(zones.length).toBeGreaterThan(0);
    for (const z of zones) {
      const active = { ...z, t: z.warn + 0.1, dead: false };
      expect(hitsPlayer(active, 100, 0, ARENA)).toBe(true);
      expect(hitsPlayer(active, 420, 0, ARENA)).toBe(false);
      expect(hitsPlayer(active, 100, 170, ARENA)).toBe(false); // Plattform ist sicher
    }
    expect(arenaMid(ARENA)).toBe(270);
  });

  it('Kreuzschwinger: 60 E vom Rand kommen die Klingen ≥ 0,8 s nacheinander', () => {
    const c = setup(BOSSES[1]);
    c.boss.phase = 2;
    (c.boss as unknown as { comboIdx: number }).comboIdx = 0;
    startAttack(c);
    run(c, 4.5);
    const crossBlades = c.hz.filter(h => h.kind === 'blade' && h.label.startsWith('Kreuz'));
    expect(crossBlades.length).toBe(2);
    const [l, r] = crossBlades.sort((a, b) => a.vx - b.vx).reverse(); // l: nach rechts
    const x = ARENA.left + 60;
    const tl = (x - (ARENA.left - 60)) / l.vx;
    const tr = (x - (arenaRight(ARENA) + 60)) / r.vx;
    expect(Math.abs(tl - tr)).toBeGreaterThanOrEqual(0.8);
    // eine hoch, eine tief
    expect(new Set([l.y1, r.y1]).size).toBe(2);
  });

  it('Tiefer Schwinger: Klinge steckt 1,0 s am Rand fest, harmlos und verwundbar', () => {
    const c = setup(BOSSES[1]);
    c.boss.phase = 2;
    startAttack(c);
    let stuck = 0;
    run(c, 4.5, () => {
      const b = c.boss.bodies[0];
      const blade = c.hz.find(h => h.kind === 'blade' && h.label.startsWith('Tiefer'));
      if (blade?.dead && c.boss.vulnerable && !b.hurts) stuck += FIXED_DT;
    });
    expect(stuck).toBeGreaterThan(0.7);
  });
});

describe('Boss 3 – Das Auge', () => {
  it('Kugelring: Lücke am Boden ≥ 110 E breit und 80–220 E neben der Figur', () => {
    for (let seed = 1; seed <= 12; seed++) {
      const px = 270;
      const c = setup(BOSSES[2], { px, seed });
      startAttack(c);
      for (let i = 0; i < 12 / FIXED_DT && !c.hz.some(h => h.r === 11); i++) run(c, FIXED_DT);
      const ringHz = c.hz.filter(h => h.kind === 'bullet' && h.r === 11);
      expect(ringHz.length).toBe(33);
      // größte Winkellücke → Auftreffpunkte der beiden Randkugeln auf Bodenhöhe
      const angs = ringHz.map(h => Math.atan2(h.vy, h.vx)).sort((a, b) => a - b);
      let gi = 0, gw = angs[0] + Math.PI * 2 - angs[angs.length - 1];
      for (let k = 1; k < angs.length; k++) if (angs[k] - angs[k - 1] > gw) { gw = angs[k] - angs[k - 1]; gi = k; }
      const a0 = gi === 0 ? angs[angs.length - 1] : angs[gi - 1], a1 = angs[gi];
      const b = ringHz[0];
      const hit = (a: number) => b.x - b.y / Math.tan(a);
      const x0 = hit(a0), x1 = hit(a1);
      expect(Math.abs(x1 - x0), `seed ${seed}`).toBeGreaterThanOrEqual(110);
      const d = Math.abs(hit((a0 + a1) / 2) - px);
      expect(d).toBeGreaterThanOrEqual(75);
      expect(d).toBeLessThanOrEqual(225);
    }
  });

  it('Vorhang: Lücke ≥ 130 E, zwischen Nachbartropfen kein Platz', () => {
    for (let seed = 1; seed <= 12; seed++) {
      const c = setup(BOSSES[2], { px: 100, seed });
      (c.boss as unknown as { comboIdx: number }).comboIdx = 1;
      startAttack(c);
      run(c, 0.05);
      const drops = c.hz.filter(h => h.kind === 'bullet' && h.r === 12).map(h => h.x).sort((a, b) => a - b);
      expect(drops.length).toBe(15 - 3 + 0);
      // Lücken zwischen aufeinanderfolgenden Tropfen (auch über den Rand)
      const gaps: number[] = [];
      for (let i = 1; i < drops.length; i++) gaps.push(drops[i] - drops[i - 1]);
      gaps.push(drops[0] + ARENA.width - drops[drops.length - 1]);
      const big = Math.max(...gaps) - 24; // freie Breite zwischen den Tropfenrändern
      expect(big).toBeGreaterThanOrEqual(130);
      const others = gaps.filter(g => g < Math.max(...gaps) - 1);
      expect(Math.max(...others) - 24).toBeLessThan(30); // Figur (30 breit) passt nicht dazwischen
    }
  });

  it('Gitter: Lücke ≥ 110 E breit und ihre Mitte ≤ 250 E von der Figur', () => {
    for (let seed = 1; seed <= 10; seed++) {
      const px = -80 + seed * 65;
      const c = setup(BOSSES[2], { px, seed });
      c.boss.phase = 2;
      startAttack(c);
      run(c, 0.05);
      const lasers = c.hz.filter(h => h.kind === 'laser').map(h => h.x).sort((a, b) => a - b);
      expect(lasers.length).toBe(6);
      const gaps: { w: number; mid: number }[] = [];
      for (let i = 1; i < lasers.length; i++) gaps.push({ w: lasers[i] - lasers[i - 1] - 56, mid: (lasers[i] + lasers[i - 1]) / 2 });
      gaps.push({ w: lasers[0] + ARENA.width - lasers[lasers.length - 1] - 56, mid: lasers[0] - (lasers[0] + ARENA.width - lasers[lasers.length - 1]) / 2 });
      const g = gaps.sort((a, b) => b.w - a.w)[0];
      expect(g.w).toBeGreaterThanOrEqual(110);
      expect(Math.abs(wrapDelta(px, g.mid, ARENA.width))).toBeLessThanOrEqual(251);
    }
  });

  it('Bodenglut: bei Start tragen alle Plattformen bis zum Ende', () => {
    const c = setup(BOSSES[2], { platforms: true });
    let rebuilt = 0;
    c.api.rebuildPlatforms = () => { rebuilt++; };
    (c.boss as unknown as { comboIdx: number }).comboIdx = 1;
    startAttack(c);
    run(c, 5.5);
    expect(rebuilt).toBeGreaterThan(0);
    const zone = c.hz.find(h => h.kind === 'zone')!;
    expect(zone.warn + zone.active).toBeLessThanOrEqual(2.9 + 0.31);
    // Auf einer Plattform ist man sicher (Füße über 30 E)
    expect(hitsPlayer({ ...zone, t: zone.warn + 0.1 }, 270, 190, ARENA)).toBe(false);
    expect(hitsPlayer({ ...zone, t: zone.warn + 0.1 }, 270, 0, ARENA)).toBe(true);
  });
});

describe('Boss 4 – Die Zwillinge', () => {
  /** Bot läuft ab dem Beginn der Ankündigung in Strahlrichtung. */
  function beamBot(px: number, stage = 0, bot: 'run' | 'stand' = 'run'): number {
    const c = setup(BOSSES[3], { px, seed: Math.round(px) + 50, stage });
    c.boss.phase = 1;
    (c.boss as unknown as { comboIdx: number }).comboIdx = 1; // P1-B beginnt mit dem Umlaufstrahl
    startAttack(c);
    const phys = makePhysics();
    const p: Player = { x: px, y: 0, vx: 0, vy: 0, grounded: true, on: null };
    let hits = 0;
    let dir = 0;
    run(c, 5, () => {
      const beamH = c.hz.find(h => h.kind === 'laser' && h.vx !== 0);
      if (beamH && !dir) dir = Math.sign(beamH.vx);
      const steer = bot === 'run' ? (dir as -1 | 0 | 1) : 0;
      stepBoss(p, steer, bot === 'run' && !!dir, 0, FIXED_DT, phys, { arena: ARENA });
      c.st.px = p.x; c.st.py = p.y;
      for (const h of c.hz) if (h.kind === 'laser' && hitsPlayer(h, p.x, p.y, ARENA)) hits++;
    });
    return hits;
  }

  it('Bot, der ab der Ankündigung vor dem Strahl herläuft, wird von keiner Startposition getroffen', () => {
    for (let px = -90; px < 630; px += 10) expect(beamBot(px), `px ${px}`).toBe(0);
  });

  it('Bot, der stehen bleibt, wird getroffen', () => {
    let hit = 0;
    for (let px = -80; px < 630; px += 70) if (beamBot(px, 0, 'stand') > 0) hit++;
    expect(hit).toBe(11);
  });

  it('Strahl bleibt unter 0,9 × Figurtempo, auch im Endlosmodus', () => {
    for (const stage of [0, 3, 8, 20]) {
      const c = setup(BOSSES[3], { stage });
      c.boss.phase = 2;
      (c.boss as unknown as { comboIdx: number }).comboIdx = 0;
      startAttack(c);
      run(c, 12);
      const beams = c.hz.filter(h => h.kind === 'laser' && h.vx !== 0);
      expect(beams.length).toBeGreaterThan(0);
      for (const b of beams) expect(Math.abs(b.vx)).toBeLessThan(0.9 * 420);
    }
  });

  it('Rückläufer dreht die Richtung und läuft eine Runde zurück', () => {
    const c = setup(BOSSES[3]);
    c.boss.phase = 2;
    startAttack(c); // P2-C: par, swap, Umlauf + Rückläufer
    run(c, 11);
    const beams = c.hz.filter(h => h.kind === 'laser' && h.vx !== 0);
    expect(beams.length).toBe(2);
    expect(Math.sign(beams[0].vx)).toBe(-Math.sign(beams[1].vx));
    for (const b of beams) expect(b.dist).toBeGreaterThanOrEqual(ARENA.width - 1);
  });

  it('Deckung stoppt Salven-Kugeln; Sturz zerschlägt den Block, Rückkehr nach 6 s', () => {
    const c = setup(BOSSES[3], { platforms: true });
    const block = c.plats[0];
    run(c, 0.6); // Plattformen wachsen
    expect(block.solid || block.state === 'idle').toBe(true);
    // Kugel von links auf Blockhöhe → wird aufgehalten
    const bullet = { ...c.hz[0] } as Hazard;
    void bullet;
    const b2: Hazard = { kind: 'bullet', t: 1, warn: 0, active: Infinity, x: block.x - 30, y: block.y - 10, vx: 300, vy: 0, r: 10, bounce: false, wrap: false, x0: 0, x1: 0, y0: 0, y1: 0, w: 0, track: 0, dead: false, big: false, hidden: false, label: '', dist: 0, travel: 0, blockedByCover: true };
    for (let i = 0; i < 60 && !b2.dead; i++) updateHazard(b2, FIXED_DT, { floorY: 0, topY: TOP, bottomY: -100, playerX: 0, arena: ARENA, blockers: blockers(c.plats) });
    expect(b2.dead).toBe(true);
    // Sturzflug direkt auf den Block
    c.st.px = block.x + block.w / 2;
    (c.boss as unknown as { comboIdx: number }).comboIdx = 0;
    run(c, 8, () => { c.st.px = block.x + block.w / 2; });
    expect(['gone', 'build']).toContain(block.state);
    let back = -1;
    const t0 = c.st.t;
    for (let i = 0; i < 12 / FIXED_DT && back < 0; i++) { run(c, FIXED_DT); if (block.state === 'idle') back = c.st.t - t0; }
    expect(back).toBeGreaterThan(0);
    expect(back).toBeLessThan(6.6);
  });

  it('Doppelsturz: beide stürzen neben die Figur, Wellen laufen aufeinander zu', () => {
    const c = setup(BOSSES[3], { px: 270 });
    c.boss.phase = 2;
    (c.boss as unknown as { comboIdx: number }).comboIdx = 1;
    startAttack(c);
    run(c, 3.5);
    const waves = c.hz.filter(h => h.kind === 'wave');
    expect(waves.length).toBe(4);
    const inward = waves.filter(w => Math.abs(w.x - 270) < 400);
    expect(inward.length).toBe(4);
    expect(new Set(waves.map(w => Math.sign(w.vx))).size).toBe(2);
  });

  it('Sturzflug: danach benommen (harmlos, verwundbar)', () => {
    const c = setup(BOSSES[3]);
    startAttack(c);
    let stun = 0;
    run(c, 6, () => { if (c.boss.vulnerable && c.boss.bodies.every(b => !b.hurts)) stun += FIXED_DT; });
    expect(stun).toBeGreaterThan(0.5);
  });
});

describe('Boss 5 – Der Gipfelwächter', () => {
  it('in jeder Arenahälfte trägt immer genau eine Plattform (außer beim Flackern)', () => {
    const c = setup(BOSSES[4], { platforms: true });
    const dummy: Player = { x: 0, y: 0, vx: 0, vy: 0 };
    let t = 0;
    for (let i = 0; i < 20 / FIXED_DT; i++) {
      t += FIXED_DT;
      updateArenaPlats(c.plats, FIXED_DT, t, ARENA, dummy);
      if (t < 0.6) continue;
      const left = c.plats.filter(p => p.centerX < arenaMid(ARENA) && p.solid).length;
      const right = c.plats.filter(p => p.centerX > arenaMid(ARENA) && p.solid).length;
      expect(left).toBe(1);
      expect(right).toBe(1);
    }
  });

  it('hinter dem Lauflicht ist der Boden frei, höchstens zwei Viertel leuchten zugleich', () => {
    const c = setup(BOSSES[4], { px: 270 });
    c.boss.phase = 2;
    startAttack(c); // P2-C beginnt mit dem Lauflicht
    run(c, 0.05);
    const zones = c.hz.filter(h => h.kind === 'zone');
    expect(zones.length).toBe(4);
    zones.sort((a, b) => a.warn - b.warn);
    for (let t = 0; t < 4; t += 0.02) {
      const active = zones.filter(z => t >= z.warn && t < z.warn + z.active);
      expect(active.length).toBeLessThanOrEqual(2);
    }
    // Das Licht läuft auf die Figur zu: Figur in der Mitte → gleichmäßig von einer Seite
    const first = zones[0], last = zones[3];
    expect(Math.abs(first.x0 + first.x1 - 2 * 270)).toBeGreaterThan(Math.abs(last.x0 + last.x1 - 2 * 270) - 1);
  });

  it('Splitter nutzen Angriffe der Bosse 1–4 (Stampfen, Schwinger, Laser, Sturzflug)', () => {
    const c = setup(BOSSES[4], { seed: 9 });
    startAttack(c);
    c.boss.damage(c.boss.maxHp * 0.75);
    c.boss.damage(c.boss.maxHp * 0.22);
    run(c, 25);
    const labels = new Set(c.hz.map(h => h.label.split(':')[0]));
    expect(labels.has('Bodenwelle') || labels.has('Sturzwelle')).toBe(true);
    expect(labels.has('Schwinger')).toBe(true);
    expect(labels.has('Laser')).toBe(true);
  });
});

describe('Arena-Plattformen im Bosskampf', () => {
  const phys = makePhysics();
  const mk = (kind: 'normal' | 'moving' | 'fragile' | 'half' | 'blink', extra = {}) => makeArenaPlats([{ f: 0.5, h: 170, w: 120, kind, ...extra }], ARENA, 0);
  const settle = (pls: ArenaPlat[], p: Player, secs: number, time = { t: 1 }) => {
    for (let i = 0; i < secs / FIXED_DT; i++) { time.t += FIXED_DT; updateArenaPlats(pls, FIXED_DT, time.t, ARENA, p); }
  };

  it('losgelassen → steht, gehalten → springt weiter', () => {
    const pls = mk('normal');
    settle(pls, { x: 0, y: 0, vx: 0, vy: 0 }, 1);
    const p: Player = { x: 270, y: 200, vx: 0, vy: -100, grounded: false, on: null };
    let ev = null;
    for (let i = 0; i < 200 && ev !== 'land'; i++) ev = stepBoss(p, 0, false, 0, FIXED_DT, phys, { arena: ARENA, platforms: pls });
    expect(ev).toBe('land');
    expect(p.y).toBe(170);
    expect(p.grounded).toBe(true);
    const q: Player = { x: 270, y: 200, vx: 0, vy: -100, grounded: false, on: null };
    let jumped = false;
    for (let i = 0; i < 200 && !jumped; i++) jumped = stepBoss(q, 0, true, 0, FIXED_DT, phys, { arena: ARENA, platforms: pls }) === 'jump';
    expect(jumped).toBe(true);
    expect(q.vy).toBe(BOSS_JUMP_V);
    expect(q.grounded).toBe(false);
  });

  it('Sprunghöhe bleibt 300 E auch von einer Plattform', () => {
    const pls = mk('normal');
    settle(pls, { x: 0, y: 0, vx: 0, vy: 0 }, 1);
    const p: Player = { x: 270, y: 170, vx: 0, vy: 0, grounded: true, on: pls[0] };
    let max = 170;
    for (let i = 0; i < 100; i++) { stepBoss(p, 0, i === 0, 0, FIXED_DT, phys, { arena: ARENA, platforms: pls }); max = Math.max(max, p.y); }
    expect(max - 170).toBeGreaterThan(295);
    expect(max - 170).toBeLessThan(305);
  });

  it('Blinkende Plattform aus → Figur fällt', () => {
    const pls = mk('blink', { group: 0 });
    const time = { t: 0.2 }; // Gruppe 0 trägt (0–1,6 s)
    const p: Player = { x: 270, y: 170, vx: 0, vy: 0, grounded: true, on: pls[0] };
    settle(pls, p, 0.7, time);
    expect(pls[0].solid).toBe(true);
    time.t = 1.7; settle(pls, p, 0.05, time);
    expect(pls[0].solid).toBe(false);
    stepBoss(p, 0, false, 0, FIXED_DT, phys, { arena: ARENA, platforms: pls });
    expect(p.grounded).toBe(false);
  });

  it('zerbrechlich: zerfällt beim Absprung und nach 2,5 s Stehen, kehrt nach 5 s zurück', () => {
    // Absprung
    let pls = mk('fragile');
    settle(pls, { x: 0, y: 0, vx: 0, vy: 0 }, 1);
    let p: Player = { x: 270, y: 170, vx: 0, vy: 0, grounded: true, on: pls[0] };
    import_leave: {
      const ev = stepBoss(p, 0, true, 0, FIXED_DT, phys, { arena: ARENA, platforms: pls, onLeave: pl => { void pl; } });
      expect(ev).toBe('jump');
    }
    // Stehen
    pls = mk('fragile');
    const time = { t: 1 };
    settle(pls, { x: 0, y: 0, vx: 0, vy: 0 }, 1, time);
    p = { x: 270, y: 170, vx: 0, vy: 0, grounded: true, on: pls[0] };
    settle(pls, p, 2.0, time);
    expect(pls[0].state).toBe('idle');
    settle(pls, p, 0.2, time);
    expect(pls[0].state).toBe('crackle'); // 0,4 s Knistern vorher
    settle(pls, p, 0.5, time);
    expect(pls[0].state).toBe('gone');
    expect(pls[0].solid).toBe(false);
    const gone0 = time.t;
    let back = -1;
    for (let i = 0; i < 8 / FIXED_DT && back < 0; i++) { time.t += FIXED_DT; updateArenaPlats(pls, FIXED_DT, time.t, ARENA, { x: 0, y: 0, vx: 0, vy: 0 }); if (pls[0].state === 'idle') back = time.t - gone0; }
    expect(back).toBeGreaterThan(5);
    expect(back).toBeLessThan(5.8); // 5 s + 0,5 s Aufbau
  });

  it('beweglich nimmt die stehende Figur mit', () => {
    const pls = mk('moving', { amp: 60, period: 3.2 });
    const time = { t: 1 };
    settle(pls, { x: 0, y: 0, vx: 0, vy: 0 }, 1, time);
    const p: Player = { x: pls[0].x + 60, y: 170, vx: 0, vy: 0, grounded: true, on: pls[0] };
    const rel0 = p.x - pls[0].x;
    settle(pls, p, 1.2, time);
    expect(p.x - pls[0].x).toBeCloseTo(rel0, 3);
  });

  it('Überlappung an der Arenanaht: Landung über den Rand hinweg', () => {
    const pls = makeArenaPlats([{ f: 0.0, h: 170, w: 120, kind: 'normal' }], ARENA, 0); // Mitte bei x = −90, halb außerhalb
    settle(pls, { x: 0, y: 0, vx: 0, vy: 0 }, 1);
    // Figur steht an der anderen Seite der Naht (x ≈ 625 ≡ −95)
    const p: Player = { x: wrapIn(-95, ARENA), y: 190, vx: 0, vy: -100, grounded: false, on: null };
    let ev = null;
    for (let i = 0; i < 100 && ev !== 'land'; i++) ev = stepBoss(p, 0, false, 0, FIXED_DT, phys, { arena: ARENA, platforms: pls });
    expect(ev).toBe('land');
    expect(p.y).toBe(170);
  });

  it('Figur wrappt bei Arena 720 an −90 / 630', () => {
    const p: Player = { x: 625, y: 100, vx: 420, vy: 200, grounded: false, on: null };
    for (let i = 0; i < 12; i++) stepBoss(p, 1, true, 0, FIXED_DT, phys, { arena: ARENA });
    expect(p.x).toBeLessThan(-40);
    expect(p.x).toBeGreaterThanOrEqual(-90);
  });
});
