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

type Neon = { c: string; glow: boolean; ink?: string };
const cache = new Map<string, Neon>();
const outputs = new Set<string>();

export const NEON_CYAN = 185;
/** Umrisse (strokeStyle) der Tinte werden pink, Flächen cyan: zweifarbiger Rave-Look. */
export const NEON_PINK = 312;
const BG_HUE = 265;

/**
 * Neon-Farbschema: Hintergründe fast schwarz-violett, Tinte (Plattformen, Schrift, Umrisse) neon-cyan,
 * bunte Farben werden zu satten Neonfarben. Rot/Orange bleibt den Gefahren (und Herzen) vorbehalten:
 * blasse Pastelltöne in diesem Bereich werden zu Magenta verschoben.
 */
export function neon(c: string): Neon {
  if (outputs.has(c)) return { c, glow: false };
  const hit = cache.get(c);
  if (hit) return hit;
  const p = parse(c);
  let res: Neon = { c, glow: false };
  if (p) {
    const [h, s, l] = toHsl(p[0], p[1], p[2]);
    const a = p[3];
    const hsla = (hh: number, ss: number, ll: number) => `hsla(${hh.toFixed(1)}, ${ss.toFixed(1)}%, ${ll.toFixed(1)}%, ${a})`;
    if (l > 0.85) res = { c: hsla(BG_HUE, 35, 4 + (1 - l) * 40), glow: false };
    else if (s < 0.35) {
      if (l < 0.5) res = a < 0.95 ? { c: hsla(BG_HUE, 40, 6), glow: false } : { c: hsla(NEON_CYAN, 100, 60), glow: true, ink: hsla(NEON_PINK, 100, 62) };
      else res = { c: hsla(NEON_CYAN, 45, 32), glow: false };
    } else {
      const dangerHue = h < 30 || h >= 340;
      const hh = dangerHue && l > 0.72 ? 300 : h;
      res = { c: hsla(hh, 100, 58), glow: true };
    }
  }
  cache.set(c, res);
  outputs.add(res.c);
  if (res.ink) outputs.add(res.ink);
  return res;
}

/** Nur die Farbe (für Tests und einfache Aufrufer). */
export function darkColor(c: string): string { return neon(c).c; }

export const GLOW_BLUR = 10;

/** Hängt die Umrechnung an fillStyle/strokeStyle des Kontexts; wirkt nur, solange isOn() wahr ist. Neonfarben leuchten (shadowBlur). */
export function installDark(ctx: CanvasRenderingContext2D, isOn: () => boolean): void {
  const proto = Object.getPrototypeOf(ctx) as object;
  for (const prop of ['fillStyle', 'strokeStyle'] as const) {
    const d = Object.getOwnPropertyDescriptor(proto, prop);
    if (!d?.set || !d.get) continue;
    const { get, set } = d;
    Object.defineProperty(ctx, prop, {
      configurable: true,
      get() { return get.call(this); },
      set(v: unknown) {
        if (typeof v === 'string' && isOn()) {
          const n = neon(v);
          const col = prop === 'strokeStyle' && n.ink ? n.ink : n.c;
          set.call(this, col);
          ctx.shadowColor = col;
          ctx.shadowBlur = n.glow ? GLOW_BLUR : 0;
        } else {
          set.call(this, v);
          if (ctx.shadowBlur) ctx.shadowBlur = 0;
        }
      },
    });
  }
}
