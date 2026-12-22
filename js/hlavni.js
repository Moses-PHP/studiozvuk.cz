import { init as zvuk } from './zvuk.js';
import { init as stage } from './stage.js';
import { init as pulty } from './pulty.js';
import { init as stanice } from './stanice.js';
import { init as kabel } from './kabel.js';

const klid = matchMedia('(prefers-reduced-motion: reduce)');
// One broken part must not take the others down.
const casti = [zvuk, stage, pulty, stanice, kabel].flatMap(init => { try { return [init({ klid })]; } catch (e) { console.error(e); return []; } });

// A reload or a return stays where the visitor was. Done here, because Chromium forgets the place when a page is
// reloaded twice without scrolling in between. The desks are built by now, so the page has its final height.
const MISTO = 'studiozvuk-misto';
try {
  const y = +sessionStorage.getItem(MISTO), odkud = performance.getEntriesByType('navigation')[0]?.type;
  history.scrollRestoration = 'manual';
  if (y > 0 && (odkud === 'reload' || odkud === 'back_forward')) scrollTo({ top: y, behavior: 'instant' });
  addEventListener('pagehide', () => sessionStorage.setItem(MISTO, Math.round(scrollY)));
} catch { /* blocked storage */ }

let pred = performance.now();
function snimek(t) {
  const dt = Math.min(.05, Math.max(0, (t - pred) / 1000));
  pred = t;
  for (const c of casti) c.tik(t / 1000, dt);
  requestAnimationFrame(snimek);
}
requestAnimationFrame(snimek);
