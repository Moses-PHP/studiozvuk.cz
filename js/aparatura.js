// Station "aparatura": the PA in one stroke. The cable runs along the edges of two stacked cabinets, a moving head sits on top.
// The lamp wakes up and lights the heading once the cable turns back below it, while the heading is still on the screen.
// Where the text is under the drawing (phones), it wakes up as soon as the cable has passed it and lights to the sides.
// Once the cable has been all the way round, the cones breathe too.
// Geometry only, js/kabel.js calls these three functions: trasa() while routing, kresba() while drawing, zivot() every frame.
import { show } from './show.js';

const { min, max, exp, sin, abs, atan2, PI } = Math;
const INK = 'var(--ink)', BILA = '#fff';
// Drawing units, SIRKA is the width of the station. Lines are centre lines, exactly like the cable.
const SIRKA = 460, STRED = 230, HORNI = 200, DELIC = 395, SPODNI = 680;
const CEP = 76, CELO = 74;                         // moving head: height of its pivot, from the pivot to the lens
const z1 = v => Math.round(v * 10) / 10;

// Adds the station to route `c` (class Cesta). Comes in from the side where the cable is and always leaves on the left,
// `text` is the box of the text; when it lies below the drawing, the cable goes on to the lane `pruh` beside it.
export function trasa(c, r, W, text, pruh) {
  const K = r.w / SIRKA, X = v => r.x + v * K, Y = v => r.y + v * K, zleva = c.x < X(STRED), q = W * .5;
  const [a, b] = zleva ? [X(0), X(SIRKA)] : [X(SIRKA), X(0)], s = zleva ? 1 : -1;
  let vedle = (a - c.x) * s;                       // room for the bend into the top edge
  if (vedle < 1.1 * W) { const x = a - s * 1.1 * W; c.esko(x, max(c.y + 2 * W, Y(HORNI) - 3 * W), W); vedle = 1.1 * W; }
  const R = min(vedle, Y(HORNI) - c.y - 1, 4 * W), k = .552;
  c.rovne(c.x, Y(HORNI) - R);
  c.krivka(a, Y(HORNI), s, 0, R * k, vedle * k);
  const pevne = c.L - q;
  c.rovne(X(STRED), Y(HORNI)); const lampa = c.L;
  c.roh(b, Y(HORNI), b, Y(DELIC), q).roh(b, Y(DELIC), a, Y(DELIC), q);
  const zpet = c.L, svit = text && text.t > Y(SPODNI) ? lampa : zpet, horni = zpet + SIRKA * K * .7;
  c.roh(a, Y(DELIC), a, Y(SPODNI), q);
  const spodni = c.L + (SPODNI - DELIC) * K * .35;
  let proud;
  if (zleva) { c.rovne(a, Y(SPODNI)); proud = c.L; c.vpred(1.3 * W); }
  else {
    c.roh(a, Y(SPODNI), b, Y(SPODNI), q).rovne(b, Y(SPODNI)); proud = c.L;
    const x = min(pruh, b - 1.1 * W), h = b - x, v = text && text.t > Y(SPODNI) ? min(h, max(1.2 * W, text.t - Y(SPODNI) - W * .5)) : h;   // down in the lane before the text begins
    c.krivka(x, Y(SPODNI) + v, 0, 1, h * k, v * k);
  }
  if (text && text.t > Y(SPODNI)) c.rovne(c.x, max(c.y, text.b));
  return [
    { druh: 'apa', cast: 'lampa', at: lampa, od: pevne, do: proud + q, r, zleva }, { druh: 'apa', cast: 'horni', at: horni, svit, r, zleva, text },
    { druh: 'apa', cast: 'spodni', at: spodni, r, zleva }, { druh: 'apa', cast: 'proud', at: proud, r, zleva }];
}

