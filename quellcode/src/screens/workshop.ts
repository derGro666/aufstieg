import { FIELD_W, COLOR_INK } from '../config/constants';
import { UPGRADES } from '../data/upgrades';
import { CHARACTERS } from '../data/characters';
import { CHALLENGES, DEFAULT_COLOR } from '../data/challenges';
import { buyState, buyUpgrade, charState, buyChar, level, upgradeCost } from '../systems/progression';
import { drawBackground, drawCharacter, drawCoin, playerColor } from '../render/shapes';
import { text, drawButton, hitButton, roundRect, type Button } from '../engine/ui';
import type { App, Screen } from './app';

type Tab = 'upgrades' | 'chars';

/** Werkstatt: Reiter Upgrades und Charaktere (mit Farben), Kosten gut sichtbar. */
export class Workshop implements Screen {
  private buttons: Button[] = [];
  private time = 0;
  private scroll = 0;
  private flash = '';
  private flashT = 0;
  /** Kauf-Bestätigung (Ja/Nein), solange offen gehen Tipps nur an sie. */
  private confirm: { title: string; cost: number; yes: () => void } | null = null;
  private confirmButtons: Button[] = [];

  constructor(private readonly app: App, private readonly back: () => void, private tab: Tab = 'upgrades') {}

  update(dt: number): void {
    this.time += dt;
    this.flashT = Math.max(0, this.flashT - dt);
    this.app.input.consumeSwipes();
    if (this.confirm) {
      for (const k of this.app.input.consumeKeys()) {
        if (k === 'Escape' || k === 'n') this.closeConfirm(false);
        else if (k === 'Enter' || k === 'j') this.closeConfirm(true);
      }
      for (const t of this.app.input.consumeTaps()) {
        const b = hitButton(this.confirmButtons, t.x, t.y);
        if (b) { b.action(); break; }
      }
      return;
    }
    for (const k of this.app.input.consumeKeys()) if (k === 'Escape') this.back();
    for (const t of this.app.input.consumeTaps()) {
      const b = hitButton(this.buttons, t.x, t.y);
      if (b) { b.action(); break; }
    }
  }

  private say(s: string): void { this.flash = s; this.flashT = 1.6; }

  private ask(title: string, cost: number, yes: () => void): void {
    this.confirm = { title, cost, yes };
    this.app.sound.play('click');
  }

  private closeConfirm(ok: boolean): void {
    const c = this.confirm;
    this.confirm = null;
    if (ok && c) c.yes(); else this.app.sound.play('click');
  }

