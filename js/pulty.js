// The two desks: sound desk (#pult-zvuk) and lighting desk (#pult-svetla).
// Every value has a target (what the user asked for) and a position (where the weighted cap or dot really is);
// the shared state always gets the position, so sound, light and the visible cap agree.
import { show } from './show.js';
import { skladba, pripravVKlidu } from './zvuk.js';

const svetla = show.svetla;
const KANALY = [['bici', 'Bicí', 'bicí'], ['basa', 'Basa', 'basu'], ['kytara', 'Kytara', 'kytaru'], ['zpev', 'Zpěv', 'zpěv'], ['hlavni', 'Hlavní']];
const TAHACE = [['intenzita', 'Intenzita'], ['kour', 'Kouř'], ['rychlost', 'Rychlost']];
const NAZVY = { fial: 'fialová', teal: 'tyrkysová', orange: 'oranžová', bici: 'korálová', zluta: 'žlutá', basa: 'modrá', svetla: 'levandulová', kytara: 'zelená' };
const BARVY = [['fial', 'teal', 'orange'], ['orange', 'bici', 'zluta'], ['teal', 'basa'], ['fial', 'bici'], ['kytara', 'teal', 'zluta'], ['svetla', 'basa', 'fial']];
const POHYBY = [['stoji', 'Stojí', 3], ['houpani', 'Houpání', 3], ['kriz', 'Kříž', 2], ['vlna', 'Vlna', 4]];
const DILKU = 14, HLAV = 5, DVOJKLIK = 10;           // px, two quick presses further apart are two moves, not a double click

const omez = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v));
const blizko = (dt, k) => 1 - Math.exp(-dt * k);
const rgb = hex => [1, 3, 5].map(i => parseInt(hex.slice(i, i + 2), 16));

// Critically damped spring, stable for any dt.
function pruzina(s, cil, cas, dt) {
  const o = 2 / cas, x = o * dt, e = 1 / (1 + x + .48 * x * x + .235 * x * x * x), d = s.pos - cil, q = (s.v + o * d) * dt;
  s.v = (s.v - o * q) * e;
  s.pos = cil + (d + q) * e;
  if (Math.abs(s.pos - cil) < .0004 && Math.abs(s.v) < .004) { s.pos = cil; s.v = 0; }
}

// Angle of light head i of n (degrees) for the preset movements.
function uhel(pohyb, i, n, f) {
  if (pohyb === 'houpani') return Math.sin(f) * 24;
  if (pohyb === 'kriz') return (i < (n - 1) / 2 ? -1 : i > (n - 1) / 2 ? 1 : 0) * (27 + 17 * Math.sin(f));
  if (pohyb === 'vlna') return Math.sin(f * 1.3 - i * 1.05) * 24;
  return 0;
}

const stupnice = `<svg class="pu-stupnice" viewBox="0 0 40 100" preserveAspectRatio="none" aria-hidden="true"><path d="${Array.from({ length: 11 }, (_, i) => i % 5 ? `M5 ${i * 10}H12M28 ${i * 10}H35` : `M0 ${i * 10}H12M28 ${i * 10}H40`).join('')}"/></svg>`;
const cisla = '<div class="pu-cisla" aria-hidden="true"><i>10</i><i>5</i><i>0</i></div>';
const tahac = (id, popis, hodnota, vypln = '') => `<div class="pu-tah" data-tah="${id}">
  <input type="range" min="0" max="100" step="5" value="${Math.round(hodnota * 100)}" aria-label="${popis}" aria-orientation="vertical">
  <div class="pu-draha">${stupnice}${vypln ? '' : cisla}<i class="pu-drazka">${vypln}</i></div><div class="pu-jezdec"><i class="pu-cap"></i></div></div>`;
const hrajIkony = '<svg viewBox="0 0 24 24" aria-hidden="true"><path class="pu-ik-hraj" d="M8 5.500L18 12L8 18.500Z"/><path class="pu-ik-stop" d="M7 7H17V17H7Z"/><circle class="pu-ik-nacita" cx="12" cy="12" r="8" pathLength="100"/></svg>';
const srouby = n => Array.from({ length: n }, (_, i) => `<i class="pu-sroub s${i}"></i>`).join('');

export function init({ klid }) {
  const zvuk = document.querySelector('#pult-zvuk'), sv = document.querySelector('#pult-svetla');
  const casti = [];
  if (zvuk) casti.push(zvukovyPult(zvuk, klid));
  if (sv) casti.push(svetelnyPult(sv, klid));
  if (zvuk || sv) plovouciStop();
  drzPult([zvuk, sv].filter(Boolean));
  return { tik(t, dt) { for (const c of casti) c(t, dt); } };
}

