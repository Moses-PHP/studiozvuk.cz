// Content behaviour: reveal on scroll and the photo lightbox (native <dialog>).
// Standalone module, loaded by index.html; the page is complete without it (photos are plain links).
const klid = matchMedia('(prefers-reduced-motion: reduce)');
const EASE = 'cubic-bezier(.2,.8,.2,1)';
const dlouhe = () => (klid.matches ? 0 : 1);

/* ---------- reveal on scroll ---------- */
function odkryvani() {
  const cile = [...document.querySelectorAll(
    '.akce-hlava, .udalost-hlava, .galerie .foto, .tym > h2, .tym-karta, .sluzba > div:last-child, .kontakt > h2, .kontakt-radek')];
  document.querySelectorAll('.tym-karta').forEach((k, i) => k.style.setProperty('--i', i));
  if (!('IntersectionObserver' in window)) return;
  const io = new IntersectionObserver(zaznamy => {
    for (const z of zaznamy) if (z.isIntersecting) { z.target.classList.add('vidno'); io.unobserve(z.target); }
  }, { threshold: .1, rootMargin: '0px 0px -6% 0px' });
  for (const c of cile) { c.classList.add('odkryt'); io.observe(c); }
}

/* ---------- lightbox ---------- */
const svgTl = d => `<svg viewBox="0 0 24 24" aria-hidden="true"><path d="${d}"/></svg>`;
let dlg, scena, obr, nadpis, pocet, popisek, bZpet, bDal, bZavrit;
let sada = [], i = 0, start = 0, zaneprazdneno = false, otevreno = false, tok = 0;

function postav() {
  dlg = document.createElement('dialog');
  dlg.className = 'lb';
  dlg.innerHTML = `
    <div class="lb-hlava">
      <div class="lb-nadpis"><strong></strong><span class="lb-pocet" aria-live="polite"></span></div>
      <button type="button" class="lb-tl lb-zavrit" aria-label="Zavřít galerii" autofocus>${svgTl('M6 6L18 18M18 6L6 18')}</button>
    </div>
    <div class="lb-scena"><img class="lb-obr" alt="" draggable="false"></div>
    <p class="lb-popisek" aria-live="polite"></p>
    <button type="button" class="lb-tl lb-zpet" aria-label="Předchozí fotka">${svgTl('M15 5L8 12L15 19')}</button>
    <button type="button" class="lb-tl lb-dal" aria-label="Další fotka">${svgTl('M9 5L16 12L9 19')}</button>`;
  document.body.append(dlg);
  scena = dlg.querySelector('.lb-scena');
  obr = dlg.querySelector('.lb-obr');
  nadpis = dlg.querySelector('.lb-nadpis strong');
  pocet = dlg.querySelector('.lb-pocet');
  popisek = dlg.querySelector('.lb-popisek');
  bZpet = dlg.querySelector('.lb-zpet');
  bDal = dlg.querySelector('.lb-dal');
  bZavrit = dlg.querySelector('.lb-zavrit');

  bZavrit.addEventListener('click', zavrit);
  bZpet.addEventListener('click', () => jdi(-1));
  bDal.addEventListener('click', () => jdi(1));
  dlg.addEventListener('cancel', e => { e.preventDefault(); zavrit(); });
  dlg.addEventListener('wheel', e => e.preventDefault(), { passive: false });
  dlg.addEventListener('keydown', klavesa);
  addEventListener('resize', () => { if (otevreno) pozice(); });
  tahani();
}

function klavesa(e) {
  if (e.key === 'ArrowLeft') { e.preventDefault(); jdi(-1); }
  else if (e.key === 'ArrowRight') { e.preventDefault(); jdi(1); }
  else if (['ArrowUp', 'ArrowDown', 'PageUp', 'PageDown', 'Home', 'End'].includes(e.key) ||
           (e.key === ' ' && !(e.target instanceof HTMLButtonElement))) e.preventDefault();
}

// Fit the photo into the stage box (contain) by explicit pixel size; reading layout here is fine, it is not in a frame loop.
function pozice() {
  const a = sada[i], b = scena.getBoundingClientRect();
  const w = +a.dataset.w, h = +a.dataset.h, k = Math.min(b.width / w, b.height / h, 1.6);
  const fw = Math.round(w * k), fh = Math.round(h * k);
  obr.style.width = fw + 'px';
  obr.style.height = fh + 'px';
  return fw;
}

