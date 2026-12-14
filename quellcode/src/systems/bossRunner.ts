import {
  BOSS_HOVER_MIN, BOSS_HOVER_MAX, BOSS_TIRED_HEIGHT, BOSS_TIRED_TIME, BOSS_INTRO,
  BOSS_HP, ENDLESS_HP_STEP, ENDLESS_WARN_STEP, WARN_MIN,
} from '../config/constants';
import { stepDuration, type BossDef, type Step } from '../data/bosses';
import { range } from './rng';
import { CLIMB_ARENA, at, arenaMid, type Arena } from './arena';
import { ATTACKS, type ArenaApi, type AttackEnv, type BossBody, type DiveLine, type Mark } from './bossAttacks';

export type { ArenaApi, BossBody } from './bossAttacks';

type Mode = 'intro' | 'attack' | 'tired' | 'split' | 'dead';

interface Script { t: number; fn: (t: number) => boolean | void; done: boolean; }

export const SPLIT_TIME = 0.8;

/** Ablauf eines Bosskampfs: Kombination (6–9 s) → Ermüdungsfenster (3 s) → nächste Kombination. */
export class BossRunner implements AttackEnv {
  hp: number;
  maxHp: number;
  phase = 1;
  mode: Mode = 'intro';
  modeT = 0;
  bodies: BossBody[];
  flashT = 0; // Ankündigung durch Aufleuchten
  hitFlash = 0;
  vulnT = 0;
  marks = new Map<object, Mark>();
  lines = new Map<object, DiveLine>();
  mem: { gap: number | null } = { gap: null };
  shooter = 0;
  private combo: Step[] = [];
  private comboIdx = 0;
  private stepIdx = -1;
  private stepT = 0;
  private stepDur = 0;
  private scripts: Script[] = [];
  readonly warnMult: number;
  readonly extra: number;
  readonly rng: ArenaApi['rng'];
  onStep?: (s: Step) => void;

  constructor(readonly def: BossDef, readonly api: ArenaApi, readonly stage = 0) {
    this.maxHp = Math.round(BOSS_HP[def.id] * (1 + ENDLESS_HP_STEP * stage));
    this.hp = this.maxHp;
    this.warnMult = Math.pow(ENDLESS_WARN_STEP, stage);
    this.extra = stage;
    this.rng = api.rng;
    this.bodies = [];
    const n = this.bodyCount(1);
    for (let i = 0; i < n; i++) this.bodies.push(this.makeBody(i, n, def.r));
  }

  // ── AttackEnv ──
  get arena(): Arena { return this.api.arena ?? CLIMB_ARENA; }
  get sp(): number { return this.speedMult; }
  get flashValue(): number { return this.flashT; }
  flash(w: number): void { this.flashT = w; }
  vuln(sec: number): void { this.vulnT = Math.max(this.vulnT, sec); }
  script(fn: (t: number) => boolean | void): void { this.scripts.push({ t: 0, fn, done: false }); }
  body(i: number): BossBody { return this.bodies[Math.max(0, Math.min(this.bodies.length - 1, i))]; }
  homeX(i: number): number {
    const n = this.bodies.length;
    return at(this.arena, n === 1 ? 0.5 : n === 2 ? (i === 0 ? 0.28 : 0.72) : [0.2, 0.5, 0.8][i]);
  }

  get speedMult(): number {
    let m = this.phase >= 2 ? 1.15 : 1;
    if (this.phase >= 3) m = 1.3;
    return m;
  }

  /** Ankündigungszeit mit Phase und Endlosstufe, nie unter 0,45 s. */
  warn(w: number): number {
    const p = this.phase >= 3 ? 0.8 : this.phase >= 2 ? 0.9 : 1;
    return Math.max(WARN_MIN, w * this.warnMult * p);
  }

  get tired(): boolean { return this.mode === 'tired'; }
  /** Verwundbar: Ermüdungsfenster, festgeklemmte Klinge, sitzender Block, benommene Zwillinge (+50 %, nicht gestapelt). */
  get vulnerable(): boolean { return this.mode === 'tired' || this.vulnT > 0; }
  get shadows(): Mark[] { return [...this.marks.values()]; }
  get diveLines(): DiveLine[] { return [...this.lines.values()]; }
  get phaseText(): string | null { return this.def.phaseText?.[this.phase - 2] ?? null; }

  private bodyCount(phase: number): number {
    if (this.def.bodies) return this.def.bodies[Math.min(phase, 3) - 1];
    return this.def.shape === 'zwillinge' ? 2 : 1;
  }

  private makeBody(i: number, n: number, r: number): BossBody {
    const x = at(this.arena, n === 1 ? 0.5 : n === 2 ? (i === 0 ? 0.28 : 0.72) : [0.2, 0.5, 0.8][i]);
    const hy = this.api.floorY + (BOSS_HOVER_MIN + BOSS_HOVER_MAX) / 2;
    return { x, y: this.api.topY + 200, r, tx: x, ty: hy, hy, hurts: false, chain: false };
  }

