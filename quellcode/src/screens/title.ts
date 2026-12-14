import { FIELD_W, COLOR_INK, HUD_H } from '../config/constants';
import { CHARACTERS, type CharId } from '../data/characters';
import { SECTIONS } from '../data/sections';
import { charState } from '../systems/progression';
import { drawBackground, drawCharacter, drawCoin, drawHeart, playerColor, companionColor } from '../render/shapes';
import { text, drawButton, hitButton, roundRect, wrapLines, type Button } from '../engine/ui';
import { todayString } from './run';
import { stepSize, sizeStage, sizeScale, konamiHit, UNLOCK_TAPS, TITLE_TAPS, COIN_TAPS } from '../systems/eggs';
import type { App, Screen } from './app';

const isIOS = () => /iPad|iPhone|iPod/.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
const standalone = () => window.matchMedia?.('(display-mode: standalone)').matches || (navigator as unknown as { standalone?: boolean }).standalone === true;

/** Titel: Start, Charakter per Wischen wählen, Werkstatt, Einstellungen, Tageslauf. */
export class Title implements Screen {
  private buttons: Button[] = [];
  private time = 0;
  private idx: number;
  private slide = 0;
  private hop = 0;
  private startSection = 0;
  // Easter Eggs
  private charTaps = 0;
  private titleTaps = 0;
  private coinTaps = 0;
  private salto = 0;
  private keyBuf: string[] = [];
  private msg: { text: string; t: number } | null = null;
  private rain: { x: number; y: number; vy: number; s: number }[] = [];
  private layout = { cy: 400, H: 960, hy: 0 };

  constructor(private readonly app: App) {
    this.idx = Math.max(0, CHARACTERS.findIndex(c => c.id === app.save.char));
  }

  private choose(d: number): void {
    this.idx = (this.idx + d + CHARACTERS.length) % CHARACTERS.length;
    this.slide = d * 1;
    this.charTaps = 0;
    this.salto = 0;
    // Easter Egg: Runden nach rechts machen die Figur größer, nach links wieder kleiner
    const eggs = this.app.save.eggs;
    const before = sizeStage(eggs.steps, CHARACTERS.length);
    eggs.steps = stepSize(eggs.steps, d, CHARACTERS.length);
    const after = sizeStage(eggs.steps, CHARACTERS.length);
    if (after !== before) {
      this.say(after > before ? `Größer! Stufe ${after}/5` : (after ? `Kleiner … Stufe ${after}/5` : 'Wieder normal groß'));
      this.app.sound.play(after > before ? 'spring' : 'hit');
    }
    this.app.persist();
    const c = CHARACTERS[this.idx];
    if (this.app.save.chars.includes(c.id)) { this.app.save.char = c.id as CharId; this.app.persist(); }
    this.app.sound.play('click');
  }

  update(dt: number): void {
    this.time += dt;
    this.hop += dt;
    this.slide *= Math.pow(0.001, dt);
    this.salto = Math.max(0, this.salto - dt * 2.2);
    if (this.msg) { this.msg.t -= dt; if (this.msg.t <= 0) this.msg = null; }
    for (const r of this.rain) { r.vy += 900 * dt; r.y += r.vy * dt; }
    this.rain = this.rain.filter(r => r.y < this.layout.H + 40);
    for (const k of this.app.input.consumeKeys()) {
      this.keyBuf.push(k); if (this.keyBuf.length > 12) this.keyBuf.shift();
      if (konamiHit(this.keyBuf)) { this.keyBuf = []; this.toggleDark(); }
      if (k === 'ArrowLeft' || k === 'a') this.choose(-1);
      if (k === 'ArrowRight' || k === 'd') this.choose(1);
      if (k === 'Enter' || k === ' ') this.start(false);
    }
    for (const s of this.app.input.consumeSwipes()) this.choose(s);
    for (const t of this.app.input.consumeTaps()) {
      const b = hitButton(this.buttons, t.x, t.y);
      if (b) { this.app.sound.play('click'); b.action(); this.app.input.releaseAll(); break; }
      this.eggTap(t.x, t.y);
    }
  }

