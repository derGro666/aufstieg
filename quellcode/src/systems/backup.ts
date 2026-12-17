import type { SaveData, Settings } from './save';
import type { UpgradeLevels } from './stats';

/** Schlanke Sicherung nach jeder Runde: Geld, Rekord, Upgrades, Einstellungen (Cookie + localStorage-Kopie). */
export interface Backup { t: number; c: number; b: number; u: UpgradeLevels; s: Partial<Settings>; }

export const COOKIE = 'aufstieg_stand';
export const LS_KEY = 'aufstieg.stand';
const MAX_AGE = 400 * 24 * 3600; // Browser erlauben höchstens 400 Tage

export function pack(d: SaveData, now = Date.now()): Backup {
  const { test: _t, ...s } = d.settings;
  return { t: now, c: d.coins, b: d.best, u: { ...d.upgrades }, s };
}

export function encode(b: Backup): string { return encodeURIComponent(JSON.stringify(b)); }

export function decode(txt: string | null | undefined): Backup | null {
  if (!txt) return null;
  try {
    const o = JSON.parse(decodeURIComponent(txt)) as Partial<Backup>;
    if (!o || typeof o.t !== 'number' || typeof o.c !== 'number' || typeof o.b !== 'number') return null;
    return { t: o.t, c: o.c, b: o.b, u: o.u && typeof o.u === 'object' ? o.u : {}, s: o.s && typeof o.s === 'object' ? o.s : {} };
  } catch { return null; }
}

/** Der neueste von mehreren Sicherungsständen. */
export function newest(list: (Backup | null)[]): Backup | null {
  let best: Backup | null = null;
  for (const b of list) if (b && (!best || b.t > best.t)) best = b;
  return best;
}

/** Übernimmt die Sicherung, wenn sie neuer ist als der laufende Speicher. Gibt true zurück, wenn etwas übernommen wurde. */
export function applyIfNewer(d: SaveData, b: Backup | null): boolean {
  if (!b || b.t <= (d.savedAt ?? 0)) return false;
  d.coins = Math.max(0, Math.floor(b.c));
  d.best = Math.max(0, b.b);
  d.upgrades = { ...b.u };
  const { test: _t, ...s } = b.s;
  d.settings = { ...d.settings, ...s };
  return true;
}

function readCookie(): string | null {
  try {
    for (const part of document.cookie.split(';')) {
      const [k, ...v] = part.trim().split('=');
      if (k === COOKIE) return v.join('=');
    }
  } catch { /* kein Cookie-Zugriff */ }
  return null;
}

export function writeBackup(d: SaveData): void {
  const txt = encode(pack(d));
  try { document.cookie = `${COOKIE}=${txt}; max-age=${MAX_AGE}; path=/; SameSite=Lax`; } catch { /* gesperrt */ }
  try { window.localStorage.setItem(LS_KEY, txt); } catch { /* gesperrt */ }
}

export function readBackup(): Backup | null {
  let ls: string | null = null;
  try { ls = window.localStorage.getItem(LS_KEY); } catch { /* gesperrt */ }
  return newest([decode(readCookie()), decode(ls)]);
}
