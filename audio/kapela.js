// Built-in band: an 8 bar loop (Am F C G / Am F Dm E) played by synthesised drums, bass, two strummed guitars and a
// singing voice. Used until the crew adds its own recording with tools/stopy.py, and whenever that recording fails.
// The instruments are computed as dry, exactly periodic tracks (every note wraps around the loop end) and then sent
// through the effects of an OfflineAudioContext, so the finished buffers loop without a seam.
export const BPM = 112, DOBY = 32, NA_DOBU = 32;     // tempo, loop length in beats, envelope points per beat

// --- score, times in beats ---------------------------------------------------------------------------------------
const TAKTU = DOBY / 4, takty = [...Array(TAKTU).keys()];
const STAVBA = 7;                                    // bar with the drum fill
const kopak = takty.flatMap(b => (b % 2 ? [[0, 1], [.75, .55], [2, .95], [2.5, .8]] : [[0, 1], [2, .95], [2.5, .8]])
  .filter(([o]) => b !== STAVBA || o < 2).map(([o, v]) => [b * 4 + o, v])).concat([[30, .8], [31, .9]]);
const virbl = takty.flatMap(b => (b === STAVBA ? [[1, 1]] : [[1, 1], [3, 1], ...(b % 2 ? [[1.75, .16], [2.25, .2], [3.75, .22]] : [[2.25, .14]])])
  .map(([o, v]) => [b * 4 + o, v])).concat([[30, .55], [30.25, .5], [30.5, .75], [31.5, .8], [31.75, .95]]);
const prechody = [[30.75, .8, 0], [31, .85, 0], [31.25, .95, 1]];                 // toms: beat, velocity, which
const hajtka = takty.flatMap(b => [...Array(8).keys()].map(i => [b * 4 + i / 2, i % 2 ? .5 : .85, b % 2 === 1 && i === 7 && b !== STAVBA]))
  .filter(([o]) => o < 30 && o !== 0);
const cinel = [[0, 1], [16, .7]];

const KORENY = [33, 29, 36, 31, 33, 29, 38, 28];     // A F C G A F D E
const basa = KORENY.flatMap((k, b) => {
  const dalsi = KORENY[(b + 1) % TAKTU], nabeh = dalsi + (dalsi > k ? -2 : 2);
  return [[0, k, 1.4, 1], [1.5, k, .45, .75], [2, k, .45, .9], [2.5, k + (k > 34 ? 0 : 12), .45, .7], [3, k + 7 - (k > 35 ? 12 : 0), .45, .8], [3.5, b % 2 ? nabeh : k, .45, .8]]
    .map(([o, m, l, v]) => [b * 4 + o, m, l, v]);
});

const HMATY = {                                      // six strings from low E to high e, 0 = not played
  Am: [0, 45, 52, 57, 60, 64], F: [41, 48, 53, 57, 60, 65], C: [0, 48, 52, 55, 60, 64],
  G: [43, 47, 50, 55, 62, 67], Dm: [0, 0, 50, 57, 62, 65], E: [40, 47, 52, 56, 59, 64],
};
const akordy = ['Am', 'F', 'C', 'G', 'Am', 'F', 'Dm', 'E'];
const RYTMUS = [[0, 1, 1], [1, .8, 1], [1.5, .55, -1], [2.5, .6, -1], [3, .85, 1], [3.5, .55, -1]]; // beat, velocity, direction
const kytara = akordy.flatMap((a, b) => RYTMUS.map(([o, v, s]) => [b * 4 + o, HMATY[a], v, s]));

const zpev = [                                       // beat, note, length, syllable
  [0, 64, 1, 'na'], [1, 67, .5, 'na'], [1.5, 69, 1.5, 'nou'], [3, 67, .5, 'na'], [3.5, 64, .5, 'na'],
  [4, 65, 1, 'dé'], [5, 64, .5, 'na'], [5.5, 60, 2, 'nou'],
  [8, 64, 1, 'na'], [9, 67, .5, 'na'], [9.5, 67, 1.5, 'nou'], [11, 69, .5, 'na'], [11.5, 67, .5, 'na'],
  [12, 62, 2.75, 'dé'],
  [16, 64, 1, 'na'], [17, 67, .5, 'na'], [17.5, 72, 1.5, 'nou'], [19, 71, .5, 'na'], [19.5, 69, .5, 'na'],
  [20, 69, 1, 'dé'], [21, 67, .5, 'na'], [21.5, 69, 2, 'ná'],
  [24, 65, 1, 'na'], [25, 69, 1, 'nou'], [26, 67, .5, 'na'], [26.5, 65, .5, 'na'], [27, 64, .5, 'na'], [27.5, 62, .5, 'na'],
  [28, 64, 2.9, 'nou'],
];

