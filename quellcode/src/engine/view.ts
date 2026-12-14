import { FIELD_W, FIELD_H_MIN, FIELD_H_MAX, MAX_DPR } from '../config/constants';

/** Skaliert das logische Feld (540 breit, Höhe 900–1200) in den Bildschirm. */
export class View {
  fieldH = FIELD_H_MIN;
  scale = 1; // CSS-Pixel pro Einheit
  offX = 0; // CSS-Pixel
  offY = 0;
  dpr = 1;

  constructor(readonly canvas: HTMLCanvasElement) {
    this.resize();
    window.addEventListener('resize', () => this.resize());
    window.visualViewport?.addEventListener('resize', () => this.resize());
  }

  resize(): void {
    const w = window.innerWidth, h = window.innerHeight;
    this.dpr = Math.min(window.devicePixelRatio || 1, MAX_DPR);
    this.fieldH = Math.round(Math.min(FIELD_H_MAX, Math.max(FIELD_H_MIN, (FIELD_W * h) / w)));
    this.scale = Math.min(w / FIELD_W, h / this.fieldH);
    this.offX = (w - FIELD_W * this.scale) / 2;
    this.offY = (h - this.fieldH * this.scale) / 2;
    this.canvas.width = Math.round(w * this.dpr);
    this.canvas.height = Math.round(h * this.dpr);
  }

  /** Bildschirm (CSS-Pixel) → Feld-Einheiten. */
  toField(clientX: number, clientY: number): { x: number; y: number } {
    return { x: (clientX - this.offX) / this.scale, y: (clientY - this.offY) / this.scale };
  }

  /** Setzt die Transformation so, dass in Feld-Einheiten gezeichnet wird. */
  apply(ctx: CanvasRenderingContext2D): void {
    const s = this.scale * this.dpr;
    ctx.setTransform(s, 0, 0, s, this.offX * this.dpr, this.offY * this.dpr);
  }
}
