import { defineConfig, type Plugin } from 'vite';
import { viteSingleFile } from 'vite-plugin-singlefile';
import { readFileSync } from 'node:fs';

const pkg = JSON.parse(readFileSync(new URL('./package.json', import.meta.url), 'utf8')) as { version: string };
const build = Date.now();
const stamp = new Date(build).toLocaleString('de-DE', { timeZone: 'Europe/Berlin', dateStyle: 'short', timeStyle: 'short' });
const version = `${pkg.version} · ${stamp}`;

/** Legt version.json neben index.html (für den Update-Knopf der lokalen Version). */
const versionFile = (): Plugin => ({
  name: 'version-json',
  generateBundle() { this.emitFile({ type: 'asset', fileName: 'version.json', source: JSON.stringify({ version, build }) + '\n' }); },
});

export default defineConfig({
  plugins: [viteSingleFile(), versionFile()],
  define: { __APP_VERSION__: JSON.stringify(version), __APP_BUILD__: String(build) },
  build: { target: 'es2020' },
});