// SVG of one part: [under the cable, over the cable]. Only the lamp stands over it, the plug must stay on top of the rest. `n` marks the part for the class .je.
export function kresba({ cast, r, zleva }, W, n) {
  const K = r.w / SIRKA, q = W * .5, X = v => z1(r.x + v * K), Y = v => z1(r.y + v * K), g = s => `<g data-i="${n}">${s}</g>`;
  const deska = (y0, y1) => g(`<rect class="kab-dil" x="${X(0)}" y="${Y(y0)}" width="${z1(SIRKA * K)}" height="${z1((y1 - y0) * K)}" fill="${BILA}"/>`);
  const cara = (body, sirka = W) => `<path class="kab-vetev" pathLength="1" d="M${body}" stroke="${INK}" stroke-width="${z1(sirka)}"/>`;
  // a cone in two parts, so the cap can travel further than the rim
  const membrana = (x, y, R, t, trida, zpozdeni) => `<g class="kab-skok ${zpozdeni}"><g class="${trida}" data-x="${X(x)}" data-y="${Y(y)}"><circle cx="${X(x)}" cy="${Y(y)}" r="${z1(R - t / 2)}" fill="${BILA}" stroke="${INK}" stroke-width="${z1(t)}"/></g>
    <g class="${trida}-stred" data-x="${X(x)}" data-y="${Y(y)}"><circle cx="${X(x)}" cy="${Y(y)}" r="${z1(R * .3)}" fill="${INK}"/></g></g>`;
  const [a, b] = zleva ? [0, SIRKA] : [SIRKA, 0];
  if (cast === 'lampa') {
    const s = meritko(K, W);
    return ['', g(`<g class="kab-skok kab-stoj"><g class="apa-lampa"><g transform="translate(${X(STRED)} ${z1(r.y + HORNI * K - W / 2)}) scale(${s.toFixed(3)})">
      <rect x="-50" y="-16" width="100" height="34" rx="10" fill="${INK}"/><path d="M-58 -${CEP}V-14H58V-${CEP}" stroke="${INK}" stroke-width="20"/>
      <g class="apa-hlava"><rect x="-36" y="-68" width="72" height="106" rx="19" fill="${BILA}" stroke="${INK}" stroke-width="20"/><path d="M-9 14H9" stroke="${INK}" stroke-width="12"/><path class="apa-cocka" d="M-23 -68H23" stroke-width="13"/></g></g></g></g>`)];
  }
  if (cast === 'horni') {
    const h = (DELIC - HORNI) * K - W, y = (HORNI + DELIC) / 2, R = h * .4, t = min(W * .5, R * .42), x = (W / 2 + (h / 2)) / K + 6;
    const w = h * .8, v = h * .52, tr = h * .1;
    return [deska(HORNI, DELIC) + g(cara(`${X(a)} ${Y(HORNI)}V${z1(r.y + DELIC * K + q)}`) + membrana(x, y, R, t, 'apa-vyska', 'kab-d2') + membrana(SIRKA - x, y, R, t, 'apa-vyska', 'kab-d3') +
      `<g class="kab-skok kab-d2"><path d="M${z1(r.x + STRED * K - w / 2 + tr)} ${z1(r.y + y * K - v / 2 + tr)}h${z1(w - 2 * tr)}l${z1(-w * .16)} ${z1(v - 2 * tr)}h${z1(-w * .68 + 2 * tr)}Z" fill="${INK}" stroke="${INK}" stroke-width="${z1(2 * tr)}"/></g>`), ''];
  }
  if (cast === 'spodni') {
    const h = (SPODNI - DELIC) * K - W;
    return [deska(DELIC, SPODNI) + g(cara(`${X(b)} ${z1(r.y + DELIC * K - q)}` + (zleva ? `V${z1(r.y + SPODNI * K - q)}Q${X(b)} ${Y(SPODNI)} ${z1(r.x + b * K - q)} ${Y(SPODNI)}H${z1(r.x + a * K + W * .3)}` : `V${Y(SPODNI)}`)) + membrana(STRED, (DELIC + SPODNI) / 2, h * .44, W * .6, 'apa-bas', 'kab-d2')), ''];
  }
  return ['', ''];
}
const meritko = (K, W) => (HORNI * K - W / 2) / 160;

