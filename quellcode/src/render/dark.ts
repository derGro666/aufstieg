/** Dark Mode (Easter Egg) im Neon-Stil: Farben werden beim Setzen auf dem Canvas umgerechnet. */

function parse(c: string): [number, number, number, number] | null {
  const s = c.trim();
  if (s[0] === '#') {
    let h = s.slice(1);
    if (h.length === 3 || h.length === 4) h = h.split('').map(x => x + x).join('');
    if (h.length !== 6 && h.length !== 8) return null;
    const n = parseInt(h, 16);
    if (Number.isNaN(n)) return null;
    if (h.length === 6) return [(n >> 16) & 255, (n >> 8) & 255, n & 255, 1];
    return [(n >>> 24) & 255, (n >> 16) & 255, (n >> 8) & 255, (n & 255) / 255];
  }
  const m = /^rgba?\(([^)]+)\)$/i.exec(s);
  if (m) {
    const p = m[1].split(',').map(x => parseFloat(x));
    if (p.length < 3 || p.some(Number.isNaN)) return null;
    return [p[0], p[1], p[2], p.length > 3 ? p[3] : 1];
  }
  return null;
}

function toHsl(r: number, g: number, b: number): [number, number, number] {
  r /= 255; g /= 255; b /= 255;
  const max = Math.max(r, g, b), min = Math.min(r, g, b);
  const l = (max + min) / 2;
  if (max === min) return [0, 0, l];
  const d = max - min;
  const s = l > 0.5 ? d / (2 - max - min) : d / (max + min);
  let h = max === r ? (g - b) / d + (g < b ? 6 : 0) : max === g ? (b - r) / d + 2 : (r - g) / d + 4;
  h *= 60;
  return [h, s, l];
}

type Neon = { c: string; glow: boolean; ink?: string; bg?: boolean };
export type Theme = 'game' | 'menu';
let theme: Theme = 'game';
const caches: Record<Theme, Map<string, Neon>> = { game: new Map(), menu: new Map() };
const outputs = new Set<string>();
const pinned = new Map<string, boolean>();

/** Spiel: Flächen cyan, Umrisse pink. Menüs: neon-grün. */
const INK: Record<Theme, { fill: number; stroke: number; fillL: number; strokeL: number }> = {
  game: { fill: 185, stroke: 312, fillL: 62, strokeL: 62 },
  menu: { fill: 135, stroke: 135, fillL: 58, strokeL: 66 },
};
export const NEON_CYAN = 185;
export const NEON_PINK = 312;
const BG_HUE = 265;
/** Kein Tiefschwarz: AMOLED-Displays (z. B. A54) schalten fast schwarze Pixel träge an und ziehen Schlieren, das wirkt wie Ruckeln. */
const BG_MIN_L = 10;

export function setTheme(t: Theme): void { theme = t; }
let darkOn: () => boolean = () => false;
/** Ist der Dark Mode gerade aktiv? */
export function isDarkMode(): boolean { return darkOn(); }
let lightText = false;
/** Text auf abgedunkelten Menüflächen: weiße Schrift bleibt hell (in der Themenfarbe) statt dunkel zu werden. */
export function setLightText(on: boolean): boolean { const was = lightText; lightText = on; return was; }
/** Tintenfarbe des aktuellen Themas (für Schrift auf dunklem Grund). */
export function themeInk(): string { const k = INK[theme]; return `hsla(${k.fill}, 100%, ${k.fillL}%, 1)`; }
export function getTheme(): Theme { return theme; }

/** Farbe unverändert durchlassen (z. B. Charakter-Neonfarben), optional mit Leuchten. */
export function pin(c: string, glow = false): string { pinned.set(c, glow); return c; }

/**
 * Neon-Farbschema: Hintergründe dunkel-violett, Tinte (Plattformen, Schrift, Umrisse) in der Themenfarbe,
 * bunte Farben werden zu satten Neonfarben. Rot/Orange bleibt den Gefahren (und Herzen) vorbehalten:
 * blasse Pastelltöne in diesem Bereich werden zu Magenta verschoben.
 */
