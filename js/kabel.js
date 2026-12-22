// The cable: the logo writes itself, the K leg leaves the logo as a cable and leads the visitor through the page.
// Routes are measured from the live DOM in sestav() and sampled there; tik() only does arithmetic and writes a few attributes.
import { show } from './show.js';
import { SZ } from './tvary.js';
import { pohyb } from './pohyb.js';

const NS = 'http://www.w3.org/2000/svg';
const PI = Math.PI, INK = 'var(--ink)', ZLUTA = 'var(--zluta)', BILA = '#fff';
const JEDN = 36;                       // the plug is drawn for a cable 36 units thick
const CELO = 58, DRIK = 58;            // plug units: front of the body, length of the metal part
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const hladce = v => (v = clamp(v, 0, 1), v * v * (3 - 2 * v));
const z1 = v => Math.round(v * 10) / 10;
const el = (jmeno, atr = {}, rodic) => {
  const e = document.createElementNS(NS, jmeno);
  for (const k in atr) e.setAttribute(k, atr[k]);
  rodic?.append(e);
  return e;
};

// Exact step of a damped spring towards `cil`: same motion at any frame rate, never explodes.
function pruzina(s, cil, w, z, dt) {
  const x = s.x - cil, v = s.v;
  if (z < .999) {
    const wd = w * Math.sqrt(1 - z * z), e = Math.exp(-z * w * dt), c = Math.cos(wd * dt), q = Math.sin(wd * dt), b = (v + z * w * x) / wd;
    s.x = cil + e * (x * c + b * q);
    s.v = e * (v * c - (z * w * b + wd * x) * q);
  } else {
    const e = Math.exp(-w * dt), b = v + w * x;
    s.x = cil + (x + b * dt) * e;
    s.v = (v - w * b * dt) * e;
  }
}

// Path builder. The direction is carried along, so every next piece leaves tangentially.
class Cesta {
  constructor(x, y, dx, dy) { this.x = x; this.y = y; this.dx = dx; this.dy = dy; this.px = [x]; this.py = [y]; this.pl = [0]; }
  get L() { return this.pl.at(-1); }
  bod(x, y) {
    const l = Math.hypot(x - this.x, y - this.y);
    if (l < .01) return;
    this.px.push(x); this.py.push(y); this.pl.push(this.L + l); this.x = x; this.y = y;
  }
  rovne(x, y) {
    const l = Math.hypot(x - this.x, y - this.y);
    if (l > .01) { this.dx = (x - this.x) / l; this.dy = (y - this.y) / l; this.bod(x, y); }
    return this;
  }
  vpred(d) { return d > 0 ? this.rovne(this.x + this.dx * d, this.y + this.dy * d) : this; }
  krivka(x, y, dx, dy, a, b = a) {
    const x0 = this.x, y0 = this.y, x1 = x0 + this.dx * a, y1 = y0 + this.dy * a, x2 = x - dx * b, y2 = y - dy * b;
    for (let i = 1; i <= 64; i++) { const t = i / 64, u = 1 - t, A = u * u * u, B = 3 * u * u * t, C = 3 * u * t * t, D = t * t * t; this.bod(A * x0 + B * x1 + C * x2 + D * x, A * y0 + B * y1 + C * y2 + D * y); }
    this.dx = dx; this.dy = dy;
    return this;
  }
  oblouk(cx, cy, r, a0, a1) {
    for (let i = 1; i <= 48; i++) { const a = a0 + (a1 - a0) * i / 48; this.bod(cx + Math.cos(a) * r, cy + Math.sin(a) * r); }
    const s = Math.sign(a1 - a0);
    this.dx = -Math.sin(a1) * s; this.dy = Math.cos(a1) * s;
    return this;
  }
  // Straight to a corner, round it with radius-like r, and leave towards (x2, y2).
  roh(x, y, x2, y2, r) {
    const l1 = Math.hypot(x - this.x, y - this.y) || 1, l2 = Math.hypot(x2 - x, y2 - y) || 1;
    const ax = x - (x - this.x) / l1 * r, ay = y - (y - this.y) / l1 * r, dx = (x2 - x) / l2, dy = (y2 - y) / l2;
    this.rovne(ax, ay);
    for (let i = 1; i <= 10; i++) { const t = i / 10, u = 1 - t; this.bod(u * u * ax + 2 * u * t * x + t * t * (x + dx * r), u * u * ay + 2 * u * t * y + t * t * (y + dy * r)); }
    this.dx = dx; this.dy = dy;
    return this;
  }
  // Down -> down with a sideways shift. Stays inside its own band of y, so it never touches what is above or below.
  esko(x, y, W) {
    const dx = x - this.x, h = y - this.y, s = Math.sign(dx), R = 1.35 * W, treba = Math.sqrt(2 * Math.abs(dx) * R / 3);
    if (h < 2 || Math.abs(dx) < 1) return this.rovne(x, y);
    if (treba <= h) return this.krivka(x, y, 0, 1, Math.max(treba, h * .62));
    const r = Math.min(h / 2, Math.abs(dx) / 2), x0 = this.x, y0 = this.y;
    this.oblouk(x0 + s * r, y0 + (h / 2 - r) + r, r, s > 0 ? PI : 0, PI / 2);
    this.rovne(x - s * r, y0 + h / 2);
    return this.oblouk(x - s * r, y0 + h / 2 + r, r, -PI / 2, s > 0 ? 0 : -PI).rovne(x, y);
  }
}

