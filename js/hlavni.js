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
// Only leaving the page is taken over: while it is open, Back and Forward between #stage and the top belong to the browser.
const MISTO = 'studiozvuk-misto';
try {
  const y = +sessionStorage.getItem(MISTO), odkud = performance.getEntriesByType('navigation')[0]?.type;
  if (y > 0 && (odkud === 'reload' || odkud === 'back_forward')) scrollTo({ top: y, behavior: 'instant' });
  addEventListener('pagehide', () => { sessionStorage.setItem(MISTO, Math.round(scrollY)); history.scrollRestoration = 'manual'; });
  addEventListener('pageshow', () => { history.scrollRestoration = 'auto'; });
} catch { /* blocked storage */ }

// Links within the page take the keyboard along. Firefox leaves the focus on the link, the next Tab would jump back up.
document.addEventListener('click', e => {
  const a = e.target.closest?.('a[href^="#"]'), kam = a && !e.ctrlKey && !e.metaKey && !e.shiftKey && document.getElementById(a.hash.slice(1));
  if (kam) { kam.tabIndex = -1; kam.focus({ preventScroll: true }); }
});

let pred = performance.now();
function snimek(t) {
  const dt = Math.min(.05, Math.max(0, (t - pred) / 1000));
  pred = t;
  for (const c of casti) c.tik(t / 1000, dt);
  requestAnimationFrame(snimek);
}
requestAnimationFrame(snimek);
