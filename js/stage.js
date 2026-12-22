// The stage: one illustrated scene on canvas, drawn in the line language of the logo.
// Scene units: height is always 660, width follows the element. Reads show.*, writes nothing to it.
import { show } from './show.js';
import { SZ } from './tvary.js';

// For the camera further down the page: the picture and where to point. `snimek` counts finished pictures.
export const kamera = { platno: null, snimek: 0, zaber: () => null };

const H = 660, PATA = 614, HORIZONT = 520;            // scene height, deck line, wall meets floor
const NOC = [20, 19, 18], TLUM = [58, 55, 51], BILA = [255, 255, 255], SEDA = [150, 144, 134], ZLUTA = [255, 205, 89];
const KANALY = { bici: [255, 141, 107], basa: [126, 200, 255], kytara: [185, 224, 122], zpev: [255, 212, 94] };
const POHYBY = ['stoji', 'houpani', 'kriz', 'vlna', 'rucne'];
const TAU = Math.PI * 2;

const { min, max, abs, sin, cos, exp, hypot, atan2, acos, sqrt } = Math;
const omez = (x, a = 0, b = 1) => x > a ? min(b, x) : a;      // also turns NaN into a
const lerp = (a, b, k) => a + (b - a) * k;
const mix = (a, b, k) => [lerp(a[0], b[0], k), lerp(a[1], b[1], k), lerp(a[2], b[2], k)];
const rgb = (c, a = 1) => `rgba(${c[0] | 0},${c[1] | 0},${c[2] | 0},${a < .001 ? 0 : a.toFixed(3)})`;
const hladce = x => (x = omez(x)) * x * (3 - 2 * x);
const ven = x => 1 - (1 - omez(x)) ** 3;
const krok = (dt, tau) => 1 - exp(-dt / tau);          // frame-rate independent smoothing
const zlomek = x => x - Math.floor(x);
const hex = s => { const m = /^#?([\da-f]{6})$/i.exec(s || ''); if (!m) return BILA; const n = parseInt(m[1], 16); return [n >> 16, n >> 8 & 255, n & 255]; };

// Follows a target but starts a new rise at most every 0.5 s, so nothing on stage can flash above 3 Hz.
// Limiters with a common gate share that allowance (blackout and blinder pressed in turns).
class Omezovac {
  constructor(v = 0, odstup = .5, brana = { cas: 9 }) { this.v = v; this.odstup = odstup; this.brana = brana; this.nahoru = false; }
  krok(cil, dt, tn, td) {
    if (cil > this.v + .004) {
      if (!this.nahoru) { if (this.brana.cas < this.odstup) return this.v; this.brana.cas = 0; this.nahoru = true; }
      this.v += (cil - this.v) * krok(dt, tn);
    } else { if (cil < this.v - .004) this.nahoru = false; this.v += (cil - this.v) * krok(dt, td); }
    return this.v;
  }
}

// Two-bone joint (knee, elbow). Bends to the given side, stretches when the target is too far.
function kloub(ax, ay, bx, by, l1, l2, strana) {
  const dx = bx - ax, dy = by - ay, d = max(1, hypot(dx, dy)), a = min(l1, (l1 * l1 - l2 * l2 + d * d) / (2 * d)), v = sqrt(max(0, l1 * l1 - a * a)) * strana;
  return [ax + dx / d * a - dy / d * v, ay + dy / d * a + dx / d * v];
}

export function init({ klid }) {
  const pod = document.getElementById('podium'), sekce = document.getElementById('stage');
  if (!pod) return { tik() {} };
  pod.insertAdjacentHTML('beforeend', `<canvas class="podium-platno" role="img" aria-label="Kreslené pódium s kapelou, aparaturou, světly a publikem. Reaguje na zvukový a světelný pult."></canvas>
    <div class="podium-vyzva"><h2>Zapojte pódium</h2><p>Stačí posunout stránku ještě kousek níž.</p></div>
    <div class="stagebox"><span class="stagebox-vyzva"></span><span class="stagebox-vyzva"></span><i class="zdirka" data-zdirka="stage"></i><span class="stagebox-led"></span></div>`);
  const platno = kamera.platno = pod.querySelector('canvas'), hl = platno.getContext('2d', { alpha: false });
  const novy = () => { const p = document.createElement('canvas'); return [p, p.getContext('2d')]; };
  const [herciP, herci] = novy(), [vzduchP, vzduch] = novy();   // lit objects; beams in the air (half resolution)
  let c = herci;                                                // context the drawing helpers use

  // --- state
  let W = 0, m = 1, dpr = 1, kvalita = 1, sirka = 0, vyska = 0, R = null, viditelne = false, preskoceno = false;
  let cas = 0, proud = 0, faze = 0, sykani = 0, posun = 0, pomaly = 0, plynule = 0, zkuseno = false, nacita = false, kresliDo = 0, podpis = '', minuleBici = 0;
  let predstaveni = 0, soustred = 0, naraz1 = 0, klep = 0, odpocet = 0, osvetlovac = false, kameraCas = 0;   // show level, heads on the drummer, burst on beat one, sticks up
  let slava = 0, naMiste = 0, sladeno = 0, rozladeno = 9, poslednitakt = -1, nabito = true;   // cheer at power-up, time the stage waits on screen; how long everything has been right, bar counter, cannons loaded
  const slys = { bici: 0, basa: 0, kytara: 0, zpev: 0 };             // how well the fans hear their instrument in the mix
  const ZAKLAD = { ...show.fader };                                  // default faders = a balanced mix
  let lide = [], papirky = [];
  const vid = { bici: 1, basa: 1, kytara: 1, zpev: 1, hlavni: 1 };   // channel open, 0 = dim outline
  const hra = { bici: 0, basa: 0, kytara: 0, zpev: 0 };              // the musician is playing
  const uro = { bici: 0, basa: 0, kytara: 0, zpev: 0, hlavni: 0, nizke: 0, ruka: 0 };
  const vaha = Object.fromEntries(POHYBY.map(p => [p, 0]));
  const mireni = { x: .5, y: .6 }, cinely = [[0, 0], [0, 0], [0, 0]], vlasy = [0, 0];
  const brana = { cas: 9 }, jas = new Omezovac(0, .5, brana), blinder = new Omezovac(0, .5, brana), rytmus = new Omezovac(1, .36);
  let rychlost = .5, kour = .5, svetlo = 0, hlavy = [];
  vaha[show.svetla.pohyb in vaha ? show.svetla.pohyb : 'houpani'] = 1;

  const logo = SZ.logo.strokes.concat(SZ.logo.studio).map((d, i) => {
    const e = document.createElementNS('http://www.w3.org/2000/svg', 'path'); e.setAttribute('d', d);
    return { p: new Path2D(d), l: e.getTotalLength(), studio: i >= SZ.logo.strokes.length };
  });
  const mlha = vyrobMlhu();
  const vzorV = vzduch.createPattern(mlha, 'repeat'), vzorH = hl.createPattern(vyrobMlhu(true), 'repeat-x');

  // --- drawing helpers. A "tube" is a thick stroke with a thinner one inside, so joined tubes get one common outline.
  let B = '#fff', V = '#1f1d1b', T = '#333', L = 8;             // line, dark fill, tinted fill, line width
  const cesta = b => { c.beginPath(); c.moveTo(b[0], b[1]); if (b.length === 2) c.lineTo(b[0] + .01, b[1]); for (let i = 2; i < b.length; i += 2) c.lineTo(b[i], b[i + 1]); };
  // Knock a clear gap around the next object so overlapping things stay readable; what is behind shows through.
  const vyrez = w => { c.globalCompositeOperation = 'destination-out'; c.lineWidth = w; c.strokeStyle = '#000'; c.stroke(); c.globalCompositeOperation = 'source-over'; };
  const cara = (b, w = L, barva = B) => { cesta(b); c.lineWidth = w; c.strokeStyle = barva; c.stroke(); };
  function trubky(casti, mezera = 5) {
    if (mezera) for (const [b, w] of casti) { cesta(b); vyrez(w + L + mezera * 2); }
    for (const [b, w, , plna] of casti) { cesta(b); if (plna) { c.closePath(); c.fillStyle = B; c.fill(); } c.lineWidth = w + L; c.strokeStyle = B; c.stroke(); }
    for (const [b, w, f, plna] of casti) { cesta(b); const s = f || V; if (plna) { c.closePath(); c.fillStyle = s; c.fill(); } c.lineWidth = w - L; c.strokeStyle = s; c.stroke(); }
  }
  const obdelnik = (x, y, w, h, r) => { r = min(r, w / 2, h / 2); c.beginPath(); c.moveTo(x + r, y); c.arcTo(x + w, y, x + w, y + h, r); c.arcTo(x + w, y + h, x, y + h, r); c.arcTo(x, y + h, x, y, r); c.arcTo(x, y, x + w, y, r); c.closePath(); };
  function krabice(x, y, w, h, r = 9, f = V, mezera = 0) {
    obdelnik(x, y, w, h, r);
    if (mezera) vyrez(L + mezera * 2);
    c.fillStyle = f; c.fill(); c.lineWidth = L; c.strokeStyle = B; c.stroke();
  }
  const podPortal = () => { c.beginPath(); c.rect(0, R.portalY, W, H); c.clip(); };
  const kruh = (x, y, r, f, w = 0) => { c.beginPath(); c.arc(x, y, max(0, r), 0, TAU); if (f) { c.fillStyle = f; c.fill(); } if (w) { c.lineWidth = w; c.strokeStyle = B; c.stroke(); } };
  const elipsa = (x, y, rx, ry, uhel, f, w = L) => { c.beginPath(); c.ellipse(x, y, rx, ry, uhel, 0, TAU); if (f) { c.fillStyle = f; c.fill(); } if (w) { c.lineWidth = w; c.strokeStyle = B; c.stroke(); } };
  const v = (x, y, s, fn, uhel = 0) => { c.save(); c.translate(x, y); if (uhel) c.rotate(uhel); if (s !== 1) c.scale(s, s); fn(); c.restore(); };
  // Speaker cone: the surround stays, the cone travels.
  function membrana(x, y, r, zdvih) { kruh(x, y, r, V, L * .85); kruh(x, y, r * lerp(.4, .74, omez(zdvih)), B); }
  // Colours of one group: p = power, k = channel open.
  function barvy(zaklad, p, k) {
    const tma = .42 + .42 * (1 - usek(1.7, 2.5)), s = p * (tma + (1 - tma) * svetlo), temna = lerp(.78, 1, p);
    const b = mix(TLUM, zaklad, k * s).map(x => x * temna);
    B = rgb(b); V = rgb(mix(NOC, b, .05)); T = rgb(mix(NOC, b, .2 * p + .03));
  }

  // --- power-up: every part has its own window on a common time line
  const usek = (a, b) => omez((proud - a) / (b - a));
  const zadunit = a => { const t = proud - a; return t <= 0 || t > 1.2 ? 1 : 1 + .075 * exp(-t * 5.5) * sin(t * 21); };

  // --- instruments and players; origin at the feet, y up is negative
  function nohy(kx, ky, stopy, sirkaN = 19, delka = 54) {
    const d = [];
    stopy.forEach(([x, y, s], i) => { const bx = kx + (i ? 12 : -12), k = kloub(bx, ky, x, y, delka, delka, s); d.push([[bx, ky, k[0], k[1], x, y], sirkaN]); });
    for (const [b, w] of d) { cesta(b); vyrez(w + 9); } for (const [b, w] of d) cara(b, w);
    stopy.forEach(([x, y], i) => cara([x + (i ? -2 : 2), y + 4, x + (i ? 15 : -15), y + 4], 17));
  }
  const paze = (b, w = 13.5) => { cesta(b); vyrez(w + 9); cara(b, w); };
  function struny(x0, x1, sila, n) {
    c.lineWidth = 2.6; c.strokeStyle = rgb(BILA, (.25 + .7 * min(1, sila * 3)) * svetlo);
    for (let i = 0; i < n; i++) { const a = sila * 17 * cos(sykani * 31 + i * 2.1), y = (i - (n - 1) / 2) * 3.4; c.beginPath(); c.moveTo(x0, y); c.quadraticCurveTo((x0 + x1) / 2, y + a, x1, y); c.stroke(); }
  }

  // Everybody jumps on beat one and in the middle of the loop: [height, knees bent before and after].
  function vyskok(zpozdeni, vyska, h) {
    if (klid.matches || !show.hraje && h < .05) return [0, 0];
    const J = show.doby >= 16 ? 16 : show.doby, q = ((show.doba - zpozdeni) % J + J) % J, let_ = .92;
    return q < let_ ? [4 * (q / let_) * (1 - q / let_) * vyska * h, 0] : [0, h * 15 * (hladce((q - J + .6) / .45) + (q < let_ + .5 ? 1 - hladce((q - let_) / .5) : 0))];
  }
  // hit of the sticks while counting in, 1 right on it
  const hit = () => odpocet > 0 && !klid.matches ? exp((odpocet - Math.ceil(odpocet)) * 5) : 0;

  function basak(x, y, s, uhelKrku) {
    const h = hra.basa, d = show.doba * TAU, z = klid.matches ? 0 : 1;
    const [nahoru, pokrc] = vyskok(.03, 30, h), dech = sin(cas * 1.5) * 1.6 * z + pokrc + hit() * 3, drep = (5 + 5 * cos(d)) * h * z + dech, hup = (sin(d / 4) * 9 * h + sin(cas * .7) * 2) * z, kyv = (cos(d + .5) * 5 * h) * z;
    barvy(KANALY.basa, usek(1.05, 1.6), vid.basa);
    v(x, y - nahoru, s * zadunit(1.05), () => {
      const kx = hup * .7, ky = -114 + drep, rx = hup * 1.3, ry = -188 + drep;
      nohy(kx, ky, [[-24, -10, 1], [26, -10, -1]]);
      trubky([[[rx - 22, ry + 4, rx + 22, ry + 4, kx + 13, ky, kx - 13, ky], 17, T, 1]]); cara([rx, ry - 4, rx + 1, ry - 18], 14); trubky([[[rx + 2, ry - 36 + kyv], 41]], 0);
      // beanie and beard
      const gx = rx + 2, gy = ry - 36 + kyv;
      c.fillStyle = B; c.beginPath(); c.arc(gx, gy - 3, 24.5, Math.PI, 0); c.closePath(); c.fill(); cara([gx - 22, gy - 5, gx + 22, gy - 5], 10); cara([gx, gy - 29, gx, gy - 31], 9);
      c.beginPath(); c.moveTo(gx - 24, gy + 4); c.quadraticCurveTo(gx - 22, gy + 34, gx, gy + 38); c.quadraticCurveTo(gx + 22, gy + 34, gx + 24, gy + 4); c.quadraticCurveTo(gx + 11, gy + 13, gx, gy + 9); c.quadraticCurveTo(gx - 11, gy + 13, gx - 24, gy + 4); c.fill();
      const u = uhelKrku + sin(d / 4) * .035 * h * z, bx = kx - 6, by = ky - 8, co = cos(u), si = sin(u);
      cara([rx - 17, ry + 3, kx + 20, ky - 14], 6);
      v(bx, by, 1, () => {
        const telo = () => { c.beginPath(); c.moveTo(-50, -4); c.bezierCurveTo(-54, -32, -28, -33, -12, -24); c.bezierCurveTo(0, -17, 12, -30, 27, -28); c.bezierCurveTo(33, -26, 26, -13, 20, -8); c.lineTo(20, 8); c.bezierCurveTo(27, 13, 22, 24, 12, 23); c.bezierCurveTo(-2, 20, -8, 24, -20, 29); c.bezierCurveTo(-40, 34, -53, 18, -50, -4); c.closePath(); };
        telo(); vyrez(20); cesta([20, 0, 158, 0]); vyrez(21);
        cara([20, 0, 134, 0], 11); telo(); c.fillStyle = V; c.fill(); c.lineWidth = L; c.strokeStyle = B; c.stroke();
        cara([134, 0, 156, -4], 14); for (const px of [140, 149, 158]) cara([px, -8, px + 1, -16], 5);
        cara([-8, -7, -8, 7], 6); cara([-34, -5, -34, 5], 6); struny(-36, 134, uro.basa * .8, 3);
      }, u);
      const hr = 52 + 34 * (.4 + (.5 * sin(d / 8) + .1) * h), hx = bx + hr * co, hy = by + hr * si + 3, px = bx - 12 * co, py = by - 12 * si + sin(d) * 4 * h * z - 2;
      const l1 = kloub(rx + 26, ry + 6, hx, hy, 44, 44, -1), l2 = kloub(rx - 26, ry + 6, px, py, 44, 42, 1);
      paze([rx + 26, ry + 6, ...l1, hx, hy]); paze([rx - 26, ry + 6, ...l2, px, py]);
      kruh(hx, hy, 9.5, B); kruh(px, py, 9.5, B);
    });
  }

  function kytarista(x, y, s, uhelKrku) {
    const h = hra.kytara, d = show.doba * TAU, z = klid.matches ? 0 : 1, u0 = uro.kytara;
    const [nahoru, pokrc] = vyskok(0, 52, h), drep = (6 - 6 * cos(d)) * h * z + 6 + pokrc + hit() * 3 + sin(cas * 1.7 + 1) * 1.6 * z, zaklon = (sin(d / 4 + 1) * 8 * h + sin(cas * .8) * 2) * z, kyv = (6 * cos(d) * h) * z;
    barvy(KANALY.kytara, usek(1.25, 1.8), vid.kytara);
    v(x, y - nahoru, s * zadunit(1.25), () => {
      const kx = zaklon * .3, ky = -108 + drep, rx = -4 + zaklon * 1.4, ry = -180 + drep, gx = rx - 1 + kyv * .5, gy = ry - 36 + kyv;
      nohy(kx, ky, [[-40, -10, 1], [38, -10, -1]]);
      trubky([[[rx - 20, ry + 4, rx + 20, ry + 4, kx + 13, ky, kx - 13, ky], 17, T, 1]], 0);
      cara([rx, ry - 4, rx, ry - 14], 13); trubky([[[gx, gy], 39]], 0); cara([gx - 2, gy + 11, gx + 8, gy + 10], 3.5);
      // quiff, bounces with a spring
      const vl = vlasy[0] * .5; c.fillStyle = B; c.beginPath(); c.moveTo(gx - 24, gy + 8); c.bezierCurveTo(gx - 31, gy - 12, gx - 30 + vl * .4, gy - 32, gx - 8 + vl * .7, gy - 38); c.bezierCurveTo(gx + 10 + vl, gy - 44, gx + 34 + vl, gy - 40, gx + 35 + vl, gy - 26); c.bezierCurveTo(gx + 35 + vl, gy - 13, gx + 16, gy - 13, gx + 4, gy - 11); c.bezierCurveTo(gx - 8, gy - 10, gx - 13, gy - 4, gx - 14, gy + 10); c.closePath(); c.fill();
      c.lineWidth = 3.2; c.strokeStyle = B; for (const q of [-4, 9]) { c.beginPath(); c.arc(gx + q, gy - 1, 3.6, .1 * Math.PI, .9 * Math.PI); c.stroke(); }
      const u = uhelKrku + sin(d / 4 + 1) * .06 * h * z, bx = kx - 4, by = ky - 6, co = cos(u), si = sin(u);
      cara([rx - 16, ry + 3, kx + 16, ky - 12], 6);
      v(bx, by, 1, () => {
        const telo = () => { c.beginPath(); c.moveTo(24, -9); c.lineTo(-52, -36); c.lineTo(-60, -20); c.lineTo(-22, 0); c.lineTo(-60, 20); c.lineTo(-52, 36); c.lineTo(24, 9); c.closePath(); };
        telo(); vyrez(20); cesta([20, 0, 138, 0]); vyrez(20);
        cara([20, 0, 118, 0], 10); telo(); c.fillStyle = V; c.fill(); c.lineWidth = L; c.strokeStyle = B; c.stroke(); c.fillStyle = B;
        c.beginPath(); c.moveTo(116, -7); c.lineTo(140, 0); c.lineTo(116, 7); c.closePath(); c.fill(); c.stroke();
        cara([3, -5, 3, 5], 5); cara([-14, -5, -14, 5], 5); struny(-14, 118, u0, 3);
      }, u);
      const uder = sin(d) * 11 * h * z, hr = 58 + 26 * (.5 + .5 * sin(d / 4 + 2)) * h, hx = bx + hr * co, hy = by + hr * si + 3, px = bx - 5 * co + uder * si * .3, py = by - 5 * si + uder;
      const l1 = kloub(rx + 24, ry + 6, hx, hy, 42, 42, -1), l2 = kloub(rx - 24, ry + 6, px, py, 42, 42, 1);
      paze([rx + 24, ry + 6, ...l1, hx, hy]); paze([rx - 24, ry + 6, ...l2, px, py]);
      kruh(hx, hy, 9.5, B); kruh(px, py, 9.5, B);
    });
  }

  function zpevacka(x, y, s) {
    const h = hra.zpev, d = show.doba * TAU, z = klid.matches ? 0 : 1, u = uro.zpev;
    const [nahoru, pokrc] = vyskok(.05, 24, h), drep = (3 - 3 * cos(d)) * h * z + pokrc * .7 + hit() * 2 + sin(cas * 1.6 + 2) * 1.5 * z, hup = (sin(d / 4 + .6) * 8 * h + sin(cas * .9) * 2) * z;
    barvy(KANALY.zpev, usek(1.45, 2), vid.zpev);
    v(x, y - nahoru, s * zadunit(1.45), () => {
      const kx = hup * .8, ky = -118 + drep, rx = hup * 1.1 - 2, ry = -180 + drep, gx = rx + 3 + u * 3, gy = ry - 34 - u * 3;
      // ponytail
      const vl = vlasy[1]; c.beginPath(); c.moveTo(gx - 14, gy - 16); c.bezierCurveTo(gx - 46, gy - 34, gx - 52 + vl * .5, gy + 4, gx - 44 + vl, gy + 44); vyrez(27); c.lineWidth = 17; c.strokeStyle = B; c.stroke();
      nohy(kx, ky + 30, [[-19, -10, 1], [19, -10, -1]], 15, 41);
      // dress
      trubky([[[rx - 15, ry + 4, rx + 15, ry + 4, kx + 10, ky - 6, kx + 34 + hup * .5, ky + 46, kx - 34 + hup * .5, ky + 46, kx - 10, ky - 6], 16, T, 1]]); cara([rx, ry - 4, rx + 1, ry - 16], 11); trubky([[[gx, gy], 39]], 2);
      c.fillStyle = B; c.beginPath(); c.arc(gx, gy, 23.5, Math.PI * .84, Math.PI * 1.97); c.quadraticCurveTo(gx + 12, gy - 13, gx + 1, gy - 14); c.quadraticCurveTo(gx - 7, gy - 4, gx - 13, gy + 2); c.lineTo(gx - 17, gy + 12); c.closePath(); c.fill();
      c.beginPath(); c.arc(gx + 6, gy - 5, 4, .15 * Math.PI, .85 * Math.PI); c.lineWidth = 3.2; c.strokeStyle = B; c.stroke();
      elipsa(gx + 9, gy + 9, 3.4 + u * 1.6, 1.7 + u * 5, 0, B, 0);
      // microphone stand
      const nx = 78, tx = 66 + hup * .35, ty = -196, u1 = atan2(ty + 6, tx - nx);
      cesta([nx, -6, tx, ty]); vyrez(L + 10); cara([nx, -6, tx, ty], L); cara([nx - 24, -4, nx + 24, -4], 10);
      v(tx, ty, 1, () => { krabice(-12, -40, 24, 42, 12, V, 5); cara([-8, -18, 8, -18], 5); }, -.62 + (u1 + Math.PI / 2) * .5);
      // sound leaving the microphone
      for (let i = 0; i < 3; i++) { const f = zlomek(sykani * .75 + i / 3), a = omez(u * 1.5) * sin(f * Math.PI) * z + (z ? 0 : omez(u * 1.5) * (1 - i * .3)), r = 30 + (z ? f : i / 3) * 46 * R.vlny; if (a > .02) { c.globalAlpha = a; c.beginPath(); c.arc(tx + 2, ty - 18, r, -.75, .55); c.lineWidth = L; c.strokeStyle = B; c.stroke(); c.globalAlpha = 1; } }
      // the free arm hangs at rest and opens up with the voice
      const zd = hladce(h * (.2 + uro.ruka * 1.15)), a1 = lerp(.5, 1.75, zd) + sin(d / 2) * .06 * h * z, a2 = lerp(-.25, 2.75, zd) + sin(d / 2) * .1 * h * z, sx = rx - 18, sy = ry + 6, ex = sx - sin(a1) * 38, ey = sy + cos(a1) * 38, hx = ex - sin(a2) * 36, hy = ey + cos(a2) * 36;
      const mx = lerp(nx, tx, .72), my = lerp(-6, ty, .72), l1 = kloub(rx + 18, ry + 6, mx, my, 41, 41, -1);
      paze([sx, sy, ex, ey, hx, hy], 12.5); paze([rx + 18, ry + 6, ...l1, mx, my]);
      kruh(hx, hy, 8.5, B); kruh(mx, my, 8.5, B);
    });
  }

  function bici(x, y, s) {
    const h = hra.bici, d = show.doba, z = klid.matches ? 0 : 1, u = uro.bici, k = omez(show.puls * 1.2) * h * z;
    barvy(KANALY.bici, usek(1.15, 1.7), vid.bici);
    v(x, y, s * zadunit(1.15), () => {
      const p = zlomek(d), q = zlomek((d + 1) / 2), zdL = sin(zlomek(d * 2) * Math.PI) * .55 * h * z, zdR = (q < .45 ? 0 : hladce((q - .45) / .3) * (1 - hladce((q - .82) / .18))) * h * z;
      const nad = (3 * cos(p * TAU)) * h * z, rx = sin(d * TAU / 4) * 4 * h * z, ry = -186 - nad * .6, gx = rx * 1.6, gy = ry - 35 + nad;
      // drummer
      trubky([[[rx - 24, ry + 6, rx + 24, ry + 6, 14, -90, -14, -90], 17, T, 1]]); cara([rx, ry - 2, gx, gy + 18], 14); trubky([[[gx, gy], 40]], 2);
      c.fillStyle = B; for (let i = 0; i < 9; i++) { const a = Math.PI * (.98 + i / 8 * 1.04); kruh(gx + cos(a) * 21, gy + sin(a) * 20 - 3, 10.5, B); }
      c.beginPath(); c.arc(gx, gy, 24, Math.PI * 1.02, -.02 * Math.PI); c.quadraticCurveTo(gx, gy - 14, gx - 24, gy); c.fill();
      cara([gx - 14, gy + 2, gx - 6, gy + 2], 9); cara([gx + 6, gy + 2, gx + 14, gy + 2], 9); cara([gx - 13, gy, gx + 13, gy], 4); cara([gx - 4, gy + 12, gx + 5, gy + 11], 3.5);   // sunglasses
      // stands
      cara([-106, 0, -106, -190], 6); cara([112, 0, 112, -206], 6); cara([158, 0, 158, -128], 6); cara([146, -2, 158, -22, 170, -2], 6); cara([-118, -2, -106, -22, -94, -2], 6);
      const cinel = (cx, cy, r, i, sk) => v(cx, cy, 1, () => { elipsa(0, 0, r, 7, 0, T, L * .85); cara([0, -7, 0, -13], 7); }, sk + cinely[i][0]);
      cinel(112, -208, 46, 1, -.14); cinel(-106, -190, 50, 0, .12);
      cinel(158, -122, 34, 2, 0); cara([128, -132 - 5 * h * (1 - omez(u)), 188, -132 - 5 * h * (1 - omez(u))], 7);
      // arms and sticks, viewer's left hand rides the cymbal, the right one plays the snare
      const ruka = (sx, tx, ty, st, dx, dy, zd) => { const hx = tx, hy = ty - zd * 26, l = kloub(sx, ry + 8, hx, hy, 40, 38, st); paze([sx, ry + 8, ...l, hx, hy]); const a = atan2(dy, dx) - zd * .9 * Math.sign(dx); cesta([hx - cos(a) * 8, hy - sin(a) * 8, hx + cos(a) * 44, hy + sin(a) * 44]); vyrez(14); cara([hx - cos(a) * 8, hy - sin(a) * 8, hx + cos(a) * 44, hy + sin(a) * 44], 5.5, B); kruh(hx, hy, 9, B); };
      const tk = hladce(klep), od = 9 * (1 - hit()), kde = (a, b) => lerp(a, b, tk);    // counting in: sticks meet above the head
      ruka(rx - 26, kde(-62, -39 - od), kde(-176, -246), 1, kde(-40, 34), kde(-14, -26), zdL * (1 - tk)); ruka(rx + 26, kde(66, 39 + od), kde(-146, -246), -1, kde(40, -34), kde(16, -26), zdR * (1 - tk));
      // floor tom, snare, rack toms, kick
      cara([-140, 0, -140, -40], 6); cara([-86, 0, -86, -40], 6); krabice(-145, -88 - k, 64, 62, 9, V, 4); cara([-143, -70 - k, -83, -70 - k], 5);
      cara([112, 0, 112, -80], 6); krabice(82, -112, 62, 27, 8, V, 4); cara([84, -98, 142, -98], 4);
      for (const st of [-1, 1]) v(st * 37, -132 - k * 2, 1, () => { krabice(-31, -22, 62, 42, 9, V, 4); cara([-29, -9, 29, -9], 5); }, st * .1);
      cara([-46, -14, -62, 0], 7); cara([46, -14, 62, 0], 7);
      kruh(0, -56 - k * 1.5, 54 + k * 1.5); vyrez(L * 1.15 + 9); kruh(0, -56 - k * 1.5, 54 + k * 1.5, T, L * 1.15);
      const zl = c.lineWidth; v(-20.500, -90 - k * 1.5, .118 * (1 + k * .16), () => { c.lineWidth = 74; c.strokeStyle = B; c.stroke(logo[0].p); }); c.lineWidth = zl;
      if (k > .03) { c.globalAlpha = k * .6; kruh(0, -57, 61 + (1 - k) * 22, null, 5); c.globalAlpha = 1; }
    });
  }

  function basovyAparat(x, y, s) {
    barvy(KANALY.basa, usek(.85, 1.3), vid.basa); const u = uro.basa, t = uro.basa * 3;
    v(x, y, s * zadunit(.85), () => {
      krabice(-62, -112, 124, 112); membrana(0, -56, 38, u * 1.05); krabice(-62, -228, 124, 112);
      for (const [a, b, i] of [[-29, -199, 0], [29, -199, 1], [-29, -145, 2], [29, -145, 3]]) membrana(a, b, 19, u * .9 + sin(cas * 2 + i) * .02);
      krabice(-56, -266, 112, 34, 8, T); for (const a of [-36, -20, -4]) kruh(a, -249, 4.5, B); cara([18, -249, 18 + 24 * omez(t / 3 + .02), -249], 7);
    });
  }
  function kytarovyAparat(x, y, s) {
    barvy(KANALY.kytara, usek(.95, 1.4), vid.kytara); const u = uro.kytara, ch = klid.matches ? 0 : sin(sykani * 47) * u * 1.6;
    v(x + ch * .5, y, s * zadunit(.95), () => {
      krabice(-66, -134, 132, 134); for (const [a, b] of [[-30, -99], [30, -99], [-30, -36], [30, -36]]) membrana(a, b, 22, .12 + u * 1.1);
      krabice(-66, -180, 132, 40, 9, T); for (const a of [-44, -28, -12, 4]) kruh(a, -160, 4.5, B); kruh(44, -160, 6, B);
      cara([-18, -190, 18, -190], 6);
    });
  }
  function pole(x, y, s, strana, n) {            // line array, comes down on its motors
    const p = usek(.35, 1.05), dolu = (1 - ven(p)) * -460; if (p <= 0) return;
    barvy(BILA, hladce(p * 1.6), min(1, vid.hlavni)); const u = uro.nizke, t = uro.hlavni;
    v(x, y + dolu, s, () => {
      cara([-24, -56 / s, -24, -4], 4); cara([24, -56 / s, 24, -4], 4); cara([-40, 0, 40, 0], 9);
      c.save(); c.translate(0, 8);
      for (let i = 0; i < n; i++) {
        c.translate(-strana * 46, 0); c.rotate(strana * -.012 * i); c.translate(strana * 46, 0);
        krabice(-46, 4, 92, 27, 6); const r = 4.6 + 4.4 * omez(t * .9 + u * .3); kruh(-25, 17.500, r, B); kruh(25, 17.500, r, B); cara([-7, 17.500, 7, 17.500], 5);
        c.translate(0, 34);
      }
      c.restore();
    });
  }
  function sub(x, y, s, a) {
    barvy(BILA, usek(a, a + .4), min(1, vid.hlavni)); const u = uro.nizke;
    v(x, y - u * 2.5, s * zadunit(a), () => { krabice(-68, -116, 136, 116, 11); membrana(0, -58, 41, u * 1.1); for (const sx of [-1, 1]) cara([sx * 54, -98, sx * 54, -96], 7), cara([sx * 54, -20, sx * 54, -18], 7); });
  }
  function odposlech(x, y, s, a) {               // wedge seen from the audience
    barvy(SEDA, usek(a, a + .4), min(1, vid.hlavni * 1.2));
    v(x, y, s * zadunit(a), () => { c.beginPath(); c.moveTo(-40, 0); c.lineTo(-30, -30); c.lineTo(30, -30); c.lineTo(40, 0); c.closePath(); c.fillStyle = V; c.fill(); c.lineWidth = L * .85; c.strokeStyle = B; c.stroke(); cara([-12, -15, 12, -15], 6); });
  }
  function kresliLogo(x, y, s) {
    barvy(ZLUTA, usek(.75, 1.2), omez(vid.hlavni * 1.1)); const z = 1 + uro.nizke * .028, plna = B;
    v(x, y, s * z, () => {
      c.translate(-SZ.logo.w / 2, -SZ.logo.h / 2);
      const kresba = barva => logo.forEach((l, i) => {
        const p = barva ? 1 : ven(usek(.75 + (l.studio ? .75 + (i - 4) * .05 : [0, .3, .72, .8][i]), 1.05 + (l.studio ? .75 + (i - 4) * .05 : [.05, .45, .5, .58][i])));
        if (p <= 0) return; if (p < 1) c.setLineDash([l.l * p, l.l + 90]);
        c.lineWidth = l.studio ? 11 : SZ.logo.sw; c.lineCap = l.studio ? 'butt' : 'round'; c.strokeStyle = barva || plna; c.stroke(l.p); if (p < 1) c.setLineDash([]);
      });
      if (proud > .3 && proud < 2) kresba(rgb(mix(NOC, TLUM.map(q => q * .6), usek(.3, .7)))); kresba();   // before that the invitation stands here
      c.lineCap = 'round';
    });
  }

  // --- lights
  function hlava(h) {
    const p = usek(.55 + h.i * .05, 1.05 + h.i * .05), dolu = (1 - ven(p)) * -120; if (p <= 0) return;
    const u = h.uhel, naklon = omez((h.ty - 440) / 160), sv = h.sila; barvy([205, 199, 189], p, 1);
    v(h.x, h.y - 30 + dolu, R.hlavaS, () => {
      krabice(-17, -10, 34, 13, 5, V); const s = 21 - 5 * abs(sin(u));
      cara([-s, 26, -s, 11, -s + 6, 6, s - 6, 6, s, 11, s, 26], 6.5);
      c.save(); c.translate(0, 27); c.rotate(-u); L = 6.5; krabice(-14, -17, 28, 40, 9, V); L = R.L;
      const cl = mix(TLUM, mix(h.barva, BILA, .55), omez(sv * 1.3)); elipsa(0, 22, 13, 3.5 + naklon * 5, 0, rgb(cl), 0); cara([-6, -8, 6, -8], 4); c.restore(); kruh(-s, 27, 4.5, B); kruh(s, 27, 4.5, B);
    });
  }
  // Exact outline of a cone from the lens to an ellipse, for any direction.
  function kuzel(k, h, z = 1) {
    const rx = h.rx * z, ry = h.ry * z, q = rx / ry, dx = h.sx - h.tx, dy = (h.sy - h.ty) * q, d = max(rx * 1.02, hypot(dx, dy)), zakl = atan2(dy, dx), a = acos(rx / d), nx = cos(h.uhel) * 9, ny = -sin(h.uhel) * 9;
    k.beginPath(); k.moveTo(h.sx - nx, h.sy - ny); k.lineTo(h.sx + nx, h.sy + ny); k.ellipse(h.tx, h.ty, rx, ry, 0, zakl + a, zakl - a + TAU, false); k.closePath();
  }
  function prechod(k, h, a0, a1, a2) { const g = k.createLinearGradient(h.sx, h.sy, h.tx, h.ty + h.ry); g.addColorStop(0, rgb(h.barva, a0)); g.addColorStop(.45, rgb(h.barva, a1)); g.addColorStop(1, rgb(h.barva, a2)); return g; }

  function cile(h, i, n) {
    const s = n > 1 ? i / (n - 1) : .5, st = R.st, od = h.x - st, sud = i % 2 ? 1 : -1, f = faze; let x = 0, y = 0;
    const pridej = (w, px, py) => { x += w * px; y += w * py; };
    if (vaha.stoji > .001) pridej(vaha.stoji, st + od * 1.04, 566);
    if (vaha.houpani > .001) pridej(vaha.houpani, h.x + sin(f + i * .32) * R.rozkyv, 562 + 22 * cos(f + i * .32) * sud);
    if (vaha.kriz > .001) pridej(vaha.kriz, st - od * (.35 + .75 * sin(f * .8)) + sud * 18, 560 + 20 * cos(f * .8) * sud);
    if (vaha.vlna > .001) pridej(vaha.vlna, st + od * 1.08 + sin(f * .5) * 40, 474 + 104 * sin(f * 1.25 - i * .75));
    if (vaha.rucne > .001) pridej(vaha.rucne, R.leva + mireni.x * (W - R.leva) + (s - .5) * 26, max(150, mireni.y * H));
    // while the drummer counts in, all heads look at him
    return soustred > .002 ? [lerp(x, R.bici[0] + (s - .5) * 190, soustred), lerp(y, 566, soustred)] : [x, y];
  }

  function kresli() {
    const kx = m * dpr, p0 = usek(0, .7), sv = jas.v * rytmus.v * (1 + .5 * naraz1), bl = blinder.v, stred = R.st;
    svetlo = omez(omez(jas.v * 1.2 * lerp(.86, 1, rytmus.v) * (1 + .25 * naraz1)) * usek(1.3, 2.2) + bl);
    // heads: aim, colour, strength
    const vzlet = ven(usek(1.35, 2.35)), rozsvit = hladce(usek(1.3, 1.9));
    hlavy.forEach((h, i) => {
      const [cx, cy] = cile(h, i, hlavy.length), ox = stred + (h.x - stred) * 1.7, oy = 250;   // lights sweep down from the ceiling on power-up
      h.tx = lerp(ox, cx, vzlet); h.ty = lerp(oy, cy, vzlet);
      const py = h.y - 30 + 27 * R.hlavaS; h.uhel = atan2(h.tx - h.x, max(20, h.ty - py));
      h.sx = h.x + sin(h.uhel) * 23 * R.hlavaS; h.sy = py + cos(h.uhel) * 23 * R.hlavaS;
      const naZemi = hladce((h.ty - HORIZONT + 30) / 46), da = hypot(h.tx - h.sx, h.ty - h.sy);
      h.rx = (24 + da * .105) * R.kuzelS; h.ry = h.rx * lerp(.86, .25, naZemi); h.sila = sv * rozsvit;
    });
    // actors first, on their own layer, so light can fall only on them
    c = herci; c.setTransform(1, 0, 0, 1, 0, 0); c.clearRect(0, 0, herciP.width, herciP.height); c.setTransform(kx, 0, 0, kx, 0, 0); c.lineCap = c.lineJoin = 'round'; L = R.L;
    c.save(); podPortal(); for (const q of R.pole) pole(...q); c.restore();
    if (R.aparatB) basovyAparat(...R.aparatB); if (R.aparatK) kytarovyAparat(...R.aparatK);
    bici(...R.bici); for (const q of R.suby) sub(...q);
    basak(...R.basak); zpevacka(...R.zpevacka); kytarista(...R.kytarista);
    for (const q of R.odposlechy) odposlech(...q);
    c.globalCompositeOperation = 'source-atop';
    for (const h of hlavy) if (h.sila > .01) { kuzel(c, h, 1.12); c.fillStyle = prechod(c, h, 0, .2 * h.sila, .5 * h.sila); c.fill(); }
    if (bl > .005) { const g = c.createLinearGradient(0, 0, 0, H); g.addColorStop(0, `rgba(255,236,205,${.2 * bl})`); g.addColorStop(1, `rgba(255,236,205,${.55 * bl})`); c.fillStyle = g; c.fillRect(0, 0, W, H); }
    c.globalCompositeOperation = 'source-over';
    // the back wall logo takes paler light, so it always gets brighter in a beam, never muddy
    const [lx, ly, ls] = R.logo; c.save(); c.beginPath(); c.rect(lx - 375 * ls, ly - 305 * ls, 750 * ls, 610 * ls); c.clip(); kresliLogo(...R.logo); c.globalCompositeOperation = 'source-atop';
    for (const h of hlavy) if (h.sila > .01) { kuzel(c, h); c.fillStyle = rgb(mix(h.barva, BILA, .72), .3 * h.sila * lerp(1, .5, vaha.rucne)); c.fill(); }
    if (bl > .005) { c.fillStyle = `rgba(255,246,228,${.45 * bl})`; c.fillRect(0, 0, W, H); }
    c.restore();

    // beams in the air, thinned by drifting haze
    const dym = sqrt(kour); const a = vzduch; a.setTransform(1, 0, 0, 1, 0, 0); a.globalCompositeOperation = 'source-over'; a.clearRect(0, 0, vzduchP.width, vzduchP.height);
    if (sv * rozsvit > .004) {
      a.setTransform(kx / 2, 0, 0, kx / 2, 0, 0); a.globalCompositeOperation = 'screen';
      for (const h of hlavy) { const s = h.sila * (.05 + .95 * dym); kuzel(a, h); a.fillStyle = prechod(a, h, .95 * s, .62 * s, .3 * s); a.fill(); kuzel(a, h, .5); a.fillStyle = prechod(a, h, .3 * s, .22 * s, .08 * s); a.fill(); }
      a.globalCompositeOperation = 'destination-out'; a.globalAlpha = .5; a.fillStyle = vzorV;
      for (const [q, zv, dx, dy] of [[1, 2.6, -9, -2], [2, 1.5, 14, -3.5]]) { const vx = zlomek(posun * dx / (256 * zv)) * 256 * zv, vy = zlomek(posun * dy / (256 * zv)) * 256 * zv; a.setTransform(kx / 2 * zv, 0, 0, kx / 2 * zv, (vx - 256 * zv) * kx / 2, (vy - 256 * zv) * kx / 2); a.fillRect(0, 0, W / zv + 512, H / zv + 512); a.globalAlpha = .35; }
      a.globalAlpha = 1;
    }

    // main picture
    c = hl; c.setTransform(kx, 0, 0, kx, 0, 0); c.lineCap = c.lineJoin = 'round'; c.globalCompositeOperation = 'source-over'; c.globalAlpha = 1;
    c.fillStyle = rgb(NOC); c.fillRect(0, 0, W, H);
    const l = R.portal[0], r = R.portal[1], zem = rgb(mix(NOC, SEDA, .05 + .07 * svetlo));
    c.beginPath(); c.moveTo(l + 40, HORIZONT); c.lineTo(r - 40, HORIZONT); c.lineTo(r, PATA); c.lineTo(l, PATA); c.closePath(); c.fillStyle = zem; c.fill();
    c.save(); c.beginPath(); c.rect(l, 40, r - l, PATA - 40); c.clip(); c.globalCompositeOperation = 'lighter';
    for (const h of hlavy) if (h.sila > .01) {
      const naZemi = hladce((h.ty - HORIZONT + 30) / 46);
      for (const [q, al] of [[1, .42], [.62, .26]]) { c.beginPath(); c.ellipse(h.tx, h.ty, h.rx * q, h.ry * q, 0, 0, TAU); c.fillStyle = rgb(h.barva, al * h.sila * lerp(lerp(.7, .16, vaha.rucne), lerp(1.15, .5, vaha.rucne), naZemi)); c.fill(); }
    }
    c.imageSmoothingEnabled = true; c.drawImage(vzduchP, 0, 0, vzduchP.width / kx * 2, vzduchP.height / kx * 2);
    if (bl > .005) { const g = c.createLinearGradient(0, 0, 0, H); g.addColorStop(0, `rgba(255,226,180,${.1 * bl})`); g.addColorStop(1, `rgba(255,226,180,${.34 * bl})`); c.fillStyle = g; c.fillRect(l, 0, r - l, H); }
    c.restore();
    vaznik(p0); c.save(); podPortal(); for (const h of hlavy) hlava(h); c.restore();
    c.setTransform(1, 0, 0, 1, 0, 0); c.drawImage(herciP, 0, 0); c.setTransform(kx, 0, 0, kx, 0, 0);
    // haze in front of everything, takes the colour of the light
    if (dym * svetlo > .01) {
      c.save(); c.beginPath(); c.rect(l, 40, r - l, PATA - 40); c.clip(); c.globalCompositeOperation = 'lighter';
      const zv = 4.2, vx = zlomek(posun * 10 / (256 * zv)) * 256 * zv, vyskaM = 420 + sin(posun * .13) * 20; c.transform(zv, 0, 0, vyskaM / 256, vx - 256 * zv, PATA - vyskaM);
      c.globalAlpha = .5 * dym * svetlo; c.fillStyle = vzorH; c.fillRect(0, 0, W / zv + 512, 256); c.globalCompositeOperation = 'source-over'; c.restore();
    }
    portal(p0, bl);
    if (papirky.length) kresliPapirky();
    publikum();
    kamera.snimek++;
  }

  // The audience, seen from behind, from the desk. It waits in the dark, cheers when the power comes, and then everybody follows
  // one instrument: who hears it well in the mix puts the arms up. A light passing over a head or a blinder does the same,
  // with or without sound, so the whole house up means a balanced mix and lights in use.
  function obsad() {
    const n = Math.ceil(W / 118), kr = W / n, jmena = Object.keys(slys); lide = [];
    for (const rada of [0, 1]) for (let i = 0; i <= n; i++) {
      const o = zlomek(sin(i * 12.9898 + rada * 78.233) * 43758.5453), q = zlomek(o * 7.13), w = zlomek(o * 31.7);
      lide.push({ rada, o, q, x: (i + (rada ? 0 : .5)) * kr + (o - .5) * 40, r: 23 + 5 * o, fan: jmena[(i * 3 + rada * 2 + (i >> 2)) % 4], prah: .14 + .54 * w, ruce: 0, zajem: 0, svit: 0 });
    }
  }
  function ozivPublikum(dt, zije) {
    const s = show.svetla, hl0 = omez(show.fader.hlavni * 1.7), z = klid.matches ? 0 : 1; let nej = .001; const pomer = {};
    for (const k in slys) nej = max(nej, pomer[k] = show.mute[k] ? 0 : show.fader[k] / (ZAKLAD[k] || .75));
    for (const k in slys) slys[k] += ((zije ? hladce((pomer[k] / nej - .3) / .45) * hl0 : 0) - slys[k]) * krok(dt, .25);
    const svetla = s.blackout ? 0 : omez(s.intenzita * 1.2) * (osvetlovac ? 1 : .3) * (s.pohyb === 'stoji' ? .7 : 1);
    for (const p of lide) {
      let sv = 0; for (const h of hlavy) if (h.sila > .01) { const d = (h.tx - p.x) / (h.rx + 26); sv += h.sila * exp(-d * d) * hladce((h.ty - 545) / 55); }
      p.svit += (omez(sv) - p.svit) * krok(dt, .12);
      const cil = slys[p.fan] * (.5 + .3 * svetla) + .85 * p.svit + 1.1 * blinder.v + 1.3 * slava;
      p.zajem += (omez(cil) - p.zajem) * krok(dt, cil > p.zajem ? .12 + .14 * p.o : .5);
      p.ruce = z ? hladce((p.zajem - p.prah) / .22) : zije && slys[p.fan] > .5 && p.prah < .5 ? 1 : 0;
    }
    // Everything heard, lights in use and held for a while: paper from both sides on the next bar, once per achievement.
    const vse = zije && osvetlovac && svetla > .45 && min(...Object.values(slys)) > .72;
    sladeno = vse ? sladeno + dt : 0; rozladeno = vse ? 0 : rozladeno + dt; if (rozladeno > 1.5) nabito = true;
    const takt = Math.floor(show.doba / 4); if (takt !== poslednitakt) { poslednitakt = takt; if (nabito && sladeno > 1.6 && z) { nabito = false; vystrel(); } }
    for (const k of papirky) { const b = exp(-dt * k.odpor * (k.vy > 0 ? 2.4 : 1)); k.vx *= b; k.vy = k.vy * b + 640 * dt; k.x += (k.vx + sin(k.f * .6) * 46) * dt; k.y += k.vy * dt; k.f += k.o * dt; }
    if (papirky.length && papirky.every(k => k.y > H + 30)) papirky = [];
  }
  function vystrel() {
    const n = Math.round(omez(W / 11, 70, 150)), [l, r] = R.portal, barvy = [...show.svetla.barvy.map(hex), BILA, ZLUTA], q = Math.random;
    papirky = Array.from({ length: n }, (_, i) => { const st = i % 2 ? -1 : 1, sila = .45 + .55 * q(); return { x: st > 0 ? l + 24 : r - 24, y: PATA - 20, vx: st * (60 + q() * .62 * (r - l)) * sila, vy: -(1050 + 500 * q()) * sila, odpor: 1.3 + .7 * q(), f: q() * 6, o: 5 + 6 * q(), s: q() * 6, d: 13 + 10 * q(), barva: barvy[i % barvy.length] }; });
  }
  function kresliPapirky() {
    const sv = .3 + .7 * svetlo;
    for (const k of papirky) { const a = k.s + k.f * .35, d = k.d * abs(cos(k.f)) * .5, w = 5 + 5 * abs(sin(k.f * .7 + k.s)); cara([k.x - cos(a) * d, k.y - sin(a) * d, k.x + cos(a) * d + .01, k.y + sin(a) * d], w, rgb(mix(NOC, k.barva, sv))); }
  }
  function publikum() {
    const z = klid.matches ? 0 : 1, tma = [11, 10, 10], takt = show.hraje ? show.doba : cas * 1.9;
    for (const { rada, o, q, x: x0, r, fan, ruce, zajem, svit } of lide) {
      const p = zlomek(takt - o * .12), hop = 4 * p * (1 - p) * (6 + 17 * q) * hladce(zajem * 1.5 - .25) * z;
      const x = x0 + sin(cas * (.5 + .4 * q) + o * 9) * 3 * z, y = H - 6 + rada * 22 - q * 12 + sin(cas * 1.3 + o * 20) * 1.2 * z - hop;
      const svetlem = mix(hlavy[Math.round(omez(x / W) * (hlavy.length - 1))]?.barva ?? SEDA, KANALY[fan], .6 * slys[fan]);
      const barva = rgb(mix(TLUM, svetlem, omez(svetlo * ((rada ? .3 : .2) + .6 * ruce) + .35 * svit)));
      const casti = [[[x, y], r * 2 - 6], [[x - r * 1.15, y + r * 2.3, x + r * 1.15, y + r * 2.3], r * 1.5]];
      // two arms up, or a fist
      const kyv = sin(takt * Math.PI + o * 6) * 7 * ruce * z;
      for (const st of q > .45 ? [-1, 1] : [o > .5 ? 1 : -1]) { const tah = q > .45 ? 1 : .8 + .2 * cos(takt * TAU) * z, ry = y + r * 1.4 - r * 3.7 * ruce * tah; casti.push([[x + st * r * 1.3, y + r * 2, x + st * r * 2 + kyv * .4, y + r * .75 - 6 * ruce, x + st * r * 1.55 + kyv, ry], 11], [[x + st * r * 1.55 + kyv, ry - r * .2], 17]); }
      for (const [b, w] of casti) cara(b, w + 7, barva); for (const [b, w] of casti) cara(b, w, rgb(tma));
    }
  }

  function vaznik(p0) {
    const y0 = R.vaznik[0], y1 = R.vaznik[1], l = R.portal[0] + 9, r = R.portal[1] - 9, p = ven(usek(.3, .85));
    barvy(SEDA, usek(.3, .8), 1); const x1 = lerp(l, r, p), krokX = 40; const n = Math.round((r - l) / krokX), kr = (r - l) / n;
    if (p <= 0) return; cara([l, y0, x1, y0], 4.5); cara([l, y1, x1, y1], 4.5); const b = [];
    for (let i = 0; i <= n; i++) { const x = l + i * kr; if (x > x1) break; b.push(x, i % 2 ? y0 : y1); } if (b.length > 2) cara(b, 3.5);
  }
  function portal(p, bl) {
    const [l, r] = R.portal, y = R.portalY, dole = PATA, del = 2 * (dole - y) + r - l;
    const cestaP = () => { c.beginPath(); c.moveTo(l, dole); c.lineTo(l, y); c.lineTo(r, y); c.lineTo(r, dole); };
    // under the deck
    barvy(SEDA, 0, 1); for (let x = l + 60, i = 0; x < r - 20; x += 120, i++) { cara([x, PATA + 8, x, H + 8], 5); if (x + 120 < r) cara(i % 2 ? [x, H + 6, x + 120, PATA + 8] : [x, PATA + 8, x + 120, H + 6], 3.5); }
    c.lineWidth = R.portalW; c.strokeStyle = B; cestaP(); c.stroke(); cara([l, PATA, r, PATA], R.portalW * .9);
    if (p <= 0) return; barvy(BILA, 1, 1); const pe = hladce(p); c.setLineDash([del * pe, del + 40]); c.lineWidth = R.portalW; cestaP(); c.strokeStyle = B; c.stroke(); c.setLineDash([]);
    cara([l, PATA, lerp(l, r, pe), PATA], R.portalW * .9);
    // blinders in the upper corners
    const q = usek(1, 1.4); if (q > 0) for (const [x, st] of [[l, 1], [r, -1]]) { barvy(BILA, q, 1); L = 6; v(x + st * 27, y + 27, R.hlavaS, () => { krabice(-15, -13, 30, 52, 7, V); const f = rgb(mix(mix(NOC, SEDA, .5), [255, 240, 214], bl)); kruh(0, 1, 8.5, f); kruh(0, 25, 8.5, f); }); L = R.L; }
  }

  // --- composition for the current width
  function rozlozeni() {
    // On narrow screens the cable gets its own lane inside the stage, left of the portal.
    const siroke = W >= 1800, kabel = (document.querySelector('#logo svg')?.getBoundingClientRect().width ?? 0) * SZ.logo.sw / SZ.logo.w, leva = siroke ? 0 : max(0, (1.45 * kabel + 2) / m - 5);
    const w = W - leva, stredni = w >= 1020 && !siroke, st = leva + w / 2, boxPx = omez(112 * m, 62, 118), box = boxPx / m, okraj = (siroke ? 10 : 6) / m;
    const q = min(w / 2 - (siroke ? okraj + box - 8 : okraj + 14), 1150), l = st - q, r = st + q, o = { st, leva, L: siroke ? 8 : stredni ? 8.5 : 9, portal: [l, r], portalY: 24, portalW: 18, vaznik: [46, 68], hlavaS: siroke ? 1 : 1.1, vlny: siroke ? 1 : .62, rozkyv: siroke ? 190 : 130, kuzelS: siroke ? 1.1 : .86 };
    if (siroke) {
      const dal = q - 875, t = omez(-dal / 90), sx = q - lerp(106, 82, t), ss = lerp(1, .84, t);   // the cable comes down over the box, outside the portal leg
      const px = q - 106;
      o.logo = [st, 290, .5];
      o.pole = [[st - px, 96, 1, -1, 7], [st + px, 96, 1, 1, 7]]; o.suby = [[st - sx, 604, ss, .75], [st + sx, 604, ss, .8]];
      o.aparatB = [st - (636 + dal), 584, .98]; o.basak = [st - (526 + dal * .55), 596, 1.02, lerp(-.6, -.88, omez(-dal / 50))]; o.zpevacka = [st - (296 + max(0, dal) * .3), 596, 1.02];
      o.bici = [st + 341 + max(0, dal) * .3, 588, .94]; o.aparatK = [st + 578 + dal * .62, 584, .98]; o.kytarista = [st + 676 + dal * .85, 596, 1.02, -.8];
      o.odposlechy = [[st - 424 - dal * .5, 605, 1, .9], [st - 130, 605, 1, .95], [st + 130, 605, 1, 1], [st + 505 + dal * .5, 605, 1, 1.05]]; o.hlav = 8;
    } else {
      // phone (k = 0) to tablet (k = 1), beyond that the band spreads out by d
      const k = omez((w - 780) / 340), d = max(0, w - 1120) / 340, p = (a, b, e = 0) => st + lerp(a, b, k) + e * d, u = (a, b) => q - lerp(a, b, k); o.logo = [st, 241, .345];
      const px = u(76, 130), ps = lerp(.7, .9, k); o.pole = [[st - px, 92, ps, -1, 6], [st + px, 92, ps, 1, 6]]; o.suby = [];
      o.aparatB = [st - u(62, 122), lerp(546, 552, k), lerp(.6, .8, k)]; o.aparatK = [st + u(52, 108), 588, lerp(.56, .8, k)];
      o.basak = [p(-238, -304, -146), 594, lerp(.9, .98, k), lerp(-1.1, -.86, k)]; o.zpevacka = [p(-104, -112, -50), 594, lerp(.9, .98, k)]; o.bici = [p(92, 95, 55), 586, lerp(.75, .92, k)]; o.kytarista = [p(272, 305, 135), 594, lerp(.9, .98, k), lerp(-1, -.75, k)];
      o.odposlechy = [[p(-176, -214, -105), 605, lerp(.55, .8, k), .9]]; if (d > .5) o.odposlechy.push([p(0, 0, -20), 605, .8, 1]); o.hlav = w < 900 ? 5 : w < 1300 ? 6 : 8;
    }
    R = o; const krai = siroke ? q - 215 : o.pole[1][0] - st - 46 * o.pole[1][2] - 36;
    hlavy = Array.from({ length: o.hlav }, (_, i) => ({ i, x: st + lerp(-krai, krai, i / (o.hlav - 1)), y: 104, barva: hlavy[i]?.barva || hex(show.svetla.barvy[i % show.svetla.barvy.length]) }));
    obsad();
    const s = pod.style; s.setProperty('--logo-y', (o.logo[1] / H * 100).toFixed(1) + '%'); s.setProperty('--stred', (st / W * 100).toFixed(2) + '%'); s.setProperty('--box', boxPx.toFixed(1) + 'px'); s.setProperty('--cara', (o.L * m).toFixed(1) + 'px'); s.setProperty('--box-x', ((siroke ? l - box + 8 : okraj) * m).toFixed(1) + 'px'); s.setProperty('--box-y', max(5, 5 * m).toFixed(1) + 'px');
  }
  function velikost() {
    if (!sirka || !vyska) return; m = vyska / H; W = sirka / m;
    dpr = min(devicePixelRatio || 1, 2, sqrt(3.2e6 / (sirka * vyska))) * kvalita;
    const w = Math.round(sirka * dpr), h = Math.round(vyska * dpr); platno.width = herciP.width = w; platno.height = herciP.height = h; vzduchP.width = Math.ceil(w / 2); vzduchP.height = Math.ceil(h / 2);
    rozlozeni(); podpis = '';
  }
  new ResizeObserver(z => { const q = z[z.length - 1].contentRect; if (abs(q.width - sirka) < .5 && abs(q.height - vyska) < .5) return; sirka = q.width; vyska = q.height; velikost(); if (viditelne) kresli(); }).observe(pod);
  new IntersectionObserver(z => { const q = z[z.length - 1]; viditelne = q.isIntersecting; pod.classList.toggle('mimo', !viditelne); if (maProud()) { if (!viditelne) proud = KONEC; } else if (viditelne) proud = 0; }).observe(pod);
  // Loaded below the stage: no cable show to wait for, just be on.
  if (sekce) { const po = new IntersectionObserver(z => { const q = z[0]; if (q.boundingClientRect.top < -40) { preskoceno = true; proud = KONEC; } po.disconnect(); }); po.observe(sekce); }
  if (sekce) new IntersectionObserver(z => pod.classList.toggle('nahore', z.at(-1).isIntersecting), { rootMargin: '0px 0px -99% 0px' }).observe(sekce);   // the stage sits at the top of the screen
  // The power-up is written on a time line of 2.6 s and played a little faster, so that its final hit still comes over the sound desk.
  const KONEC = 2.6, TEMPO = 1.25, maProud = () => show.zapojeno || preskoceno || klid.matches;

  // whoever touches the lighting desk gets the full light, band or no band
  show.on('zmena', d => { if (d?.klic?.startsWith('svetla.')) osvetlovac = true; });
  // a play button of a desk on the dark stage: the cable goes in at once, and should there be none, the stage starts on its own
  show.on('hrat', d => { if (d?.pult && !show.hraje && !maProud()) setTimeout(() => { preskoceno = true; }, 1600); });
  show.on('hraje', d => { nacita = !!d?.nacita; });   // preparing the sound may stall a few frames, that says nothing about drawing

  let naSucho = 0, predY = 0;
  // --- one step of the show
  function stav(t, dt) {
    dt = max(0, dt); const kl = klid.matches ? 0 : 1, U = {}; for (const k in show.uroven) U[k] = klid.matches ? 0 : omez(show.uroven[k]);
    // Without sound the stage stands by: band at rest, half the light, slow drift. The count-in turns all heads to the drummer
    // and ends in the dark; on beat one everything comes at once.
    const minule = odpocet; odpocet = show.hraje ? show.odpocet : 0; const nastup = odpocet > 1, tma = odpocet > 0 && !nastup, zije = show.hraje && !odpocet;
    const jedna = minule > 0 && zije; if (jedna) naraz1 = 1; naraz1 *= exp(-dt / .9); if (naraz1 < .004) naraz1 = 0;
    predstaveni += ((zije ? 1 : 0) - predstaveni) * krok(dt, zije ? .1 : .6); soustred += ((nastup ? 1 : 0) - soustred) * krok(dt, nastup ? .28 : .1);
    klep += ((nastup || odpocet > .75 ? 1 : 0) - klep) * krok(dt, .09);
    const s = show.svetla, zap = maProud(); cas = klid.matches ? 0 : cas + dt; pod.classList.toggle('proud', zap);
    // The camera further up the page films the stage before the visitor plugs it in; that picture is always lit.
    const naKameru = show.kamera && !viditelne && !zap, bylo = proud; proud = klid.matches || naKameru ? KONEC : omez(proud + (zap ? dt * TEMPO : -dt * 3), 0, KONEC);
    if (!show.naplno && zap && proud >= 2.05) { show.naplno = true; show.emit('naplno'); }
    // the last hit of the power-up: full light, blinders, the crowd goes up
    if (bylo < 2.05 && proud >= 2.05 && zap && viditelne && kl) { slava = naraz1 = 1; cinely.forEach((q, i) => { q[1] += i % 2 ? -1 : 1; }); } slava *= exp(-dt / 1.5); if (slava < .004) slava = 0;
    // should the cable never arrive, the show must go on
    if (!zap && viditelne) { naMiste = pod.classList.contains('nahore') ? naMiste + dt : 0; if (naMiste > 4) preskoceno = true; }
    const hl0 = show.mute.hlavni ? 0 : show.fader.hlavni;
    for (const k in vid) { const f = show.mute[k] ? 0 : show.fader[k]; vid[k] += (omez(f * 1.6) - vid[k]) * krok(dt, .12); }
    for (const k in hra) hra[k] += (((zije || tma && (k !== 'bici' || odpocet < .4)) && !show.mute[k] && show.fader[k] > .02 && hl0 > .02 && !klid.matches ? 1 : 0) - hra[k]) * krok(dt, .28);
    // each channel moves in its own manner: attack, release
    const nab = (k, cil, a, r) => { uro[k] += (cil - uro[k]) * krok(dt, cil > uro[k] ? a : r); };
    nab('bici', U.bici * kl, .008, .12); nab('basa', U.basa * kl, .11, .45); nab('kytara', U.kytara * kl, .012, .22); nab('zpev', U.zpev * kl, .05, .16); nab('ruka', U.zpev * kl, .22, .5); nab('hlavni', U.hlavni * kl, .015, .14); nab('nizke', max(U.bici, U.basa * .7) * kl, .012, .16);
    // cymbals and hair are springs, kicked by what is played
    const naraz = odpocet ? 0 : max(omez((U.bici - minuleBici) * 2.2) * kl, jedna ? .9 : 0); minuleBici = U.bici;
    cinely.forEach((q, i) => { if (naraz > .12) q[1] += naraz * [1.5, 1.1, .8][i] * (i % 2 ? -1 : 1); for (let j = 0; j < 2; j++) { q[1] += (-q[0] * 330 - q[1] * 3.2) * dt / 2; q[0] = omez(q[0] + q[1] * dt / 2, -.2, .2); } });
    vlasy[0] += (cos(show.doba * TAU / 2 + .9) * 12 * hra.kytara + sin(cas * .9) * 2 * kl - vlasy[0]) * krok(dt, .14); vlasy[1] += (cos(show.doba * TAU / 4 + 1.6) * 10 * hra.zpev + sin(cas * .8 + 1) * 2 * kl - vlasy[1]) * krok(dt, .2);
    // lights
    rychlost += (omez(s.rychlost) - rychlost) * krok(dt, .3); const plne = show.hraje || osvetlovac; if (kl) { faze += rychlost * (plne ? 2.6 : 1.1) * dt; sykani += dt; posun += dt * (1 + rychlost * .4); }
    let soucet = 0; for (const p of POHYBY) { vaha[p] += ((p === s.pohyb ? 1 : 0) - vaha[p]) * krok(dt, .38); soucet += vaha[p]; } if (soucet > .01) for (const p of POHYBY) vaha[p] /= soucet;
    mireni.x += (omez(s.mireni.x) - mireni.x) * krok(dt, .16); mireni.y += (omez(s.mireni.y) - mireni.y) * krok(dt, .16); kour += (omez(s.kour) - kour) * krok(dt, .4);
    hlavy.forEach((h, i) => { h.barva = mix(h.barva, hex(s.barvy[i % s.barvy.length]), krok(dt, .3)); });
    rytmus.krok(s.doRytmu && zije && kl ? .6 + .4 * omez(show.puls) : 1, dt, .035, .2);
    brana.cas += dt; rytmus.brana.cas += dt;
    jas.krok(s.blackout || tma ? 0 : omez(s.intenzita) * (nastup ? .5 : plne || slava > .12 ? 1 : .5), dt, zije ? .05 : .35, tma || s.blackout ? .08 : .4); blinder.krok(proud >= KONEC * .5 && !s.blackout ? max(omez(s.blinder), slava > .8 ? .7 : 0) : 0, dt, .09, .34);
    ozivPublikum(dt, zije && proud > 1.9);
  }
  // Where to look at a member of the band, in pixels of the canvas: centre and height of the shot.
  kamera.zaber = kdo => { if (!R) return null; const [x, y, s] = R[kdo], k = m * dpr; return { x: x * k, y: (y - s * (kdo === 'bici' ? 140 : 150)) * k, v: 290 * s * k }; };
  return {
    tik(t, dt) {
      stav(t, dt); if (!R) return;
      if (!viditelne) { // only the camera display up the page is watching, at the pace of video
        if (!show.kamera && !kamera.snimek && !klid.matches) { // the very first picture is slow, so it is drawn ahead while the page is at rest
          naSucho = scrollY === predY ? naSucho + dt : 0; predY = scrollY;
          if (naSucho > 1.5 && t > 3.5) { const p = proud; proud = KONEC; kresli(); proud = p; createImageBitmap(platno, 0, 0, 8, 8).then(b => b.close(), () => {}); }   // the copy makes the browser really paint it
          return;
        }
        if (!show.kamera || klid.matches && kamera.snimek) return;
        if ((kameraCas += dt) < .037 && kamera.snimek) return;
        kameraCas = 0; kresli(); return;
      }
      if (klid.matches) { // still picture: redraw only while something on a desk has just changed
        const s = show.svetla, p = [s.intenzita, s.kour, s.barvy, s.pohyb, s.mireni.x, s.mireni.y, s.blackout, s.blinder, show.hraje, !!show.odpocet, ...Object.values(show.fader), ...Object.values(show.mute), show.zapojeno].join();
        if (p !== podpis) { podpis = p; kresliDo = t + 3; } if (t > kresliDo) return;
      } else if (dt > 0 && !nacita) { // slow device: trade resolution for smoothness, once give it another chance
        pomaly = lerp(pomaly, dt, .03); plynule = pomaly < .0185 ? plynule + dt : 0;
        if (pomaly > .026 && kvalita > .7 && proud >= KONEC) { kvalita *= .8; pomaly = .012; velikost(); }
        else if (plynule > 6 && kvalita < 1 && !zkuseno) { zkuseno = true; kvalita = 1; velikost(); }
      }
      kresli();
    },
  };
}

// Tileable cloud texture for the haze.
function vyrobMlhu(uPodlahy = false) {
  const N = 256, p = document.createElement('canvas'); p.width = p.height = N; const k = p.getContext('2d'), d = k.createImageData(N, N), pole = [4, 8, 16, 32].map(n => ({ n, a: Float32Array.from({ length: n * n }, Math.random) }));
  for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) {
    let s = 0, w = .5;
    for (const { n, a } of pole) { const fx = x / N * n, fy = y / N * n, ix = fx | 0, iy = fy | 0, u = hladce(fx - ix), q = hladce(fy - iy), i1 = (ix + 1) % n, j1 = (iy + 1) % n; s += w * lerp(lerp(a[iy * n + ix], a[iy * n + i1], u), lerp(a[j1 * n + ix], a[j1 * n + i1], u), q); w *= .5; }
    const i = (y * N + x) * 4; d.data[i] = d.data[i + 1] = d.data[i + 2] = 255; d.data[i + 3] = uPodlahy ? 120 * hladce((s - .3) / .5) * hladce(y / N) ** 1.5 : 255 * hladce((s - .28) / .42);
  }
  k.putImageData(d, 0, 0); return p;
}
