import { setLightText } from '../render/dark';
import { COLOR_INK } from '../config/constants';

export interface Button {
  x: number; y: number; w: number; h: number;
  label: string;
  sub?: string;
  kind?: 'primary' | 'secondary' | 'ghost' | 'danger';
  disabled?: boolean;
  action: () => void;
}

export function roundRect(ctx: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, r: number): void {
  const rr = Math.max(0, Math.min(r, w / 2, h / 2));
  ctx.beginPath();
  ctx.moveTo(x + rr, y);
  ctx.arcTo(x + w, y, x + w, y + h, rr);
  ctx.arcTo(x + w, y + h, x, y + h, rr);
  ctx.arcTo(x, y + h, x, y, rr);
  ctx.arcTo(x, y, x + w, y, rr);
  ctx.closePath();
}

export const FONT = 'system-ui, -apple-system, "Segoe UI", Roboto, sans-serif';

export function text(ctx: CanvasRenderingContext2D, s: string, x: number, y: number, size: number, color = COLOR_INK,
  align: CanvasTextAlign = 'center', weight = 700): void {
  ctx.fillStyle = color;
  ctx.textAlign = align;
  ctx.textBaseline = 'middle';
  ctx.font = `${weight} ${size}px ${FONT}`;
  ctx.fillText(s, x, y);
}

/** Bricht Text auf eine Breite um und gibt die Zeilen zurück. */
export function wrapLines(ctx: CanvasRenderingContext2D, s: string, maxW: number, size: number, weight = 500): string[] {
  ctx.font = `${weight} ${size}px ${FONT}`;
  const words = s.split(' ');
  const lines: string[] = [];
  let line = '';
  for (const w of words) {
    const t = line ? line + ' ' + w : w;
    if (ctx.measureText(t).width > maxW && line) { lines.push(line); line = w; } else line = t;
  }
  if (line) lines.push(line);
  return lines;
}

export function drawButton(ctx: CanvasRenderingContext2D, b: Button, accent: string): void {
  const kind = b.kind ?? 'primary';
  // Knopfschrift folgt dem Knopf, nicht dem Menügrund (Geisterknöpfe sind durchsichtig: dort bleibt sie hell)
  const lt = setLightText(kind === 'ghost');
  ctx.save();
  if (b.disabled) ctx.globalAlpha = 0.45;
  roundRect(ctx, b.x, b.y, b.w, b.h, Math.min(18, b.h / 2));
  if (kind === 'primary') { ctx.fillStyle = COLOR_INK; ctx.fill(); }
  else if (kind === 'danger') { ctx.fillStyle = '#FF4D4D'; ctx.fill(); }
  else if (kind === 'secondary') { ctx.fillStyle = '#FFFFFF'; ctx.fill(); ctx.lineWidth = 3; ctx.strokeStyle = COLOR_INK; ctx.stroke(); }
  else { ctx.fillStyle = 'rgba(255,255,255,0.14)'; ctx.fill(); ctx.lineWidth = 2; ctx.strokeStyle = 'rgba(255,255,255,0.7)'; ctx.stroke(); }
  const col = kind === 'secondary' ? COLOR_INK : '#FFFFFF';
  let size = Math.min(30, b.h * 0.4);
  ctx.font = `700 ${size}px ${FONT}`;
  const tw = ctx.measureText(b.label).width;
  if (tw > b.w - 16) size *= (b.w - 16) / tw;
  if (b.sub) {
    text(ctx, b.label, b.x + b.w / 2, b.y + b.h * 0.38, size, col);
    text(ctx, b.sub, b.x + b.w / 2, b.y + b.h * 0.72, Math.max(14, size * 0.55), kind === 'secondary' ? COLOR_INK : accent, 'center', 600);
  } else {
    text(ctx, b.label, b.x + b.w / 2, b.y + b.h / 2 + 1, size, col);
  }
  ctx.restore();
  setLightText(lt);
}

export function hitButton(buttons: readonly Button[], x: number, y: number): Button | null {
  for (let i = buttons.length - 1; i >= 0; i--) {
    const b = buttons[i];
    if (!b.disabled && x >= b.x && x <= b.x + b.w && y >= b.y && y <= b.y + b.h) return b;
  }
  return null;
}
