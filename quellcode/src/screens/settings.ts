import { FIELD_W, COLOR_INK } from '../config/constants';
import { drawBackground } from '../render/shapes';
import { text, drawButton, hitButton, type Button } from '../engine/ui';
import type { App, Screen } from './app';
import type { Settings } from '../systems/save';
import { BOSSES } from '../data/bosses';
import { APP_VERSION, isLocalCopy, downloadGame, fetchRemoteVersion, isNewer, type RemoteVersion } from '../systems/version';

type BoolKey = Exclude<keyof Settings, 'bossZoom'>;

export const TEST_HOLD_MS = 4000;
/** Der Testmodus-Knopf ist versteckt, bis man 4 s auf seinen Platz drückt (gilt bis zum nächsten Spielstart). */
const secret = { visible: false };

/** Eingebettet (z. B. claude.ai-Artifact): dort sind Downloads gesperrt. */
function inFrame(): boolean { try { return window.self !== window.top; } catch { return true; } }

/** Einstellungen: Ton, Vibration, Bildschirmwackeln, Spielstand sichern, Vollbild, Lokal spielen/Update, Testmodus. */
export class SettingsScreen implements Screen {
  private buttons: Button[] = [];
  private note = '';
  private slot = { x: 30, y: 572, w: 480, h: 80 };
  private busy = false;
  private update_: RemoteVersion | null = null;
  private readonly local = isLocalCopy();

  constructor(private readonly app: App, private readonly back: () => void) {}

  update(): void {
    this.app.input.consumeSwipes();
    if (!secret.visible) {
      const h = this.app.input.holdInfo();
      const r = this.slot;
      if (h && h.x >= r.x && h.x <= r.x + r.w && h.y >= r.y && h.y <= r.y + r.h && performance.now() - h.t >= TEST_HOLD_MS) {
        secret.visible = true;
        this.app.sound.play('perk');
        this.app.input.releaseAll();
        this.app.input.consumeTaps();
      }
    }
    for (const k of this.app.input.consumeKeys()) if (k === 'Escape') this.back();
    for (const t of this.app.input.consumeTaps()) {
      const b = hitButton(this.buttons, t.x, t.y);
      if (b) { this.app.sound.play('click'); b.action(); break; }
    }
  }

  private toggle(k: BoolKey): void {
    this.app.save.settings[k] = !this.app.save.settings[k];
    this.app.sound.enabled = this.app.save.settings.sound;
    this.app.persist();
  }

  private fullscreen(): void {
    const d = document as Document & { webkitFullscreenElement?: Element; webkitExitFullscreen?: () => void };
    const el = document.documentElement as HTMLElement & { webkitRequestFullscreen?: () => void };
    try {
      if (document.fullscreenElement || d.webkitFullscreenElement) { (document.exitFullscreen ?? d.webkitExitFullscreen)?.call(document); return; }
      const p = el.requestFullscreen ? el.requestFullscreen() : (el.webkitRequestFullscreen?.(), undefined);
      if (p && typeof p.catch === 'function') p.catch(() => { this.note = 'Vollbild ist hier nicht erlaubt'; });
      else if (!el.requestFullscreen && !el.webkitRequestFullscreen) this.note = 'Vollbild wird nicht unterstützt';
    } catch { this.note = 'Vollbild ist hier nicht erlaubt'; }
  }

  /** Online: Spiel als HTML-Datei herunterladen. */
  private async download(): Promise<void> {
    if (this.busy) return;
    if (inFrame()) { this.note = 'Download nur auf dergro666.github.io/aufstieg'; return; }
    this.busy = true; this.note = 'Lade herunter …';
    try {
      const src = await downloadGame();
      this.note = src === 'remote' ? 'Aufstieg.html gespeichert (Downloads)' : 'Offline: aktuelle Seite gespeichert';
    } catch { this.note = 'Download ist hier nicht möglich'; }
    this.busy = false;
  }

  /** Lokale Version: auf neuere Version prüfen, beim zweiten Tipp herunterladen. */
  private async checkUpdate(): Promise<void> {
    if (this.busy) return;
    if (this.update_) { await this.download(); if (this.note.startsWith('Aufstieg.html')) this.note = 'Neue Datei öffnen, alte kannst du löschen'; return; }
    this.busy = true; this.note = 'Prüfe …';
    try {
      const r = await fetchRemoteVersion();
      if (isNewer(r)) { this.update_ = r; this.note = `Neue Version ${r!.version} verfügbar`; }
      else this.note = 'Du hast die neueste Version';
    } catch { this.note = 'Keine Verbindung, später erneut versuchen'; }
    this.busy = false;
  }