  private drawConfirm(ctx: CanvasRenderingContext2D, H: number): void {
    const c = this.confirm!;
    this.confirmButtons = [];
    ctx.fillStyle = 'rgba(43,45,66,0.6)';
    ctx.fillRect(0, 0, FIELD_W, H);
    const w = FIELD_W - 80, h = 230, x = 40, y = H / 2 - h / 2;
    ctx.fillStyle = '#FFFFFF';
    roundRect(ctx, x, y, w, h, 20); ctx.fill();
    ctx.strokeStyle = COLOR_INK; ctx.lineWidth = 3; ctx.stroke();
    text(ctx, c.title, FIELD_W / 2, y + 44, 24, COLOR_INK);
    drawCoin(ctx, FIELD_W / 2 - 46, y + 92, this.time, 13);
    text(ctx, `${c.cost} Münzen`, FIELD_W / 2 - 26, y + 93, 22, COLOR_INK, 'left', 700);
    const bw = (w - 60) / 2;
    const no: Button = { x: x + 20, y: y + h - 90, w: bw, h: 68, label: 'Nein', kind: 'secondary', action: () => this.closeConfirm(false) };
    const yes: Button = { x: x + 40 + bw, y: y + h - 90, w: bw, h: 68, label: 'Ja, kaufen', kind: 'primary', action: () => this.closeConfirm(true) };
    drawButton(ctx, no, COLOR_INK); drawButton(ctx, yes, COLOR_INK);
    this.confirmButtons.push(no, yes);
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
    drawBackground(ctx, H, 0, '#FFF4E0', '#F6E4C4');

    const backB: Button = { x: 16, y: 14, w: 110, h: 48, label: '‹ Zurück', kind: 'secondary', action: () => this.back() };
    drawButton(ctx, backB, COLOR_INK);
    this.buttons.push(backB);
    text(ctx, 'Werkstatt', FIELD_W / 2 + 20, 38, 30, COLOR_INK);
    drawCoin(ctx, FIELD_W - 110, 38, this.time, 12);
    text(ctx, `${save.coins}`, FIELD_W - 92, 39, 24, COLOR_INK, 'left');

    const tabs: [Tab, string][] = [['upgrades', 'Upgrades'], ['chars', 'Charaktere']];
    tabs.forEach(([id, label], i) => {
      const b: Button = { x: 20 + i * 255, y: 78, w: 245, h: 52, label, kind: this.tab === id ? 'primary' : 'secondary', action: () => { this.tab = id; this.app.sound.play('click'); } };
      drawButton(ctx, b, COLOR_INK);
      this.buttons.push(b);
    });

    if (this.tab === 'upgrades') this.drawUpgrades(ctx, H);
    else this.drawChars(ctx, H);

    if (this.flashT > 0) {
      ctx.globalAlpha = Math.min(1, this.flashT * 3);
      ctx.fillStyle = COLOR_INK;
      roundRect(ctx, 40, H - 80, FIELD_W - 80, 56, 16); ctx.fill();
      text(ctx, this.flash, FIELD_W / 2, H - 52, 19, '#FFFFFF', 'center', 600);
      ctx.globalAlpha = 1;
    }
    if (this.confirm) this.drawConfirm(ctx, H);
    void this.scroll;
    ctx.restore();
  }

  private drawUpgrades(ctx: CanvasRenderingContext2D, H: number): void {
    const save = this.app.save;
    const top = 146;
    const rowH = Math.min(88, (H - top - 20) / UPGRADES.length);
    UPGRADES.forEach((u, i) => {
      const y = top + i * rowH;
      const lvl = level(save, u.id);
      const st = buyState(save, u.id);
      ctx.fillStyle = '#FFFFFF';
      roundRect(ctx, 16, y, FIELD_W - 32, rowH - 8, 14); ctx.fill();
      text(ctx, u.name, 32, y + rowH * 0.3, 21, COLOR_INK, 'left');
      text(ctx, u.text, 32, y + rowH * 0.62, 15, '#4A4E69', 'left', 500);
      // Stufenpunkte
      const dots = Math.min(u.max, 10);
      for (let k = 0; k < dots; k++) {
        ctx.fillStyle = k < lvl ? COLOR_INK : 'rgba(43,45,66,0.18)';
        ctx.beginPath(); ctx.arc(250 + k * 11, y + rowH * 0.3, 4, 0, Math.PI * 2); ctx.fill();
      }
      const label = st === 'max' ? 'Voll' : st === 'locked' ? `Boss ${lvl + 1}` : `${upgradeCost(u, lvl)}`;
      const b: Button = {
        x: FIELD_W - 150, y: y + 8, w: 120, h: rowH - 24, label, kind: st === 'ok' ? 'primary' : 'secondary', disabled: st === 'max',
        action: () => {
          if (st === 'locked') { this.say(`Erst nach Sieg über Boss ${lvl + 1}`); return; }
          if (st === 'coins') { this.say(`Es fehlen ${upgradeCost(u, lvl) - save.coins} Münzen`); return; }
          this.ask(`${u.name} Stufe ${lvl + 1} kaufen?`, upgradeCost(u, lvl), () => {
            if (buyUpgrade(save, u.id)) { this.app.sound.play('perk'); this.app.persist(); this.say(`${u.name} Stufe ${lvl + 1} gekauft`); }
          });
        },
      };
      drawButton(ctx, b, COLOR_INK);
      if (st !== 'max' && st !== 'locked') drawCoin(ctx, b.x + 18, b.y + b.h / 2, this.time, 8);
      this.buttons.push(b);
    });
  }

