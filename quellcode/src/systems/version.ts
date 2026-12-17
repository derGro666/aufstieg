/** Eingebettete Version (beim Bauen gesetzt) und Prüfung gegen die veröffentlichte Version im Repo. */
declare const __APP_VERSION__: string;
declare const __APP_BUILD__: number;

export const APP_VERSION: string = typeof __APP_VERSION__ === 'string' ? __APP_VERSION__ : 'dev';
export const APP_BUILD: number = typeof __APP_BUILD__ === 'number' ? __APP_BUILD__ : 0;

const RAW = 'https://raw.githubusercontent.com/dergro666/aufstieg/main/';
export const REMOTE_VERSION_URL = RAW + 'version.json';
export const REMOTE_HTML_URL = RAW + 'index.html';

export interface RemoteVersion { version: string; build: number; }

export function isNewer(remote: RemoteVersion | null, build = APP_BUILD): boolean {
  return !!remote && typeof remote.build === 'number' && remote.build > build;
}

/** Läuft das Spiel als heruntergeladene Datei? (`?lokal` zum Testen) */
export function isLocalCopy(loc: { protocol: string; search: string } = location): boolean {
  return loc.protocol === 'file:' || loc.protocol === 'content:' || loc.search.includes('lokal');
}

/** Quelltext der laufenden Seite, beim Start gemerkt (Rückfall ohne Internet). */
let bootHtml = '';
export function rememberBootHtml(): void {
  try { bootHtml = '<!DOCTYPE html>\n' + document.documentElement.outerHTML; } catch { bootHtml = ''; }
}

const bust = (u: string) => `${u}?t=${Date.now()}`;

export async function fetchRemoteVersion(): Promise<RemoteVersion | null> {
  const r = await fetch(bust(REMOTE_VERSION_URL), { cache: 'no-store' });
  if (!r.ok) throw new Error(String(r.status));
  const j = (await r.json()) as RemoteVersion;
  return typeof j?.build === 'number' ? j : null;
}

function saveFile(html: string, name = 'Aufstieg.html'): void {
  const url = URL.createObjectURL(new Blob([html], { type: 'text/html' }));
  const a = document.createElement('a');
  a.href = url; a.download = name; a.rel = 'noopener';
  document.body.appendChild(a); a.click(); a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 10000);
}

/** Lädt die aktuelle Version aus dem Repo herunter; ohne Netz die laufende Seite. Gibt 'remote' oder 'local' zurück. */
export async function downloadGame(): Promise<'remote' | 'local'> {
  try {
    const r = await fetch(bust(REMOTE_HTML_URL), { cache: 'no-store' });
    if (!r.ok) throw new Error(String(r.status));
    const html = await r.text();
    if (!html.includes('<canvas')) throw new Error('kein Spiel');
    saveFile(html);
    return 'remote';
  } catch {
    if (!bootHtml) throw new Error('kein Quelltext');
    saveFile(bootHtml);
    return 'local';
  }
}