  /** Testmodus: Messwerte je Boss (Versuche, Siege, Ø Kampfdauer, Tode nach Angriff). */
  private drawBossStats(ctx: CanvasRenderingContext2D, y0: number): void {
    const st = this.app.save.bossStats;
    text(ctx, 'Boss-Messwerte: Versuche · Siege · Ø Zeit · Tode', 30, y0 + 6, 15, COLOR_INK, 'left', 700);
    const reset: Button = { x: FIELD_W - 130, y: y0 - 12, w: 100, h: 34, label: 'Leeren', kind: 'ghost', action: () => { this.app.save.bossStats = {}; this.app.persist(); } };
    drawButton(ctx, reset, COLOR_INK);
    this.buttons.push(reset);
    BOSSES.forEach((def, i) => {
      const e = st[String(i)];
      const top = e ? Object.entries(e.deaths).sort((a, b) => b[1] - a[1]).slice(0, 2).map(([k, v]) => `${k} ${v}`).join(', ') : '';
      const line = e ? `${i + 1} ${def.name.replace('Der ', '').replace('Das ', '').replace('Die ', '')}: ${e.tries} V · ${e.wins} S · ${e.wins ? `Ø ${Math.round(e.time / e.wins)} s` : '–'}${top ? ' · ' + top : ''}` : `${i + 1} ${def.name}: noch keine Daten`;
      text(ctx, line, 30, y0 + 32 + i * 21, 14, COLOR_INK, 'left', 500);
    });
  }

  render(ctx: CanvasRenderingContext2D): void {
    const H = this.app.view.fieldH;
    const s = this.app.save.settings;
    this.buttons = [];
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.fillStyle = COLOR_INK;
    ctx.fillRect(0, 0, ctx.canvas.width, ctx.canvas.height);
    this.app.view.apply(ctx);
    ctx.save();
    ctx.beginPath(); ctx.rect(0, 0, FIELD_W, H); ctx.clip();
    drawBackground(ctx, H, 0, '#ECE4F7', '#DCD0EE');
    const back: Button = { x: 16, y: 14, w: 110, h: 48, label: '‹ Zurück', kind: 'secondary', action: () => this.back() };
    drawButton(ctx, back, COLOR_INK);
    this.buttons.push(back);
    text(ctx, 'Einstellungen', FIELD_W / 2 + 30, 38, 30, COLOR_INK);
    const rows: [BoolKey, string, string][] = [
      ['sound', 'Ton', 'Kurze Effekte'],
      ['vibration', 'Vibration', 'Nur wo verfügbar (Android)'],
      ['shake', 'Bildschirmwackeln', 'Bei Treffern und Stampfen'],
      ['backup', 'Spielstand lokal speichern', 'Nach jeder Runde im Browser sichern'],
    ];
    let y = 112;
    for (const [k, label, sub] of rows) {
      const b: Button = { x: 30, y, w: FIELD_W - 60, h: 80, label: `${label}: ${s[k] ? 'an' : 'aus'}`, sub, kind: s[k] ? 'primary' : 'secondary', action: () => this.toggle(k) };
      drawButton(ctx, b, '#FFC233');
      this.buttons.push(b);
      y += 92;
    }
    const half = (FIELD_W - 76) / 2;
    const fs: Button = { x: 30, y, w: half, h: 66, label: 'Vollbild', kind: 'secondary', action: () => this.fullscreen() };
    const dl: Button = this.local
      ? { x: 46 + half, y, w: half, h: 66, label: this.update_ ? 'Update laden' : 'Update', sub: this.update_ ? this.update_.version.split(' ')[0] : 'Neue Version?', kind: this.update_ ? 'primary' : 'secondary', action: () => { void this.checkUpdate(); } }
      : { x: 46 + half, y, w: half, h: 66, label: 'Lokal spielen', sub: 'Als HTML laden', kind: 'secondary', action: () => { void this.download(); } };
    for (const b of [fs, dl]) { drawButton(ctx, b, b.kind === 'primary' ? '#FFC233' : COLOR_INK); this.buttons.push(b); }
    y += 84;
    // Versteckter fünfter Knopf: Testmodus
    this.slot = { x: 30, y, w: FIELD_W - 60, h: 80 };
    if (secret.visible) {
      const tb: Button = { ...this.slot, label: `Testmodus: ${s.test ? 'an' : 'aus'}`, sub: 'Im Pausemenü: Boss sofort, Abschnitt wählen …', kind: s.test ? 'primary' : 'secondary', action: () => this.toggle('test') };
      drawButton(ctx, tb, '#FFC233');
      this.buttons.push(tb);
    }
    y += 96;
    if (this.note) text(ctx, this.note, FIELD_W / 2, y, 17, COLOR_INK, 'center', 500);
    if (s.test) this.drawBossStats(ctx, y + (this.note ? 18 : 0));
    text(ctx, 'Steuerung: linke/rechte Hälfte halten = lenken.', FIELD_W / 2, H - 110, 16, COLOR_INK, 'center', 500);
    text(ctx, 'Bosskampf: halten = springen, loslassen = stehen.', FIELD_W / 2, H - 84, 16, COLOR_INK, 'center', 500);
    text(ctx, 'PC: A/D oder Pfeiltasten, W/Leertaste senkrecht, P Pause.', FIELD_W / 2, H - 58, 16, COLOR_INK, 'center', 500);
    text(ctx, `Version ${APP_VERSION}${this.local ? ' · lokal' : ''}`, FIELD_W / 2, H - 28, 13, COLOR_INK, 'center', 500);
    ctx.restore();
  }
}