  damage(amount: number): void {
    if (this.mode === 'dead' || this.mode === 'intro') return;
    this.hp = Math.max(0, this.hp - amount);
    this.hitFlash = 0.08;
    if (this.hp <= 0) { this.mode = 'dead'; this.modeT = 0; this.endAll(); return; }
    const frac = this.hp / this.maxHp;
    if (this.phase === 1 && frac <= 0.5) { this.phase = 2; this.api.event('phase'); }
    if (this.phase === 2 && this.def.phase3At && frac <= this.def.phase3At) {
      this.phase = 3;
      this.api.event('phase');
      if (this.def.combos3) this.beginSplit();
    }
  }

  /** Phase 3 des Gipfelwächters: Der Kristall zerspringt in Splitter (0,8 s ohne Angriff). */
  private beginSplit(): void {
    this.endAll();
    const old = this.bodies[0];
    const n = this.bodyCount(3);
    this.bodies = [];
    for (let i = 0; i < n; i++) {
      const b = this.makeBody(i, n, this.def.splitR ?? this.def.r);
      b.x = old.x; b.y = old.y;
      this.bodies.push(b);
    }
    this.mode = 'split';
    this.modeT = 0;
    this.comboIdx = 0;
  }

  private endAll(): void {
    this.scripts = [];
    this.marks.clear();
    this.lines.clear();
    this.bodies.forEach(b => { b.hurts = false; b.chain = false; });
  }

  update(dt: number): void {
    this.modeT += dt;
    this.flashT = Math.max(0, this.flashT - dt);
    this.hitFlash = Math.max(0, this.hitFlash - dt);
    this.vulnT = Math.max(0, this.vulnT - dt);
    if (this.mode === 'intro') {
      if (this.modeT >= BOSS_INTRO) this.startCombo();
    } else if (this.mode === 'attack') {
      this.stepT += dt;
      this.runScripts(dt);
      if (this.stepT >= this.stepDur) this.nextStep();
    } else if (this.mode === 'tired') {
      this.runScripts(dt);
      this.bodies.forEach(b => this.marks.set(b, { x: b.tx, w: b.r * 2, kind: 'shadow' }));
      if (this.modeT >= BOSS_TIRED_TIME) { this.bodies.forEach(b => this.marks.delete(b)); this.startCombo(); }
    } else if (this.mode === 'split') {
      if (this.modeT >= 0.8) this.startCombo();
    }
    this.moveBodies(dt);
  }

  private runScripts(dt: number): void {
    for (const s of this.scripts) {
      s.t += dt;
      if (s.fn(s.t) === true) s.done = true;
    }
    this.scripts = this.scripts.filter(s => !s.done);
  }

  private moveBodies(dt: number): void {
    for (const b of this.bodies) {
      const k = Math.min(1, dt * (this.mode === 'intro' || this.mode === 'split' ? 2.6 : 5));
      b.x += (b.tx - b.x) * k;
      b.y += (b.ty - b.y) * k;
    }
  }

  private hoverY(): number { return this.api.floorY + range(this.api.rng, BOSS_HOVER_MIN, BOSS_HOVER_MAX); }

  private startCombo(): void {
    this.mode = 'attack';
    this.modeT = 0;
    const list = this.phase >= 3 && this.def.combos3 ? this.def.combos3 : this.phase >= 2 ? this.def.combos2 : this.def.combos;
    this.combo = list[this.comboIdx % list.length];
    this.comboIdx++;
    this.stepIdx = -1;
    this.bodies.forEach((b, i) => {
      b.hy = this.hoverY();
      b.ty = b.hy;
      b.tx = this.homeX(i);
      b.hurts = false; b.chain = false;
    });
    this.nextStep();
  }

  private nextStep(): void {
    this.stepIdx++;
    if (this.stepIdx >= this.combo.length) {
      // Ermüdungsfenster: sinkt auf 90 E über den Boden, greift nicht an
      this.endAll();
      this.mode = 'tired';
      this.modeT = 0;
      const n = this.bodies.length;
      this.bodies.forEach((b, i) => {
        if (this.def.tiredAt === 'mid') b.tx = n === 1 ? arenaMid(this.arena) : arenaMid(this.arena) + (i - (n - 1) / 2) * 140;
        else b.tx = b.x; // an Ort und Stelle
        b.ty = this.api.floorY + BOSS_TIRED_HEIGHT + b.r;
      });
      return;
    }
    const s = this.combo[this.stepIdx];
    this.stepT = 0;
    this.stepDur = stepDuration(s) / this.speedMult;
    this.startStep(s);
  }

  private startStep(s: Step): void {
    switch (s.a) {
      case 'wait': return;
      case 'swap': this.shooter = 1 - this.shooter; return;
      case 'par': s.steps.forEach(q => this.startStep(q)); return;
      default:
        this.onStep?.(s);
        (ATTACKS[s.a] as (env: AttackEnv, st: Step) => void)(this, s);
    }
  }
}
