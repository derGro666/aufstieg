/** Kurze, im Browser erzeugte Effekte (WebAudio). Start erst nach der ersten Berührung. */
export type Sfx =
  | 'jump' | 'spring' | 'coin' | 'shoot' | 'hit' | 'kill' | 'hurt' | 'stomp' | 'warn' | 'boom'
  | 'perk' | 'chest' | 'marker' | 'death' | 'bossdie' | 'click' | 'phase' | 'shield' | 'beam' | 'ring';

export class Sound {
  enabled = true;
  private ctx: AudioContext | null = null;
  private master: GainNode | null = null;
  private last: Partial<Record<Sfx, number>> = {};

  unlock(): void {
    if (this.ctx) { if (this.ctx.state === 'suspended') void this.ctx.resume(); return; }
    try {
      const AC = window.AudioContext ?? (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      this.ctx = new AC();
      this.master = this.ctx.createGain();
      this.master.gain.value = 0.32;
      this.master.connect(this.ctx.destination);
    } catch { this.ctx = null; }
  }

  private tone(type: OscillatorType, f0: number, f1: number, dur: number, vol = 0.5, delay = 0): void {
    const c = this.ctx!;
    const t = c.currentTime + delay;
    const o = c.createOscillator();
    const g = c.createGain();
    o.type = type;
    o.frequency.setValueAtTime(f0, t);
    o.frequency.exponentialRampToValueAtTime(Math.max(20, f1), t + dur);
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(vol, t + 0.008);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    o.connect(g).connect(this.master!);
    o.start(t);
    o.stop(t + dur + 0.02);
  }

  private noise(dur: number, vol = 0.4, f = 800): void {
    const c = this.ctx!;
    const len = Math.floor(c.sampleRate * dur);
    const buf = c.createBuffer(1, len, c.sampleRate);
    const d = buf.getChannelData(0);
    for (let i = 0; i < len; i++) d[i] = (Math.random() * 2 - 1) * (1 - i / len);
    const s = c.createBufferSource();
    s.buffer = buf;
    const filt = c.createBiquadFilter();
    filt.type = 'lowpass';
    filt.frequency.value = f;
    const g = c.createGain();
    g.gain.value = vol;
    s.connect(filt).connect(g).connect(this.master!);
    s.start();
  }

  /** pitch: 0..1, z. B. Höhe für den Sprung. */
  play(s: Sfx, pitch = 0): void {
    if (!this.enabled || !this.ctx || this.ctx.state !== 'running') return;
    const now = performance.now();
    const minGap = s === 'shoot' || s === 'hit' ? 45 : s === 'coin' ? 30 : 0;
    if (minGap && now - (this.last[s] ?? 0) < minGap) return;
    this.last[s] = now;
    const p = 1 + pitch * 0.8;
    switch (s) {
      case 'jump': this.tone('square', 260 * p, 520 * p, 0.09, 0.12); break;
      case 'spring': this.tone('triangle', 300, 1200, 0.25, 0.35); break;
      case 'coin': this.tone('square', 990, 990, 0.05, 0.12); this.tone('square', 1320, 1320, 0.08, 0.12, 0.05); break;
      case 'shoot': this.tone('square', 880, 440, 0.04, 0.05); break;
      case 'beam': this.tone('sawtooth', 1200, 300, 0.12, 0.1); break;
      case 'ring': this.tone('sine', 180, 60, 0.15, 0.35); break;
      case 'hit': this.tone('square', 300, 150, 0.05, 0.12); break;
      case 'kill': this.tone('square', 600, 120, 0.14, 0.2); this.noise(0.1, 0.15, 2000); break;
      case 'hurt': this.tone('sawtooth', 220, 70, 0.25, 0.35); this.noise(0.15, 0.25, 1200); break;
      case 'stomp': this.tone('square', 420, 840, 0.1, 0.22); break;
      case 'warn': this.tone('triangle', 880, 880, 0.08, 0.2); this.tone('triangle', 660, 660, 0.1, 0.2, 0.09); break;
      case 'boom': this.noise(0.35, 0.6, 400); this.tone('sine', 110, 40, 0.3, 0.5); break;
      case 'perk': [523, 659, 784, 1047].forEach((f, i) => this.tone('square', f, f, 0.09, 0.15, i * 0.07)); break;
      case 'chest': this.tone('triangle', 400, 900, 0.2, 0.3); break;
      case 'marker': this.tone('sine', 660, 660, 0.12, 0.25); this.tone('sine', 990, 990, 0.18, 0.25, 0.1); break;
      case 'death': this.tone('square', 500, 60, 0.6, 0.3); break;
      case 'bossdie': this.noise(0.8, 0.5, 900); [392, 523, 659, 784].forEach((f, i) => this.tone('square', f, f, 0.14, 0.18, 0.3 + i * 0.1)); break;
      case 'click': this.tone('square', 700, 700, 0.03, 0.1); break;
      case 'phase': this.tone('sawtooth', 150, 300, 0.4, 0.3); break;
      case 'shield': this.tone('sine', 1200, 600, 0.2, 0.3); break;
    }
  }
}

export function vibrate(on: boolean, ms: number | number[]): void {
  if (!on) return;
  try { navigator.vibrate?.(ms); } catch { /* nicht verfügbar (z. B. iOS) */ }
}