export function neon(c: string): Neon {
  const pg = pinned.get(c);
  if (pg !== undefined) return { c, glow: pg };
  if (outputs.has(c)) return { c, glow: false };
  const cache = caches[theme];
  const hit = cache.get(c);
  if (hit) return hit;
  const p = parse(c);
  let res: Neon = { c, glow: false };
  if (p) {
    const [h, s, l] = toHsl(p[0], p[1], p[2]);
    const a = p[3];
    const ink = INK[theme];
    const hsla = (hh: number, ss: number, ll: number, aa = a) => `hsla(${hh.toFixed(1)}, ${ss.toFixed(1)}%, ${ll.toFixed(1)}%, ${aa})`;
    if (l > 0.85 && s < 0.35 && a < 0.95) res = { c: hsla(ink.fill, 100, ink.fillL), glow: false }; // durchscheinendes Weiß = Akzent auf dunklem Grund (Geisterknöpfe)
    else if (l > 0.85) res = { c: hsla(BG_HUE, 30, BG_MIN_L + (1 - l) * 40), glow: false, bg: true };
    else if (s < 0.35) {
      if (l < 0.5) {
        if (a >= 0.95) res = { c: hsla(ink.fill, 100, ink.fillL), glow: true, ink: hsla(ink.stroke, 100, ink.strokeL) };
        else if (a >= 0.5) res = { c: hsla(BG_HUE, 40, 8), glow: false }; // Abdunklung hinter Menüs
        else res = { c: hsla(ink.fill, 100, ink.fillL), glow: false }; // zarte Flächen/Punkte: sichtbar getönt
      } else res = { c: hsla(ink.fill, 60, 55), glow: false };
    } else {
      const dangerHue = h < 30 || h >= 340;
      const hh = dangerHue && l > 0.72 ? 300 : h;
      res = { c: hsla(hh, 100, 58), glow: true };
    }
  }
  if (cache.size > 1500) { cache.clear(); outputs.clear(); } // dynamische rgba-Werte (z. B. Schatten) nicht endlos sammeln
  cache.set(c, res);
  outputs.add(res.c);
  if (res.ink) outputs.add(res.ink);
  return res;
}

/** Neonfassung einer beliebigen Farbe (Farbton bleibt, volle Sättigung), unverändert durchgelassen. */
export function neonOf(c: string): string {
  const p = parse(c);
  if (!p) return c;
  const [h, s] = toHsl(p[0], p[1], p[2]);
  return pin(s < 0.1 ? 'hsla(0, 0%, 92%, 1)' : `hsla(${h.toFixed(1)}, 100%, 60%, 1)`, true);
}

/** Relative Helligkeit 0–1 (für Augenfarbe auf dunklen Körpern). */
export function luminance(c: string): number {
  const p = parse(c);
  if (!p) return 1;
  const f = (v: number) => { v /= 255; return v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4; };
  return 0.2126 * f(p[0]) + 0.7152 * f(p[1]) + 0.0722 * f(p[2]);
}

/** Nur die Farbe (für Tests und einfache Aufrufer). */
export function darkColor(c: string): string { return neon(c).c; }

/**
 * Hängt die Umrechnung an fillStyle/strokeStyle des Kontexts; wirkt nur, solange isOn() wahr ist.
 * Leuchten ohne shadowBlur (auf Handys sehr teuer): Neonformen bekommen vorher einen breiten,
 * halbtransparenten Rand in ihrer Farbe (ein zusätzlicher einfacher Strich statt Weichzeichnen).
 */
