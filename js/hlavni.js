import { init as zvuk } from './zvuk.js';
import { init as stage } from './stage.js';
import { init as pulty } from './pulty.js';
import { init as kabel } from './kabel.js';

const klid = matchMedia('(prefers-reduced-motion: reduce)');
const casti = [zvuk, stage, pulty, kabel].map(init => init({ klid }));
let pred = performance.now();
function snimek(t) {
  const dt = Math.min(.05, (t - pred) / 1000);
  pred = t;
  for (const c of casti) c.tik(t / 1000, dt);
  requestAnimationFrame(snimek);
}
requestAnimationFrame(snimek);
