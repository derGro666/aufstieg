import { FIELD_W, HUD_H } from '../config/constants';
import { zoneFor, steerFrom, type Zone } from './zones';
import type { View } from './view';
import type { Steer } from '../systems/physics';

export interface Tap { x: number; y: number; }
export type Swipe = -1 | 1;

interface Ptr { zone: Zone | null; sx: number; sy: number; t: number; mouse?: boolean; }

/** Maustasten (PointerEvent.buttons) → Lenkzone: 1 links, 2 rechts, beide → Mitte. */
export function mouseZone(buttons: number): Zone | null {
  const l = (buttons & 1) !== 0, r = (buttons & 2) !== 0;
  if (l && r) return 'mid';
  if (l) return 'left';
  if (r) return 'right';
  return null;
}

/** Verfolgt jeden Finger einzeln plus Tastatur. */
export class Input {
  private pointers = new Map<number, Ptr>();
  private keys = new Set<string>();
  private taps: Tap[] = [];
  private swipes: Swipe[] = [];
  private keyPresses: string[] = [];
  onFirstTouch: (() => void) | null = null;

  constructor(private readonly view: View, el: HTMLElement) {
    const opts = { passive: false } as const;
    el.addEventListener('pointerdown', e => {
      e.preventDefault();
      this.onFirstTouch?.();
      try { el.setPointerCapture?.(e.pointerId); } catch { /* egal */ }
      const f = this.view.toField(e.clientX, e.clientY);
      const mouse = e.pointerType === 'mouse';
      if (!mouse || e.button === 0) this.taps.push(f);
      // Maus: Linksklick lenkt nach links, Rechtsklick nach rechts, beide zusammen senkrecht (egal wo der Zeiger steht)
      const zone = mouse ? (f.y < HUD_H ? null : mouseZone(e.buttons)) : this.zoneAt(f.x, f.y);
      this.pointers.set(e.pointerId, { zone, sx: f.x, sy: f.y, t: performance.now(), mouse });
    }, opts);
    el.addEventListener('pointermove', e => {
      const p = this.pointers.get(e.pointerId);
      if (!p) return;
      if (p.mouse) { if (p.zone !== null) p.zone = mouseZone(e.buttons); return; }
      const f = this.view.toField(e.clientX, e.clientY);
      if (p.zone !== null) p.zone = this.zoneAt(f.x, f.y);
    }, opts);
    const up = (e: PointerEvent) => {
      const p = this.pointers.get(e.pointerId);
      if (p && e.type === 'pointerup') {
        const f = this.view.toField(e.clientX, e.clientY);
        const dx = f.x - p.sx, dy = f.y - p.sy;
        if (Math.abs(dx) > 60 && Math.abs(dx) > Math.abs(dy) * 1.5 && performance.now() - p.t < 600) this.swipes.push(dx < 0 ? 1 : -1);
      }
      this.pointers.delete(e.pointerId);
    };
    el.addEventListener('pointerup', up);
    el.addEventListener('pointercancel', up);
    el.addEventListener('lostpointercapture', up);
    el.addEventListener('contextmenu', e => e.preventDefault());

    // Tastatur: Tasten nach Bedeutung UND nach Position (code) erkennen, damit jedes Layout geht.
    const name = (e: KeyboardEvent): string => {
      switch (e.code) {
        case 'ArrowLeft': return 'arrowleft';
        case 'ArrowRight': return 'arrowright';
        case 'ArrowUp': return 'arrowup';
        case 'ArrowDown': return 'arrowdown';
        case 'Space': return ' ';
        case 'KeyA': return 'a';
        case 'KeyD': return 'd';
        case 'KeyW': return 'w';
        default: return e.key.toLowerCase();
      }
    };
    const down = (e: KeyboardEvent): void => {
      if (['ArrowLeft', 'ArrowRight', 'ArrowUp', 'ArrowDown', ' ', 'F1'].includes(e.key) || e.code === 'Space') e.preventDefault();
      this.onFirstTouch?.();
      const n = name(e);
      if (!e.repeat) this.keyPresses.push(e.key);
      this.keys.add(n);
    };
    const upKey = (e: KeyboardEvent): void => { this.keys.delete(name(e)); this.keys.delete(e.key.toLowerCase()); };
    window.addEventListener('keydown', down);
    window.addEventListener('keyup', upKey);
    // Fokus holen (Artifact liegt in einem iframe: ohne Fokus kommen keine Tasten an)
    el.tabIndex = 0;
    const focus = (): void => { try { window.focus(); el.focus({ preventScroll: true }); } catch { /* egal */ } };
    focus();
    el.addEventListener('pointerdown', focus);
    el.addEventListener('pointerenter', focus);
    el.addEventListener('mouseenter', focus);
    window.addEventListener('blur', () => { this.keys.clear(); this.pointers.clear(); });
  }

  private zoneAt(x: number, y: number): Zone | null {
    if (y < HUD_H) return null;
    return zoneFor(Math.min(0.9999, Math.max(0, x / FIELD_W)));
  }

  private zones(): Zone[] {
    const zones: Zone[] = [];
    for (const p of this.pointers.values()) if (p.zone) zones.push(p.zone);
    if (this.keys.has('a') || this.keys.has('arrowleft')) zones.push('left');
    if (this.keys.has('d') || this.keys.has('arrowright')) zones.push('right');
    if (this.keys.has('w') || this.keys.has('arrowup') || this.keys.has(' ')) zones.push('mid');
    return zones;
  }

  steer(): Steer { return steerFrom(this.zones()); }
  /** Irgendeine Zone oder Taste gehalten (Bosskampf: springen). */
  held(): boolean { return this.zones().length > 0; }
  isTouching(): boolean { return this.pointers.size > 0; }
  /** Erster gehaltener Finger/Mausknopf: Startpunkt (Feld) und Startzeit (ms). */
  holdInfo(): { x: number; y: number; t: number } | null {
    for (const p of this.pointers.values()) return { x: p.sx, y: p.sy, t: p.t };
    return null;
  }

  /** Verwirft gehaltene Finger (z. B. nach einem Menü-Tipp), bis sie neu aufsetzen. */
  releaseAll(): void { for (const p of this.pointers.values()) p.zone = null; }

  consumeTaps(): Tap[] { const t = this.taps; this.taps = []; return t; }
  consumeSwipes(): Swipe[] { const s = this.swipes; this.swipes = []; return s; }
  consumeKeys(): string[] { const k = this.keyPresses; this.keyPresses = []; return k; }
}
