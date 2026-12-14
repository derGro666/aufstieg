import {
  FIELD_W, PLAYER_W, PLAYER_H, COLOR_INK, COLOR_DANGER, COLOR_DANGER2, COLOR_COIN, BLINK_PERIOD, BLINK_ON,
} from '../config/constants';
import { roundRect } from '../engine/ui';
import type { Platform } from '../systems/physics';
import type { Enemy } from '../systems/combat';
import type { Hazard } from '../systems/hazards';
import type { CharId, CharacterDef } from '../data/characters';
import { pin, neonOf, luminance, isDarkMode } from './dark';
import { DEFAULT_COLOR } from '../data/challenges';
import type { BossShape } from '../data/bosses';
import type { BossBody, Mark } from '../systems/bossAttacks';
import type { ArenaPlat } from '../systems/arenaPlatforms';

type Ctx = CanvasRenderingContext2D;

/** Sichtbare Welt (in "sy"-Koordinaten) und Zoom, wird pro Bild von run.ts gesetzt. */
export const WV = { left: 0, right: FIELD_W, top: 0, bottom: 900, zoom: 1, floor: 900 };

export function setWorldView(v: { left: number; right: number; top: number; bottom: number }, zoom: number): void {
  WV.left = v.left; WV.right = v.right; WV.top = v.top; WV.bottom = v.bottom; WV.zoom = zoom;
}

/** Hintergrund: Pastellton mit großen ruhigen Formen (Parallax). */
export function drawBackground(ctx: Ctx, H: number, camY: number, bg: string, shape: string): void {
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, FIELD_W, H);
  ctx.fillStyle = shape;
  const par = camY * 0.3;
  const spacing = 700;
  const first = Math.floor((par - 300) / spacing);
  for (let i = first; i < first + Math.ceil(H / spacing) + 3; i++) {
    const s = Math.sin(i * 91.7) * 10000;
    const fx = (s - Math.floor(s)) * FIELD_W;
    const r = 110 + (((i * 37) % 5) + 5) % 5 * 22;
    ctx.beginPath();
    ctx.arc(fx, H - (i * spacing - par), r, 0, Math.PI * 2);
    ctx.fill();
  }
  // zweite, langsamere Ebene
  const par2 = camY * 0.12;
  const sp2 = 1100;
  const f2 = Math.floor((par2 - 400) / sp2);
  ctx.globalAlpha = 0.6;
  for (let i = f2; i < f2 + Math.ceil(H / sp2) + 3; i++) {
    const s = Math.sin(i * 47.3 + 3) * 10000;
    const fx = (s - Math.floor(s)) * FIELD_W;
    const y = H - (i * sp2 - par2);
    roundRect(ctx, fx - 140, y - 40, 280, 80, 40);
    ctx.fill();
  }
  ctx.globalAlpha = 1;
}

export function blinkVisible(p: Platform, time: number): boolean {
  return ((time + p.phase) % BLINK_PERIOD) < BLINK_PERIOD * BLINK_ON;
}

/** Plattformen: immer dunkle Tinte, die Art erkennt man an der Markierung. */
export function drawPlatform(ctx: Ctx, p: Platform, sy: number, time: number, accent: string): void {
  const x = p.x, y = sy, w = p.w, h = p.h;
  switch (p.kind) {
    case 'normal':
    case 'boss': {
      ctx.fillStyle = COLOR_INK;
      roundRect(ctx, x, y, w, h, w >= FIELD_W ? 0 : 7);
      ctx.fill();
      if (p.kind === 'boss') {
        ctx.fillStyle = accent;
        ctx.fillRect(0, y + 5, FIELD_W, 4);
      }
      break;
    }
    case 'moving': {
      ctx.fillStyle = COLOR_INK;
      roundRect(ctx, x, y, w, h, 7);
      ctx.fill();
      ctx.strokeStyle = '#FFFFFF';
      ctx.lineWidth = 2.5;
      ctx.lineCap = 'round';
      const cy = y + h / 2;
      ctx.beginPath();
      ctx.moveTo(x + 14, cy - 4); ctx.lineTo(x + 9, cy); ctx.lineTo(x + 14, cy + 4);
      ctx.moveTo(x + w - 14, cy - 4); ctx.lineTo(x + w - 9, cy); ctx.lineTo(x + w - 14, cy + 4);
      ctx.stroke();
      break;
    }
    case 'fragile': {
      ctx.fillStyle = COLOR_INK;
      const off = p.broken > 0 ? p.broken * p.broken * 900 : 0;
      ctx.globalAlpha = p.broken > 0 ? Math.max(0, 1 - p.broken * 2) : 1;
      const seg = w / 4;
      for (let i = 0; i < 4; i++) {
        const dy = p.broken > 0 ? off * (0.7 + 0.15 * i) : 0;
        roundRect(ctx, x + i * seg + 2, y + dy, seg - 6, h, 5);
        ctx.fill();
      }
      ctx.globalAlpha = 1;
      break;
    }
    case 'half': {
      ctx.fillStyle = COLOR_INK;
      roundRect(ctx, x, y, w, h, 9);
      ctx.fill();
      ctx.fillStyle = '#FFFFFF';
      ctx.fillRect(x + 10, y + h / 2 - 1.5, w - 20, 3);
      break;
    }
    case 'blink': {
      const ph = (time + p.phase) % BLINK_PERIOD;
      const on = ph < BLINK_PERIOD * BLINK_ON;
      if (on) {
        const left = BLINK_PERIOD * BLINK_ON - ph;
        ctx.globalAlpha = left < 0.45 ? (Math.floor(left * 14) % 2 ? 0.35 : 1) : 1;
        ctx.fillStyle = COLOR_INK;
        roundRect(ctx, x, y, w, h, 7);
        ctx.fill();
        ctx.fillStyle = accent;
        for (let i = 0; i < 3; i++) { ctx.beginPath(); ctx.arc(x + w * (0.3 + i * 0.2), y + h / 2, 2.5, 0, Math.PI * 2); ctx.fill(); }
        ctx.globalAlpha = 1;
      } else {
        ctx.strokeStyle = COLOR_INK;
        ctx.globalAlpha = 0.25;
        ctx.setLineDash([4, 6]);
        ctx.lineWidth = 2;
        roundRect(ctx, x, y, w, h, 7);
        ctx.stroke();
        ctx.setLineDash([]);
        ctx.globalAlpha = 1;
      }
      break;
    }
  }
  if (p.spring !== null) drawSpring(ctx, x + p.spring, y, 0);
}