// --- envelopes for the picture, same format as audio/mix.json ---------------------------------------------------
export function obalky() {
  const n = DOBY * NA_DOBU, B = 60 / BPM;
  const z = (udalosti, tvar) => {                    // max of all event shapes; tvar(seconds since the hit, event)
    const o = new Float32Array(n);
    for (const u of udalosti) for (let i = 0; i < n; i++) {
      const d = ((i + .5) / NA_DOBU - u[0] + DOBY) % DOBY;
      o[i] = Math.max(o[i], tvar(d * B, u));
    }
    return o;
  };
  const max = (...p) => p[0].map((_, i) => Math.min(1, Math.max(...p.map(x => x[i]))));
  const kop = z(kopak, (s, [, v]) => v * Math.exp(-s / .16));
  return {
    // hits closer than a third of a second to the previous one are left out, so lights driven by it never exceed 3 Hz
    puls: z(kopak.slice().sort((a, b) => a[0] - b[0]).filter(([o], i, a) => !i || (o - a[i - 1][0]) * B > .34), (s, [, v]) => v * Math.exp(-s / .15)),
    bici: max(kop, z(virbl, (s, [, v]) => .95 * v * Math.exp(-s / .15)), z(prechody, (s, [, v]) => v * .9 * Math.exp(-s / .15)),
      z(hajtka, (s, [, v, o]) => .28 * v * Math.exp(-s / (o ? .16 : .05))), z(cinel, (s, [, v]) => .5 * v * Math.exp(-s / .7))),
    basa: z(basa, (s, [, , l, v]) => v * (s < l * B ? .55 + .45 * Math.exp(-s / .22) : .55 * Math.exp(-(s - l * B) / .05))),
    kytara: z(kytara, (s, [, , v]) => v * Math.exp(-s / .6)),
    zpev: z(zpev, (s, [, , l]) => { const k = l * B - .05; return Math.min(1, s / .07) * (s < k ? .92 + .08 * Math.sin(s * 34) * Math.min(1, s / .5) : Math.exp(-(s - k) / .08)); }),
  };
}

// --- small DSP helpers -------------------------------------------------------------------------------------------
const hz = m => 440 * 2 ** ((m - 69) / 12);
const nahoda = s => () => { s = s + 0x6D2B79F5 | 0; let t = Math.imul(s ^ s >>> 15, 1 | s); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; };
// one-shot of `delka` seconds; fn returns the sample for time t
const vzorek = async (sr, delka, fn, pauza) => { const o = new Float32Array(sr * delka | 0); for (let i = 0; i < o.length; i++) { if (i % 2048 === 0) await pauza(); o[i] = fn(i / sr, i); } return o; };
const dolni = (sr, f) => { const a = 1 - Math.exp(-2 * Math.PI * f / sr); let y = 0; return x => y += a * (x - y); };
const horni = (sr, f) => { const l = dolni(sr, f); return x => x - l(x); };
function rezonator(sr, f, b) { const r = Math.exp(-Math.PI * b / sr), c = -r * r, d = 2 * r * Math.cos(2 * Math.PI * f / sr), a = (1 - r * r) / 2; let y1 = 0, y2 = 0, x1 = 0, x2 = 0;
  return x => { const y = a * (x - x2) + d * y1 + c * y2; x2 = x1; x1 = x; y2 = y1; y1 = y; return y; }; }
// adds a one-shot into the periodic track, wrapping over the loop end; pan -1..1 when the track is stereo
function vloz(stopa, zvuk, od, hlas, pan = 0) {
  const P = stopa[0].length, u = (pan + 1) * Math.PI / 4, g = stopa.length > 1 ? [Math.cos(u) * hlas * 1.414, Math.sin(u) * hlas * 1.414] : [hlas];
  for (let c = 0; c < stopa.length; c++) { const o = stopa[c], k = g[c]; let p = ((od | 0) % P + P) % P; for (let i = 0; i < zvuk.length; i++) { o[p] += zvuk[i] * k; if (++p === P) p = 0; } }
}

