import { describe, it, expect } from 'vitest';
import { defaultSave } from './save';
import { pack, encode, decode, newest, applyIfNewer } from './backup';
import { isNewer, isLocalCopy } from './version';

describe('Spielstand-Sicherung', () => {
  it('packt Geld, Rekord, Upgrades und Einstellungen (ohne Testmodus)', () => {
    const d = defaultSave(); d.coins = 1234; d.best = 456; d.upgrades = { herz: 2, schaden: 10 }; d.settings.test = true; d.settings.sound = false;
    const b = pack(d, 99);
    expect(b).toMatchObject({ t: 99, c: 1234, b: 456, u: { herz: 2, schaden: 10 } });
    expect(b.s.sound).toBe(false);
    expect('test' in b.s).toBe(false);
  });

  it('passt in einen Cookie (< 4 KB) und übersteht Kodieren', () => {
    const d = defaultSave(); d.coins = 99999999; d.best = 99999;
    d.upgrades = { herz: 3, schaden: 10, feuerrate: 10, muenzwert: 5, federglueck: 3, neuwurf: 2, startperk: 1, vierteKarte: 1, aufzug: 3 };
    d.settings.bossZoom = 0.75;
    const txt = encode(pack(d, Date.now()));
    expect(txt.length).toBeLessThan(4000);
    expect(txt).not.toMatch(/[;,\s]/);
    expect(decode(txt)).toEqual(pack(d, decode(txt)!.t));
  });

  it('verwirft kaputte Stände und nimmt den neuesten', () => {
    expect(decode('kaputt')).toBeNull();
    expect(decode(encodeURIComponent('{"t":1}'))).toBeNull();
    const a = pack(defaultSave(), 5), b = pack(defaultSave(), 9);
    expect(newest([a, null, b])?.t).toBe(9);
  });

  it('übernimmt nur, wenn die Sicherung neuer ist', () => {
    const src = defaultSave(); src.coins = 500; src.best = 80; src.upgrades = { herz: 1 }; src.settings.shake = false;
    const b = pack(src, 2000);
    const d = defaultSave(); d.savedAt = 3000;
    expect(applyIfNewer(d, b)).toBe(false);
    expect(d.coins).toBe(0);
    d.savedAt = 1000; d.settings.test = true;
    expect(applyIfNewer(d, b)).toBe(true);
    expect(d).toMatchObject({ coins: 500, best: 80, upgrades: { herz: 1 } });
    expect(d.settings.shake).toBe(false);
    expect(d.settings.test).toBe(true);
    const fresh = defaultSave();
    expect(applyIfNewer(fresh, b)).toBe(true);
  });

  it('Schalter ist standardmäßig an', () => {
    expect(defaultSave().settings.backup).toBe(true);
  });
});

describe('Version', () => {
  it('erkennt neuere Versionen', () => {
    expect(isNewer({ version: 'x', build: 10 }, 5)).toBe(true);
    expect(isNewer({ version: 'x', build: 5 }, 5)).toBe(false);
    expect(isNewer(null, 5)).toBe(false);
  });
  it('erkennt die lokale Datei', () => {
    expect(isLocalCopy({ protocol: 'file:', search: '' })).toBe(true);
    expect(isLocalCopy({ protocol: 'content:', search: '' })).toBe(true);
    expect(isLocalCopy({ protocol: 'https:', search: '' })).toBe(false);
    expect(isLocalCopy({ protocol: 'https:', search: '?lokal' })).toBe(true);
  });
});