  private say(text: string): void { this.msg = { text, t: 2.2 }; }

  private toggleDark(): void {
    const e = this.app.save.eggs;
    e.dark = !e.dark;
    this.app.persist();
    this.app.sound.play('perk');
    this.say(e.dark ? 'Dark Mode an' : 'Dark Mode aus');
  }

  /** Easter Eggs per Tippen: Figur (Salto, 10× schaltet frei), Titel (7× Dark Mode), Münzen (5× Münzregen). */
  private eggTap(x: number, y: number): void {
    const { cy, H } = this.layout;
    const sc = sizeScale(sizeStage(this.app.save.eggs.steps, CHARACTERS.length));
    if (Math.abs(x - FIELD_W / 2) < 60 * sc + 20 && y > cy - 100 - 90 * sc && y < cy + 20) {
      this.salto = 1;
      this.charTaps++;
      this.app.sound.play('jump', Math.min(1, this.charTaps / UNLOCK_TAPS));
      const c = CHARACTERS[this.idx];
      if (this.charTaps === UNLOCK_TAPS) {
        if (!this.app.save.settings.test) { /* Freischalt-Cheat nur im Testmodus */ }
        else if (!this.app.save.chars.includes(c.id)) {
          this.app.save.chars.push(c.id);
          this.app.save.eggs.temp.push(c.id);
          this.app.save.char = c.id;
          this.app.persist();
          this.app.sound.play('perk');
          this.say(`${c.name} freigeschaltet (für eine Runde)`);
        } else if (this.app.save.eggs.temp.includes(c.id) || c.id === 'pip' || this.app.save.chars.includes(c.id)) this.say('Hihi, das kitzelt!');
      }
      return;
    }
    if (Math.abs(x - FIELD_W / 2) < 200 && Math.abs(y - (H * 0.12 + 20)) < 40) {
      if (++this.titleTaps >= TITLE_TAPS) { this.titleTaps = 0; this.toggleDark(); }
      return;
    }
    if (x < 170 && y < 64) {
      if (++this.coinTaps >= COIN_TAPS) {
        this.coinTaps = 0;
        this.app.sound.play('coin');
        this.say('Münzregen! (nur zum Anschauen)');
        for (let i = 0; i < 40; i++) this.rain.push({ x: 20 + Math.random() * (FIELD_W - 40), y: -20 - Math.random() * 500, vy: Math.random() * 200, s: Math.random() * 6 });
      }
    }
  }

  private owned(): boolean { return this.app.save.chars.includes(CHARACTERS[this.idx].id); }

  private start(daily: boolean): void {
    if (!this.owned()) return;
    this.app.save.char = CHARACTERS[this.idx].id;
    this.app.persist();
    this.app.startRun({ daily, startSection: daily ? 0 : this.startSection });
  }