// --- drums ---------------------------------------------------------------------------------------------------------
async function souprava(sr, pauza) {
  const r = nahoda(7), sum = () => r() * 2 - 1, TAU = 2 * Math.PI;
  const kop = () => { let f = 0; const l = dolni(sr, 3200); return vzorek(sr, .5, t => {
    f += TAU * (56 + 85 * Math.exp(-t / .024) + 300 * Math.exp(-t / .005)) / sr;
    return Math.tanh(1.9 * Math.sin(f) * Math.exp(-t / .1) * (1 - Math.exp(-t / .0006))) * .85 * Math.min(1, (.5 - t) / .05) + l(sum()) * 1.1 * Math.exp(-t / .008); }, pauza); };
  const vir = jemny => { const m = [[186, .11, .8], [287, .07, .4], [334, .06, .34], [472, .04, .2]].map(x => [...x, 0]); const h = horni(sr, 550), l = dolni(sr, 9500), t2 = rezonator(sr, 3600, 2600);
    return vzorek(sr, .4, t => { let y = 0; for (const k of m) { k[3] += TAU * k[0] * (1 + .3 * Math.exp(-t / .009)) / sr; y += Math.sin(k[3]) * k[2] * Math.exp(-t / k[1]); }
      const n = l(h(sum())); return (y * (jemny ? .4 : .75) + (n * .75 + t2(n) * .9) * (.55 * Math.exp(-t / .075) + .5 * Math.exp(-t / .018))) * Math.min(1, t / .0004) * Math.min(1, (.4 - t) / .08); }, pauza); };
  const kov = (delka, tau) => { const p = [[5200, 500], [7300, 420], [8900, 600], [10700, 700], [13100, 1500]].map(([f, b]) => rezonator(sr, f, b)), h = horni(sr, 5200);
    return vzorek(sr, delka, t => { const n = sum(); let y = h(n) * .22; for (const q of p) y += q(n) * 1.1; return y * (Math.exp(-t / tau) + .5 * Math.exp(-t / .006)) * Math.min(1, t / .0007) * Math.min(1, (delka - t) / .02); }, pauza); };
  const cin = () => { const p = [...Array(26)].map(() => { const f = 700 + 9800 * r() ** 1.4; return [TAU * f / sr, r() * 6, .25 + 1.1 * r() * (1 - f / 14000)]; }), h = horni(sr, 2600), l = dolni(sr, 11000);
    return vzorek(sr, 2.4, (t, i) => { let y = 0; for (const [w, f, d] of p) y += Math.sin(w * i + f) * Math.exp(-t / d); return (y * .035 + l(h(sum())) * (.55 * Math.exp(-t / .5) + .35 * Math.exp(-t / .06))) * Math.min(1, t / .002) * Math.min(1, (2.4 - t) / .6); }, pauza); };
  const tom = f0 => { let f = 0, g = 0; const l = dolni(sr, 2600); return vzorek(sr, .6, t => { const w = f0 * (1 + .45 * Math.exp(-t / .03)); f += TAU * w / sr; g += TAU * w * 1.51 / sr;
    return (Math.sin(f) * Math.exp(-t / .17) + .3 * Math.sin(g) * Math.exp(-t / .07) + l(sum()) * .5 * Math.exp(-t / .012)) * Math.min(1, t / .0008) * Math.min(1, (.6 - t) / .1); }, pauza); };
  const s = {}, dily = { kop, vir1: () => vir(), vir2: () => vir(), vir3: () => vir(), duch: () => vir(true), hat1: () => kov(.16, .028), hat2: () => kov(.16, .034), hat3: () => kov(.16, .024), ote: () => kov(.5, .15), cin, tom1: () => tom(128), tom2: () => tom(88) };
  for (const k in dily) { s[k] = await dily[k](); await pauza(); }
  return { ...s, vir: [s.vir1, s.vir2, s.vir3], hat: [s.hat1, s.hat2, s.hat3], tom: [s.tom1, s.tom2] };
}