// Turning a phone makes the page much shorter or longer, so the desk in view is brought back afterwards.
function drzPult(pulty) {
  const siroka = () => document.documentElement.clientWidth;   // innerWidth lies for a moment while a phone turns
  let kde = null, sirka = siroka(), drzi = null, konec = 0;
  const io = new IntersectionObserver(z => { for (const q of z) if (q.isIntersecting) kde = q.target; else if (kde === q.target) kde = null; }, { rootMargin: '-45% 0px 0px 0px', threshold: .5 });
  for (const p of pulty) io.observe(p);
  addEventListener('resize', () => {
    // the new height may come in a second step, so the same desk is held for a moment
    if (siroka() !== sirka) { sirka = siroka(); drzi = kde; konec = performance.now() + 700; }
    if (!drzi || performance.now() > konec) return;
    const p = drzi;
    // to the wrapper of the sound desk, the desk itself may be stuck somewhere along it
    const srovnej = () => (p.closest('.pult-draha') ?? p).scrollIntoView({ behavior: 'instant', block: 'start' });
    srovnej(); requestAnimationFrame(srovnej); setTimeout(srovnej, 300);
  });
}

// ---------- faders ----------
// One controller per desk: pointer, keyboard, weight and the motorised greeting.
function tahace(pult, klid, hodnoty, poZmene) {
  const vse = [...pult.querySelectorAll('.pu-tah')].map(el => {
    const klic = el.dataset.tah, input = el.querySelector('input'), vychozi = hodnoty[klic];
    const f = { klic, vychozi, cil: vychozi, pos: klid.matches ? vychozi : 0, v: 0, cas: .12, start: Infinity, ridi: false, drzi: false, psano: -1,
      jezdec: el.querySelector('.pu-jezdec'), vypln: el.querySelector('.pu-vypln') };
    const nastav = (v, cas) => {
      f.cil = omez(v); f.cas = cas; f.start = 0; f.ridi = true;
      input.value = Math.round(f.cil * 100);
      input.setAttribute('aria-valuetext', `${Math.round(f.cil * 100)} %`);
      poZmene(klic);
    };
    input.setAttribute('aria-valuetext', `${Math.round(vychozi * 100)} %`);
    input.addEventListener('input', () => nastav(input.value / 100, .07));

    let y0, p0, draha, yPred, tPred, rychlost, tuk = 0, yTuk = 0, hnul, klep = null;
    // A finger drags only the cap (touch-action in pulty.css). Next to it a swipe scrolls the page and a tap sends the cap there.
    el.addEventListener('pointerup', e => {
      if (!klep || e.pointerId !== klep.id) return;
      const { y } = klep; klep = null;
      if (Math.abs(e.clientY - y) > 8) return;
      const r = el.getBoundingClientRect(), cap = f.jezdec.firstElementChild.offsetHeight;
      input.focus({ preventScroll: true }); tuk = e.timeStamp; yTuk = e.clientY;
      nastav(1 - (e.clientY - r.top - cap / 2) / (r.height - cap), .1);
    });
    el.addEventListener('pointercancel', () => { klep = null; });
    el.addEventListener('pointerdown', e => {
      if (e.button || f.drzi) return;
      if (e.pointerType === 'touch' && !e.target.closest('.pu-cap')) { klep = { id: e.pointerId, y: e.clientY }; return; }
      e.preventDefault();                       // keep the page from selecting text, focus is moved by hand
      input.focus({ preventScroll: true });
      if (e.timeStamp - tuk < 340 && Math.abs(e.clientY - yTuk) < DVOJKLIK) { tuk = 0; nastav(f.vychozi, .16); return; }
      tuk = e.timeStamp; yTuk = e.clientY;
      const r = el.getBoundingClientRect(), cap = f.jezdec.firstElementChild.offsetHeight;
      draha = r.height - cap;
      const pod = omez(1 - (e.clientY - r.top - cap / 2) / draha);
      const naCapu = Math.abs(pod - f.pos) * draha < cap * .5 + 6;
      p0 = naCapu ? f.pos : pod; y0 = yPred = e.clientY; tPred = e.timeStamp; rychlost = 0; hnul = false;
      f.drzi = true; el.classList.add('drzi');
      el.setPointerCapture(e.pointerId);
      nastav(p0, naCapu ? .035 : .1);
    });
    el.addEventListener('pointermove', e => {
      if (!f.drzi) return;
      const dy = e.clientY - yPred, d = Math.max(1, e.timeStamp - tPred);
      if (!hnul && Math.abs(e.clientY - y0) < 3) return;
      hnul = true; tuk = 0;
      rychlost += (-dy / draha / d * 1000 - rychlost) * .5;
      yPred = e.clientY; tPred = e.timeStamp;
      nastav(p0 + (y0 - e.clientY) / draha, .035);
    });
    const pust = e => {
      if (!f.drzi) return;
      f.drzi = false; el.classList.remove('drzi');
      // A cap let go in motion coasts a little further before friction stops it.
      if (hnul && !klid.matches && e.type === 'pointerup' && e.timeStamp - tPred < 60 && Math.abs(rychlost) > .5) nastav(f.cil + omez(rychlost * .04, -.12, .12), .09);
    };
    for (const u of ['pointerup', 'pointercancel', 'lostpointercapture']) el.addEventListener(u, pust);
    return f;
  });

  return {
    // How far the greeting has raised a fader (0..1), so that its meter does not show signal under a closed cap.
    zdvih(klic) { const f = vse.find(x => x.klic === klic); return !f || f.ridi || !f.cil ? 1 : omez(f.pos / f.cil); },
    // The desk got power: caps rise to their defaults one after another. Only the picture moves, the values were valid all along.
    uvitej(t) { vse.forEach((f, i) => { if (!f.ridi) { f.start = t + .15 + i * .13; f.cas = .2; } }); },
    tik(t, dt) {
      for (const f of vse) {
        if (t >= f.start && f.pos !== f.cil) klid.matches ? (f.pos = f.cil, f.v = 0) : pruzina(f, f.cil, f.cas, dt);
        if (f.pos === f.psano) continue;
        f.psano = f.pos;
        f.jezdec.style.transform = `translateY(${-f.pos * 100}%)`;
        if (f.vypln) f.vypln.style.transform = `scaleY(${f.pos})`;
        if (f.ridi) hodnoty[f.klic] = omez(f.pos);
      }
    },
  };
}

