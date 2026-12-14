import { FIXED_DT } from '../config/constants';

/** Spielschleife mit festem Zeitschritt; render bekommt den Interpolationsanteil 0..1. */
export function startLoop(update: (dt: number) => void, render: (alpha: number, frameDt: number) => void): void {
  let last = performance.now();
  let acc = 0;
  const frame = (now: number) => {
    const frameDt = Math.min(0.25, (now - last) / 1000);
    last = now;
    acc += frameDt;
    while (acc >= FIXED_DT) {
      update(FIXED_DT);
      acc -= FIXED_DT;
    }
    render(acc / FIXED_DT, frameDt);
    requestAnimationFrame(frame);
  };
  requestAnimationFrame(frame);
}