export function installDark(ctx: CanvasRenderingContext2D, isOn: () => boolean): void {
  darkOn = isOn;
  const proto = CanvasRenderingContext2D.prototype;
  const fillD = Object.getOwnPropertyDescriptor(proto, 'fillStyle');
  const strokeD = Object.getOwnPropertyDescriptor(proto, 'strokeStyle');
  if (!fillD?.get || !fillD.set || !strokeD?.get || !strokeD.set) return;
  const glowSer = new Set<string>(); // leuchtende Farben so, wie der Canvas sie zurückgibt
  const serOf = new Map<string, string>();
  const bgSer = new Set<string>(); // helle Farben, die zu dunklem Hintergrund wurden
  const hook = (prop: 'fillStyle' | 'strokeStyle', d: PropertyDescriptor) => {
    const get = d.get!, set = d.set!;
    Object.defineProperty(ctx, prop, {
      configurable: true,
      get() { return get.call(this); },
      set(v: unknown) {
        if (typeof v === 'string' && isOn()) {
          const n = neon(v);
          const col = prop === 'strokeStyle' && n.ink ? n.ink : n.c;
          set.call(this, col);
          if ((n.glow || n.bg) && !serOf.has(col)) {
            // Rückgabeform des Canvas einmal merken (nicht bei jedem Setzen auslesen)
            const ser = get.call(this) as string;
            serOf.set(col, ser);
            if (n.glow) glowSer.add(ser); else bgSer.add(ser);
          }
        } else set.call(this, v);
      },
    });
  };
  hook('fillStyle', fillD); hook('strokeStyle', strokeD);
  const getFill = fillD.get, getStroke = strokeD.get, setStroke = strokeD.set;
  const glows = (getter: () => unknown): string | null => {
    if (!isOn()) return null;
    const c = getter.call(ctx);
    return typeof c === 'string' && glowSer.has(c) ? c : null;
  };
  const halo = (col: string, width: number, draw: () => void, k = 0.3) => {
    const a = ctx.globalAlpha, w = ctx.lineWidth, j = ctx.lineJoin, st = getStroke.call(ctx);
    ctx.globalAlpha = a * k;
    ctx.lineJoin = 'round';
    setStroke.call(ctx, col);
    ctx.lineWidth = width;
    draw();
    ctx.globalAlpha = a; ctx.lineWidth = w; ctx.lineJoin = j; setStroke.call(ctx, st);
  };
  const fill = proto.fill, stroke = proto.stroke, fillText = proto.fillText, strokeText = proto.strokeText;
  ctx.fill = function (this: CanvasRenderingContext2D, ...args: unknown[]) {
    const c = glows(getFill);
    if (c) {
      const st = () => (stroke as (...x: unknown[]) => void).apply(ctx, args.filter(x => typeof x !== 'string'));
      // Im Spiel strahlen Flächen (Plattformen) stärker: zweiter, weiterer Lichtrand
      if (theme === 'game') halo(c, 18, st, 0.14);
      halo(c, 8, st);
    }
    (fill as (...x: unknown[]) => void).apply(ctx, args);
  } as CanvasRenderingContext2D['fill'];
  ctx.stroke = function (this: CanvasRenderingContext2D, ...args: unknown[]) {
    const c = glows(getStroke);
    if (c) halo(c, ctx.lineWidth + 7, () => (stroke as (...x: unknown[]) => void).apply(ctx, args));
    (stroke as (...x: unknown[]) => void).apply(ctx, args);
  } as CanvasRenderingContext2D['stroke'];
  const setFill = fillD.set;
  ctx.fillText = function (this: CanvasRenderingContext2D, t: string, x: number, y: number, mw?: number) {
    if (lightText && isOn()) {
      const cur = getFill.call(ctx);
      if (typeof cur === 'string' && bgSer.has(cur)) {
        const ink = themeInk();
        setFill.call(ctx, ink);
        halo(ink, 6, () => (mw === undefined ? strokeText.call(ctx, t, x, y) : strokeText.call(ctx, t, x, y, mw)));
        if (mw === undefined) fillText.call(ctx, t, x, y); else fillText.call(ctx, t, x, y, mw);
        setFill.call(ctx, cur);
        return;
      }
    }
    const c = glows(getFill);
    if (c) halo(c, 6, () => (mw === undefined ? strokeText.call(ctx, t, x, y) : strokeText.call(ctx, t, x, y, mw)));
    if (mw === undefined) fillText.call(ctx, t, x, y); else fillText.call(ctx, t, x, y, mw);
  };
}