// Switches the desk on once it is on screen and the stage has power. Should the cable never arrive, it switches on anyway.
function zapinani(pult, klid, zapni) {
  const s = { vidi: false, hotovo: false };
  let cekal = 0;
  new IntersectionObserver(z => { s.vidi = z.at(-1).isIntersecting; }, { rootMargin: '-2px' }).observe(pult);   // a desk just touching the edge does not count
  let dost = false;
  new IntersectionObserver(z => { dost = z.at(-1).isIntersecting; }, { threshold: .45 }).observe(pult);
  s.tik = (t, dt) => {
    if (s.hotovo) return;
    if (dost) cekal += dt;
    if (klid.matches || (dost && (show.zapojeno || cekal > 2.5))) { s.hotovo = true; pult.classList.add('pod-proudem'); zapni(t); }
  };
  return s;
}

// The same play button is on both desks, so the band can be started and stopped wherever the visitor stands.
function hrajTlacitko(pult) {
  const b = pult.querySelector('.pu-hraj'), napis = b.querySelector('span');
  b.addEventListener('click', () => {
    // On a dark stage the press plugs it in at once (kabel.js) and the count-in follows the final hit of the power-up.
    // Emitted synchronously, audio needs the user gesture.
    const pockej = show.naplno || show.hraje ? null : new Promise(r => { show.on('naplno', r); setTimeout(r, 4500); });
    show.emit('hrat', { pult: true, pockej });
  });
  show.on('hraje', (d = {}) => {
    const hraje = d.hraje ?? show.hraje;
    b.dataset.stav = d.nacita ? 'nacita' : hraje ? 'hraje' : 'stoji';
    b.setAttribute('aria-busy', !!d.nacita);
    napis.textContent = d.nacita ? 'Načítám' : hraje ? 'Zastavit kapelu' : 'Pustit kapelu';
  });
  b.dataset.stav = show.hraje ? 'hraje' : 'stoji';
}