// --- plucked string (extended Karplus-Strong), rendered from the pluck to the next pluck of the same string ------
function struna(o, od, delka, sr, f, sila, { t60, jas, trsnuti, tlumeni = .006 }, r) {
  const P = o.length, b = .5, D = sr / f - b, di = Math.floor(D - .3), fr = D - di, a = (1 - fr) / (1 + fr);
  const g = 10 ** (-3 / (t60 * f)), L = new Float32Array(di), l = dolni(sr, jas * (.45 + .55 * sila)), pick = Math.max(1, di * trsnuti | 0);
  let m = 0; for (let i = 0; i < di; i++) l(r() * 2 - 1);
  const e = Float32Array.from({ length: di }, () => l(r() * 2 - 1)); for (const x of e) m += x / di;
  let en = 0; for (let i = 0; i < di; i++) { L[i] = e[i] - m - .9 * (e[(i - pick + di) % di] - m); en += L[i] * L[i]; }
  en = sila * .3 / Math.sqrt(en / di);                // equal loudness of all strings whatever the noise gave
  const n = Math.min(delka, P) | 0, konec = tlumeni * sr | 0; let p = ((od | 0) % P + P) % P, k = 0, x1 = 0, ax = 0, ay = 0;
  for (let i = 0; i < n + konec; i++) {
    const x = L[k]; const y = g * ((1 - b) * x + b * x1); x1 = x;
    const v = a * y + ax - a * ay; ax = y; ay = v; L[k] = v; if (++k === di) k = 0;
    let h = x * en; if (i < 24) h *= i / 24; if (i > n) h *= 1 - (i - n) / konec;
    o[p] += h; if (++p === P) p = 0;
  }
}

// --- voice: band-limited glottal wavetable through a cascade of five formants ------------------------------------
const ZENA = 1.15;                                   // shorter vocal tract than the male values below, the singer on stage is a woman
const HLASKY = {                                     // F1..F5 in Hz
  a: [710, 1180, 2650, 3150, 3750], á: [760, 1250, 2650, 3150, 3750], o: [480, 860, 2600, 3100, 3700], u: [360, 760, 2500, 3050, 3700],
  é: [500, 1780, 2600, 3200, 3800], n: [260, 1350, 2350, 3100, 3700], d: [240, 1650, 2600, 3200, 3750],
};
const SIRKY = [95, 95, 130, 170, 230];
async function hlas(o, sr, seed, pauza) {
  const P = o.length, B = P / DOBY, r = nahoda(seed), N = 2048, tab = new Float32Array(N + 1);
  for (let h = 1; h <= 38; h++) { const a = h ** -.95; for (let i = 0; i <= N; i++) tab[i] += a * Math.sin(2 * Math.PI * h * i / N) * .5; }
  const noty = zpev.map(([o, m, l, s], i) => { const dalsi = zpev[(i + 1) % zpev.length], mezera = (dalsi[0] - o - l + DOBY) % DOBY;
    return { od: o * B + (r() - .5) * .016 * sr, do: (o + l) * B, m, s, slitá: mezera < .1, l: l * B }; });
  const F = [...HLASKY.n], y1 = [0, 0, 0, 0, 0], y2 = [0, 0, 0, 0, 0], A = [0, 0, 0, 0, 0], C = [0, 0, 0, 0, 0], D = [0, 0, 0, 0, 0];
  const KROK = 32, kk = s => 1 - Math.exp(-KROK / (s * sr)), SOUHL = .055 * sr;
  // a harmonic sitting exactly on a formant would jump out, singers even that out; gain for equal loudness of any note and vowel
  const vyrovnani = f => { let e = 0; for (let h = 1; h <= 9; h++) { const w = 2 * Math.PI * h * f / sr, c = Math.cos(w), c2 = Math.cos(2 * w), d = Math.sin(w), d2 = Math.sin(2 * w); let q = h ** -1.9;
    for (let k = 0; k < 5; k++) q *= A[k] * A[k] / ((1 - D[k] * c - C[k] * c2) ** 2 + (D[k] * d + C[k] * d2) ** 2); e += q; } return e ** -.5; };
  let zisk = 0, krok = 0, vyska = 64, faze = 0, sila = 0, silaCil = 0, odchylka = 0, vib = 0, sl = 0, hn = horni(sr, 1500);
  for (let i = -SOUHL | 0; i < P - SOUHL; i++) {
    if (((i + 65536 * KROK) % KROK) === 0) {         // control rate
      if (i % 4096 === 0) await pauza();
      let j = noty.length - 1; while (j > 0 && i < noty[j].od - SOUHL) j--;
      const q = noty[j], t = i - q.od, zbyva = q.do - i, pis = [...q.s], souhl = t < 0;
      const samo = pis.length > 2 && t > q.l * .55 ? pis[2] : pis[1], cil = HLASKY[souhl ? pis[0] : samo];
      const rych = kk(souhl ? .012 : t < .06 * sr ? .018 : .07);
      for (let k = 0; k < 5; k++) { F[k] += (cil[k] * ZENA - F[k]) * rych;
        const R = Math.exp(-Math.PI * SIRKY[k] * (souhl ? 1.8 : 1) / sr); C[k] = -R * R; D[k] = 2 * R * Math.cos(2 * Math.PI * F[k] / sr); A[k] = 1 - D[k] - C[k]; }
      vyska += (q.m - (t < .05 * sr ? .55 : 0) - vyska) * kk(souhl ? .02 : .03);          // glide in from slightly below
      odchylka += ((r() - .5) * .5 - odchylka) * kk(.09);
      vib = Math.min(1, Math.max(0, (t / sr - .28) / .35)) * (q.l > .9 * B ? 1 : 0);
      silaCil = souhl ? (pis[0] === 'd' ? .1 : .32) : zbyva < .05 * sr && !q.slitá ? 0 : (q.l > .9 * B ? 1 : .88) * (1 - .12 * Math.max(0, t / q.l));
      if (krok++ % 4 === 0) { const c = vyrovnani(hz(vyska)); zisk = zisk ? zisk + (c - zisk) * .12 : c; }
      sila += (silaCil - sila) * kk(souhl ? .012 : silaCil ? .022 : .045);
    }
    const f = 440 * 2 ** ((vyska + odchylka * .22 + vib * .32 * Math.sin(2 * Math.PI * 5.4 * i / sr) - 69) / 12);
    faze += f / sr; if (faze >= 1) faze -= 1;
    const u = faze * N, w = u | 0; let x = (tab[w] + (tab[w + 1] - tab[w]) * (u - w)) * sila;
    x += hn(r() * 2 - 1) * .06 * sila * (.4 + .6 * (1 - faze));               // breath follows the glottis
    sl += (x - sl) * (.5 + .45 * sila); x = sl;                                            // softer notes are darker
    for (let k = 0; k < 5; k++) { const y = A[k] * x + D[k] * y1[k] + C[k] * y2[k]; y2[k] = y1[k]; y1[k] = y; x = y; }
    o[(i + P) % P] += x * zisk;
  }
}

