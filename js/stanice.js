// The stations of the cable, in use: the microphone lets the voice be heard alone, the camera films the stage
// (standing by until somebody starts it, later with the visitor's own lights), and the last plug switches on the floor lights around the phone number.
import { show } from './show.js';
import { skladba, priprav } from './zvuk.js';
import { kamera } from './stage.js';

const { min, max, sin, exp, abs } = Math;
const lerp = (a, b, k) => a + (b - a) * k;
const krok = (dt, tau) => 1 - exp(-dt / tau);
const vidi = (el, fn, moznosti) => new IntersectionObserver(z => fn(z.at(-1).isIntersecting), moznosti).observe(el);

export function init({ klid }) {
  const casti = [mikrofon, natacime, finale].flatMap(f => { try { return f(klid) ?? []; } catch (e) { console.error(e); return []; } });
  return { tik(t, dt) { for (const c of casti) c(t, dt); } };
}

// A button under the text of a station; the drawing itself answers to the pointer too.
function tlacitko(stanice, popis, akce) {
  const b = document.createElement('button');
  b.type = 'button'; b.className = 'stanice-tl'; b.textContent = popis;
  stanice.closest('section').lastElementChild.append(b);
  b.addEventListener('click', akce);
  stanice.classList.add('ovladaci');
  stanice.addEventListener('click', () => { if (!b.hidden) b.click(); });
  return b;
}

function mikrofon() {
  const st = document.querySelector('[data-stanice=mikrofon]');
  if (!st) return;
  let nacita = false;
  const b = tlacitko(st, '', () => {
    // synchronous, audio needs the user gesture; pressing again while it loads takes the request back
    if (nacita || !show.hraje) { show.solo = nacita ? null : 'zpev'; show.emit('hrat', { hned: true }); } else show.solo = show.solo ? null : 'zpev';
    popis();
  });
  const popis = () => {
    b.hidden = !skladba.zpev; st.classList.toggle('ovladaci', skladba.zpev);
    b.textContent = nacita ? 'Načítám' : !show.hraje ? 'Pustit jen zpěv' : show.solo ? 'Přidat celou kapelu' : 'Nechat jen zpěv';
  };
  show.on('hraje', d => { nacita = !!d.nacita; if (!d.hraje && !nacita) show.solo = null; popis(); });
  show.on('zmena', d => { if (d.klic === 'skladba') popis(); });
  vidi(st.closest('section'), je => { if (!je && show.solo && !nacita) { show.solo = null; popis(); } });   // the band comes back once the microphone is out of sight
  popis();
  // This is now the first place where the band can be started. Get the sound ready once the visitor stops here, not while
  // the page is moving.
  let je = false, stoji = 0, hnulo = false, hotovo = false;
  vidi(st, q => { je = q; }, { threshold: .5 });
  addEventListener('scroll', () => { hnulo = true; }, { passive: true });
  return (t, dt) => {
    if (hotovo || !je) return;
    stoji = hnulo ? 0 : stoji + dt; hnulo = false;
    if (stoji > .7) { hotovo = true; priprav(); }
  };
}

function natacime(klid) {
  const st = document.querySelector('[data-stanice=kamera]');
  if (!st) return;
  const p = document.createElement('canvas'), c = p.getContext('2d', { alpha: false }), ZABERY = ['zpevacka', 'kytarista', 'bici', 'basak'];
  p.className = 'kamera-obraz'; p.setAttribute('aria-hidden', 'true');
  st.append(p);
  let i = 0, doba = 0, je = false, w = 0, h = 0, snimek = -1, svih = 1, x = null, y = 0, v = 0;
  tlacitko(st, 'Přepnout záběr', () => { i = (i + 1) % ZABERY.length; doba = 0; svih = 0; });
  vidi(st, q => { show.kamera = je = q; }, { rootMargin: '80px' });
  new ResizeObserver(z => {
    const r = z.at(-1).contentRect, k = min(2, devicePixelRatio || 1);
    if (!r.width || w === (w = Math.round(r.width * k)) & h === (h = Math.round(r.height * k))) return;
    p.width = w; p.height = h; snimek = -1;
  }).observe(p);
  return (t, dt) => {
    if (!je || !w) return;
    doba += dt; svih = min(1, svih + dt / .9);
    if (doba > 6 && !klid.matches) { doba = 0; i = (i + 1) % ZABERY.length; }
    const cil = kamera.zaber(ZABERY[i]), pohyb = cil && x !== null && abs(cil.x - x) + abs(cil.v - v) > .5;
    if (!cil || kamera.snimek === snimek && !pohyb || !kamera.snimek) return;
    const k = x === null || klid.matches ? 1 : krok(dt, svih < 1 ? .1 : .7);          // quick on request, a slow pan on its own
    x = lerp(x ?? cil.x, cil.x, k); y = lerp(y || cil.y, cil.y, k); v = lerp(v || cil.v, cil.v, k);
    snimek = kamera.snimek;
    const P = kamera.platno, vy = min(v * (1 + .05 * sin(t * .5) * !klid.matches), P.height), si = vy * w / h;
    c.drawImage(P, max(0, min(P.width - si, x - si / 2)), max(0, min(P.height - vy, y - vy / 2)), si, vy, 0, 0, w, h);
  };
}

// Floor lights under the contact. They come up in the colours the visitor left on the desk and keep moving slowly.
function finale(klid) {
  const sekce = document.querySelector('#kontakt');
  if (!sekce) return;
  const el = document.createElement('div'); el.className = 'finale'; el.setAttribute('aria-hidden', 'true');
  const N = 6;
  el.innerHTML = Array.from({ length: N }, (_, i) => `<div class="fin-svetlo" style="left:${((i + .5) / N * 100).toFixed(2)}%;--i:${abs(i - (N - 1) / 2) - .5}"><i class="fin-kuzel"></i>
    <svg viewBox="0 0 60 60" aria-hidden="true"><path d="M12 34V52H48V34"/><g><rect x="17" y="8" width="26" height="36" rx="8"/><path class="fin-cocka" d="M24 9H36"/></g></svg></div>`).join('');
  sekce.prepend(el);
  const svetla = [...el.children].map((e, i) => ({ kuzel: e.querySelector('.fin-kuzel'), hlava: e.querySelector('g'), i, s: (i - (N - 1) / 2) / ((N - 1) / 2), a: null }));
  const barvy = () => svetla.forEach(({ i }) => el.children[i].style.setProperty('--c', show.svetla.barvy[i % show.svetla.barvy.length]));
  barvy();
  show.on('zmena', d => { if (d.klic === 'svetla.barvy') barvy(); });
  let je = false, sviti = false, vzlet = 0, faze = 0;
  vidi(sekce, q => { je = q; });
  show.on('kontakt', q => { sviti = q; el.classList.toggle('sviti', q); });
  return (t, dt) => {
    if (!je) return;
    vzlet += ((sviti ? 1 : 0) - vzlet) * (klid.matches ? 1 : krok(dt, sviti ? .55 : .3));
    if (!klid.matches) faze += dt * (.35 + show.svetla.rychlost * .7);
    for (const q of svetla) {
      // resting flat towards the edges, on the plug they sweep up past the number and cross
      const uhel = lerp(q.s * 100, -q.s * 14 + sin(faze + q.i * 1.05) * 13, vzlet), a = Math.round(uhel * 20) / 20;
      if (a === q.a) continue;
      q.a = a; q.kuzel.style.transform = `rotate(${a}deg)`; q.hlava.style.transform = `rotate(${a}deg)`;
    }
  };
}