// ---------- floating stop ----------
function plovouciStop() {
  // The band may play anywhere on the page (the microphone starts it above the stage, and it goes on down to the contact),
  // so there is a way to stop it wherever no play button of the desks is on screen.
  const stop = document.createElement('button');
  stop.type = 'button'; stop.className = 'pu-stop'; stop.title = 'Zastavit kapelu'; stop.inert = true;
  stop.setAttribute('aria-label', 'Zastavit kapelu');
  stop.innerHTML = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M7 7H17V17H7Z"/></svg>';
  document.body.append(stop);
  let pryc = false;
  const ukazStop = () => {
    const je = show.hraje && pryc;
    if (!je && document.activeElement === stop) {      // do not drop the keyboard user, go on from the heading in view
      const nadpisy = [...document.querySelectorAll('main h2')].filter(h => getComputedStyle(h).visibility === 'visible'), cil = nadpisy.findLast(h => h.getBoundingClientRect().top < innerHeight * .7) ?? nadpisy[0];
      if (cil) { cil.tabIndex = -1; cil.focus({ preventScroll: true }); }
    }
    stop.classList.toggle('je', je); stop.inert = !je;
  };
  stop.addEventListener('click', () => show.emit('hrat'));
  show.on('hraje', ukazStop);
  const videt = new Map([...document.querySelectorAll('.pu-hraj')].map(b => [b, false]));
  const io = new IntersectionObserver(z => { for (const q of z) videt.set(q.target, q.isIntersecting); pryc = ![...videt.values()].includes(true); ukazStop(); }, { rootMargin: '-25% 0px 0px 0px', threshold: .6 });   // the top belongs to the sticky stage
  for (const b of videt.keys()) io.observe(b);
  // at the end of the page it steps up from the footer to the floor of the contact
  const pata = document.querySelector('footer');
  if (pata) new IntersectionObserver(z => stop.classList.toggle('nad-patou', z.at(-1).isIntersecting), { rootMargin: '0px 0px -40px 0px' }).observe(pata);
}

// ---------- sound desk ----------
function zvukovyPult(pult, klid) {
  pult.innerHTML = `${srouby(4)}
  <div class="pu-text"><h2>Teď zvučíte vy</h2><p class="pu-veta">Pusťte kapelu a srovnejte nástroje. V publiku každý poslouchá ten svůj.</p><p class="pu-chyba" role="status"></p>
    <button type="button" class="pu-hraj">${hrajIkony}<span>Pustit kapelu</span></button></div>
  <div class="pu-kanaly" role="group" aria-label="Zvukový pult">${KANALY.map(([k, nazev, koho]) => `<div class="pu-kanal" data-kanal="${k}">
    <div class="pu-tahy">${tahac(k, `Hlasitost: ${nazev.toLowerCase()}`, show.fader[k])}<div class="pu-vu" aria-hidden="true">${'<i></i>'.repeat(DILKU)}</div></div>
    ${koho ? `<button type="button" class="pu-klapka pu-mute" aria-pressed="${show.mute[k]}" aria-label="Ztlumit ${koho}" title="Ztlumit ${koho}"><span><svg viewBox="0 0 32 24" aria-hidden="true"><path d="M5 9H9L15 4V20L9 15H5Z"/><path class="pu-zni" d="M20 8.500A5 5 0 0 1 20 15.500M24 5A10 10 0 0 1 24 19"/><path class="pu-nezni" d="M21 9L27 15M27 9L21 15"/></svg></span></button>` : ''}
    <div class="pu-stitek" aria-hidden="true">${nazev}</div></div>`).join('')}</div>
  <div class="pu-celo"><a class="pu-dal" href="#pult-svetla"><span>Dál ke světlům</span><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 4V19M5 12.500L12 19.500L19 12.500"/></svg></a></div>`;

  const tahy = tahace(pult, klid, show.fader, k => show.emit('zmena', { klic: 'fader.' + k }));
  const stav = zapinani(pult, klid, t => tahy.uvitej(t));
  const chystej = pripravVKlidu(() => stav.hotovo && show.naplno);   // after the power-up, not during it

  for (const b of pult.querySelectorAll('.pu-mute')) {
    const k = b.closest('.pu-kanal').dataset.kanal;
    b.addEventListener('click', () => {
      show.mute[k] = !show.mute[k];
      b.setAttribute('aria-pressed', show.mute[k]);
      show.emit('zmena', { klic: 'mute.' + k });
    });
  }

  hrajTlacitko(pult);
  const chyba = pult.querySelector('.pu-chyba');
  show.on('hraje', (d = {}) => {
    chyba.textContent = d.chyba ? 'Zvuk se nepodařilo spustit. Zkuste to znovu.' : '';
    pult.classList.toggle('ma-chybu', !!d.chyba);
  });

  // The crew's own recording is named while it plays.
  const veta = pult.querySelector('.pu-veta'), puvodni = veta.textContent;
  show.on('hraje', ({ hraje } = {}) => { veta.textContent = hraje && skladba.nazev ? `Hraje ${[skladba.nazev, skladba.autor].filter(Boolean).join(', ')}` : puvodni; });

  const metry = [...pult.querySelectorAll('.pu-kanal')].map(el => ({ k: el.dataset.kanal, led: [...el.querySelectorAll('.pu-vu i')].reverse(), v: 0, spicka: 0, drzi: 0, sviti: 0, tecka: -1 }));
  return (t, dt) => {
    stav.tik(t, dt);
    tahy.tik(t, dt);
    chystej(dt);
    if (!stav.vidi) return;
    for (const m of metry) {
      const u = stav.hotovo ? omez(show.uroven[m.k] || 0) * tahy.zdvih(m.k) : 0;
      m.v = u > m.v ? m.v + (u - m.v) * blizko(dt, 45) : Math.max(u, m.v - dt * 1.5);   // fast attack, steady fall
      if (m.v >= m.spicka) { m.spicka = m.v; m.drzi = .9; } else if ((m.drzi -= dt) < 0) m.spicka = Math.max(m.v, m.spicka - dt * .7);
      const n = Math.round(m.v * DILKU), s = Math.ceil(m.spicka * DILKU - .5) - 1;
      if (n === m.sviti && s === m.tecka) continue;
      m.sviti = n; m.tecka = s;
      m.led.forEach((l, i) => { const on = i < n || i === s; if (l._on !== on) { l._on = on; l.classList.toggle('on', on); } });
    }
  };
}