// --- effects -------------------------------------------------------------------------------------------------------
function dozvuk(ac, delka, tmavost, predstih, seed) {
  const sr = ac.sampleRate, b = ac.createBuffer(2, sr * (delka + predstih) | 0, sr), od = predstih * sr | 0;
  for (let c = 0; c < 2; c++) { const d = b.getChannelData(c), r = nahoda(seed + c), l = dolni(sr, tmavost), h = horni(sr, 180); let e = 0;
    for (let i = od; i < d.length; i++) { const t = (i - od) / sr; d[i] = h(l(r() * 2 - 1)) * Math.exp(-6.9 * t / delka) * Math.min(1, t / .004); e += d[i] * d[i]; }
    e = 1 / Math.sqrt(e); for (let i = od; i < d.length; i++) d[i] *= e; }
  return b;
}
const tvar = (sila, n = 1025) => Float32Array.from({ length: n }, (_, i) => Math.tanh(sila * (i / (n - 1) * 2 - 1)) / Math.tanh(sila));

const MIX = { bici: .087, basa: .0725, kytara: .0475, zpev: .0605 };   // RMS of the finished channels

// Renders all four channels, in short slices of work so the page keeps animating meanwhile.
export async function vykresli(sr) {
  const P = Math.round(DOBY * 60 / BPM * sr), B = P / DOBY, r = nahoda(3), uhozeni = nahoda(5);
  let cas = performance.now();
  const pauza = async () => { if (performance.now() - cas > 7) { await new Promise(d => setTimeout(d)); cas = performance.now(); } };
  const st = n => Array.from({ length: n }, () => new Float32Array(P)), lidsky = ms => (r() - .5) * 2 * ms / 1000 * sr;

  const s = await souprava(sr, pauza), dKop = st(1), dVir = st(1), dKov = st(2); await pauza();
  for (const [o, v] of kopak) vloz(dKop, s.kop, o * B + lidsky(1.5), v);
  virbl.forEach(([o, v], i) => vloz(dVir, v < .3 ? s.duch : s.vir[i % 3], o * B + lidsky(v < .3 ? 5 : 2) + .003 * sr, v)); await pauza();
  hajtka.forEach(([o, v, ote], i) => vloz(dKov, ote ? s.ote : s.hat[i * 7 % 3], o * B + lidsky(3), v * (.88 + .24 * r()) * .5, -.35));
  for (const [o, v] of cinel) vloz(dKov, s.cin, o * B, v * .55, .4);
  for (const [o, v, k] of prechody) vloz(dKov, s.tom[k], o * B + lidsky(2), v * .8, k ? .35 : -.15);
  await pauza();

  const dBasa = st(1);
  for (const [o, m, l, v] of basa) { struna(dBasa[0], o * B + lidsky(2), l * B, sr, hz(m), v, { t60: 3.2, jas: 210, trsnuti: .19, tlumeni: .045 }, uhozeni); await pauza(); }

  const dKyt = st(2);                                // two takes of the same part, one per side
  for (let k = 0; k < 2; k++) for (let t = 0; t < 6; t++) {
    const uhozy = kytara.filter(u => u[1][t] && !(u[3] < 0 && t < 2))      // up strokes catch only the upper strings
      .map(([o, h, v, d]) => ({ od: o * B + ((d > 0 ? t : 5 - t) * (k ? .0085 : .0105) + (k ? .004 : 0)) * sr + lidsky(4), m: h[t], v: v * (.85 + .3 * r()) * (t < 1 ? .8 : 1) }));
    for (let i = 0; i < uhozy.length; i++) { const u = uhozy[i], d = uhozy[(i + 1) % uhozy.length];
      struna(dKyt[k], u.od, (d.od - u.od + P) % P, sr, hz(u.m) * 2 ** ((k ? 3 : -2) / 1200 + (r() - .5) / 600), u.v, { t60: t < 3 ? 4 : 2.8, jas: k ? 750 : 1000, trsnuti: k ? .13 : .21 }, uhozeni); await pauza(); }
  }

  const dZpev = [st(1), st(1)]; await hlas(dZpev[0][0], sr, 11, pauza); await hlas(dZpev[1][0], sr, 29, pauza);

  // effects: play the periodic dry track for a while so every tail is already ringing, keep exactly one loop
  const ROZBEH = Math.ceil(3 * sr);
  const zpracuj = async zapoj => {
    await pauza();
    const ac = new OfflineAudioContext(2, ROZBEH + P, sr), pan = p => { const n = ac.createStereoPanner(); n.pan.value = p; return n; };
    const ven = ac.createGain(); ven.connect(ac.destination);
    const zdroj = kanaly => { const b = ac.createBuffer(kanaly.length, P, sr); kanaly.forEach((d, c) => b.copyToChannel(d, c)); const n = ac.createBufferSource(); n.buffer = b; n.loop = true; n.start(0, (P - ROZBEH % P) % P / sr); return n; };
    const zesil = g => { const n = ac.createGain(); n.gain.value = g; return n; };
    const filtr = (type, f, g = 0, Q = .7) => { const n = ac.createBiquadFilter(); n.type = type; n.frequency.value = f; n.gain.value = g; n.Q.value = Q; return n; };
    const prostor = (...a) => { const n = ac.createConvolver(); n.normalize = false; n.buffer = dozvuk(ac, ...a); return n; };
    const drive = k => { const n = ac.createWaveShaper(); n.curve = tvar(k); n.oversample = '2x'; return n; };
    const komp = (prah, pomer, a, u) => { const n = ac.createDynamicsCompressor(); n.threshold.value = prah; n.ratio.value = pomer; n.attack.value = a; n.release.value = u; n.knee.value = 8; return n; };
    const rada = (...n) => { n.reduce((x, y) => (x.connect(y), y)); return n.at(-1); };
    zapoj({ ac, ven, zdroj, zesil, filtr, prostor, drive, komp, rada, pan });
    await pauza();
    const h = await ac.startRendering();
    // some engines do not come back to exactly the same state after one round, so the last 20 ms glide into the lead-in
    return [0, 1].map(c => { const z = h.getChannelData(c), d = z.slice(ROZBEH, ROZBEH + P), S = .02 * sr | 0;
      for (let i = 0; i < S; i++) d[P - S + i] += (z[ROZBEH - S + i] - d[P - S + i]) * (i + 1) / S;
      return d; });
  };
  const [bici, basaOut, kytaraOut, zpevOut] = await Promise.all([
    zpracuj(({ ven, zdroj, zesil, filtr, prostor, drive, komp, rada }) => {
      const sbernice = zesil(1), mistnost = prostor(.55, 5200, .008, 41);
      rada(sbernice, komp(-16, 3, .012, .14), drive(.9), filtr('highshelf', 9000, -1), zesil(.327), ven);
      rada(mistnost, zesil(.3), sbernice);
      const k = zdroj(dKop); rada(k, filtr('peaking', 320, -4, 1), filtr('peaking', 3000, 4, .8), zesil(.66), sbernice); rada(k, zesil(.1), mistnost);
      const v = zdroj(dVir); rada(v, filtr('peaking', 210, 2, 1), zesil(1.05), sbernice); rada(v, zesil(.75), mistnost);
      const c = zdroj(dKov); rada(c, filtr('highpass', 60), zesil(1.15), sbernice); rada(c, zesil(.6), mistnost);
    }),
    zpracuj(({ ven, zdroj, zesil, filtr, drive, komp, rada }) => {
      const b = zdroj(dBasa), sum = zesil(1);
      rada(b, filtr('lowshelf', 110, 4), filtr('lowpass', 1100), zesil(1), sum);
      rada(b, filtr('highpass', 180), zesil(2.2), drive(2.4), filtr('lowpass', 2200), zesil(.13), sum);  // growl that a phone speaker can play
      rada(sum, komp(-20, 4, .01, .12), filtr('highpass', 34), filtr('peaking', 800, 2, .9), zesil(.281), ven);
    }),
    zpracuj(({ ven, zdroj, zesil, filtr, prostor, komp, rada }) => {
      const g = zdroj(dKyt), telo = zesil(1);
      rada(g, filtr('highpass', 95), filtr('peaking', 112, 4, 2.2), filtr('peaking', 215, 3.5, 2.4), filtr('peaking', 430, -3, 1), filtr('highshelf', 3000, 4), filtr('lowpass', 9500), telo);
      rada(telo, komp(-20, 2.5, .008, .15), zesil(.19), ven); rada(telo, prostor(.8, 4200, .012, 57), zesil(.034), ven);
    }),
    zpracuj(({ ac, ven, zdroj, zesil, filtr, prostor, komp, rada, pan }) => {
      const sbernice = zesil(1), sal = prostor(1.5, 4800, .028, 73), ozvena = ac.createDelay(1); ozvena.delayTime.value = B * .75 / sr;
      const lead = zdroj(dZpev[0]), dabl = zdroj(dZpev[1]), eq = () => [filtr('highpass', 150), filtr('peaking', 260, -2.5, 1), filtr('peaking', 3000, 4, .8), filtr('highshelf', 5500, 7)];
      rada(lead, ...eq(), zesil(1), sbernice); const d2 = rada(dabl, ...eq(), zesil(.34));
      for (const [p, ms] of [[-.7, .017], [.7, .026]]) { const z = ac.createDelay(.1); z.delayTime.value = ms; rada(d2, z, pan(p), sbernice); }
      const k = rada(sbernice, komp(-22, 3, .006, .12), zesil(.225)); k.connect(ven);
      rada(k, sal, zesil(.17), ven); rada(k, ozvena, filtr('lowpass', 2400), zesil(.13), ven);
    }),
  ]);
  // compressors differ slightly between browsers, so bring every channel to the level the mix was balanced at
  const vysledek = { bici, basa: basaOut, kytara: kytaraOut, zpev: zpevOut };
  for (const k in MIX) {
    let e = 0, max = 0;
    for (const d of vysledek[k]) for (let i = 0; i < P; i++) { e += d[i] * d[i]; if (d[i] > max) max = d[i]; else if (-d[i] > max) max = -d[i]; }
    const g = Math.min(MIX[k] / Math.sqrt(e / 2 / P), .8 / max);
    for (const d of vysledek[k]) for (let i = 0; i < P; i++) d[i] *= g;
    await pauza();
  }
  return { delka: P, ...vysledek };
}