export function drawSpring(ctx: Ctx, cx: number, topY: number, squash: number): void {
  const h = 22 * (1 - squash * 0.5);
  ctx.strokeStyle = COLOR_INK;
  ctx.lineWidth = 3;
  ctx.lineJoin = 'round';
  ctx.beginPath();
  ctx.moveTo(cx - 8, topY);
  for (let i = 1; i <= 4; i++) ctx.lineTo(cx + (i % 2 ? 8 : -8), topY - (h * i) / 4);
  ctx.stroke();
  ctx.fillStyle = COLOR_INK;
  roundRect(ctx, cx - 14, topY - h - 6, 28, 7, 3);
  ctx.fill();
}

export function drawChest(ctx: Ctx, cx: number, footY: number, t: number): void {
  const bob = Math.sin(t * 3) * 2;
  const y = footY - 32 + bob;
  ctx.fillStyle = COLOR_INK;
  roundRect(ctx, cx - 22, y, 44, 32, 6);
  ctx.fill();
  ctx.fillStyle = COLOR_COIN;
  ctx.fillRect(cx - 22, y + 10, 44, 4);
  roundRect(ctx, cx - 5, y + 7, 10, 12, 3);
  ctx.fill();
  // Glanz
  ctx.globalAlpha = 0.5 + 0.5 * Math.sin(t * 5);
  ctx.fillStyle = COLOR_COIN;
  ctx.beginPath();
  ctx.arc(cx + 20, y - 6, 3, 0, Math.PI * 2);
  ctx.arc(cx - 18, y - 10, 2, 0, Math.PI * 2);
  ctx.fill();
  ctx.globalAlpha = 1;
}

