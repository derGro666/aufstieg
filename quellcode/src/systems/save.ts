import type { CharId } from '../data/characters';
import type { UpgradeLevels } from './stats';
import { DEFAULT_COLOR } from '../data/challenges';

export const SAVE_VERSION = 1;
const KEY = 'aufstieg.save';

export interface Settings { sound: boolean; vibration: boolean; shake: boolean; test: boolean; bossZoom?: number; /** Nach jeder Runde Sicherung in Cookie + localStorage-Kopie. */ backup: boolean; }

/** Messwerte je Boss (Testmodus-Auswertung): Versuche, Siege, Kampfzeit der Siege, Tode nach Angriff. */
export interface BossStat { tries: number; wins: number; time: number; deaths: Record<string, number>; }

export interface SaveData {
  v: number;
  coins: number;
  best: number; // m
  upgrades: UpgradeLevels;
  chars: CharId[];
  char: CharId;
  color: string;
  colors: string[];
  maxBoss: number; // höchster besiegter Boss (1–5) in einem Run
  maxSection: number; // höchster erreichter Abschnitt (1-basiert)
  summit: boolean;
  settings: Settings;
  hints: { steer: boolean; boss: boolean; ios: boolean; seen: string[] };
  bossStats: Record<string, BossStat>;
  challenges: string[];
  daily: { date: string; best: number };
  runs: number;
  /** Easter Eggs: Schritte nach rechts in der Auswahl (Größe), Dark Mode, per Test-Cheat nur vorübergehend freigeschaltete Charaktere. */
  eggs: { steps: number; dark: boolean; temp: CharId[] };
  /** Zeitpunkt des letzten Schreibens (ms), zum Vergleich mit der Cookie-Sicherung. */
  savedAt?: number;
}

export function defaultSave(): SaveData {
  return {
    v: SAVE_VERSION, coins: 0, best: 0, upgrades: {}, chars: ['pip'], char: 'pip',
    color: DEFAULT_COLOR, colors: [DEFAULT_COLOR], maxBoss: 0, maxSection: 1, summit: false,
    settings: { sound: true, vibration: true, shake: true, test: false, backup: true },
    hints: { steer: false, boss: false, ios: false, seen: [] }, bossStats: {}, challenges: [], daily: { date: '', best: 0 }, runs: 0,
    eggs: { steps: 0, dark: false, temp: [] },
  };
}

/** Übernimmt alte oder unvollständige Stände; unbekannte Felder werden aufgefüllt. */
export function migrate(raw: unknown, legacy: { best?: string | null; steered?: string | null } = {}): SaveData {
  const d = defaultSave();
  if (raw && typeof raw === 'object') {
    const r = raw as Partial<SaveData>;
    Object.assign(d, r);
    d.settings = { ...defaultSave().settings, ...(r.settings ?? {}) };
    d.hints = { ...defaultSave().hints, ...(r.hints ?? {}) };
    if (!Array.isArray(d.hints.seen)) d.hints.seen = [];
    d.bossStats = r.bossStats && typeof r.bossStats === 'object' ? { ...r.bossStats } : {};
    d.daily = { ...defaultSave().daily, ...(r.daily ?? {}) };
    d.upgrades = { ...(r.upgrades ?? {}) };
    const e = (r.eggs ?? {}) as Partial<SaveData['eggs']>;
    d.eggs = { steps: Number(e.steps) || 0, dark: e.dark === true, temp: Array.isArray(e.temp) ? e.temp : [] };
    if (!Array.isArray(d.chars) || !d.chars.includes('pip')) d.chars = ['pip', ...(Array.isArray(d.chars) ? d.chars : [])];
    if (!Array.isArray(d.colors) || !d.colors.length) d.colors = [DEFAULT_COLOR];
  } else {
    // Stand aus dem ersten Prototyp (nur Rekord und Hinweis)
    const b = Number(legacy.best ?? 0);
    if (b > 0) d.best = b;
    if (legacy.steered === '1') d.hints.steer = true;
  }
  d.v = SAVE_VERSION;
  return d;
}

function storage(): Storage | null {
  try { return window.localStorage; } catch { return null; }
}

export function loadSave(): SaveData {
  const s = storage();
  if (!s) return defaultSave();
  try {
    const txt = s.getItem(KEY);
    return migrate(txt ? JSON.parse(txt) : null, { best: s.getItem('aufstieg.best.v1'), steered: s.getItem('aufstieg.steered.v1') });
  } catch {
    return defaultSave();
  }
}

export function writeSave(d: SaveData): void {
  d.savedAt = Date.now();
  try { storage()?.setItem(KEY, JSON.stringify(d)); } catch { /* privater Modus: Stand nur für diese Sitzung */ }
}

/** Nimmt per Test-Cheat freigeschaltete Charaktere wieder weg (nach einer Runde und beim Laden). */
export function revertTempChars(d: SaveData): boolean {
  if (!d.eggs.temp.length) return false;
  d.chars = d.chars.filter(c => c === 'pip' || !d.eggs.temp.includes(c));
  if (!d.chars.includes(d.char)) d.char = 'pip';
  d.eggs.temp = [];
  return true;
}

/** Spielstart: Testmodus ist immer aus (und sein Knopf versteckt), Cheat-Freischaltungen verfallen. */
export function onLaunch(d: SaveData): void {
  d.settings.test = false;
  revertTempChars(d);
}
