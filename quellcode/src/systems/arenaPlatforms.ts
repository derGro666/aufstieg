import { plat, type Platform, type Player } from './physics';
import { at, wrapIn, type Arena } from './arena';

/** Arena-Plattformen im Bosskampf (fünf Arten wie beim Klettern, mit Boss-Regeln). */
export type ArenaKind = 'normal' | 'moving' | 'fragile' | 'half' | 'blink';

export interface ArenaPlatDef {
  f: number; // Mitte als Anteil der Arenabreite
  h: number; // Oberkante über dem Boden
  w: number;
  kind: ArenaKind;
  amp?: number; // beweglich: Auslenkung
  period?: number; // beweglich: Periode in s
  group?: number; // blinkend: 0 oder 1
  dir?: 1 | -1; // beweglich: Richtung der Phase (gegenläufig)
}

export type PlatState = 'grow' | 'idle' | 'crackle' | 'gone' | 'build' | 'crumble';

export interface ArenaPlat extends Platform {
  def: ArenaPlatDef;
  state: PlatState;
  st: number; // Zeit im Zustand
  stand: number; // Stehzeit (zerbrechlich)
  hold: number; // > 0: zerfällt nicht durch Stehen
  grow: number; // 0..1 Sichtbarkeit beim Wachsen
  flicker: boolean; // blinkend: kurz vor dem Wechsel
  centerX: number;
}

export const FRAGILE_STAND = 2.5;
export const FRAGILE_CRACKLE = 0.4;
export const FRAGILE_RETURN = 5;
export const BUILD_TIME = 0.5;
export const HALF_RETURN = 6;
export const BLINK_SWITCH = 1.6;
export const BLINK_FLICKER = 0.35;
export const GROW_TIME = 0.5;
export const ARENA_PLAT_H = 16;
export const ARENA_HALF_H = 34;

export function makeArenaPlats(defs: readonly ArenaPlatDef[], arena: Arena, floorY: number): ArenaPlat[] {
  return defs.map(d => {
    const cx = at(arena, d.f);
    const p = plat(cx - d.w / 2, floorY + d.h, d.w, d.kind === 'half' ? 'half' : d.kind, d.kind === 'half' ? ARENA_HALF_H : ARENA_PLAT_H);
    p.solid = false;
    return Object.assign(p, {
      def: d, state: 'grow' as PlatState, st: 0, stand: 0, hold: 0, grow: 0, flicker: false, centerX: cx,
    });
  });
}

/** Ist Gruppe g gerade die tragende Blinkgruppe? */
export function blinkActive(group: number, time: number): boolean {
  return Math.floor(time / BLINK_SWITCH) % 2 === group;
}

export function updateArenaPlats(list: readonly ArenaPlat[], dt: number, time: number, arena: Arena, player: Player): void {
  for (const p of list) {
    p.st += dt;
    const d = p.def;
    // Bewegung
    if (d.kind === 'moving') {
      const old = p.x;
      const per = d.period ?? 3.2;
      p.x = p.centerX - d.w / 2 + Math.sin((time / per) * Math.PI * 2) * (d.amp ?? 60) * (d.dir ?? 1);
      if (player.grounded && player.on === p) player.x = wrapIn(player.x + (p.x - old), arena);
    }
    switch (p.state) {
      case 'grow':
        p.grow = Math.min(1, p.st / GROW_TIME);
        p.solid = false;
        if (p.st >= GROW_TIME) { p.state = 'idle'; p.st = 0; }
        break;
      case 'idle':
        p.grow = 1;
        p.solid = true;
        p.flicker = false;
        if (d.kind === 'blink') {
          p.solid = blinkActive(d.group ?? 0, time);
          const left = BLINK_SWITCH - (time % BLINK_SWITCH);
          p.flicker = left < BLINK_FLICKER;
        } else if (d.kind === 'fragile') {
          const standing = player.grounded && player.on === p;
          if (standing) p.stand += dt; else p.stand = Math.max(0, p.stand - dt * 0.5);
          if (p.hold > 0) { p.hold -= dt; p.stand = Math.min(p.stand, FRAGILE_STAND - FRAGILE_CRACKLE - 0.01); }
          if (p.stand >= FRAGILE_STAND - FRAGILE_CRACKLE) { p.state = 'crackle'; p.st = 0; }
        }
        break;
      case 'crackle':
        p.solid = true;
        if (p.st >= FRAGILE_CRACKLE) shatter(p, FRAGILE_RETURN);
        break;
      case 'gone':
        p.solid = false;
        if (p.st >= p.broken) { p.state = 'build'; p.st = 0; p.broken = 0; }
        break;
      case 'build':
        p.solid = false;
        p.grow = Math.min(1, p.st / BUILD_TIME);
        if (p.st >= BUILD_TIME) { p.state = 'idle'; p.st = 0; p.stand = 0; p.grow = 1; }
        break;
      case 'crumble':
        p.solid = false;
        p.grow = Math.max(0, 1 - p.st / 0.9);
        break;
    }
  }
}

function shatter(p: ArenaPlat, returnAfter: number): void {
  p.state = 'gone';
  p.st = 0;
  p.solid = false;
  p.stand = 0;
  p.grow = 0;
  p.broken = returnAfter; // hier als Rückkehrzeit missbraucht (Platform.broken ist beim Boss ungenutzt)
}

/** Figur springt von der Plattform ab: Zerbrechliche zerfallen. */
export function leavePlat(p: Platform): void {
  const a = p as ArenaPlat;
  if (a.def?.kind === 'fragile' && a.state === 'idle') shatter(a, FRAGILE_RETURN);
}

/** Sturzflug zerschlägt einen dicken Block: Rückkehr nach 6 s. */
export function breakPlat(p: ArenaPlat): void {
  if (p.def.kind === 'half' && (p.state === 'idle')) shatter(p, HALF_RETURN);
}

/** Alle Plattformen sofort wieder aufbauen (vor der Bodenglut) und eine Weile am Zerfallen hindern. */
export function rebuildAll(list: readonly ArenaPlat[], holdFor: number): void {
  for (const p of list) {
    if (p.state === 'gone' || p.state === 'build') { p.state = 'idle'; p.st = 0; p.broken = 0; p.grow = 1; }
    p.hold = Math.max(p.hold, holdFor);
    p.stand = 0;
  }
}

export function crumbleAll(list: readonly ArenaPlat[]): void {
  for (const p of list) { p.state = 'crumble'; p.st = 0; p.solid = false; }
}

/** Dicke Blöcke, die Kugeln aufhalten (nur im Zustand "steht"). */
export function blockers(list: readonly ArenaPlat[]): { x: number; y: number; w: number; h: number }[] {
  return list.filter(p => p.def.kind === 'half' && p.state === 'idle').map(p => ({ x: p.x, y: p.y, w: p.w, h: p.h }));
}