// Everything that moves. Returns the function for one frame; `pruzina` is the spring step of js/kabel.js.
export function zivot(koren, { r, text, zleva }, W, prvek, pruzina) {
  const K = r.w / SIRKA, s = meritko(K, W), osa = { x: r.x + STRED * K, y: r.y + HORNI * K - W / 2 - CEP * s }, vse = c => [...koren.querySelectorAll(c)];
  const [lampa] = vse('.apa-lampa'), [hlava] = vse('.apa-hlava'), [cocka] = vse('.apa-cocka');
  const [bas] = vse('.apa-bas'), [basStred] = vse('.apa-bas-stred'), vysky = vse('.apa-vyska'), vyskyStred = vse('.apa-vyska-stred');
  // The beam is an element of its own behind the page content: it only turns and fades, the drawing is not repainted.
  const kuzel = prvek.querySelector('.apa-kuzel') ?? prvek.appendChild(Object.assign(document.createElement('i'), { className: 'apa-kuzel' }));
  const vedle = text && text.r < r.x, D = vedle ? max(osa.x - text.l, 520 * K) * 1.06 : 560 * K, sir = D * .4, u = 27 * s / sir * 100, p = CELO * s / D * 100;
  Object.assign(kuzel.style, { width: z1(sir) + 'px', height: z1(D) + 'px', left: z1(osa.x - r.x - sir / 2) + 'px', top: z1(osa.y - r.y - D) + 'px',
    clipPath: `polygon(${50 - u}% ${100 - p}%,${50 + u}% ${100 - p}%,100% 0,0 0)` });
  // where it looks: at the heading beside it, then up into the air on both sides
  const naText = vedle ? atan2(osa.x - (text.l + text.r) / 2, -(osa.y - (text.t * .6 + text.b * .4))) : 0;
  const pozy = vedle ? [[-(PI - naText) * 180 / PI, BILA], [-50, 'var(--teal)'], [48, 'var(--fial)']] : [[-62, BILA], [62, 'var(--teal)'], [-62, 'var(--fial)']];
  const spi = zleva ? 118 : -118, cekej = vedle ? .45 : .2,     // on a phone the lamp leaves the screen soon
    uhel = { x: spi, v: 0 };
  let i = 0, cas = 0, clona = 0, sviti = 0, k = 0, m = 0, barva = '', posl = {};
  const pis = (e, klic, v) => { if (e && posl[klic] !== v) { posl[klic] = v; e.setAttribute('transform', v); } };
  const natoc = (a, y) => {
    pis(hlava, 'hlava', `translate(0 ${-CEP}) rotate(${a.toFixed(2)})`); pis(lampa, 'lampa', `translate(0 ${y.toFixed(2)})`);
    kuzel.style.transform = `translateY(${y.toFixed(2)}px) rotate(${a.toFixed(2)}deg)`;
  };
  const obarvi = b => { if (b !== barva) { barva = b; prvek.style.setProperty('--paprsek', b); cocka?.style.setProperty('stroke', b === BILA ? 'var(--orange)' : b); } };
  const zvets = (e, klic, z) => { if (e) { const { x, y } = e.dataset; pis(e, klic, `translate(${x} ${y}) scale(${z.toFixed(3)}) translate(${-x} ${-y})`); } };
  natoc(spi, 0); obarvi(BILA);
  // `je`: the lamp has power, `jede`: the whole rig has it, `misto`: the lamp is on the screen (0), above it (-1) or below it (1)
  const zije = (je, jede, misto, t, dt, klid) => {
    if (klid) { obarvi(pozy[0][1]); natoc(je ? pozy[0][0] : spi, 0); kuzel.style.opacity = +je; if (cocka) cocka.style.opacity = 1; return; }
    // the lamp: closed while it turns, open while it holds
    const drzi = 4.6;
    if (je) { cas += dt; if (misto) { if (misto > 0 || i) cas = i = 0; else cas = min(cas, drzi - 1); } if (cas > drzi) { cas = 0; i = (i + 1) % pozy.length; } } else { cas = 0; i = 0; }
    const cil = je ? pozy[i][0] + sin(cas * 1.5) * 3.5 : spi;
    pruzina(uhel, cil, je ? (vedle || i ? 6.5 : 9) : 4.5, .72, dt);
    const otevri = je && abs(uhel.x - pozy[i][0]) < 9 && cas > (i ? .45 : cekej) && cas < drzi - .28 ? 1 : 0;
    clona += (otevri - clona) * (1 - exp(-dt * (otevri ? 7 : 13)));
    sviti += ((jede ? 1 : 0) - sviti) * (1 - exp(-dt * 4));
    if (clona < .03 && cas > .2) obarvi(pozy[i][1]);
    // the sub follows the kick of the band, or a quiet beat of its own at the same tempo
    const doba = show.hraje ? show.doba : t * show.bpm / 60, f = doba - Math.floor(doba), f2 = (doba * 2) % 1;
    const kop = sviti * (show.hraje ? show.puls : exp(-f * 4.6)), vys = sviti * (show.hraje ? min(1, (show.uroven.zpev || 0) + (show.uroven.kytara || 0) * .6) : .7 * exp(-f2 * 5) * (doba % 2 > 1 ? 1 : .55));
    k += (kop - k) * (1 - exp(-dt * (kop > k ? 60 : 16))); m += (vys - m) * (1 - exp(-dt * (vys > m ? 60 : 16)));
    zvets(bas, 'b', 1 + .065 * k); zvets(basStred, 'bs', 1 + .34 * k);
    vysky.forEach((e, j) => zvets(e, 'v' + j, 1 + .045 * m)); vyskyStred.forEach((e, j) => zvets(e, 'w' + j, 1 + .28 * m));
    natoc(uhel.x, -5 * K * k);
    const o = clona.toFixed(3);
    if (o !== posl.o) { posl.o = o; kuzel.style.opacity = o; if (cocka) cocka.style.opacity = (.25 + .75 * max(clona, 0)).toFixed(3); }
  };
  return { y: osa.y, zije };
}
