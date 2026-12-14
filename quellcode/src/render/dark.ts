/**
 * Dark Mode (Easter Egg): Farben werden beim Setzen auf dem Canvas umgerechnet.
 * Helligkeit wird gespiegelt (heller Hintergrund → dunkel, Tinte → hell), der Farbton bleibt.
 * Kräftige Signalfarben (Gefahr rot/orange, Münzen gold, Herzen) bleiben unverändert.
 */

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

const cache = new Map<string, string>();
const outputs = new Set<string>();

/** Rechnet eine CSS-Farbe in die Dark-Mode-Farbe um. Unbekannte Formate bleiben unverändert. */
export function darkColor(c: string): string {
  if (outputs.has(c)) return c;
  const hit = cache.get(c);
  if (hit) return hit;
  const p = parse(c);
  let out = c;
  if (p) {
    const [h, s, l] = toHsl(p[0], p[1], p[2]);
    const vivid = s > 0.6 && l >= 0.4 && l <= 0.75;
    if (!vivid) {
      const l2 = Math.max(0.08, Math.min(0.88, 1 - l));
      const s2 = l > 0.5 ? s * 0.3 : s; // dunkle Hintergründe nur leicht getönt
      out = `hsla(${h.toFixed(1)}, ${(s2 * 100).toFixed(1)}%, ${(l2 * 100).toFixed(1)}%, ${p[3]})`;
    }
  }
  cache.set(c, out);
  outputs.add(out);
  return out;
}

/** Hängt die Umrechnung an fillStyle/strokeStyle des Kontexts; wirkt nur, solange isOn() wahr ist. */
export function installDark(ctx: CanvasRenderingContext2D, isOn: () => boolean): void {
  const proto = Object.getPrototypeOf(ctx) as object;
  for (const prop of ['fillStyle', 'strokeStyle'] as const) {
    const d = Object.getOwnPropertyDescriptor(proto, prop);
    if (!d?.set || !d.get) continue;
    const { get, set } = d;
    Object.defineProperty(ctx, prop, {
      configurable: true,
      get() { return get.call(this); },
      set(v: unknown) { set.call(this, typeof v === 'string' && isOn() ? darkColor(v) : v); },
    });
  }
}
