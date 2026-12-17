import type { View } from '../engine/view';
import type { Input } from '../engine/input';
import type { Sound } from '../engine/audio';
import type { SaveData } from '../systems/save';

export interface Screen {
  update(dt: number): void;
  render(ctx: CanvasRenderingContext2D, alpha: number, frameDt: number): void;
  pause?(): void;
}

export interface RunOptions { daily: boolean; startSection: number; }

/** Gemeinsame Dienste für alle Bildschirme. */
export interface App {
  view: View;
  input: Input;
  sound: Sound;
  save: SaveData;
  persist(): void;
  /** Rundenende: Sicherung schreiben, falls eingeschaltet. */
  roundEnd(): void;
  toTitle(): void;
  toWorkshop(back: () => void, tab?: 'upgrades' | 'chars'): void;
  toSettings(back: () => void): void;
  startRun(opts: RunOptions): void;
  setScreen(s: Screen): void;
}
