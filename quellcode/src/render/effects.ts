/** Partikel und schwebende Texte (Welt-Koordinaten, y nach oben). Begrenzte Anzahl für ältere Handys. */
export interface Particle { x: number; y: number; vx: number; vy: number; life: number; max: number; color: string; size: number; }
export interface FloatText { x: number; y: number; text: string; life: number; color: string; size: number; }

const MAX_PARTICLES = 160;

export class Effects {
  particles: Particle[] = [];
  texts: FloatText[] = [];
  rings: { x: number; y: number; r: number; max: number; life: number; color: string }[] = [];
  beams: { x0: number; y0: number; x1: number; y1: number; life: number; w: number }[] = [];
  shake = 0;

  burst(x: number, y: number, n: number, color: string, speed = 220, size = 5, up = 0): void {
    for (let i = 0; i < n && this.particles.length < MAX_PARTICLES; i++) {
      const a = Math.random() * Math.PI * 2;
      const s = speed * (0.4 + Math.random() * 0.6);
      const life = 0.35 + Math.random() * 0.35;
      this.particles.push({ x, y, vx: Math.cos(a) * s, vy: Math.sin(a) * s + up, life, max: life, color, size });
    }
  }

  text(x: number, y: number, text: string, color = '#2B2D42', size = 22): void {
    if (this.texts.length > 12) this.texts.shift();
    this.texts.push({ x, y, text, life: 0.9, color, size });
  }

  ring(x: number, y: number, max: number, color = '#FFFFFF'): void {
    this.rings.push({ x, y, r: 10, max, life: 0.25, color });
  }

  beam(x0: number, y0: number, x1: number, y1: number, w: number): void {
    this.beams.push({ x0, y0, x1, y1, life: 0.16, w });
  }

  addShake(a: number): void { this.shake = Math.max(this.shake, a); }

  update(dt: number): void {
    for (const p of this.particles) {
      p.life -= dt;
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      p.vy -= 900 * dt;
    }
    this.particles = this.particles.filter(p => p.life > 0);
    for (const t of this.texts) { t.life -= dt; t.y += 50 * dt; }
    this.texts = this.texts.filter(t => t.life > 0);
    for (const r of this.rings) { r.life -= dt; r.r += (r.max - r.r) * Math.min(1, dt * 18); }
    this.rings = this.rings.filter(r => r.life > 0);
    for (const b of this.beams) b.life -= dt;
    this.beams = this.beams.filter(b => b.life > 0);
    this.shake = Math.max(0, this.shake - dt * 40);
  }

  clear(): void { this.particles = []; this.texts = []; this.rings = []; this.beams = []; this.shake = 0; }
}