export function init({ klid }) {
  const kabel = document.getElementById('kabel'), hlavni = document.querySelector('main'), prazdny = { tik() {} };
  if (!kabel || !hlavni) return prazdny;
  const $ = s => document.querySelector(s);

  // ------------------------------------------------------------------ logo
  const logoEl = $('#logo');
  let logo = null;                                  // timeline of the writing
  if (logoEl) {
    logoEl.innerHTML = SZ.logoSvg();
    const tahy = [...logoEl.querySelectorAll('.z')], pismena = [...logoEl.querySelectorAll('.s')];
    // The K arm is written towards the stem, so the pen goes on into the leg and out of the logo without lifting.
    const zdvih = 90, kusy = []; let l = 0;
    tahy.forEach((e, i) => { const d = e.getTotalLength(); kusy.push({ e, od: l, d, zpet: i === 2 }); l += d + (i < 2 ? zdvih : 0); });
    logo = { t: 0, kusy, pismena, L: l, hotovo: false };
    if (!klid.matches) for (const e of [...tahy, ...pismena]) { e.style.strokeDasharray = '1 2'; e.style.visibility = 'hidden'; }
  }
  const pisLogo = dt => {                           // returns true in the frame the leg is finished
    if (!logo || logo.hotovo) return false;
    logo.t += dt;
    const u = (logo.t - .25) / pohyb.psani, pero = logo.L * clamp(u, 0, 1) ** 1.3;
    for (const k of logo.kusy) {
      const f = clamp((pero - k.od) / k.d, 0, 1);
      k.e.style.visibility = f > 0 ? '' : 'hidden';
      k.e.style.strokeDashoffset = k.zpet ? f - 1 : 1 - f;
    }
    let vse = u >= 1;
    logo.pismena.forEach((e, i) => {
      const f = hladce((logo.t - .25 - pohyb.psani * .72 - i * .075) / .5);
      e.style.visibility = f > 0 ? '' : 'hidden';
      e.style.strokeDashoffset = 1 - f;
      if (f < 1) vse = false;
    });
    if (vse) dopisLogo();
    return u >= 1;
  };
  const dopisLogo = () => {
    if (!logo) return;
    logo.hotovo = true;
    for (const e of [...logo.kusy.map(k => k.e), ...logo.pismena]) e.removeAttribute('style');
  };

  // ------------------------------------------------------------------ drawing layers
  kabel.setAttribute('fill', 'none');
  let gid = 0;
  const novaVrstva = svg => {
    const g = el('g', { 'stroke-linecap': 'round', 'stroke-linejoin': 'round', fill: 'none' }, svg);
    const v = { svg, g, vidi: null };
    v.vydut = el('path', { style: 'display:none' }, g);
    v.telo = el('path', {}, g);
    v.jadro = el('path', { style: 'display:none' }, g);
    v.konce = el('g', {}, g);
    return v;
  };
  const kresliKonektor = (rodic, svetly) => {
    const id = 'kab' + (++gid), g = el('g', { style: 'display:none' }, rodic);
    g.innerHTML = `<clipPath id="${id}"><rect x="-40" y="-40" width="400" height="80" rx="9"/></clipPath>
      <g clip-path="url(#${id})"><path d="M54 -9.500H98C101 -9.500 101 -5.500 104 -5.500C107 -5.500 107 -8 110 -7L117 -1.500Q118.500 0 117 1.500L110 7C107 8 107 5.500 104 5.500C101 5.500 101 9.500 98 9.500H54Z" fill="${BILA}" stroke="${INK}" stroke-width="6"/>
      <path d="M77 -9V9M90 -9V9" stroke="${INK}" stroke-width="5.500" stroke-linecap="butt"/></g>
      <rect class="krk" x="-15" y="-21.500" width="26" height="43" rx="8" fill="${svetly ? ZLUTA : INK}"/>
      <rect x="0" y="-26" width="${CELO}" height="52" rx="10" fill="${BILA}" stroke="${INK}" stroke-width="7"/>
      <path d="M14 -11V11M28 -11V11" stroke="${INK}" stroke-width="6"/>`;
    return { g, rez: g.querySelector('rect'), krk: g.querySelector('.krk'), sirka: 400 };
  };
  // The socket hides the metal behind the centre of its hole.
  const rezKonektor = (k, w) => { w = z1(w); if (w !== k.sirka) { k.sirka = w; k.rez.setAttribute('width', w + 40); } };

  const defs = el('defs', {}, kabel), pod = el('g', { 'stroke-linecap': 'round', 'stroke-linejoin': 'round' }, kabel);
  const okno = (id) => { const c = el('clipPath', { id }, defs); return el('rect', { x: -50, y: 0, width: 10, height: 10 }, c); };
  const strih1 = okno('kabel-strih1'), strih2 = okno('kabel-strih2');
  const [prechod, opak] = ['kabel-barva', 'kabel-opak'].map(id => el('linearGradient', { id, gradientUnits: 'userSpaceOnUse', x1: 0, x2: 0, y1: 0, y2: 1 }, defs));
  const mk = trida => el('svg', { class: trida, 'aria-hidden': 'true' });
  const svgOcas = mk('kabel-ocas'), svgVyvod = mk('kabel-vyvod'), svgVrch = mk('kabel-vrch');
  kabel.after(svgVrch);

  const usek = (vrstvy, svetla) => ({
    vrstvy, on: false, cur: { x: 0, v: 0 }, bok: { x: 0, v: 0 }, uhel: { x: 0, v: 0 }, stav: 'volny', faze: 0, odraz: { x: 0, v: 0 }, blend: 0, podpis: '',
    konektory: vrstvy.map((v, i) => kresliKonektor(v.konce, svetla[i])),
  });
  const vDoc1 = novaVrstva(kabel), vOcas = novaVrstva(svgOcas), vVyvod = novaVrstva(svgVyvod), vDoc2 = novaVrstva(kabel);
  vDoc1.g.setAttribute('clip-path', 'url(#kabel-strih1)');
  vDoc2.g.setAttribute('clip-path', 'url(#kabel-strih2)');
  const A = usek([vDoc1, vOcas], [false, true]), B = usek([vVyvod, vDoc2], [false, false]);
  const pocatky = B.vrstvy.map(v => { const k = kresliKonektor(v.konce, false); v.konce.prepend(k.g); return k; });
  const nad = el('g', { 'stroke-linecap': 'round', 'stroke-linejoin': 'round' }, kabel);
  B.vrstvy[1].konce.remove();
  const konceB = el('g', { 'stroke-linecap': 'round', 'stroke-linejoin': 'round', fill: 'none', 'clip-path': 'url(#kabel-strih2)' }, kabel);
  konceB.append(...B.vrstvy[1].konce.childNodes); B.vrstvy[1].konce = konceB;   // plugs above the station drawings

  // ------------------------------------------------------------------ measuring
  let W = 40, U = 1, vh = innerHeight, sirka = 0, vyska = 0, sy = scrollY, geo = null, stanice = [], sestaveno = false, spusteno = klid.matches || !logo;
  const rect = e => { const r = e.getBoundingClientRect(); return { x: r.left + scrollX, y: r.top + scrollY, w: r.width, h: r.height }; };
  const obal = R => R.length ? R.reduce((a, r) => ({ l: Math.min(a.l, r.x), t: Math.min(a.t, r.y), r: Math.max(a.r, r.x + r.w), b: Math.max(a.b, r.y + r.h) }), { l: 1e9, t: 1e9, r: -1e9, b: -1e9 }) : null;
  // Everything the cable must not cover: real text boxes, pictures, controls.
  const obsah = koren => {
    if (!koren) return [];
    const R = [], pridej = r => { if (r.width > 1 && r.height > 1 && r.left < sirka && r.right > 0) R.push({ x: r.left + scrollX, y: r.top + scrollY, w: r.width, h: r.height }); };
    const w = document.createTreeWalker(koren, NodeFilter.SHOW_TEXT), rg = document.createRange();
    while (w.nextNode()) if (w.currentNode.data.trim()) { rg.selectNodeContents(w.currentNode); for (const r of rg.getClientRects()) pridej(r); }
    for (const e of koren.querySelectorAll('img,button,input,video,iframe,canvas,.tlacitko,.zdirka-tlacitko')) pridej(e.getBoundingClientRect());
    return R;
  };
  const jeTmave = e => {
    const m = getComputedStyle(e).backgroundColor.match(/[\d.]+/g)?.map(Number);
    return !!m && (m[3] ?? 1) > .5 && m[0] * .3 + m[1] * .59 + m[2] * .11 < 90;
  };

  // Last piece of a route: bend towards the socket and arrive straight, plug length in front of it.
  // `misto` is the free width beside the socket; with little of it the cable comes steeper, from above.
  const zastrc = (c, S, strana, misto, rz, svisle) => {
    const potreba = (CELO + DRIK) * U + rz + 1.3 * W, kos = clamp((misto - .55 * W) / (potreba - .55 * W), 0, 1);
    const dx = -strana * kos, dy = Math.sqrt(1 - kos * kos), od = CELO * U + rz;
    const mezera = Math.max(DRIK * U - rz, 0) + pohyb.mezera;       // the tip waits just in front of the hole
    const rovne = Math.min(mezera + pohyb.napruh + .5 * W, Math.max(.8 * W, kos > .98 ? misto - od - 1.4 * W : 1e9));
    const ex = S.x - dx * od, ey = S.y - dy * od, zx = ex - dx * rovne, zy = ey - dy * rovne;
    if (svisle) c.rovne(c.x, Math.max(c.y, zy - svisle));
    const h = Math.max(4, zy - c.y), s = Math.abs(zx - c.x);
    if (kos > .9) c.krivka(zx, zy, dx, dy, h * .56, s * .56);        // a quarter of an ellipse
    else c.krivka(zx, zy, dx, dy, Math.min(h * .8, Math.max(h * .55, W)), Math.max(6, Math.min(s * .75, h) * (kos > .2 ? .8 : .5)));
    c.rovne(ex, ey);
    const L = c.L;
    c.vpred(30);                                    // reserve for the push and the recoil
    c.L0 = L; c.mezera = mezera; c.S = S; c.rz = rz; c.sx = dx; c.sy = dy;
    return c;
  };
  const zdirka = jmeno => {
    const e = $(`[data-zdirka="${jmeno}"]`);
    if (!e) return null;
    const r = rect(e);
    return r.w ? { e, x: r.x + r.w / 2, y: r.y + r.h / 2, rz: r.w / 2 } : null;
  };

  function zmer() {
    sirka = document.documentElement.clientWidth; vh = innerHeight; sy = scrollY;
    const lsvg = logoEl?.querySelector('svg'), lg = lsvg && rect(lsvg);
    const k = lg?.w ? lg.w / SZ.logo.w : clamp(sirka / 2300, .45, .9);
    W = SZ.logo.sw * k; U = W / JEDN;
    const g = { lg, k, vyska: rect(hlavni).h + rect(hlavni).y };
    const st = $('#stage'), pd = $('#podium');
    if (st) {
      const r = rect(st); g.st = { y: r.y, b: r.y + r.h };
      if (pd && pd.offsetHeight) {
        // Rest position of the sticky stage, and its picture as laid out there.
        const p = rect(pd), s = getComputedStyle(pd), bylo = [pd.style.position, pd.style.top];
        let y = p.y;
        if (s.position === 'sticky') { pd.style.position = 'relative'; pd.style.top = '0'; y = rect(pd).y; [pd.style.position, pd.style.top] = bylo; }
        g.pd = { x: p.x, y, w: p.w, h: p.h, posun: y - p.y, top: parseFloat(s.top) || 0, tmave: jeTmave(pd) || jeTmave(st), sirkaB: pd.clientLeft, vyskaB: pd.clientTop };
      }
    }
    const zs = zdirka('stage'), zv = zdirka('vystup'), zk = zdirka('kontakt');
    if (zs && g.pd) zs.y += pd.contains(zs.e) ? g.pd.posun : 0;
    Object.assign(g, { zs, zv, zk });
    g.uvodText = obsah($('.uvod-text') ?? null);
    g.akce = obsah($('#akce')); g.tym = obsah($('#tym'));
    for (const [j, e] of [['mik', $('[data-stanice="mikrofon"]')], ['kam', $('[data-stanice="kamera"]')]]) {
      const r = e && rect(e);
      if (r?.w) { g[j] = r; g[j + 'Text'] = obsah(e.closest('section')); }
    }
    g.kontaktText = obsah($('#kontakt'));
    return g;
  }

  // ------------------------------------------------------------------ routes
  // A free lane beside a block; on narrow screens the cable is half hidden behind the edge of the page.
  const pruh = (o, strana) => {
    const volno = o ? (strana < 0 ? o.l : sirka - o.r) : sirka * .09;
    const x = volno < W * .55 ? -W * .6 : Math.min(volno / 2, volno - .73 * W - 3);
    return strana < 0 ? x : sirka - x;
  };

  function cestaA(g) {
    if (!g.lg?.w) return null;
    const { lg, k, pd, zs } = g, X = v => lg.x + v * k, Y = v => lg.y + v * k, T = obal(g.uvodText), h = Math.hypot(90, 119);
    const c = new Cesta(X(675), Y(371), 90 / h, 119 / h), dole = pd ? pd.y : (g.st?.y ?? lg.y + lg.h + vh * .3);
    const vedle = T && T.l > X(640);
    const xc = vedle ? Math.max(X(700) + W / 2, Math.min(X(748), T.l - W / 2 - 16)) : T ? pruh(T, 1) : X(748);
    let yc = vedle ? Y(610) : Math.min(Y(660), T ? T.t : 1e9);
    yc = Math.min(yc, dole - 2.5 * W);
    c.vpred(12 * k);
    const v = Math.max(20, yc - c.y);
    c.krivka(xc, yc, 0, 1, v * .5, v * .52);
    c.klidL = Math.max(c.L - Math.max(0, c.y + (CELO + DRIK + 6) * U - vh * .94), 1.5 * W);   // the whole plug rests above the fold
    const pas = Math.min(Math.max(yc, (T?.b ?? 0) + W / 2 + 14, vedle ? lg.y + lg.h + W / 2 + 10 : 0), dole - 2.4 * W);
    if (pas > c.y) c.rovne(xc, pas);
    if (!zs || !pd) { c.rovne(xc, dole - W); c.L0 = c.L; return c; }
    const strana = zs.x > pd.x + pd.w / 2 ? 1 : -1, misto = strana > 0 ? pd.x + pd.w - zs.x : zs.x - pd.x;
    const potreba = (CELO + DRIK) * U + zs.rz + 1.9 * W, xe = zs.x + strana * Math.min(Math.max(misto - .82 * W - 6, 0), potreba);
    c.esko(xe, dole - W / 2 - 5, W);                // the whole thickness stays above the edge of the stage
    c.rovne(xe, dole + 2);
    return zastrc(c, zs, strana, Math.abs(xe - zs.x) + .55 * W, zs.rz, 3.4 * W);
  }

  function cestaB(g) {
    const { zv, zk, mik, kam, akce: R } = g, dole = g.st?.b ?? 0, uzky = !!mik && !!obal(g.mikText) && obal(g.mikText).l < mik.x + mik.w * .8;
    if (!zv && !mik && !kam && !zk) return null;
    const akce = obal(g.akce), tym = obal(g.tym), kot = [];
    // Pass the portfolio on the side where there is more height to get to the lane.
    const xz = zv ? zv.x : sirka / 2, strop = s => R.reduce((m, q) => (s < 0 ? q.x < xz + W : q.x + q.w > xz - W) ? Math.min(m, q.y) : m, 1e9);
    const s1 = uzky || strop(1) > strop(-1) + W ? 1 : -1, x1 = pruh(akce ?? obal(g.mikText), s1);
    const od = zv ? CELO * U + zv.rz : 0;
    const c = new Cesta(zv ? zv.x : x1, zv ? zv.y + od : dole, 0, 1);
    if (zv) c.pocatek = { x: zv.x, y: zv.y + od, rz: zv.rz };
    c.klidL = zv ? 2.4 * W : 0;
    // portfolio
    if (akce) {
      const y = Math.max(c.y + 1.2 * W, Math.min(strop(s1) - W / 2 - 14, c.y + vh * .5));
      c.esko(x1, y, W).rovne(x1, Math.max(c.y, akce.b + 6));
    }
    // microphone cradle
    if (mik) {
      const u = mik.w, X = v => mik.x + v * u, Y = v => mik.y + v * u, T = obal(g.mikText), s = uzky ? -1 : 1, vstup = s > 0 ? 0 : 1, ven = 1 - vstup, R = u / 2;
      // coming from the far side it crosses above the capsule and the text, then drops into the cradle
      const pres = Math.abs(c.x - X(vstup)) > Math.abs(c.x - X(ven)), y = pres ? Math.min(Y(-.18) - W * 1.3, (T?.t ?? 1e9) - W / 2 - 14) : Y(.36);
      if (y - c.y > 20) c.esko(X(vstup), y, W);
      c.rovne(X(vstup), Y(.62)); const at = c.L;
      c.oblouk(X(.5), Y(.62), R, s > 0 ? PI : 0, s > 0 ? 0 : PI);
      c.rovne(X(ven), Y(.46));
      // out of the cradle over a small arch into the gap next to the text
      const volno = uzky ? Math.abs(pruh(T, -1) - X(ven)) : T ? T.l - .73 * W - 10 - X(ven) : 3 * W;
      const ra = uzky ? volno / 2 : clamp(volno * .5, 1.15 * W, 1.8 * W), xk = X(ven) + s * 2 * ra;
      c.oblouk(X(ven) + s * ra, Y(.46), ra, s > 0 ? PI : 0, s > 0 ? 2 * PI : -PI);
      const konec = Math.max(Y(1.05), T ? T.b + W * .5 + 12 : 0);
      c.rovne(xk, kam ? Math.min(konec, kam.y - 2.2 * W) : konec);
      kot.push({ druh: 'mik', at, r: mik }, { druh: 'mik2', at: at + PI * R / 2, r: mik });
    }
    // camera, mirrored: along the handle, down to the body, round its back
    if (kam) {
      const u = kam.w / 544, X = v => kam.x + v * u, Y = v => kam.y + v * u, r = W * .5;
      const dx = X(118) - c.x, dy = Y(0) - c.y;
      c.krivka(X(118), Y(0), 1, 0, Math.max(dy * .6, W), clamp(dx * .62, .8 * W, Math.max(W, dy * 1.4)));
      c.rovne(X(248), Y(0));
      c.krivka(X(296), Y(104) - r, 0, 1, 34 * u, 42 * u);
      const at = c.L;
      c.roh(X(296), Y(104), X(0), Y(104), r).roh(X(0), Y(104), X(0), Y(357), r).rovne(X(0), Y(357));
      kot.push({ druh: 'kam', at, r: kam }, { druh: 'kam2', at: at + 470 * u, r: kam });
      c.vpred(4);
    }
    // team
    const xt = pruh(tym, -1);
    if (tym) {
      const N = obal(g.kamText), y0 = uzky ? c.y : Math.max(c.y, Math.min((N?.b ?? 0) + W / 2 + 14, tym.t - 4 * W));
      c.rovne(c.x, y0);
      const y1 = uzky && N ? Math.min(N.t - W / 2 - 8, c.y + 6 * W) : tym.t - 2;
      c.esko(xt, Math.max(y1, c.y + 1.5 * W), W).rovne(xt, Math.max(c.y, tym.b));
    }
    // phone button
    if (zk) {
      const T = obal(g.kontaktText.filter(r => r.y + r.h < zk.y - zk.rz)), xs = c.x, y0 = T ? Math.min(T.t, zk.y - 4 * W) : c.y;
      if (y0 > c.y) c.rovne(c.x, y0);
      // keep left of the heading, drop to the button in one wide bend where there is room for it
      const misto = zk.x - xs, sir = T ? T.l - W / 2 - 16 : 1e9, svis = Math.max(zk.y - c.y, 0);
      zastrc(c, zk, -1, misto + .55 * W, zk.rz, sir > zk.x - 6 * W ? 0 : Math.min(svis, Math.max(2.6 * W, zk.y - (T?.b ?? 0) + W)));
    } else { c.rovne(c.x, c.y + W); c.L0 = c.L; }
    c.kotvy = kot;
    return c;
  }

  // Resample a route and precompute all that tik needs.
  function rozvzorkuj(s, c, g, prekazky) {
    const krok = clamp(W * .14, 3, 6), n = Math.max(2, Math.ceil(c.L / krok)), h = c.L / n, N = n + 1;
    const x = new Float32Array(N), y = new Float32Array(N), nx = new Float32Array(N), ny = new Float32Array(N), a = new Float32Array(N), kr = new Float32Array(N), vule = new Float32Array(N);
    for (let i = 0, j = 0; i < N; i++) {
      const l = Math.min(i * h, c.L);
      while (j < c.pl.length - 2 && c.pl[j + 1] < l) j++;
      const f = (l - c.pl[j]) / (c.pl[j + 1] - c.pl[j] || 1);
      x[i] = c.px[j] + (c.px[j + 1] - c.px[j]) * f; y[i] = c.py[j] + (c.py[j + 1] - c.py[j]) * f;
    }
    const o = Math.max(1, Math.round(W * .25 / h));
    for (let i = 0; i < N; i++) {
      const p = Math.max(0, i - o), q = Math.min(n, i + o), dx = x[q] - x[p], dy = y[q] - y[p], l = Math.hypot(dx, dy) || 1;
      nx[i] = -dy / l; ny[i] = dx / l;
      let u = Math.atan2(dy, dx);
      if (i) u += Math.round((a[i - 1] - u) / (2 * PI)) * 2 * PI;   // continuous angle, the plug never spins back
      a[i] = u;
    }
    for (let i = 1; i < n; i++) kr[i] = (a[i + 1] - a[i - 1]) / (2 * h);
    // Slack: none at sockets, in the drawn stations and next to anything readable; most in the middle of free runs.
    const pevne = [[-1e3, 0], [c.L0 - 1.2 * W, 1e6], ...(c.pevne ?? [])], sit = 160;
    const mrizka = new Map();
    for (const r of prekazky) for (let b = Math.floor((r.y - sit) / sit); b <= Math.floor((r.y + r.h + sit) / sit); b++) mrizka.get(b)?.push(r) ?? mrizka.set(b, [r]);
    const pas = 260;
    for (let i = 0; i < N; i++) {
      const l = i * h; let d = 1e9, volno = 120;
      for (const [p, q] of pevne) d = Math.min(d, l < p ? p - l : l > q ? l - q : 0);
      for (const r of mrizka.get(Math.floor(y[i] / sit)) ?? []) volno = Math.min(volno, Math.hypot(Math.max(r.x - x[i], 0, x[i] - r.x - r.w), Math.max(r.y - y[i], 0, y[i] - r.y - r.h)));
      vule[i] = Math.min(hladce(d / pas), clamp((volno - W / 2 - 3) / 40, 0, 1));
    }
    const m = Math.round(70 / h), hl = new Float32Array(N);        // smooth, but never above the clearance limit
    for (let i = 0; i < N; i++) { let v = 1; for (let j = Math.max(0, i - m); j <= Math.min(n, i + m); j += 3) v = Math.min(v, vule[j]); hl[i] = v; }
    for (let k = 0; k < 2; k++) { let sum = 0; const zdroj = k ? vule : hl, cil = k ? hl : vule; const r = m >> 1; for (let i = -r; i < N; i++) { sum += zdroj[Math.min(n, i + r)] - (i - r - 1 >= 0 ? zdroj[i - r - 1] : zdroj[0]); if (i === -r) sum = zdroj[0] * (2 * r + 1); if (i >= 0) cil[i] = clamp(sum / (2 * r + 1), 0, 1); } }
    // Straight runs need far fewer vertices.
    const uzly = new Uint8Array(N);
    for (let i = 0, posl = -9; i < N; i++) if (i - posl >= 6 || Math.abs(kr[i]) > 1 / 900 || i === n) { uzly[i] = 1; posl = i; }
    Object.assign(s, { on: true, c, n, h, L: c.L0, x, y, nx, ny, a, kr, vule: hl, uzly, dir: { x: c.sx, y: c.sy, u: a[n] } });
    // y extent of blocks, to find the visible part quickly
    s.bloky = [];
    for (let i = 0; i < N; i += 32) { let p = 1e9, q = -1e9; for (let j = i; j <= Math.min(n, i + 32); j++) { p = Math.min(p, y[j]); q = Math.max(q, y[j]); } s.bloky.push([p, q]); }
  }

  // Scroll position for every sample: follows the height of the path, loops are spread out evenly, always increasing.
  function mapuj(s, nejpozdeji) {
    const N = s.n + 1, M = new Float32Array(N), o = Math.round(W / s.h), a = new Float32Array(N), b = new Float32Array(N), nL = Math.min(s.n, Math.round(s.L / s.h));
    const raw = i => s.y[i] - vh * pohyb.cara;
    // least scroll spent on each step: more of it in tight bends, a heavy plug takes them slowly
    for (let i = 1; i < N; i++) { const uhel = Math.abs(s.a[Math.min(s.n, i + o)] - s.a[Math.max(0, i - o)]) / 2; M[i] = M[i - 1] + s.h / pohyb.maxRychlost * (1 + pohyb.brzda * uhel); }
    for (let i = 0; i < N; i++) a[i] = i ? Math.max(raw(i), a[i - 1] + M[i] - M[i - 1]) : raw(0);
    for (let i = s.n; i >= 0; i--) b[i] = i < s.n ? Math.min(raw(i), b[i + 1] - M[i + 1] + M[i]) : raw(s.n);
    for (let i = 0; i < N; i++) a[i] = Math.min((a[i] + b[i]) / 2, nejpozdeji - M[nL] + M[i]);
    s.mapa = a;
  }
  function cil(s, scroll) {
    const a = s.mapa;
    let p = 0, q = s.n;
    if (scroll <= a[0]) p = q = 0; else if (scroll < a[q]) while (q - p > 1) { const m = (p + q) >> 1; if (a[m] <= scroll) p = m; else q = m; } else p = q;
    const l = (p + (q > p ? (scroll - a[p]) / (a[q] - a[p]) : 0)) * s.h;
    return clamp(l, Math.min(s.c.klidL ?? 0, s.L), s.L);
  }

  // ------------------------------------------------------------------ stations drawn around the cable
  function kresliStanice(kot) {
    const spodni = [], vrchni = []; stanice = []; let n = 0;
    const t = W * .6;
    for (const { druh, at, r } of kot) {
      const prvek = druh === 'mik2' ? $('[data-stanice="mikrofon"]') : druh === 'kam2' ? $('[data-stanice="kamera"]') : null;
      const u = r.w, X = v => z1(r.x + v * u), Y = v => z1(r.y + v * u), K = v => v * r.w / 544, x = v => z1(r.x + K(v)), y = v => z1(r.y + K(v));
      const g = (s, kam) => kam.push(`<g data-i="${n}">${s}</g>`);
      if (druh === 'mik') {
        const cw = .54, l = .5 - cw / 2, telo = `x="${X(l)}" y="${Y(-.18)}" width="${z1(cw * u)}" height="${z1(1.06 * u)}" rx="${z1(cw * u / 2)}"`;
        g(`<g class="kab-skok"><clipPath id="kab-mik"><rect ${telo}/></clipPath><rect ${telo} fill="${INK}"/><g clip-path="url(#kab-mik)"><path class="hladina" fill="var(--orange)"/></g><rect ${telo} stroke="${INK}" stroke-width="${t}"/></g>`, spodni);
        stanice.push({ at, r, hladina: { x0: r.x + l * u - 4, x1: r.x + (l + cw) * u + 4, dno: r.y + .9 * u, v: .96 * u }, y0: r.y - .3 * u, y1: r.y + 1.5 * u });
      } else if (druh === 'mik2') {
        g(`<path class="kab-vetev" pathLength="1" d="M${X(.5)} ${Y(1.12)}V${Y(1.36)}" stroke="${INK}" stroke-width="${W}"/>`, spodni);
        stanice.push({ at, prvek });
      } else if (druh === 'kam') {
        // the lens slides behind the frame of the body, never into the still empty body
        spodni.push(`<clipPath id="kab-obj"><rect x="${x(346)}" y="${y(60)}" width="${z1(K(260))}" height="${z1(K(300))}"/></clipPath><g data-i="${n}" clip-path="url(#kab-obj)"><g class="kab-skok kab-d1"><g class="objektiv"><path d="M${x(330)} ${y(168)}L${x(445)} ${y(133)}H${x(536)}V${y(288)}H${x(445)}L${x(330)} ${y(253)}Z" fill="${BILA}" stroke="${INK}" stroke-width="${t}"/></g></g></g>`);
        g(`<path class="kab-vetev" pathLength="1" d="M${x(290)} ${y(104)}H${x(346)}V${y(357)}H${x(0)}" stroke="${INK}" stroke-width="${W}"/>`, vrchni);
        stanice.push({ at, r, y0: r.y, y1: r.y + K(420), objektiv: true, K: K(1) });
      } else {
        const vl = [-9, 20, -34, 47, -52, 60, -40, 24, -16, 0], L = 20 * vl.length;
        let d = `M0 0`, px = 0; for (let k = 0; k < 3; k++) for (const v of vl) { px += 10; d += `L${z1(K(px))} ${z1(K(v * .82))}`; px += 10; d += `L${z1(K(px))} 0`; }
        spodni.push(`<g data-i="${n}"><rect class="kab-dil" x="${x(0)}" y="${y(104)}" width="${z1(K(346))}" height="${z1(K(253))}" fill="${BILA}"/></g>`);
        g(`<g class="kab-skok kab-d2" style="transform-box:view-box;transform-origin:${x(132)}px ${y(231)}px"><clipPath id="kab-disp"><rect x="${x(48)}" y="${y(150)}" width="${z1(K(168))}" height="${z1(K(162))}" rx="${z1(K(12))}"/></clipPath>
          <g clip-path="url(#kab-disp)"><rect x="${x(48)}" y="${y(150)}" width="${z1(K(168))}" height="${z1(K(162))}" fill="${INK}"/><path class="stopa" d="${d}" stroke="${ZLUTA}" stroke-width="${z1(Math.max(2, K(7)))}"/></g></g>
          <g class="kab-skok kab-d3"><circle cx="${x(262)}" cy="${y(190)}" r="${z1(K(27))}" stroke="${INK}" stroke-width="${z1(K(7))}"/><circle class="nahrava" cx="${x(262)}" cy="${y(190)}" r="${z1(K(16))}" fill="#f21d1d"/></g>`, vrchni);
        stanice.push({ at, r, prvek, y0: r.y, y1: r.y + K(420), stopa: { x: r.x + K(48), y: r.y + K(231), L: K(L) } });
      }
      n++;
    }
    pod.innerHTML = spodni.join(''); nad.innerHTML = vrchni.join('');
    stanice.forEach((s, i) => {
      s.g = [...kabel.querySelectorAll(`[data-i="${i}"]`)]; s.je = null;
      const f = c => s.g.map(e => e.querySelector(c)).find(Boolean);
      s.eHladina = f('.hladina'); s.eStopa = f('.stopa'); s.eRec = f('.nahrava'); s.eObj = f('.objektiv');
      s.eStopa?.setAttribute('transform', `translate(${z1(s.stopa.x)} ${z1(s.stopa.y)})`);
      if (s.eHladina) hladina(s, .62, 0);
    });
  }
  const hladina = (s, v, t) => {                    // level in the microphone, a surface that sloshes a little
    const { x0, x1, dno, v: H } = s.hladina, y = dno - H * v, a = H * .018, w = x1 - x0;
    const p = Math.sin(t * 3.1) * a, q = Math.sin(t * 2.3 + 1) * a;
    s.eHladina.setAttribute('d', `M${z1(x0)} ${z1(y + p)}Q${z1(x0 + w * .25)} ${z1(y - q * 2)} ${z1(x0 + w * .5)} ${z1(y)}T${z1(x1)} ${z1(y - p)}V${z1(dno + 9)}H${z1(x0)}Z`);
  };

  // ------------------------------------------------------------------ build
  let otisk = '', tmaOd = 1e9;                       // where the dark end of the page begins
  function sestav() {
    const g = zmer(), c = cestaA(g), d = cestaB(g);
    const klic = JSON.stringify([sirka, Math.round(g.vyska), W, c && [c.L, c.S?.x, c.S?.y], d && [d.L, d.S?.x, d.S?.y, d.px[0], d.py[0], d.kotvy.map(k => k.r)], g.pd, g.st], (_, v) => typeof v === 'number' ? Math.round(v) : v);
    if (g.pd) pripoj(svgOcas, $('#podium')); if (g.zv) pripoj(svgVyvod, g.zv.e.closest('.pult') ?? $('#stage'));
    if (klic === otisk && sestaveno) return;
    otisk = klic; geo = g; vyska = g.vyska;
    const maxS = Math.max(1, document.documentElement.scrollHeight - vh);
    g.maxS = maxS;
    for (const [e, y, h] of [[kabel, 0, vyska]]) { e.setAttribute('width', sirka); e.setAttribute('height', Math.ceil(h)); }
    const prekazky = [...g.uvodText, ...g.akce, ...g.tym, ...(g.mikText ?? []), ...(g.kamText ?? []), ...g.kontaktText];
    if (g.lg?.w) prekazky.push({ x: g.lg.x + 593 * g.k, y: g.lg.y + 433 * g.k, w: 107 * g.k, h: 146 * g.k });
    if (g.pd) prekazky.push({ x: -200, y: g.pd.y - 4, w: sirka + 400, h: 4 });

    const drive = { a: A.on ? A.cur.x - (A.cilL ?? A.cur.x) : null, b: B.on ? B.cur.x - (B.cilL ?? B.cur.x) : null };
    A.on = B.on = false;
    if (c) { rozvzorkuj(A, c, g, prekazky); A.zdirka = c.S?.e; mapuj(A, (g.pd ? g.pd.y : 1e9) - vh * .04); }
    if (d) {
      const kon = d.kotvy; d.pevne = [];
      const m = kon.find(k => k.druh === 'mik'), k = kon.find(k => k.druh === 'kam');
      if (m) d.pevne.push([m.at - m.r.w * .4, m.at + m.r.w * (PI / 2 + .6)]);
      if (k) d.pevne.push([k.at - k.r.w * .42, k.at + k.r.w * (549 / 544) + 4]);
      rozvzorkuj(B, d, g, prekazky); B.zdirka = d.S?.e; mapuj(B, maxS - Math.max(6, vh * .05)); kresliStanice(kon);
      B.klidOd = d.klidL;
    }
    if (!A.on) A.vrstvy.forEach(v => { v.g.style.display = 'none'; });
    // clipping: above the stage / inside the sticky stage / on the light desk / below the stage
    const hrana = g.pd ? g.pd.y : 1e7, spod = g.st?.b ?? 0;
    for (const [r, y, h] of [[strih1, -200, hrana + 201], [strih2, g.zv ? spod - 1 : 0, vyska + 400]]) { r.setAttribute('x', -200); r.setAttribute('width', sirka + 400); r.setAttribute('y', y); r.setAttribute('height', Math.max(1, h)); }
    if (g.pd) {
      const t = g.pd.top;                           // with a top offset the tail reaches up to the edge of the screen
      Object.assign(svgOcas.style, { left: 0, top: -t + 'px', width: g.pd.w + 'px', height: g.pd.h + t + 'px' });
      svgOcas.setAttribute('viewBox', `${g.pd.x} ${g.pd.y - t} ${g.pd.w} ${g.pd.h + t}`);
      vOcas.telo.setAttribute('stroke', g.pd.tmave ? ZLUTA : INK);
      vOcas.jadro.setAttribute('stroke', g.pd.tmave ? INK : ZLUTA);
    }
    if (g.zv) {
      const e = svgVyvod.parentNode, r = rect(e);
      Object.assign(svgVyvod.style, { left: -e.clientLeft + 'px', top: -e.clientTop + 'px', width: r.w + 'px', height: spod - r.y + 'px' });
      svgVyvod.setAttribute('viewBox', `${r.x} ${r.y} ${r.w} ${spod - r.y}`);
    }
    // the cable turns yellow where a section is dark
    const tmave = [...hlavni.querySelectorAll(':scope>section')].filter(e => e.id !== 'stage' && jeTmave(e)).map(rect).sort((p, q) => p.y - q.y);
    for (const [p, svetla, tma] of [[prechod, INK, ZLUTA], [opak, ZLUTA, INK]]) {   // the cable, and the signal inside it
      p.innerHTML = ''; p.setAttribute('y2', vyska);
      if (!tmave.length) continue;
      const st = (y, b) => el('stop', { offset: clamp(y / vyska, 0, 1), style: `stop-color:${b}` }, p);
      st(0, svetla); for (const r of tmave) { st(r.y, svetla); st(r.y, tma); st(r.y + r.h, tma); st(r.y + r.h, svetla); }
    }
    tmaOd = tmave.length ? tmave.at(-1).y : 1e9;
    vDoc1.telo.setAttribute('stroke', INK); vVyvod.telo.setAttribute('stroke', INK);
    vDoc2.telo.setAttribute('stroke', tmave.length ? 'url(#kabel-barva)' : INK);
    for (const v of [vDoc1, vVyvod, vDoc2]) v.jadro.setAttribute('stroke', ZLUTA);
    if (tmave.length) vDoc2.jadro.setAttribute('stroke', 'url(#kabel-opak)');
    for (const v of [vDoc1, vOcas, vVyvod, vDoc2]) { v.telo.setAttribute('stroke-width', z1(W)); v.jadro.setAttribute('stroke-width', z1(Math.max(3, W * .2))); v.vydut.setAttribute('fill', v.telo.getAttribute('stroke')); v.vidi = null; }
    if (d?.S) {                                     // the last plug goes above the button
      const { x, y } = d.S, p = 7 * W;
      Object.assign(svgVrch.style, { left: Math.max(0, x - p) + 'px', top: y - p + 'px', width: Math.min(2 * p, sirka - Math.max(0, x - p)) + 'px', height: 2 * p + 'px' });
      svgVrch.setAttribute('viewBox', `${Math.max(0, x - p)} ${y - p} ${Math.min(2 * p, sirka - Math.max(0, x - p))} ${2 * p}`);
    }
    if (d?.pocatek) for (const k of pocatky) {
      const { x, y, rz } = d.pocatek;
      k.g.setAttribute('transform', `translate(${z1(x)} ${z1(y)}) rotate(-90) scale(${U.toFixed(4)})`);
      rezKonektor(k, CELO + rz / U); k.g.style.display = '';
    }

    // keep the moving state across a rebuild
    for (const [s, r] of [[A, drive.a], [B, drive.b]]) if (s.on) {
      s.podpis = ''; s.cilL = cil(s, sy);
      if (s.stav === 'zapojeny' || klid.matches) { s.cur.x = s.L; s.cur.v = 0; }
      else if (r !== null) s.cur.x = clamp(s.cilL + r, 0, s.L - (s.c.mezera ?? 0));
      const i = clamp(Math.round(s.cur.x / s.h), 0, s.n); 
      if (r === null || klid.matches) { s.uhel.x = s.a[i]; s.uhel.v = 0; s.bok.x = s.bok.v = 0; }
      else s.uhel.x += Math.round((s.a[i] - s.uhel.x) / (2 * PI)) * 2 * PI;       // keep the nod, only match the turn count
    }
    if (!sestaveno) {
      sestaveno = true;
      if (sy > vh * .5) { dopisLogo(); spusteno = true; A.cur.x = A.cilL ?? 0; }
      if (A.on && A.cilL >= A.L - 1) A.hned = true;
      if (B.on) { B.cur.x = B.cilL; if (B.cilL >= B.L - 1) B.hned = true; B.uhel.x = B.a[Math.round(B.cur.x / B.h)]; }
    }
    if (!A.c?.S) A.bezZdirky = true;
  }
  const pripoj = (svg, kam) => { if (kam && svg.parentNode !== kam) { kam.append(svg); } };

  // ------------------------------------------------------------------ plugging in
  function zapojen(s, tise) {
    s.stav = 'zapojeny'; s.zasah = true;
    s.zdirka?.classList.add('zapojena');
    if (!tise && s.zdirka) { s.zdirka.classList.remove('zdirka-raz'); void s.zdirka.offsetWidth; s.zdirka.classList.add('zdirka-raz'); }
    if (s === A) { if (!show.zapojeno) { show.zapojeno = true; show.emit('zapojeno'); } }
    else { s.zdirka?.closest('.zdirka-tlacitko')?.classList.add('zapojeno'); show.emit('kontakt', true); }
  }
  function odpojen(s) {
    s.stav = 'volny'; s.faze = 0; s.cur.v = -90;
    s.zdirka?.classList.remove('zapojena', 'zdirka-raz');
    s.zdirka?.closest('.zdirka-tlacitko')?.classList.remove('zapojeno');
    if (s === B) show.emit('kontakt', false);
  }

  // ------------------------------------------------------------------ one frame
  const pruves = { x: 0, v: 0 };
  let predS = sy, rych = 0, vlna = 0, fazeVlny = 0, klidCas = 0, signal = 0, zkouska = false, cas = 0;

  function pohni(s, dt) {
    const c = s.cur, dokovat = !!s.c.S, blizko = s.L - (s.c.mezera ?? 0);
    s.cilL = cil(s, sy);
    if (s.hned) { s.hned = false; c.x = s.L; c.v = 0; s.blend = 1; s.uhel.x = s.dir.u; zapojen(s, true); }
    if (s.stav === 'zapojeny') {
      if (s === B && s.cilL < s.L - 140 && !klid.matches) odpojen(s);
      else { pruzina(s.odraz, 0, pohyb.odrazTuhost, pohyb.odrazUtlum, dt); c.x = s.L + s.odraz.x; c.v = 0; }
    }
    if (s.stav === 'zasouva') {
      s.faze += dt;
      const { mireni: m, zasunuti: z } = pohyb;
      if (s.faze < m) c.x = s.zac - pohyb.napruh * hladce(s.faze / m);
      else if (s.faze < m + z) { const f = (s.faze - m) / z, od = s.zac - pohyb.napruh; c.x = od + (s.L + pohyb.dotlaceni - od) * f * f; }
      else {
        s.odraz.x = pohyb.dotlaceni; s.odraz.v = 40; c.x = s.L + pohyb.dotlaceni; c.v = 0;
        vlna = Math.max(vlna, .75); pruves.v += 14;     // the shock runs back along the cable
        zapojen(s);
      }
    }
    if (s.stav === 'volny') {
      const cilova = dokovat ? Math.min(s.cilL, blizko) : s.cilL;
      pruzina(c, cilova, pohyb.tuhost, pohyb.utlum, dt);
      c.x = clamp(c.x, 0, s.L);
      if (dokovat && s.cilL >= s.L - 1 && Math.abs(c.x - blizko) < 20 && Math.abs(c.v) < 520) { s.stav = 'zasouva'; s.faze = 0; s.zac = c.x; }
    }
    // the plug itself: swings out of corners, turns after the cable, nods with its own weight
    const volny = s.stav === 'volny';
    s.blend += ((volny ? 0 : 1) - s.blend) * (1 - Math.exp(-dt * (volny ? 6 : 22)));
    const fi = clamp(c.x / s.h, 0, s.n), i = Math.floor(fi), w = 1 - s.blend;
    const tl = pohyb.bokTuhost, vyhoz = clamp(-s.kr[i] * c.v * Math.abs(c.v) * .012 * pohyb.zatacka, -pohyb.bokMax * tl * tl, pohyb.bokMax * tl * tl);
    pruzina(s.bok, clamp(vyhoz / (tl * tl) * 3, -pohyb.bokMax, pohyb.bokMax) * w, tl, pohyb.bokUtlum, dt);
    // both ends of the rigid plug follow the route, so in a bend the tip never leaves the lane of the cable
    const i1 = Math.min(s.n, i + 1), r = fi - i, k = clamp((c.x + (CELO + DRIK) * U) / s.h, 0, s.n), k0 = Math.floor(k), k1 = Math.min(s.n, k0 + 1), q = k - k0;
    const tx = s.x[k0] + (s.x[k1] - s.x[k0]) * q - s.x[i] - (s.x[i1] - s.x[i]) * r, ty = s.y[k0] + (s.y[k1] - s.y[k0]) * q - s.y[i] - (s.y[i1] - s.y[i]) * r;
    let tah = s.a[i];
    if (Math.hypot(tx, ty) > 20) { const u = Math.atan2(ty, tx); tah = u + Math.round((s.a[Math.round((i + k0) / 2)] - u) / (2 * PI)) * 2 * PI; }
    const kyv = pohyb.prevaha * Math.cos(tah) * w + clamp(s.bok.v * .0016, -.35, .35) * w;
    pruzina(s.uhel, tah + kyv, pohyb.natoceni * (1 + s.blend), pohyb.natoceniUtlum + s.blend * .4, dt);
  }

  // Displacement of the loose cable at sample i, along the normal.
  const vych = (s, i, l) => s.vule[i] * (s.ny[i] * pruves.x + (vlna > .01 ? vlna * pohyb.vlna * Math.sin(l * 2 * PI / pohyb.vlnaDelka + fazeVlny) : 0));
  const TAPER = 280;
  function bod(s, l, out) {
    const f = clamp(l / s.h, 0, s.n), i = Math.min(s.n - 1, Math.floor(f)), t = f - i;
    const o = vych(s, i, l) + s.bok.x * hladce(1 - (s.cur.x - l) / TAPER) * Math.min(1, l / 200);
    out.x = s.x[i] + (s.x[i + 1] - s.x[i]) * t + s.nx[i] * o;
    out.y = s.y[i] + (s.y[i + 1] - s.y[i]) * t + s.ny[i] * o;
    out.i = i;
    return out;
  }
  const P = {}, Q = {};

  function kresli(s, y0, y1, vidi) {
    // visible part of the route, in blocks
    const bl = s.bloky, posl = Math.min(bl.length - 1, Math.floor(s.cur.x / s.h / 32));
    let p = 0, q = posl;
    while (p < posl && (bl[p][1] < y0 || bl[p][0] > y1)) p++;
    while (q > p && (bl[q][1] < y0 || bl[q][0] > y1)) q--;
    const nic = bl[p][1] < y0 || bl[p][0] > y1;
    const pohybuje = Math.abs(pruves.x) > .08 || vlna > .012;
    const podpis = nic ? 'nic' : `${p},${q},${z1(s.cur.x)},${z1(s.bok.x)},${s.uhel.x.toFixed(3)},${pohybuje ? z1(pruves.x) + '|' + fazeVlny.toFixed(2) : ''},${vidi}`;
    if (podpis === s.podpis) return !nic;
    s.podpis = podpis;
    if (nic || s.cur.x < 1) { s.vrstvy.forEach((v, k) => { v.telo.setAttribute('d', ''); s.konektory[k].g.style.display = 'none'; }); return false; }

    const J = Math.min(s.cur.x, 2.3 * W), lj = s.cur.x - J, konec = q >= posl;
    let d = '', i = p * 32; const cilI = konec ? Math.floor(lj / s.h) : Math.min(s.n, (q + 1) * 32);
    for (let prvni = true; i <= cilI; i++) if (prvni || s.uzly[i] || i === cilI) {
      const l = i * s.h, o = vych(s, i, l) + (s.bok.x && l > s.cur.x - TAPER ? s.bok.x * hladce(1 - (s.cur.x - l) / TAPER) * Math.min(1, l / 200) : 0);
      d += (prvni ? 'M' : 'L') + z1(s.x[i] + s.nx[i] * o) + ' ' + z1(s.y[i] + s.ny[i] * o);
      prvni = false;
    }
    bod(s, s.cur.x, P);
    const cs = Math.cos(s.uhel.x), sn = Math.sin(s.uhel.x);
    if (konec) {                                    // a swinging plug leans on the edge of the screen, it never leaves it
      const tx = 118 * U * cs, bx = CELO * U * cs, bok = 29.5 * U * Math.abs(sn), hrot = 8 * U * Math.abs(sn);
      const l = Math.min(-bok, bx - bok, tx - hrot), r = Math.max(bok, bx + bok, tx + hrot);
      P.x = clamp(P.x, 2 - l, Math.max(2 - l, sirka - 2 - r));
    }
    if (konec) {                                    // the end of the cable follows the plug, not the other way round
      bod(s, lj, Q);
      const u = s.a[Q.i], r = J * .36;
      d += `${d ? 'L' : 'M'}${z1(Q.x)} ${z1(Q.y)}C${z1(Q.x + Math.cos(u) * r)} ${z1(Q.y + Math.sin(u) * r)} ${z1(P.x - cs * r)} ${z1(P.y - sn * r)} ${z1(P.x)} ${z1(P.y)}`;
    }
    const tr = `translate(${z1(P.x)} ${z1(P.y)}) rotate(${(s.uhel.x * 180 / PI).toFixed(2)}) scale(${(U * Math.min(1, s.cur.x / (.8 * W))).toFixed(4)})`;
    const S = s.c.S, rez = S && s.stav !== 'volny' ? ((S.x - P.x) * cs + (S.y - P.y) * sn) / U + 2 : 360;
    s.vrstvy.forEach((v, k) => {
      if (v.vidi === false) return;
      v.telo.setAttribute('d', d);
      const e = s.konektory[k];
      e.g.style.display = konec ? '' : 'none';
      if (konec) { e.g.setAttribute('transform', tr); rezKonektor(e, clamp(rez, CELO, 360)); }
    });
    if (s === B && konec && s.natme !== (P.y > tmaOd)) { s.natme = P.y > tmaOd; s.konektory[1].krk.style.fill = s.natme ? ZLUTA : ''; }
    if (s === B && S) {                             // hand the plug over to the top layer in front of the button
      const nahoru = s.cur.x > s.L - 3 * W, e = s.konektory[1].g, cilG = nahoru ? svgVrch : konceB;
      if (e.parentNode !== cilG) cilG.append(e);
    }
    return true;
  }

  // Beat signal: a short light mark and a slight swelling travelling with the tempo.
  function signaly(s, faze, y0, y1, zdrojem) {
    const zap = signal > .02 && s.cur.x > 40, roz = pohyb.signalRozestup, jadro = [], vyd = [], leva = [], prava = [];
    if (zap) {
      const konec = s === A ? s.L + 20 * U : s.cur.x;
      for (let k = 0; k < 40; k++) {
        const l = zdrojem ? (k + faze) * roz : konec - (k + 1 - faze) * roz;
        if (l < -20 || l > konec) { if (zdrojem ? l > konec : l < 0) break; continue; }
        bod(s, l, P);
        if (P.y < y0 || P.y > y1) continue;
        const e = signal * hladce(l / 90) * hladce((konec - l) / 60), d = pohyb.signalDelka * U ** .5 * e;
        if (e < .05) continue;
        const usecka = del => { const a = Math.max(0, l - del / 2), b = Math.min(s.cur.x, l + del / 2), m = 8; let o = ''; for (let q = 0; q <= m; q++) { bod(s, a + (b - a) * q / m, Q); o += (q ? 'L' : 'M') + z1(Q.x) + ' ' + z1(Q.y); } return o; };
        jadro.push(usecka(d));
        // the cable swells around the mark like a hose, drawn as one smooth outline
        leva.length = prava.length = 0;
        const dl = 1.1 * W + d * 1.5, a = Math.max(2, l - dl), b = Math.min(s.cur.x, l + dl);
        for (let q = 0; q <= 24; q++) {
          const m = a + (b - a) * q / 24, f = Math.cos((m - l) / dl * PI / 2) ** 2, h = W / 2 * (1 + pohyb.signalVydut * e * f) - .3;
          bod(s, m, Q);
          leva.push(z1(Q.x + s.nx[Q.i] * h) + ' ' + z1(Q.y + s.ny[Q.i] * h)); prava.push(z1(Q.x - s.nx[Q.i] * h) + ' ' + z1(Q.y - s.ny[Q.i] * h));
        }
        vyd.push('M' + leva.join('L') + 'L' + prava.reverse().join('L') + 'Z');
      }
    }
    const je = jadro.length > 0;
    if (!je && !s.sviti) return;
    s.sviti = je;
    for (const v of s.vrstvy) {
      if (v.vidi === false && je) continue;
      v.jadro.style.display = je ? '' : 'none';
      if (je) v.jadro.setAttribute('d', jadro.join(''));
      v.vydut.style.display = je ? '' : 'none';
      if (je) v.vydut.setAttribute('d', vyd.join(''));
    }
  }

  function zivStanice(t, dt) {
    stanice.forEach(s => {
      const je = B.on && B.cur.x >= s.at;
      if (je !== s.je) { s.je = je; s.prvek?.classList.toggle('stoji', je); for (const g of s.g) g.classList.toggle('je', je); }
      if (!je || !s.r || s.y1 < sy - 40 || s.y0 > sy + vh + 40) return;
      if (s.eHladina) {
        const cilH = show.hraje ? .16 + .84 * clamp(show.uroven.zpev * 1.1 || 0, 0, 1) : .5 + .2 * Math.sin(t * 1.7) + .13 * Math.sin(t * 4.1 + 1) + .07 * Math.sin(t * 9.3);
        s.uroven = (s.uroven ?? .2) + (cilH - (s.uroven ?? .2)) * (1 - Math.exp(-dt * (cilH > (s.uroven ?? 0) ? 16 : 5)));
        hladina(s, s.uroven, t);
      }
      if (s.eStopa) {
        // the recorded waveform follows the band when it plays
        const o = (t * s.stopa.L * .55) % s.stopa.L, cilZ = show.hraje ? .18 + 1.05 * (show.uroven.hlavni || 0) : .72 + .28 * Math.sin(t * 2.2) * Math.sin(t * .9);
        const z = s.zdvih = (s.zdvih ?? cilZ) + (cilZ - (s.zdvih ?? cilZ)) * (1 - Math.exp(-dt * 14));
        s.eStopa.setAttribute('transform', `translate(${z1(s.stopa.x - o)} ${z1(s.stopa.y)}) scale(1 ${z.toFixed(3)})`);
      }
      if (s.eRec) s.eRec.style.opacity = (.22 + .78 * hladce(.5 + 1.6 * Math.cos(t * 2 * PI / 1.6))).toFixed(2);
      if (s.eObj) { const f = (t / 5.4) % 1, z = hladce((f - .1) / .16) - hladce((f - .58) / .16); s.eObj.setAttribute('transform', `translate(${z1(-26 * s.K * z)} 0)`); }
    });
  }

  function tik(t, dt) {
    if (!sestaveno) return;
    cas += dt;
    if (!spusteno) {
      if (pisLogo(dt)) { spusteno = true; A.cur.v = 1.3 * logo.L * (geo.k ?? 1) / pohyb.psani; }
    } else if (logo && !logo.hotovo) pisLogo(dt);

    // scroll speed drives the slack
    const v = dt > 0 ? clamp((sy - predS) / dt, -6000, 6000) : 0; predS = sy;
    rych += (v - rych) * (1 - Math.exp(-dt * 14));
    const klidny = klid.matches;
    if (klidny) { pruves.x = pruves.v = vlna = 0; } else {
      pruzina(pruves, clamp(Math.tanh(rych / 2600) * pohyb.pruves, -60, 60), pohyb.pruvesTuhost, pohyb.pruvesUtlum, dt);
      vlna = Math.max(vlna * Math.exp(-dt / pohyb.vlnaDoznivani), Math.min(1, Math.abs(rych) / 3200));
      fazeVlny += dt * pohyb.vlnaRychlost * (rych < 0 ? -1 : 1);
    }

    const okraj = vh * .5, pd = geo.pd;
    if (A.on) {
      if (klidny) { if (A.stav !== 'zapojeny') { A.blend = 1; A.stav = 'volny'; if (A.c.S) A.hned = true; } }
      if (spusteno) {
        // the resting plug nudges forward now and then: there is more below
        if (A.stav === 'volny' && sy < 20 && Math.abs(A.cur.v) < 4 && !klidny) { klidCas += dt; if (klidCas > pohyb.pobidkaPo) { klidCas = 0; A.cur.v += pohyb.pobidka; A.bok.v += 60; } } else if (sy >= 20) klidCas = 0;
        pohni(A, dt);
      }
      // where the sticky stage is on the screen, computed, not measured
      const posun = pd ? clamp(sy + pd.top - pd.y, 0, Math.max(0, geo.st.b - pd.y - pd.h)) : 0;
      const doc = sy < (pd ? pd.y : 1e9) + okraj, ocas = !!pd && pd.y + posun + pd.h > sy - 60 && pd.y < sy + vh + okraj;
      prepni(vDoc1, doc, A); prepni(vOcas, ocas, A);
      if ((doc || ocas) && spusteno) {
        const y0 = klidny ? -1e9 : doc ? sy - okraj : pd.y - 100, y1 = klidny ? 1e9 : ocas ? pd.y + pd.h : sy + vh + okraj;
        kresli(A, y0, y1, +doc + 2 * +ocas);
      }
    }
    if (B.on) {
      if (klidny && B.stav !== 'zapojeny') { if (B.c.S) B.hned = true; else B.cur.x = B.L; }
      pohni(B, dt);
      const spod = geo.st?.b ?? 0;
      prepni(vVyvod, !!geo.zv && geo.zv.y < sy + vh + okraj && spod > sy - 60, B); prepni(vDoc2, sy + vh + okraj > spod, B);
      if (vVyvod.vidi || vDoc2.vidi) kresli(B, klidny ? -1e9 : sy - okraj, klidny ? 1e9 : sy + vh + okraj, +vVyvod.vidi + 2 * +vDoc2.vidi);
      zivStanice(klidny ? 0 : t, dt);
    }

    // signal on the beat
    const hraje = show.hraje || zkouska;
    signal += ((hraje && A.stav === 'zapojeny' && !klidny ? (zkouska ? 1 : hladce((show.uroven.hlavni || 0) * 4 + show.puls * .3)) : 0) - signal) * (1 - Math.exp(-dt * 5));
    if (signal > .01 || A.sviti || B.sviti) {
      let doba = show.hraje ? show.doba : cas * show.bpm / 60;
      if (show.bpm > 170) doba /= 2;                // never more than three marks a second
      const f = doba - Math.floor(doba);
      if (A.on) signaly(A, f, vDoc1.vidi ? sy - 60 : pd.y - 60, vOcas.vidi ? pd.y + pd.h : sy + vh + 60, false);
      if (B.on) signaly(B, f, sy - 60, sy + vh + 60, true);
      if (A.zdirka && vOcas.vidi) { const p = z1((show.hraje ? show.puls : Math.exp(-f * 5)) * signal); if (p !== A.puls) { A.puls = p; A.zdirka.style.setProperty('--puls', p); } }
    }
  }
  const prepni = (v, je, s) => { if (v.vidi !== je) { v.vidi = je; v.g.style.display = je ? '' : 'none'; if (v === vDoc2) konceB.style.display = je ? '' : 'none'; s.podpis = ''; } };

  // ------------------------------------------------------------------ when to rebuild
  let ceka = 0;
  const znovu = () => { if (!ceka) ceka = requestAnimationFrame(() => { ceka = 0; sestav(); }); };
  addEventListener('scroll', () => { sy = scrollY; }, { passive: true });
  addEventListener('resize', () => { if (document.documentElement.clientWidth !== sirka || Math.abs(innerHeight - vh) > 130) znovu(); });
  // a lazy picture may change the page by a fraction of a pixel, that is no reason to measure everything again
  const rozmery = new Map(), ro = new ResizeObserver(z => {
    let jine = false;
    for (const { target, contentRect: { width: w, height: h } } of z) {
      const p = rozmery.get(target);
      if (!p || Math.abs(p[0] - w) >= 1 || Math.abs(p[1] - h) >= 1) { rozmery.set(target, [w, h]); jine = true; }
    }
    if (jine) znovu();
  });
  ro.observe(hlavni);
  for (const s of ['#logo', '#podium', '#stage']) { const e = $(s); if (e) ro.observe(e); }
  const mo = new MutationObserver(() => { if (($('[data-zdirka="stage"]') ?? undefined) !== A.zdirka || (geo?.pd && !svgOcas.isConnected) || ($('[data-zdirka="vystup"]') ?? undefined) !== geo?.zv?.e) znovu(); });
  for (const s of ['#podium', '#pult-svetla']) { const e = $(s); if (e) mo.observe(e, { childList: true, subtree: true }); }
  klid.addEventListener?.('change', () => { if (klid.matches) { dopisLogo(); spusteno = true; } otisk = ''; znovu(); });
  addEventListener('load', znovu, { once: true });
  Promise.race([document.fonts.ready, new Promise(r => setTimeout(r, 900))]).then(() => { sestav(); document.fonts.ready.then(znovu); });

  document.addEventListener('ladeni', ({ detail }) => {
    if (detail === 'hodnota') { otisk = ''; znovu(); }
    if (detail === 'signal') zkouska = !zkouska;
    if (detail === 'logo' && logo) {
      scrollTo({ top: 0, behavior: 'instant' }); sy = 0;
      logo.t = 0; logo.hotovo = false; spusteno = false; A.cur.x = A.cur.v = 0; A.stav = 'volny'; A.podpis = '';
      for (const e of [...logo.kusy.map(k => k.e), ...logo.pismena]) { e.style.strokeDasharray = '1 2'; e.style.visibility = 'hidden'; }
      A.vrstvy.forEach((v, k) => { v.telo.setAttribute('d', ''); A.konektory[k].g.style.display = 'none'; });
    }
    if (detail === 'zapojit') for (const s of [A, B]) if (s.on && s.stav === 'zapojeny') { s.stav = 'volny'; s.cur.x = s.L - 260; s.cur.v = 0; s.zdirka?.classList.remove('zapojena'); }
  });
  return { tik };
}