  render(ctx: CanvasRenderingContext2D): void {
    const H = this.app.view.fieldH;
    const save = this.app.save;
    this.buttons = [];
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.fillStyle = COLOR_INK;
    ctx.fillRect(0, 0, ctx.canvas.width, ctx.canvas.height);
    this.app.view.apply(ctx);
    ctx.save();
    ctx.beginPath(); ctx.rect(0, 0, FIELD_W, H); ctx.clip();
    const sec = SECTIONS[Math.min(SECTIONS.length - 1, Math.max(0, save.maxSection - 1))];
    drawBackground(ctx, H, this.time * 40, sec.bg, sec.shape);

    // Kopf: Münzen und Rekord
    drawCoin(ctx, 30, 36, this.time, 12);
    text(ctx, `${save.coins}`, 50, 37, 24, COLOR_INK, 'left');
    text(ctx, `Rekord ${save.best} m`, FIELD_W - 20, 37, 20, COLOR_INK, 'right', 600);

    text(ctx, 'Aufstieg', FIELD_W / 2, H * 0.12 + 20, 64, COLOR_INK);
    text(ctx, 'Klettern · Bosse · Perks', FIELD_W / 2, H * 0.12 + 70, 19, COLOR_INK, 'center', 500);

    // Charakter in der Mitte, hüpft auf einer kleinen Plattform
    const c = CHARACTERS[this.idx];
    const st = charState(save, c);
    const cy = H * 0.42;
    const jumpT = (this.hop % 1.0) / 1.0;
    const hy = 4 * jumpT * (1 - jumpT) * 90 + Math.sin(this.salto * Math.PI) * 60;
    const stage = sizeStage(save.eggs.steps, CHARACTERS.length);
    const sc = sizeScale(stage);
    this.layout = { cy, H, hy };
    const vy = (1 - 2 * jumpT) * 600;
    ctx.fillStyle = COLOR_INK;
    roundRect(ctx, FIELD_W / 2 - 70, cy, 140, 16, 8); ctx.fill();
    ctx.save();
    if (st !== 'owned') ctx.globalAlpha = 0.45;
    const chX = FIELD_W / 2 + this.slide * -140;
    if (this.salto > 0) {
      // Salto um die Körpermitte
      const mid = cy - hy - 22 * 1.9 * sc;
      ctx.translate(chX, mid); ctx.rotate((1 - this.salto) * Math.PI * 2); ctx.translate(-chX, -mid);
    }
    drawCharacter(ctx, c.id, chX, cy - hy, { vx: 0, vy, squash: jumpT < 0.08 ? 1 - jumpT * 12 : 0, color: playerColor(c, save.color, save.eggs.dark), dark: save.eggs.dark, scale: 1.9 * sc });
    ctx.restore();
    if (c.weapon === 'drones') for (let i = 0; i < 2; i++) {
      const a = this.time * 2.6 + i * Math.PI;
      ctx.fillStyle = companionColor(c, save.eggs.dark); ctx.strokeStyle = COLOR_INK; ctx.lineWidth = 2.5;
      ctx.beginPath(); ctx.arc(FIELD_W / 2 + Math.cos(a) * 80, cy - hy - 50 + Math.sin(a) * 30, 10, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
    }
    // Pfeile
    const arrow = (dir: number) => {
      const b: Button = { x: dir < 0 ? 16 : FIELD_W - 86, y: cy - 110, w: 70, h: 100, label: dir < 0 ? '‹' : '›', kind: 'ghost', action: () => this.choose(dir) };
      ctx.fillStyle = 'rgba(43,45,66,0.12)';
      roundRect(ctx, b.x, b.y, b.w, b.h, 20); ctx.fill();
      text(ctx, b.label, b.x + b.w / 2, b.y + b.h / 2 - 4, 60, COLOR_INK);
      this.buttons.push(b);
    };
    arrow(-1); arrow(1);

    // Steckbrief
    let y = cy + 50;
    text(ctx, c.name, FIELD_W / 2, y, 34, COLOR_INK);
    y += 34;
    text(ctx, `${c.role} · ${c.weaponName}`, FIELD_W / 2, y, 18, COLOR_INK, 'center', 600);
    y += 30;
    for (let i = 0; i < c.hearts; i++) drawHeart(ctx, FIELD_W / 2 - (c.hearts - 1) * 14 + i * 28, y - 10, 20, true);
    y += 30;
    if (c.passive !== 'keine') {
      wrapLines(ctx, c.passive, FIELD_W - 120, 16).forEach((l, i) => text(ctx, l, FIELD_W / 2, y + i * 21, 16, COLOR_INK, 'center', 500));
    }
    // Punkte für die Auswahl
    CHARACTERS.forEach((q, i) => {
      ctx.fillStyle = i === this.idx ? COLOR_INK : 'rgba(43,45,66,0.25)';
      ctx.beginPath(); ctx.arc(FIELD_W / 2 + (i - 2) * 22, cy + 28, i === this.idx ? 6 : 4.5, 0, Math.PI * 2); ctx.fill();
      void q;
    });
    if (stage > 0) text(ctx, `Größe ${stage}/5`, FIELD_W / 2 + 90, cy + 29, 13, COLOR_INK, 'left', 600);

    // Knöpfe
    const bw = 360, bx = (FIELD_W - bw) / 2;
    let by = Math.max(y + 60, H * 0.66);
    if (st === 'owned') {
      const start: Button = { x: bx, y: by, w: bw, h: 84, label: 'Start', sub: this.startSection ? `ab Abschnitt ${this.startSection + 1}` : undefined, action: () => this.start(false) };
      drawButton(ctx, start, '#FFB38A');
      this.buttons.push(start);
    } else {
      const lock: Button = { x: bx, y: by, w: bw, h: 84, label: 'Gesperrt', sub: c.unlock.text, kind: 'secondary', action: () => this.app.toWorkshop(() => this.app.toTitle(), 'chars') };
      drawButton(ctx, lock, '#2B2D42');
      this.buttons.push(lock);
    }
    by += 96;
    const lift = save.upgrades.aufzug ?? 0;
    const half = (bw - 12) / 2;
    const daily: Button = { x: bx, y: by, w: half, h: 64, label: 'Tageslauf', sub: save.daily.date === todayString() ? `heute ${save.daily.best} m` : 'neuer Tag', kind: 'secondary', disabled: st !== 'owned', action: () => this.start(true) };
    const shop: Button = { x: bx + half + 12, y: by, w: half, h: 64, label: 'Werkstatt', kind: 'secondary', action: () => this.app.toWorkshop(() => this.app.toTitle()) };
    drawButton(ctx, daily, COLOR_INK); drawButton(ctx, shop, COLOR_INK);
    this.buttons.push(daily, shop);
    by += 76;
    if (lift > 0) {
      const lb: Button = { x: bx, y: by, w: half, h: 54, label: `Aufzug: ${this.startSection + 1}`, kind: 'secondary', action: () => { this.startSection = (this.startSection + 1) % (lift + 1); } };
      drawButton(ctx, lb, COLOR_INK);
      this.buttons.push(lb);
    }
    const set: Button = { x: lift > 0 ? bx + half + 12 : bx, y: by, w: lift > 0 ? half : bw, h: 54, label: 'Einstellungen', kind: 'secondary', action: () => this.app.toSettings(() => this.app.toTitle()) };
    drawButton(ctx, set, COLOR_INK);
    this.buttons.push(set);

    // iOS: Hinweis „Zum Home-Bildschirm“ (einmal)
    if (isIOS() && !standalone() && !save.hints.ios) {
      const hb: Button = { x: 20, y: H - 92, w: FIELD_W - 40, h: 76, label: '', action: () => { save.hints.ios = true; this.app.persist(); } };
      ctx.fillStyle = COLOR_INK;
      roundRect(ctx, hb.x, hb.y, hb.w, hb.h, 16); ctx.fill();
      text(ctx, 'Tipp: Teilen → „Zum Home-Bildschirm“', FIELD_W / 2, hb.y + 26, 18, '#FFFFFF', 'center', 600);
      text(ctx, 'für Vollbild. Tippen zum Schließen.', FIELD_W / 2, hb.y + 52, 16, '#FFFFFF', 'center', 500);
      this.buttons.push(hb);
    }
    // Easter Eggs: Münzregen (nur Optik) und Meldung
    for (const r of this.rain) drawCoin(ctx, r.x, r.y, this.time + r.s, 11);
    if (this.msg) {
      ctx.globalAlpha = Math.min(1, this.msg.t * 2);
      ctx.fillStyle = COLOR_INK;
      const my = Math.max(y + 10, H * 0.66) - 52;
      roundRect(ctx, FIELD_W / 2 - 180, my, 360, 40, 20); ctx.fill();
      text(ctx, this.msg.text, FIELD_W / 2, my + 21, 18, '#FFFFFF', 'center', 700);
      ctx.globalAlpha = 1;
    }
    void HUD_H;
    ctx.restore();
  }
}
