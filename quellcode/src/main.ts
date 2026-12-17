import { View } from './engine/view';
import { Input } from './engine/input';
import { Sound } from './engine/audio';
import { startLoop } from './engine/loop';
import { loadSave, writeSave, onLaunch, revertTempChars } from './systems/save';
import { readBackup, applyIfNewer, writeBackup } from './systems/backup';
import { rememberBootHtml } from './systems/version';
import { installDark, setTheme, setLightText } from './render/dark';
import { Run } from './screens/run';
import { Title } from './screens/title';
import { Workshop } from './screens/workshop';
import { SettingsScreen } from './screens/settings';
import type { App, RunOptions, Screen } from './screens/app';

rememberBootHtml();
const canvas = document.getElementById('game') as HTMLCanvasElement;
const ctx = canvas.getContext('2d', { alpha: false })!;
const view = new View(canvas);
const input = new Input(view, canvas);
const sound = new Sound();
const save = loadSave();
// Gesicherter Stand (Cookie/Kopie) gewinnt, wenn er neuer ist als der laufende Speicher
if (save.settings.backup || !save.savedAt) applyIfNewer(save, readBackup());
onLaunch(save);
writeSave(save);
installDark(ctx, () => save.eggs.dark);
let pageDark: boolean | null = null;
sound.enabled = save.settings.sound;
input.onFirstTouch = () => sound.unlock();

let screen: Screen;
const app: App = {
  view, input, sound, save,
  persist: () => writeSave(save),
  roundEnd: () => { if (save.settings.backup) writeBackup(save); },
  setScreen: s => {
    // Nach einer Runde verfallen per Test-Cheat freigeschaltete Charaktere
    if (screen instanceof Run && !(s instanceof Run) && revertTempChars(save)) writeSave(save);
    if (screen instanceof Run && s !== screen) app.roundEnd();
    screen = s; input.consumeTaps(); input.consumeKeys(); input.consumeSwipes(); input.releaseAll(); },
  toTitle: () => app.setScreen(new Title(app)),
  toWorkshop: (back, tab?: 'upgrades' | 'chars') => app.setScreen(new Workshop(app, back, tab)),
  toSettings: back => app.setScreen(new SettingsScreen(app, back)),
  startRun: (opts: RunOptions) => app.setScreen(new Run(app, opts)),
};
screen = new Title(app);

// Pause bei Fokusverlust
document.addEventListener('visibilitychange', () => { if (document.hidden) screen.pause?.(); });
window.addEventListener('blur', () => screen.pause?.());

startLoop(dt => screen.update(dt), (alpha, frameDt) => {
  if (pageDark !== save.eggs.dark) { pageDark = save.eggs.dark; document.body.style.background = pageDark ? '#07040C' : ''; document.documentElement.style.background = pageDark ? '#07040C' : ''; }
  setTheme(screen instanceof Run ? 'game' : 'menu');
  setLightText(false);
  screen.render(ctx, alpha, frameDt);
});

// Nur für automatische Tests: ?test macht das Spiel von außen erreichbar.
if (location.search.includes('test')) (window as unknown as { __app: App; __screen: () => Screen }).__app = app;
if (location.search.includes('test')) (window as unknown as { __screen: () => Screen }).__screen = () => screen;