export function drawCoin(ctx: Ctx, x: number, y: number, t: number, r = 11): void {
  const sx = Math.abs(Math.cos(t * 3 + x * 0.05));
  ctx.fillStyle = COLOR_COIN;
  ctx.strokeStyle = '#D99A00';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.ellipse(x, y, Math.max(2, r * sx), r, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();
}

export function drawHeart(ctx: Ctx, x: number, y: number, s: number, full: boolean): void {
  ctx.beginPath();
  ctx.moveTo(x, y + s * 0.35);
  ctx.bezierCurveTo(x, y - s * 0.1, x - s * 0.55, y - s * 0.1, x - s * 0.55, y + s * 0.2);
  ctx.bezierCurveTo(x - s * 0.55, y + s * 0.5, x, y + s * 0.7, x, y + s * 0.85);
  ctx.bezierCurveTo(x, y + s * 0.7, x + s * 0.55, y + s * 0.5, x + s * 0.55, y + s * 0.2);
  ctx.bezierCurveTo(x + s * 0.55, y - s * 0.1, x, y - s * 0.1, x, y + s * 0.35);
  ctx.closePath();
  if (full) { ctx.fillStyle = '#FF4D6D'; ctx.fill(); }
  ctx.lineWidth = 2.5;
  ctx.strokeStyle = isDarkMode() ? pin('#FF2B4A', true) : COLOR_INK; // Dark Mode: rote Umrandung
  ctx.stroke();
}

export interface CharLook { vx: number; vy: number; squash: number; color: string; blink?: boolean; focus?: number; scale?: number; dark?: boolean; }

const DARK_EDGE = '#0E0A16';

/** Körperfarbe: gewählte Herausforderungsfarbe, sonst Charakterfarbe; im Dark Mode als Neon. */
export function playerColor(c: CharacterDef, saved: string, dark: boolean): string {
  const custom = !!saved && saved.toUpperCase() !== DEFAULT_COLOR.toUpperCase();
  if (!dark) return custom ? saved : c.color;
  return custom ? neonOf(saved) : pin(c.neon, true);
}

/** Farbe der Begleiter (Drohnen). */
export function companionColor(c: CharacterDef, dark: boolean): string {
  return dark ? pin(c.companionNeon ?? '#FFFFFF', true) : (c.companion ?? '#FFFFFF');
}

/** Spielfigur: Farbe (Standard weiß) mit dunkler Kontur und Augen, Form je Charakter. */
export function drawCharacter(ctx: Ctx, id: CharId, x: number, footY: number, o: CharLook): void {
  const s = o.scale ?? 1;
  const stretch = Math.max(-1, Math.min(1, o.vy / 950)) * 0.08 - o.squash * 0.18;
  let bw = PLAYER_W, bh = PLAYER_H, rad = 13;
  if (id === 'brocken') { bw = 50; bh = 44; rad = 10; }
  if (id === 'funke') { bw = 34; bh = 48; rad = 14; }
  if (id === 'schwarm') { bw = 44; bh = 44; rad = 22; }
  const h = bh * (1 + stretch) * s;
  const w = bw * (1 - stretch * 0.7) * s;
  if (o.focus && o.focus > 0) {
    ctx.strokeStyle = '#FFFFFF';
    ctx.globalAlpha = 0.5 + 0.3 * Math.sin(performance.now() / 90);
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.ellipse(x, footY - h / 2, w * 0.95, h * 0.85, 0, 0, Math.PI * 2);
    ctx.stroke();
    ctx.globalAlpha = 1;
  }
  // Dark Mode: leuchtender Neon-Körper mit dunkler Kontur; sonst dunkle Kontur, Augen hell auf dunklen Körpern
  const edge = o.dark ? pin(DARK_EDGE) : COLOR_INK;
  const eyes = o.dark ? edge : (luminance(o.color) < 0.2 ? '#FFFFFF' : COLOR_INK);
  ctx.lineWidth = 3.5 * s;
  ctx.strokeStyle = edge;
  ctx.fillStyle = o.color;
  // Zubehör hinter dem Körper
  if (id === 'feder') {
    ctx.fillStyle = COLOR_INK;
    ctx.beginPath();
    ctx.ellipse(x + 6 * s, footY - h - 8 * s, 5 * s, 12 * s, 0.5, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = o.color;
  }
  if (id === 'funke') {
    ctx.beginPath();
    ctx.moveTo(x, footY - h);
    ctx.lineTo(x + 4 * s, footY - h - 14 * s);
    ctx.stroke();
    ctx.fillStyle = COLOR_COIN;
    ctx.beginPath();
    ctx.arc(x + 4 * s, footY - h - 16 * s, 5 * s, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = o.color;
  }
  roundRect(ctx, x - w / 2, footY - h, w, h, rad * s);
  ctx.fill();
  ctx.stroke();
  // Wangen
  ctx.fillStyle = '#FFB38A';
  ctx.globalAlpha = 0.55;
  ctx.beginPath();
  ctx.arc(x - w * 0.28, footY - h * 0.42, 4 * s, 0, Math.PI * 2);
  ctx.arc(x + w * 0.28, footY - h * 0.42, 4 * s, 0, Math.PI * 2);
  ctx.fill();
  ctx.globalAlpha = 1;
  // Augen
  const look = Math.max(-1, Math.min(1, o.vx / 420)) * 4 * s;
  const lookY = o.vy > 0 ? -2 : 1.5;
  ctx.fillStyle = eyes;
  if (o.blink) {
    ctx.fillRect(x - 10 * s + look, footY - h * 0.62, 7 * s, 2.5 * s);
    ctx.fillRect(x + 3 * s + look, footY - h * 0.62, 7 * s, 2.5 * s);
  } else {
    ctx.beginPath();
    ctx.ellipse(x - 7 * s + look, footY - h * 0.62 + lookY, 3.4 * s, 4.6 * s, 0, 0, Math.PI * 2);
    ctx.ellipse(x + 7 * s + look, footY - h * 0.62 + lookY, 3.4 * s, 4.6 * s, 0, 0, Math.PI * 2);
    ctx.fill();
  }
  if (id === 'brocken') {
    ctx.strokeStyle = eyes;
    ctx.lineWidth = 3 * s;
    ctx.beginPath();
    ctx.moveTo(x - 13 * s + look, footY - h * 0.8);
    ctx.lineTo(x - 3 * s + look, footY - h * 0.76);
    ctx.moveTo(x + 13 * s + look, footY - h * 0.8);
    ctx.lineTo(x + 3 * s + look, footY - h * 0.76);
    ctx.stroke();
  }
}

/** Zackenrand für Gefahren (Form verrät die Funktion). */
function spiky(ctx: Ctx, x: number, y: number, r: number, spikes: number, depth: number, rot = 0): void {
  ctx.beginPath();
  for (let i = 0; i <= spikes * 2; i++) {
    const a = rot + (i / (spikes * 2)) * Math.PI * 2;
    const rr = i % 2 === 0 ? r + depth : r;
    const px = x + Math.cos(a) * rr, py = y + Math.sin(a) * rr;
    if (i === 0) ctx.moveTo(px, py); else ctx.lineTo(px, py);
  }
  ctx.closePath();
}

export function drawEnemy(ctx: Ctx, e: Enemy, sx: number, sy: number): void {
  const t = e.t;
  ctx.lineWidth = 3;
  ctx.strokeStyle = COLOR_INK;
  switch (e.type) {
    case 'schwebling': {
      // kleine Flügel
      ctx.fillStyle = '#FFFFFF';
      const flap = Math.sin(t * 12) * 5;
      ctx.beginPath();
      ctx.ellipse(sx - e.r - 4, sy - 6 + flap, 10, 6, -0.4, 0, Math.PI * 2);
      ctx.ellipse(sx + e.r + 4, sy - 6 + flap, 10, 6, 0.4, 0, Math.PI * 2);
      ctx.fill(); ctx.stroke();
      ctx.fillStyle = COLOR_DANGER;
      spiky(ctx, sx, sy, e.r - 2, 9, 5, t);
      ctx.fill(); ctx.stroke();
      break;
    }
    case 'pendler': {
      ctx.fillStyle = COLOR_DANGER2;
      spiky(ctx, sx, sy, e.r - 3, 7, 6, 0);
      ctx.save();
      ctx.translate(sx, sy); ctx.scale(1.35, 0.85); ctx.translate(-sx, -sy);
      ctx.fill(); ctx.stroke();
      ctx.restore();
      break;
    }
    case 'schuetze': {
      ctx.fillStyle = COLOR_INK;
      roundRect(ctx, sx - 7, sy + e.r - 6, 14, 18, 4);
      ctx.fill();
      const warn = e.shootT < 0.5;
      ctx.fillStyle = warn && Math.floor(t * 16) % 2 ? '#FFFFFF' : COLOR_DANGER;
      spiky(ctx, sx, sy, e.r - 3, 10, 4, 0);
      ctx.fill(); ctx.stroke();
      break;
    }
    case 'stachel': {
      ctx.fillStyle = COLOR_DANGER2;
      spiky(ctx, sx, sy, e.r - 6, 12, 9, t * 1.5);
      ctx.fill(); ctx.stroke();
      ctx.fillStyle = COLOR_INK;
      ctx.beginPath(); ctx.arc(sx, sy, e.r * 0.45, 0, Math.PI * 2); ctx.fill();
      return;
    }
  }
  if (e.flash > 0) {
    ctx.fillStyle = 'rgba(255,255,255,0.7)';
    ctx.beginPath(); ctx.arc(sx, sy, e.r, 0, Math.PI * 2); ctx.fill();
  }
  // Augen
  ctx.fillStyle = '#FFFFFF';
  ctx.beginPath();
  ctx.ellipse(sx - 7, sy + 2, 5, 6, 0, 0, Math.PI * 2);
  ctx.ellipse(sx + 7, sy + 2, 5, 6, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = COLOR_INK;
  const ly = e.type === 'schuetze' ? 3 : 0;
  const lx = e.type === 'pendler' ? e.dir * 2 : 0;
  ctx.beginPath();
  ctx.arc(sx - 7 + lx, sy + 3 + ly, 2.5, 0, Math.PI * 2);
  ctx.arc(sx + 7 + lx, sy + 3 + ly, 2.5, 0, Math.PI * 2);
  ctx.fill();
}

/** Boss-Körper. tired = Ermüdungsfenster (Augen zu, Schweiß). */
export function drawBossBody(ctx: Ctx, shape: BossShape, b: BossBody, sx: number, sy: number, o: { tired: boolean; flash: number; hit: number; t: number; lookX: number; lookY: number; pivotX: number; pivotY: number; phase: number }): void {
  if (b.chain && shape !== 'pendel') drawChain(ctx, o.pivotX, o.pivotY, sx, sy - b.r);
  ctx.lineWidth = 4;
  ctx.strokeStyle = COLOR_INK;
  const r = b.r;
  const charge = o.flash > 0 && Math.floor(o.t * 14) % 2 === 0;
  const eyeCol = charge ? '#FFFFFF' : COLOR_DANGER;
  switch (shape) {
    case 'block': {
      ctx.fillStyle = COLOR_INK;
      roundRect(ctx, sx - r, sy - r, r * 2, r * 2, 12);
      ctx.fill();
      ctx.fillStyle = COLOR_DANGER;
      for (let i = 0; i < 5; i++) { // Zacken unten
        ctx.beginPath();
        ctx.moveTo(sx - r + i * (r * 2 / 5), sy + r);
        ctx.lineTo(sx - r + (i + 0.5) * (r * 2 / 5), sy + r + 10);
        ctx.lineTo(sx - r + (i + 1) * (r * 2 / 5), sy + r);
        ctx.fill();
      }
      bossEyes(ctx, sx, sy - 6, 15, o, eyeCol);
      break;
    }
    case 'pendel': {
      ctx.strokeStyle = COLOR_INK;
      ctx.lineWidth = 3;
      ctx.setLineDash([6, 5]);
      ctx.beginPath(); ctx.moveTo(o.pivotX, o.pivotY); ctx.lineTo(sx, sy - r); ctx.stroke();
      ctx.setLineDash([]);
      ctx.fillStyle = COLOR_INK;
      ctx.beginPath(); ctx.arc(o.pivotX, o.pivotY, 8, 0, Math.PI * 2); ctx.fill();
      ctx.beginPath();
      ctx.moveTo(sx - r * 1.3, sy - r * 0.2);
      ctx.quadraticCurveTo(sx, sy + r * 1.6, sx + r * 1.3, sy - r * 0.2);
      ctx.quadraticCurveTo(sx, sy - r * 0.9, sx - r * 1.3, sy - r * 0.2);
      ctx.fill();
      ctx.fillStyle = COLOR_DANGER2;
      ctx.beginPath();
      ctx.moveTo(sx - r * 1.3, sy - r * 0.2);
      ctx.quadraticCurveTo(sx, sy + r * 1.6, sx + r * 1.3, sy - r * 0.2);
      ctx.quadraticCurveTo(sx, sy + r * 0.9, sx - r * 1.3, sy - r * 0.2);
      ctx.fill();
      bossEyes(ctx, sx, sy - 2, 12, o, eyeCol);
      break;
    }
    case 'auge': {
      ctx.fillStyle = '#FFFFFF';
      spiky(ctx, sx, sy, r, 14, 6, o.t * 0.4);
      ctx.fillStyle = COLOR_INK;
      ctx.fill();
      ctx.fillStyle = '#FFFFFF';
      ctx.beginPath(); ctx.arc(sx, sy, r * 0.78, 0, Math.PI * 2); ctx.fill();
      if (o.tired) {
        ctx.fillStyle = COLOR_INK;
        ctx.fillRect(sx - r * 0.6, sy - 3, r * 1.2, 6);
      } else {
        const a = Math.atan2(o.lookY - sy, o.lookX - sx);
        const px = sx + Math.cos(a) * r * 0.32, py = sy + Math.sin(a) * r * 0.32;
        ctx.fillStyle = eyeCol;
        ctx.beginPath(); ctx.arc(px, py, r * 0.38, 0, Math.PI * 2); ctx.fill();
        ctx.fillStyle = COLOR_INK;
        ctx.beginPath(); ctx.arc(px, py, r * 0.17, 0, Math.PI * 2); ctx.fill();
      }
      break;
    }
    case 'zwillinge': {
      ctx.fillStyle = COLOR_INK;
      spiky(ctx, sx, sy, r, 10, 5, o.t);
      ctx.fill();
      ctx.fillStyle = COLOR_DANGER2;
      ctx.beginPath(); ctx.arc(sx, sy, r * 0.55, 0, Math.PI * 2); ctx.fill();
      bossEyes(ctx, sx, sy, 9, o, eyeCol, 4);
      break;
    }
    case 'kristall': {
      ctx.fillStyle = '#BFEFFF';
      ctx.beginPath();
      ctx.moveTo(sx, sy - r * 1.3);
      ctx.lineTo(sx + r, sy - r * 0.2);
      ctx.lineTo(sx + r * 0.6, sy + r);
      ctx.lineTo(sx - r * 0.6, sy + r);
      ctx.lineTo(sx - r, sy - r * 0.2);
      ctx.closePath();
      ctx.fill(); ctx.stroke();
      ctx.strokeStyle = 'rgba(43,45,66,0.4)';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(sx, sy - r * 1.3); ctx.lineTo(sx, sy + r);
      ctx.moveTo(sx - r, sy - r * 0.2); ctx.lineTo(sx + r, sy - r * 0.2);
      ctx.stroke();
      ctx.fillStyle = o.phase >= 3 ? COLOR_DANGER : COLOR_DANGER2;
      ctx.beginPath(); ctx.arc(sx, sy, r * 0.3 + (charge ? 4 : 0), 0, Math.PI * 2); ctx.fill();
      ctx.strokeStyle = COLOR_INK;
      bossEyes(ctx, sx, sy - r * 0.55, 10, o, COLOR_INK, 3);
      break;
    }
  }
  if (o.hit > 0) {
    ctx.fillStyle = 'rgba(255,255,255,0.65)';
    ctx.beginPath(); ctx.arc(sx, sy, r * 1.1, 0, Math.PI * 2); ctx.fill();
  }
  if (o.tired) { // Schweißtropfen
    ctx.fillStyle = '#7FC8F8';
    const d = (o.t * 1.5) % 1;
    ctx.beginPath(); ctx.ellipse(sx + r * 0.9, sy - r * 0.6 + d * 20, 4, 6, 0, 0, Math.PI * 2); ctx.fill();
    ctx.beginPath(); ctx.ellipse(sx - r * 0.95, sy - r * 0.3 + ((d + 0.5) % 1) * 20, 3.5, 5, 0, 0, Math.PI * 2); ctx.fill();
  }
}

function drawChain(ctx: Ctx, px: number, py: number, x: number, y: number): void {
  ctx.strokeStyle = COLOR_INK;
  ctx.lineWidth = 3;
  ctx.setLineDash([6, 5]);
  ctx.beginPath(); ctx.moveTo(px, py); ctx.lineTo(x, y); ctx.stroke();
  ctx.setLineDash([]);
}

function bossEyes(ctx: Ctx, cx: number, cy: number, gap: number, o: { tired: boolean; lookX: number; lookY: number }, col: string, size = 6): void {
  if (o.tired) {
    ctx.strokeStyle = '#FFFFFF';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(cx - gap - size, cy); ctx.lineTo(cx - gap + size, cy);
    ctx.moveTo(cx + gap - size, cy); ctx.lineTo(cx + gap + size, cy);
    ctx.stroke();
    return;
  }
  const a = Math.atan2(o.lookY - cy, o.lookX - cx);
  const lx = Math.cos(a) * 2, ly = Math.sin(a) * 2;
  ctx.fillStyle = col;
  ctx.beginPath();
  ctx.arc(cx - gap + lx, cy + ly, size, 0, Math.PI * 2);
  ctx.arc(cx + gap + lx, cy + ly, size, 0, Math.PI * 2);
  ctx.fill();
}

/** Gefahren: immer Signalrot bis Orange, mit Zacken oder Warnmuster. */
export function drawHazard(ctx: Ctx, h: Hazard, sy: (y: number) => number, _H: number, t: number): void {
  const warn = h.t < h.warn;
  const pulse = 0.45 + 0.35 * Math.sin(t * 22);
  const lw = 3 / WV.zoom; // Warnlinien: mindestens 3 Bildschirm-Einheiten
  const aw = WV.right - WV.left;
  const H = WV.bottom;
  switch (h.kind) {
    case 'bullet': {
      if (warn) {
        // Ankündigung: gestrichelte Linie entlang der Flugbahn bzw. Ring am Startpunkt
        ctx.strokeStyle = COLOR_DANGER;
        ctx.globalAlpha = pulse;
        ctx.lineWidth = lw;
        if (h.vx === 0 && h.vy < 0) {
          ctx.setLineDash([10, 8]);
          ctx.beginPath(); ctx.moveTo(h.x, sy(h.y)); ctx.lineTo(h.x, Math.min(H, WV.floor)); ctx.stroke();
          ctx.setLineDash([]);
        } else {
          ctx.beginPath(); ctx.arc(h.x, sy(h.y), h.r + 6, 0, Math.PI * 2); ctx.stroke();
        }
        ctx.globalAlpha = 1;
        return;
      }
      ctx.fillStyle = h.big ? COLOR_DANGER : COLOR_DANGER2;
      ctx.strokeStyle = COLOR_INK;
      ctx.lineWidth = 2;
      const dr = Math.max(h.r, 16.7); // Mindest-Zeichenradius 12 E, Trefferradius bleibt kleiner
      const draw = (x: number) => { spiky(ctx, x, sy(h.y), dr * 0.72, 7, dr * 0.3, t * 6); ctx.fill(); ctx.stroke(); };
      draw(h.x);
      if (h.wrap && h.x < WV.left + h.r) draw(h.x + aw);
      if (h.wrap && h.x > WV.right - h.r) draw(h.x - aw);
      return;
    }
    case 'wave': {
      const y = sy(h.y0);
      ctx.fillStyle = COLOR_DANGER2;
      ctx.strokeStyle = COLOR_INK;
      ctx.lineWidth = 2;
      const drawWave = (x: number) => {
        ctx.beginPath();
        ctx.moveTo(x - h.w / 2, y);
        ctx.lineTo(x - h.w / 4, y - (h.y1 - h.y0));
        ctx.lineTo(x, y - (h.y1 - h.y0) * 0.6);
        ctx.lineTo(x + h.w / 4, y - (h.y1 - h.y0));
        ctx.lineTo(x + h.w / 2, y);
        ctx.closePath();
        ctx.fill(); ctx.stroke();
      };
      drawWave(h.x);
      if (h.wrap && h.x < WV.left + h.w) drawWave(h.x + aw);
      if (h.wrap && h.x > WV.right - h.w) drawWave(h.x - aw);
      return;
    }
    case 'laser': {
      if (warn) {
        ctx.strokeStyle = COLOR_DANGER;
        ctx.globalAlpha = pulse;
        ctx.lineWidth = Math.max(2, lw * 0.7);
        ctx.setLineDash([8, 8]);
        for (const o of [0, -aw, aw]) {
          ctx.beginPath(); ctx.moveTo(h.x + o, WV.top); ctx.lineTo(h.x + o, H); ctx.stroke();
        }
        ctx.setLineDash([]);
        // Zielmarke
        ctx.globalAlpha = 1;
        ctx.lineWidth = lw;
        const locked = h.t >= h.track;
        ctx.strokeStyle = locked ? COLOR_DANGER : COLOR_DANGER2;
        const my = H - 140 / WV.zoom;
        const k = 1 / WV.zoom;
        if (h.vx !== 0) {
          // Umlaufstrahl: Pfeile in Laufrichtung
          const dir = Math.sign(h.vx);
          ctx.fillStyle = COLOR_DANGER;
          for (let i = 0; i < 3; i++) {
            const ax = h.x + dir * (50 + i * 34) * k;
            ctx.beginPath(); ctx.moveTo(ax, my - 20 * k); ctx.lineTo(ax + dir * 22 * k, my); ctx.lineTo(ax, my + 20 * k); ctx.closePath(); ctx.fill();
          }
        } else {
          ctx.beginPath(); ctx.arc(h.x, my, 18 * k, 0, Math.PI * 2); ctx.moveTo(h.x - 26 * k, my); ctx.lineTo(h.x + 26 * k, my); ctx.moveTo(h.x, my - 26 * k); ctx.lineTo(h.x, my + 26 * k); ctx.stroke();
        }
        return;
      }
      const k = 1 - (h.t - h.warn) / h.active;
      for (const o of [0, -aw, aw]) {
        ctx.fillStyle = COLOR_DANGER;
        ctx.globalAlpha = 0.85;
        ctx.fillRect(h.x + o - h.w / 2, WV.top, h.w, H - WV.top);
        ctx.fillStyle = '#FFFFFF';
        ctx.globalAlpha = 0.8 * Math.max(k, 0.5);
        ctx.fillRect(h.x + o - h.w / 6, WV.top, h.w / 3, H - WV.top);
      }
      ctx.globalAlpha = 1;
      return;
    }
    case 'zone': {
      const y = sy(h.y0);
      const hh = h.y1 - h.y0;
      if (warn) {
        ctx.save();
        ctx.beginPath(); ctx.rect(h.x0, y - hh - 30, h.x1 - h.x0, hh + 30); ctx.clip();
        ctx.globalAlpha = pulse;
        ctx.fillStyle = COLOR_DANGER;
        for (let x = h.x0 - 60; x < h.x1 + 60; x += 28) {
          ctx.beginPath(); ctx.moveTo(x, y); ctx.lineTo(x + 14, y); ctx.lineTo(x + 44, y - hh - 30); ctx.lineTo(x + 30, y - hh - 30); ctx.fill();
        }
        ctx.restore();
        return;
      }
      ctx.fillStyle = h.big ? '#FF6B3D' : COLOR_DANGER;
      ctx.strokeStyle = COLOR_INK;
      ctx.lineWidth = 2;
      const n = Math.round((h.x1 - h.x0) / 22);
      const step = (h.x1 - h.x0) / n;
      ctx.beginPath();
      ctx.moveTo(h.x0, y);
      for (let i = 0; i < n; i++) { ctx.lineTo(h.x0 + (i + 0.5) * step, y - hh); ctx.lineTo(h.x0 + (i + 1) * step, y); }
      ctx.closePath();
      ctx.fill(); ctx.stroke();
      return;
    }
    case 'blade': {
      const y0 = sy(h.y0), y1 = sy(h.y1);
      if (warn) {
        ctx.globalAlpha = pulse;
        ctx.fillStyle = COLOR_DANGER;
        ctx.fillRect(WV.left, y1, aw, lw);
        ctx.fillRect(WV.left, y0 - lw, aw, lw);
        ctx.globalAlpha = pulse * 0.35;
        ctx.fillRect(WV.left, y1, aw, y0 - y1);
        ctx.globalAlpha = 1;
        return;
      }
      if (h.hidden) return;
      ctx.strokeStyle = COLOR_INK;
      ctx.lineWidth = 3;
      ctx.setLineDash([6, 5]);
      ctx.beginPath(); ctx.moveTo((WV.left + WV.right) / 2, WV.top + 120 / WV.zoom); ctx.lineTo(h.x, y1); ctx.stroke();
      ctx.setLineDash([]);
      ctx.fillStyle = COLOR_DANGER2;
      ctx.beginPath();
      const dir = Math.sign(h.vx) || 1;
      ctx.moveTo(h.x - h.w / 2, y1);
      ctx.lineTo(h.x + h.w / 2, y1);
      ctx.quadraticCurveTo(h.x + dir * h.w * 0.6, (y0 + y1) / 2, h.x + h.w / 2, y0);
      ctx.lineTo(h.x - h.w / 2, y0);
      ctx.quadraticCurveTo(h.x - dir * h.w * 0.3, (y0 + y1) / 2, h.x - h.w / 2, y1);
      ctx.fill();
      ctx.lineWidth = 2;
      ctx.stroke();
      return;
    }
  }
}

/** Arena-Plattformen im Bosskampf. */
export function drawArenaPlat(ctx: Ctx, p: ArenaPlat, sy: number, time: number, accent: string): void {
  const x = p.x, w = p.w, h = p.h;
  const k = p.grow;
  const kind = p.def.kind;
  const ghost = () => {
    ctx.strokeStyle = COLOR_INK; ctx.globalAlpha = 0.25; ctx.setLineDash([4, 6]); ctx.lineWidth = 2;
    roundRect(ctx, x, sy, w, h, 7); ctx.stroke(); ctx.setLineDash([]); ctx.globalAlpha = 1;
  };
  if (p.state === 'gone') { ghost(); return; }
  if (k <= 0) return;
  const y = sy + (1 - k) * 40;
  ctx.globalAlpha = k;
  ctx.fillStyle = COLOR_INK;
  switch (kind) {
    case 'normal':
      roundRect(ctx, x, y, w, h, 7); ctx.fill();
      break;
    case 'moving': {
      roundRect(ctx, x, y, w, h, 7); ctx.fill();
      ctx.strokeStyle = '#FFFFFF'; ctx.lineWidth = 2.5; ctx.lineCap = 'round';
      const cy = y + h / 2;
      ctx.beginPath();
      ctx.moveTo(x + 14, cy - 4); ctx.lineTo(x + 9, cy); ctx.lineTo(x + 14, cy + 4);
      ctx.moveTo(x + w - 14, cy - 4); ctx.lineTo(x + w - 9, cy); ctx.lineTo(x + w - 14, cy + 4);
      ctx.stroke();
      break;
    }
    case 'fragile': {
      const crack = p.state === 'crackle';
      const seg = w / 4;
      if (crack) ctx.globalAlpha = k * (Math.floor(time * 30) % 2 ? 0.55 : 1);
      for (let i = 0; i < 4; i++) {
        const j = crack ? Math.sin(time * 70 + i * 2) * 2 : 0;
        roundRect(ctx, x + i * seg + 2, y + j, seg - 6, h, 5); ctx.fill();
      }
      break;
    }
    case 'half': {
      roundRect(ctx, x, y, w, h, 9); ctx.fill();
      ctx.fillStyle = '#FFFFFF';
      ctx.fillRect(x + 10, y + h / 2 - 1.5, w - 20, 3);
      break;
    }
    case 'blink': {
      if (p.solid) {
        ctx.globalAlpha = k * (p.flicker && Math.floor(time * 14) % 2 ? 0.35 : 1);
        roundRect(ctx, x, y, w, h, 7); ctx.fill();
        ctx.fillStyle = accent;
        for (let i = 0; i < 3; i++) { ctx.beginPath(); ctx.arc(x + w * (0.3 + i * 0.2), y + h / 2, 2.5, 0, Math.PI * 2); ctx.fill(); }
      } else {
        ctx.globalAlpha = 1;
        ghost();
      }
      break;
    }
  }
  ctx.globalAlpha = 1;
}

/** Bodenschatten (Landeort) und Treffpunkt-Markierung der Kreuzschwinger. */
export function drawMarks(ctx: Ctx, marks: Mark[], floorSy: number, t: number): void {
  for (const m of marks) {
    if (m.kind === 'cross') {
      ctx.strokeStyle = COLOR_DANGER; ctx.lineWidth = 3 / WV.zoom; ctx.globalAlpha = 0.5 + 0.4 * Math.sin(t * 20);
      ctx.setLineDash([8, 8]);
      ctx.beginPath(); ctx.moveTo(m.x, floorSy); ctx.lineTo(m.x, floorSy - 140); ctx.stroke();
      ctx.setLineDash([]);
      ctx.beginPath(); ctx.moveTo(m.x - 18, floorSy - 100); ctx.lineTo(m.x + 18, floorSy - 140); ctx.moveTo(m.x + 18, floorSy - 100); ctx.lineTo(m.x - 18, floorSy - 140); ctx.stroke();
      ctx.globalAlpha = 1;
      continue;
    }
    ctx.fillStyle = 'rgba(43,45,66,0.25)';
    ctx.beginPath(); ctx.ellipse(m.x, floorSy - 2, m.w * 0.6, 9, 0, 0, Math.PI * 2); ctx.fill();
    ctx.strokeStyle = COLOR_DANGER; ctx.lineWidth = 3 / WV.zoom; ctx.globalAlpha = 0.5 + 0.4 * Math.sin(t * 20); ctx.stroke(); ctx.globalAlpha = 1;
  }
}

/** Wrap-Pfeile an beiden Arena-Rändern auf Bodenhöhe (blinken beim Einflug). */
export function drawArenaEdges(ctx: Ctx, floorSy: number, t: number, alpha: number): void {
  if (alpha <= 0 || Math.floor(t * 4) % 2 === 0) return;
  ctx.globalAlpha = alpha;
  ctx.strokeStyle = COLOR_INK; ctx.lineWidth = 4 / WV.zoom; ctx.lineCap = 'round'; ctx.lineJoin = 'round';
  const k = 1 / WV.zoom;
  for (const x of [WV.left + 34 * k, WV.right - 34 * k]) {
    const y = floorSy - 46 * k;
    ctx.beginPath();
    ctx.moveTo(x - 22 * k, y); ctx.lineTo(x + 22 * k, y);
    ctx.moveTo(x - 12 * k, y - 10 * k); ctx.lineTo(x - 22 * k, y); ctx.lineTo(x - 12 * k, y + 10 * k);
    ctx.moveTo(x + 12 * k, y - 10 * k); ctx.lineTo(x + 22 * k, y); ctx.lineTo(x + 12 * k, y + 10 * k);
    ctx.stroke();
  }
  ctx.globalAlpha = 1;
}
