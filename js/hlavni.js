import { init as zvuk } from './zvuk.js';
import { init as stage } from './stage.js';
import { init as pulty } from './pulty.js';
import { init as kabel } from './kabel.js';

const klid = matchMedia('(prefers-reduced-motion: reduce)');
// One broken part must not take the others down.
const casti = [zvuk, stage, pulty, kabel].flatMap(init => { try { return [init({ klid })]; } catch (e) { console.error(e); return []; } });
let pred = performance.now();
function snimek(t) {
  const dt = Math.min(.05, Math.max(0, (t - pred) / 1000));
  pred = t;
  for (const c of casti) c.tik(t / 1000, dt);
  requestAnimationFrame(snimek);
}
requestAnimationFrame(snimek);