// ---------- lighting desk ----------
function svetelnyPult(pult, klid) {
  const css = getComputedStyle(document.documentElement), barva = n => css.getPropertyValue('--' + n).trim();
  const sady = BARVY.map(s => s.map(barva));
  const pruhy = s => `linear-gradient(105deg,${s.map((c, i) => `${c} ${i * 100 / s.length}% ${(i + 1) * 100 / s.length}%`).join(',')})`;
  const shoda = s => s.join() === svetla.barvy.join();
  const paprsek = (x, y, l) => `<path data-x="${x}" data-y="${y}" d="M${x} ${y}V${y + l}"/>`;
  const obrazek = n => `<svg viewBox="0 0 48 30" aria-hidden="true"><path d="M5 4H43"/>${Array.from({ length: n }, (_, i) => paprsek(24 + (i - (n - 1) / 2) * (n > 3 ? 9.5 : n > 2 ? 12 : 16), 4, 20)).join('')}</svg>`;

  pult.innerHTML = `${srouby(4)}
  <div class="pu-text"><h2>A taky svítíte</h2><p>Vyberte barvy a pohyb, nebo namiřte světla rukou. Třeba do publika.</p>
    <button type="button" class="pu-hraj">${hrajIkony}<span>Pustit kapelu</span></button></div>
  <div class="pu-ovladani" role="group" aria-label="Světelný pult">
    <div class="pu-trojice">${TAHACE.map(([k, n]) => `<div class="pu-sloupek">${tahac(k, n, svetla[k], '<b class="pu-vypln"></b>')}<span class="pu-popis" aria-hidden="true">${n}</span></div>`).join('')}</div>
    <div class="pu-sklo">
      <div class="pu-barvy" role="group" aria-label="Barvy">${sady.map((s, i) => { const n = BARVY[i].map(b => NAZVY[b]).join(', '); return `<button type="button" class="pu-klapka pu-barva" aria-pressed="${shoda(s)}" aria-label="${n}" title="${n}"><span style="background:${pruhy(s)}"></span></button>`; }).join('')}</div>
      <div class="pu-pohyby" role="group" aria-label="Pohyb">${POHYBY.map(([k, n, p]) => `<button type="button" class="pu-klapka pu-pohyb" data-pohyb="${k}" aria-pressed="${svetla.pohyb === k}"><span>${obrazek(p)}${n}</span></button>`).join('')}</div>
      <div class="pu-xy" role="slider" tabindex="0" aria-label="Míření světel, šipkami do všech stran" aria-valuemin="0" aria-valuemax="100">
        <svg viewBox="0 0 160 100" preserveAspectRatio="none" aria-hidden="true"><defs>${Array.from({ length: HLAV }, (_, i) => `<linearGradient id="pu-g${i}" gradientUnits="userSpaceOnUse" x1="0" y1="14" x2="0" y2="96"><stop stop-opacity=".95"/><stop offset="1" stop-opacity=".12"/></linearGradient>`).join('')}</defs>
          <g class="pu-svazky">${Array.from({ length: HLAV }, (_, i) => `<path fill="url(#pu-g${i})"/>`).join('')}</g>
          <path class="pu-portal" d="M8 94V8H152V94"/><path class="pu-hlavy" d="${Array.from({ length: HLAV }, (_, i) => `M${32 + i * 24} 14v.01`).join('')}"/></svg>
        <svg class="pu-kapela" viewBox="0 0 560 160" aria-hidden="true"><path d="M30 156H530M205 152V40M355 152V40M170 38H240M320 38H390"/><rect x="60" y="70" width="80" height="86" rx="10"/><rect x="420" y="70" width="80" height="86" rx="10"/><circle cx="100" cy="116" r="18"/><circle cx="460" cy="116" r="18"/><rect x="222" y="48" width="50" height="38" rx="8"/><rect x="288" y="48" width="50" height="38" rx="8"/><circle cx="280" cy="114" r="40"/></svg>
        <div class="pu-mir"><i class="pu-uchop"></i><svg viewBox="0 0 48 48" aria-hidden="true"><circle cx="24" cy="24" r="9"/><path d="M24 24v.01M20 7L24 3L28 7M20 41L24 45L28 41M7 20L3 24L7 28M41 20L45 24L41 28"/></svg></div></div>
    </div>
    <div class="pu-akce">
      <button type="button" class="pu-klapka pu-prepinac" data-prep="doRytmu" aria-pressed="${svetla.doRytmu}"><span><i class="pu-led"></i>Do rytmu</span></button>
      <button type="button" class="pu-klapka pu-prepinac" data-prep="blackout" aria-pressed="${svetla.blackout}"><span><i class="pu-led"></i>Blackout</span></button>
      <button type="button" class="pu-klapka pu-oslnit"><span><b class="pu-zar"></b><svg viewBox="0 0 64 32" aria-hidden="true"><circle cx="16" cy="16" r="12"/><circle cx="48" cy="16" r="12"/><circle class="pu-vlakno" cx="16" cy="16" r="5"/><circle class="pu-vlakno" cx="48" cy="16" r="5"/></svg>Oslnit</span></button>
    </div>
  </div>
  <div class="pu-celo"><div class="pu-vystup"><span>Výstup</span><i class="zdirka" data-zdirka="vystup"></i></div></div>`;

  const $ = s => pult.querySelector(s), $$ = s => [...pult.querySelectorAll(s)];
  const zmena = klic => show.emit('zmena', { klic: 'svetla.' + klic });
  hrajTlacitko(pult);
  const tahy = tahace(pult, klid, svetla, zmena);
  const stav = zapinani(pult, klid, t => tahy.uvitej(t));

  // colour presets
  const barvy = $$('.pu-barva');
  barvy.forEach((b, i) => b.addEventListener('click', () => {
    svetla.barvy = [...sady[i]];
    barvy.forEach(x => x.setAttribute('aria-pressed', x === b));
    zmena('barvy');
  }));

  // movement
  const pohyby = $$('.pu-pohyb'), xy = $('.pu-xy');
  const nastavPohyb = p => {
    if (svetla.pohyb === p) return;
    svetla.pohyb = p;
    pohyby.forEach(x => x.setAttribute('aria-pressed', x.dataset.pohyb === p));
    xy.classList.toggle('rucne', p === 'rucne');
    zmena('pohyb');
  };
  pohyby.forEach(b => b.addEventListener('click', () => nastavPohyb(b.dataset.pohyb)));
  xy.classList.toggle('rucne', svetla.pohyb === 'rucne');

  // aiming pad
  const mir = $('.pu-mir'), cil = { ...svetla.mireni }, sx = { pos: cil.x, v: 0 }, sy = { pos: cil.y, v: 0 };
  let tahne = false, mirCas = .05;
  const popisMireni = () => {
    xy.setAttribute('aria-valuenow', Math.round(cil.x * 100));
    xy.setAttribute('aria-valuetext', `vodorovně ${Math.round(cil.x * 100)} %, svisle ${Math.round(cil.y * 100)} %`);
  };
  const mir2 = (x, y, cas) => { cil.x = omez(x); cil.y = omez(y); mirCas = cas; nastavPohyb('rucne'); popisMireni(); zmena('mireni'); };
  popisMireni();
  let ram, xyTuk = 0, xyX = 0, xyY = 0, ceka = null;
  const zamer = (e, cas) => mir2((e.clientX - ram.left) / ram.width, (e.clientY - ram.top) / ram.height, cas);
  const chyt = e => { ram = xy.getBoundingClientRect(); tahne = true; xy.classList.add('drzi'); xy.setPointerCapture(e.pointerId); zamer(e, .1); };
  xy.addEventListener('pointerdown', e => {
    if (e.button || tahne) return;
    // A finger off the mark may be on its way down the page: wait whether it taps, goes sideways (then it aims) or scrolls (pointercancel).
    if (e.pointerType === 'touch' && !e.target.closest('.pu-uchop')) { ceka = { id: e.pointerId, x: e.clientX, y: e.clientY }; return; }
    e.preventDefault(); xy.focus({ preventScroll: true });
    if (e.timeStamp - xyTuk < 340 && Math.hypot(e.clientX - xyX, e.clientY - xyY) < DVOJKLIK) { xyTuk = 0; mir2(.5, .6, .14); return; }
    xyTuk = e.timeStamp; xyX = e.clientX; xyY = e.clientY;
    chyt(e);
  });
  xy.addEventListener('pointermove', e => {
    if (ceka?.id === e.pointerId) { const dx = Math.abs(e.clientX - ceka.x); if (dx > 6 && dx > Math.abs(e.clientY - ceka.y)) { ceka = null; chyt(e); } return; }
    if (!tahne) return;
    if (Math.hypot(e.movementX, e.movementY) > 1) xyTuk = 0;
    zamer(e, .06);
  });
  xy.addEventListener('pointerup', e => {
    if (ceka?.id === e.pointerId && Math.hypot(e.clientX - ceka.x, e.clientY - ceka.y) < 9) { ram = xy.getBoundingClientRect(); xyTuk = e.timeStamp; xyX = e.clientX; xyY = e.clientY; zamer(e, .1); }
    ceka = null;
  });
  xy.addEventListener('pointercancel', () => { ceka = null; });
  for (const u of ['pointerup', 'pointercancel', 'lostpointercapture']) xy.addEventListener(u, () => { tahne = false; xy.classList.remove('drzi'); });
  xy.addEventListener('keydown', e => {
    const s = e.shiftKey ? .15 : .05, k = { ArrowLeft: [-s, 0], ArrowRight: [s, 0], ArrowUp: [0, -s], ArrowDown: [0, s] }[e.key];
    if (e.key === 'Home') mir2(.5, .6, .12); else if (k) mir2(cil.x + k[0], cil.y + k[1], .1); else return;
    e.preventDefault();
  });

  // switches; blackout reaches the lights at most four times a second (two flashes), so hammering it cannot strobe the stage
  const prep = Object.fromEntries($$('.pu-prepinac').map(b => [b.dataset.prep, b]));
  let chceTmu = svetla.blackout, tmaOd = 1;
  prep.doRytmu.addEventListener('click', () => { svetla.doRytmu = !svetla.doRytmu; prep.doRytmu.setAttribute('aria-pressed', svetla.doRytmu); zmena('doRytmu'); });
  prep.blackout.addEventListener('click', () => { chceTmu = !chceTmu; prep.blackout.setAttribute('aria-pressed', chceTmu); });

  // Blinder: smooth attack, slow decay, and at least .55 s between two attacks, so never more than two flashes in any second.
  const oslnit = $('.pu-oslnit'), zar = $('.pu-zar'), vlakna = $$('.pu-vlakno');
  let drzi = false, chce = false, roste = false, odRustu = 1, blPsano = -1;
  const stisk = () => { drzi = chce = true; }, uvolni = () => { drzi = false; };
  let zUkazatele = false;
  oslnit.addEventListener('pointerdown', e => { if (e.button) return; zUkazatele = true; stisk(); });
  for (const u of ['pointerup', 'pointercancel', 'pointerleave', 'blur']) oslnit.addEventListener(u, uvolni);
  for (const u of ['pointercancel', 'pointerleave', 'blur']) oslnit.addEventListener(u, () => { zUkazatele = false; });   // no click will follow
  addEventListener('blur', uvolni);
  oslnit.addEventListener('contextmenu', e => e.preventDefault());
  oslnit.addEventListener('keydown', e => { if (!e.repeat && (e.key === ' ' || e.key === 'Enter')) { zUkazatele = true; stisk(); } });
  oslnit.addEventListener('keyup', uvolni);
  oslnit.addEventListener('click', () => { if (!zUkazatele) chce = true; zUkazatele = false; });   // assistive technology sends only a click
  function blinder(dt) {
    odRustu += dt;
    const vrch = klid.matches ? .5 : 1;
    if (chce && odRustu >= .55) { chce = false; roste = true; odRustu = 0; }
    if (roste) {
      svetla.blinder += (vrch * 1.03 - svetla.blinder) * blizko(dt, klid.matches ? 9 : 20);
      if (svetla.blinder >= vrch) { svetla.blinder = vrch; if (!drzi) roste = false; }
    } else if (svetla.blinder > 0) {
      svetla.blinder *= Math.exp(-dt * 3.4);
      if (svetla.blinder < .004) svetla.blinder = 0;
    }
    if (svetla.blinder === blPsano) return;
    blPsano = svetla.blinder;
    zar.style.opacity = blPsano;
    for (const v of vlakna) v.style.transform = `scale(${1 + blPsano * .8})`;
  }

  const kresby = POHYBY.map(([k], j) => ({ k, cary: [...pohyby[j].querySelectorAll('[data-x]')].map(p => ({ p, x: +p.dataset.x, y: +p.dataset.y })) }));
  const led = prep.doRytmu.querySelector('.pu-led');
  const svazky = $$('.pu-svazky path').map((p, i) => ({ p, stopy: $$(`#pu-g${i} stop`), x: 32 + i * 24, kx: 32 + i * 24, ky: 88, c: rgb(svetla.barvy[i % svetla.barvy.length]), fill: '' }));
  const skupina = $('.pu-svazky');
  let faze = .9, jas = 0, jasPsano = -1, ledPsano = -1;

  return (t, dt) => {
    stav.tik(t, dt);
    tahy.tik(t, dt);
    blinder(dt);
    tmaOd += dt;
    if (chceTmu !== svetla.blackout && tmaOd >= .25) { svetla.blackout = chceTmu; tmaOd = 0; zmena('blackout'); }
    if (sx.pos !== cil.x || sy.pos !== cil.y) {
      if (klid.matches) { sx.pos = cil.x; sy.pos = cil.y; } else { pruzina(sx, cil.x, mirCas, dt); pruzina(sy, cil.y, mirCas, dt); }
      svetla.mireni.x = omez(sx.pos); svetla.mireni.y = omez(sy.pos);
      mir.style.transform = `translate(${sx.pos * 100}%,${sy.pos * 100}%)`;
    } else if (!mir.style.transform) mir.style.transform = `translate(${cil.x * 100}%,${cil.y * 100}%)`;
    if (!stav.vidi) return;

    if (!klid.matches) faze += dt * (.5 + svetla.rychlost * 3);
    for (const { k, cary } of kresby) cary.forEach((c, i) => {
      const a = uhel(k, i, cary.length, faze);
      if (a !== c.a) { c.a = a; c.p.setAttribute('transform', `rotate(${a.toFixed(2)} ${c.x} ${c.y})`); }
    });
    // the miniature stage follows the same movement, colours and brightness
    const bl = klid.matches ? 1 : blizko(dt, 9), rucne = svetla.pohyb === 'rucne';
    svazky.forEach((s, i) => {
      let x, y;
      if (rucne) { x = sx.pos * 160; y = Math.max(20, sy.pos * 100); }
      else { const a = uhel(svetla.pohyb, i, HLAV, faze) * Math.PI / 180; x = s.x + Math.sin(-a) * 78; y = 14 + Math.cos(a) * 78; }
      s.kx += (x - s.kx) * bl; s.ky += (y - s.ky) * bl;
      const dx = s.kx - s.x, dy = s.ky - 14, l = Math.hypot(dx, dy) || 1, nx = -dy / l * 9, ny = dx / l * 9;
      s.p.setAttribute('d', `M${s.x} 14L${(s.kx + nx).toFixed(1)} ${(s.ky + ny).toFixed(1)}L${(s.kx - nx).toFixed(1)} ${(s.ky - ny).toFixed(1)}Z`);
      const c = rgb(svetla.barvy[i % svetla.barvy.length]);
      s.c = s.c.map((v, j) => Math.abs(c[j] - v) < 1 ? c[j] : v + (c[j] - v) * bl);
      const fill = `rgb(${s.c.map(Math.round)})`;
      if (fill !== s.fill) { s.fill = fill; for (const z of s.stopy) z.setAttribute('stop-color', fill); }
    });
    const j = stav.hotovo && !svetla.blackout ? svetla.intenzita : 0;
    jas += (j - jas) * (klid.matches ? 1 : blizko(dt, 9));
    if (Math.abs(jas - jasPsano) > .003) { jasPsano = jas; skupina.style.opacity = (jas * .85).toFixed(3); }
    const l = svetla.doRytmu ? .55 + .45 * omez(show.puls) : 0;
    if (Math.abs(l - ledPsano) > .01) { ledPsano = l; led.style.setProperty('--sviti', l.toFixed(2)); }
  };
}