function popisky() {
  const a = sada[i], clanek = a.closest('.udalost');
  nadpis.textContent = clanek?.dataset.nazev || '';
  pocet.textContent = `${i + 1} / ${sada.length}`;
  popisek.textContent = a.querySelector('img').alt;
  const jedna = sada.length < 2;
  bZpet.hidden = bDal.hidden = jedna;
  bZpet.disabled = i === 0;
  bDal.disabled = i === sada.length - 1;
  bZpet.style.opacity = bZpet.disabled ? .3 : '';
  bDal.style.opacity = bDal.disabled ? .3 : '';
}

function nacti(a, sirka) {
  const p = new Image();
  p.sizes = sirka + 'px';
  p.srcset = a.dataset.srcset;
  return p;
}

// Show photo k. The grid thumbnail is shown at once, the larger file replaces it when decoded.
async function ukaz(k, nahled) {
  const moje = ++tok;
  i = k;
  const a = sada[k], mini = a.querySelector('img');
  const fw = pozice();
  obr.alt = mini.alt;
  popisky();
  const p = nacti(a, fw);
  if (nahled) { obr.removeAttribute('srcset'); obr.src = mini.currentSrc || mini.src; }
  try { await Promise.race([p.decode(), new Promise(r => setTimeout(r, 1500))]); } catch {}
  if (moje !== tok) return;
  obr.sizes = fw + 'px';
  obr.srcset = a.dataset.srcset;
  if (!obr.getAttribute('src') || !nahled) obr.src = p.currentSrc || a.href;
  for (const s of [k - 1, k + 1]) if (sada[s]) nacti(sada[s], fw).decode().catch(() => {});
}

function anim(prvek, klice, opt) {
  const d = (opt.duration || 0) * dlouhe();
  return d ? prvek.animate(klice, { fill: 'both', ...opt, duration: d }).finished.catch(() => {}) : Promise.resolve();
}

async function jdi(smer, od = 0) {
  const k = i + smer;
  if (zaneprazdneno || !sada[k]) { if (od) await vrat(od); return; }
  zaneprazdneno = true;
  await anim(obr, [{ opacity: 1, transform: `translateX(${od}px)` }, { opacity: 0, transform: `translateX(${-smer * 56}px)` }], { duration: 170, easing: 'ease-in' });
  if (!otevreno) return;
  await ukaz(k, false);
  if (!otevreno) return;
  await anim(obr, [{ opacity: 0, transform: `translateX(${smer * 56}px)` }, { opacity: 1, transform: 'none' }], { duration: 300, easing: EASE });
  obr.getAnimations().forEach(x => x.cancel());
  zaneprazdneno = false;
  if (!dlg.contains(document.activeElement) || document.activeElement === dlg || document.activeElement.disabled)
    (smer > 0 && !bZpet.disabled ? bZpet : smer < 0 && !bDal.disabled ? bDal : bZavrit).focus();
}

function vrat(od) {
  return anim(obr, [{ transform: `translateX(${od}px)` }, { transform: 'none' }], { duration: 320, easing: EASE })
    .then(() => obr.getAnimations().forEach(x => x.cancel()));
}

// Swipe left/right to change photo, swipe down to close; mouse drag works the same.
function tahani() {
  let z = null;
  scena.addEventListener('pointerdown', e => {
    if (zaneprazdneno || e.button > 0) return;
    z = { x: e.clientX, y: e.clientY, t: performance.now(), dx: 0, dy: 0, tazeno: false, naObr: e.target === obr };
    scena.setPointerCapture(e.pointerId);
  });
  scena.addEventListener('pointermove', e => {
    if (!z) return;
    z.dx = e.clientX - z.x; z.dy = e.clientY - z.y;
    if (!z.tazeno && Math.hypot(z.dx, z.dy) > 8) z.tazeno = true;
    if (!z.tazeno) return;
    const okraj = (z.dx > 0 && i === 0) || (z.dx < 0 && i === sada.length - 1);
    if (Math.abs(z.dx) >= Math.abs(z.dy)) obr.style.transform = `translateX(${z.dx * (okraj ? .3 : 1)}px)`;
    else obr.style.transform = `translateY(${Math.max(0, z.dy)}px)`;
    if (z.dy > 0 && Math.abs(z.dy) > Math.abs(z.dx)) obr.style.opacity = String(Math.max(.4, 1 - z.dy / 400));
  });
  const konec = e => {
    if (!z) return;
    const { dx, dy, t, tazeno, naObr } = z, rychle = performance.now() - t < 320;
    z = null;
    obr.style.transform = ''; obr.style.opacity = '';
    if (!tazeno) { if (!naObr) zavrit(); return; }
    if (Math.abs(dy) > Math.abs(dx)) {
      if (dy > 110 || (dy > 50 && rychle)) zavrit(); else anim(obr, [{ transform: `translateY(${Math.max(0, dy)}px)`, opacity: .7 }, { transform: 'none', opacity: 1 }], { duration: 280, easing: EASE }).then(() => obr.getAnimations().forEach(x => x.cancel()));
      return;
    }
    const smer = dx < 0 ? 1 : -1;
    if ((Math.abs(dx) > 70 || (Math.abs(dx) > 28 && rychle)) && sada[i + smer]) jdi(smer, dx);
    else vrat(dx * ((dx > 0 && i === 0) || (dx < 0 && i === sada.length - 1) ? .3 : 1));
  };
  scena.addEventListener('pointerup', konec);
  scena.addEventListener('pointercancel', konec);
}