  private drawChars(ctx: CanvasRenderingContext2D, H: number): void {
    const save = this.app.save;
    const top = 146;
    const rowH = Math.min(100, (H - top - 230) / CHARACTERS.length);
    CHARACTERS.forEach((c, i) => {
      const y = top + i * rowH;
      const st = charState(save, c);
      ctx.fillStyle = save.char === c.id ? '#FFE8D6' : '#FFFFFF';
      roundRect(ctx, 16, y, FIELD_W - 32, rowH - 8, 14); ctx.fill();
      ctx.save();
      if (st !== 'owned') ctx.globalAlpha = 0.4;
      drawCharacter(ctx, c.id, 56, y + rowH - 22, { vx: 0, vy: 0, squash: 0, color: playerColor(c, save.color, save.eggs.dark), dark: save.eggs.dark, scale: Math.min(1.2, rowH / 80) });
      ctx.restore();
      text(ctx, c.name, 100, y + rowH * 0.3, 21, COLOR_INK, 'left');
      text(ctx, `${c.role} · ${c.hearts} Herzen`, 100, y + rowH * 0.58, 15, '#4A4E69', 'left', 500);
      if (st !== 'owned') text(ctx, c.unlock.text, 100, y + rowH * 0.8, 13, '#8D99AE', 'left', 600);
      const label = st === 'owned' ? (save.char === c.id ? 'Gewählt' : 'Wählen') : st === 'locked' ? 'Gesperrt' : `${c.unlock.coins}`;
      const b: Button = {
        x: FIELD_W - 150, y: y + 10, w: 120, h: rowH - 28, label, kind: st === 'ok' || (st === 'owned' && save.char !== c.id) ? 'primary' : 'secondary',
        action: () => {
          if (st === 'owned') { save.char = c.id; this.app.persist(); this.app.sound.play('click'); return; }
          if (st === 'locked') { this.say(c.unlock.text); return; }
          if (st === 'coins') { this.say(`Es fehlen ${c.unlock.coins - save.coins} Münzen`); return; }
          this.ask(`${c.name} freischalten?`, c.unlock.coins, () => {
            if (buyChar(save, c)) { save.char = c.id; this.app.sound.play('perk'); this.app.persist(); this.say(`${c.name} freigeschaltet!`); }
          });
        },
      };
      drawButton(ctx, b, COLOR_INK);
      this.buttons.push(b);
    });
    // Farben und Herausforderungen
    let y = top + CHARACTERS.length * rowH + 14;
    text(ctx, 'Farben (durch Herausforderungen)', FIELD_W / 2, y, 18, COLOR_INK);
    y += 36;
    const all = [{ color: DEFAULT_COLOR, text: 'Charakterfarbe', id: '' }, ...CHALLENGES.map(c => ({ color: c.color, text: c.text, id: c.id }))];
    all.forEach((c, i) => {
      const x = 46 + i * 64;
      const got = save.colors.includes(c.color);
      ctx.fillStyle = c.color;
      ctx.strokeStyle = COLOR_INK;
      ctx.lineWidth = save.color === c.color ? 5 : 2;
      ctx.globalAlpha = got ? 1 : 0.35;
      ctx.beginPath(); ctx.arc(x, y + 22, 22, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
      ctx.globalAlpha = 1;
      if (!got) text(ctx, '?', x, y + 23, 20, COLOR_INK);
      this.buttons.push({
        x: x - 28, y, w: 56, h: 56, label: '',
        action: () => {
          if (got) { save.color = c.color; this.app.persist(); this.app.sound.play('click'); }
          else this.say(c.text);
        },
      });
    });
    y += 72;
    const done = CHALLENGES.filter(c => save.challenges.includes(c.id)).length;
    text(ctx, `${done} von ${CHALLENGES.length} Herausforderungen geschafft · antippen zeigt die Aufgabe`, FIELD_W / 2, y, 13, '#4A4E69', 'center', 500);
  }
}