function vOkne(r) { return r.bottom > 0 && r.top < innerHeight && r.right > 0 && r.left < innerWidth; }

function posunOdThumb(thumb) {
  const r = thumb.getBoundingClientRect(), f = obr.getBoundingClientRect();
  return `translate(${r.left + r.width / 2 - (f.left + f.width / 2)}px, ${r.top + r.height / 2 - (f.top + f.height / 2)}px) scale(${r.width / f.width})`;
}

async function otevri(a) {
  if (!dlg) postav();
  const galerie = a.closest('.galerie');
  sada = [...galerie.querySelectorAll('a[data-srcset]')];
  start = sada.indexOf(a);
  zaneprazdneno = false;
  dlg.showModal();
  otevreno = true;
  ukaz(start, true);          // synchronous part sets the thumbnail and the size, the sharper file follows
  dlg.classList.add('animuje');
  void dlg.offsetWidth;
  dlg.classList.add('otevreno');
  const mini = a.querySelector('img');
  if (dlouhe() && vOkne(mini.getBoundingClientRect())) {
    const z = posunOdThumb(mini);
    anim(obr, [{ transform: z }, { transform: 'none' }], { duration: 520, easing: EASE }).then(() => obr.getAnimations().forEach(x => x.cancel()));
  } else if (dlouhe()) {
    anim(obr, [{ opacity: 0, transform: 'scale(.96)' }, { opacity: 1, transform: 'none' }], { duration: 400, easing: EASE }).then(() => obr.getAnimations().forEach(x => x.cancel()));
  }
  bZavrit.focus({ preventScroll: true });
}

async function zavrit() {
  if (!otevreno) return;
  otevreno = false;
  tok++;
  obr.getAnimations().forEach(x => x.cancel());
  const a = sada[i], mini = a.querySelector('img');
  if (!vOkne(mini.getBoundingClientRect())) mini.scrollIntoView({ block: 'center', behavior: 'instant' });
  const cil = vOkne(mini.getBoundingClientRect()) ? posunOdThumb(mini) : 'scale(.96)';
  dlg.classList.remove('otevreno');
  await anim(obr, [{ transform: 'none', opacity: 1 }, { transform: cil, opacity: cil === 'scale(.96)' ? 0 : 1 }], { duration: 420, easing: EASE });
  await new Promise(r => setTimeout(r, klid.matches ? 0 : 60));
  obr.getAnimations().forEach(x => x.cancel());
  dlg.close();
  dlg.classList.remove('animuje');
  a.focus({ preventScroll: true });
}

function galerie() {
  document.addEventListener('click', e => {
    const a = e.target.closest?.('.galerie a[data-srcset], a[data-vse]');
    if (!a || e.metaKey || e.ctrlKey || e.shiftKey || e.button) return;
    e.preventDefault();
    if (a.hasAttribute('data-vse')) {
      const prvni = a.closest('.udalost').querySelector('.galerie a[data-srcset]');
      if (prvni) otevri(prvni);
    } else otevri(a);
  });
}

odkryvani();
galerie();

// Same contract as the other modules, so hlavni.js can call it if it ever wants to: nothing to do per frame.
export function init() { return { tik() {} }; }
