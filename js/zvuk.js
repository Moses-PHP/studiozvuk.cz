// Audio engine: four looped channels, faders and mutes, master compressor and limiter. It also keeps the show clock:
// show.doba, show.puls and show.uroven follow the envelopes of the recording. Without sound the levels are zero; every start
// is counted in with four stick hits, show.odpocet runs down meanwhile and the loop begins on beat one.
// Sources: the crew's recording described by audio/mix.json (made by tools/stopy.py), otherwise the band in audio/kapela.js.
import { show } from './show.js';
import * as kapela from '../audio/kapela.js';

const KANALY = ['bici', 'basa', 'kytara', 'zpev'];
const ZACATEK = { ...show.fader };                    // default fader positions = the balance the mix was made with
const url = s => new URL('../audio/' + s, import.meta.url);
const NABEH = .06, DOBEH = .12, LIMITER = .006;       // fades in seconds, look-ahead of DynamicsCompressor
const VESTAVENA = { bpm: kapela.BPM, doby: kapela.DOBY, naDobu: kapela.NA_DOBU, obalky: kapela.obalky(), stopy: null };

// Title and author of the crew's recording, empty while the built-in band plays.
export const skladba = { nazev: '', autor: '', zpev: true };          // zpev: there is a vocal channel to listen to

let mix = VESTAVENA;                                  // what the clock and the envelopes follow
let popis = null;                                     // promise of audio/mix.json
let ac, sbernice, hlavni, smycky, nacitani;           // context, channel gains, master gain, loop buffers
let zdroje = [], hraje = false, chce = false, pokus = 0, start = 0, posun = 0, uspani = 0;
let predem = null, uder = 1;                          // the built-in band rendered ahead; beats between two stick hits
const HITY = 4, SR = 48000;

const obalkaHodnota = (o, b) => {                     // linear interpolation, periodic
  if (!o?.length) return 0;                           // a channel missing in the recording is silent
  const x = b * mix.naDobu, i = Math.floor(x), n = o.length;
  return o[i % n] + (o[(i + 1) % n] - o[i % n]) * (x - i);
};
const zisk = (k, v) => (v / (ZACATEK[k] || .75)) ** 2;
const kanal = k => show.solo ? (k === show.solo ? Math.max(show.fader[k], ZACATEK[k]) : 0) : show.mute[k] ? 0 : show.fader[k];
const stav = (nacita, chyba = null) => { show.hraje = hraje; show.emit('hraje', { hraje, nacita, chyba }); };

function nastavMix(m) {
  if (m === mix) return;
  mix = m; show.bpm = m.bpm; show.doby = m.doby; show.doba %= m.doby;
  skladba.nazev = m.nazev ?? ''; skladba.autor = m.autor ?? '';
  skladba.zpev = !m.stopy || !!m.stopy.zpev;
  show.emit('zmena', { klic: 'skladba' });
}

async function nactiPopis() {
  try {
    const o = await fetch(url('mix.json'), { cache: 'no-cache', signal: AbortSignal.timeout?.(8000) });
    if (!o.ok) throw new Error(`mix.json: ${o.status}`);
    const m = await o.json();
    if (!KANALY.some(k => m.stopy?.[k])) return null;
    for (const x of ['bpm', 'doby', 'naDobu', 'vzorkovani', 'delka', 'predstih', 'dobeh']) if (!(m[x] > 0)) throw new Error(`mix.json: chybí ${x}`);
    const dekoduj = a => Float32Array.from(a ?? [], x => x / 100);
    return { ...m, obalky: { puls: dekoduj(m.puls), ...Object.fromEntries(KANALY.map(k => [k, dekoduj(m.stopy[k]?.obalka)])) } };
  } catch (e) { console.warn('Vlastní stopy nejdou načíst, hraje vestavěná kapela.', e); return null; }
}

// Cuts exactly one loop out of the decoded file. The file holds [end of the loop][loop][start of the loop], so any codec
// delay only shifts the position inside periodic material, equally in all stems. The known delay of decoders that ignore
// the LAME header is removed too, and the last few milliseconds are blended into the lead-in, which closes the seam exactly.
function vyrizni(buf, m) {
  const sr = buf.sampleRate, k = sr / m.vzorkovani, P = Math.round(m.delka * k), S = Math.round(.004 * sr);
  const celek = (m.predstih + m.delka + m.dobeh) * k, zpozdeni = buf.length - celek > 600 * k ? 1105 * k : 0;
  const od = Math.round(m.predstih * k + zpozdeni);
  if (od < S || od + P > buf.length) throw new Error('Stopa je kratší, než uvádí mix.json.');
  const ven = ac.createBuffer(buf.numberOfChannels, P, sr);
  for (let c = 0; c < buf.numberOfChannels; c++) {
    const z = buf.getChannelData(c), d = ven.getChannelData(c); d.set(z.subarray(od, od + P));
    for (let i = 0; i < S; i++) { const w = (i + 1) / S; d[P - S + i] += (z[od - S + i] - d[P - S + i]) * w; }
  }
  return ven;
}

async function nactiVlastni(m) {
  const stop = new AbortController(), hlidac = setTimeout(() => stop.abort(), 30000);
  try {
    return Object.fromEntries(await Promise.all(KANALY.filter(k => m.stopy[k]).map(async k => {
      const o = await fetch(url(m.stopy[k].soubor), { signal: stop.signal });
      if (!o.ok) throw new Error(`${m.stopy[k].soubor}: ${o.status}`);
      return [k, vyrizni(await ac.decodeAudioData(await o.arrayBuffer()), m)];
    })));
  } finally { clearTimeout(hlidac); stop.abort(); }
}

async function nactiVestavenou() {
  const hotova = predem && await predem.catch(() => null), v = hotova?.sr === ac.sampleRate ? hotova.v : await kapela.vykresli(ac.sampleRate);
  predem = null;
  return Object.fromEntries(KANALY.map(k => {
    const b = ac.createBuffer(2, v.delka, ac.sampleRate);
    v[k].forEach((d, c) => b.copyToChannel(d, c));
    return [k, b];
  }));
}

// Runs once; both sources end as one buffer per channel, exactly one loop long.
const nacti = () => nacitani ??= (async () => {
  const m = await popis;
  if (m) try { smycky = await nactiVlastni(m); return; } catch (e) { console.warn('Vlastní stopy nejdou přehrát, hraje vestavěná kapela.', e); }
  nastavMix(VESTAVENA);
  smycky = await nactiVestavenou();
})().catch(e => { nacitani = null; throw e; });

// Render the built-in band before anybody asks for it, once the sound desk is in use. Needs no user gesture.
export async function priprav() {
  if (await popis || predem || smycky || nacitani) return;
  predem = kapela.vykresli(SR).then(v => ({ v, sr: SR }));
  predem.catch(() => {});
}

// The same, but not while something is moving: once `smi()` holds and the page has been at rest for a moment.
// Returns a function to be called every frame.
export function pripravVKlidu(smi) {
  let stoji = 0, hnulo = false, hotovo = false;
  addEventListener('scroll', () => { hnulo = true; }, { passive: true });
  return dt => {
    if (hotovo) return;
    stoji = hnulo || !smi() ? 0 : stoji + dt; hnulo = false;
    if (stoji > .7) { hotovo = true; priprav(); }
  };
}

function zapoj() {
  try { ac = new AudioContext({ latencyHint: 'balanced', ...(predem && { sampleRate: SR }) }); }
  catch { ac = new AudioContext({ latencyHint: 'balanced' }); }
  const uzel = (g, kam) => { const n = ac.createGain(); n.gain.value = g; n.connect(kam); return n; };
  // soft ceiling: transparent up to -3 dBFS, never above -0.4 dBFS whatever the faders do
  const strop = ac.createWaveShaper(), T = .7, V = .95;
  strop.curve = Float32Array.from({ length: 4097 }, (_, i) => { const x = (i / 2048 - 1) * 2, a = Math.abs(x); return Math.sign(x) * (a < T ? a : T + (V - T) * Math.tanh((a - T) / (V - T))); });
  strop.connect(ac.destination);
  const limiter = ac.createDynamicsCompressor();
  Object.entries({ threshold: -5, knee: 4, ratio: 12, attack: .003, release: .16 }).forEach(([k, v]) => { limiter[k].value = v; });
  // the node adds makeup gain on its own, take it back; the curve above spans -2..2, hence the half
  const doplnek = 10 ** (.6 * 5 * (1 - 1 / 12) / 20);
  limiter.connect(uzel(.5 / doplnek, strop));
  hlavni = uzel(zisk('hlavni', show.fader.hlavni), limiter);
  sbernice = Object.fromEntries(KANALY.map(k => [k, uzel(zisk(k, kanal(k)), hlavni)]));
  // iOS: a phone call or another app takes the audio away; the state may be 'interrupted' or 'suspended'
  ac.onstatechange = () => { if (hraje && ac.state !== 'running') { chce = false; pokus++; ukonci(true); uspi(); stav(false); } };
}

const srovnejZisky = tau => {
  const t = ac.currentTime;
  for (const k of KANALY) sbernice[k].gain.setTargetAtTime(zisk(k, kanal(k)), t, tau);
  hlavni.gain.setTargetAtTime(zisk('hlavni', show.fader.hlavni), t, tau);
};

// Two drum sticks hit together: two short wooden partials.
function palicky() {
  const sr = ac.sampleRate, b = ac.createBuffer(1, sr * .09 | 0, sr), d = b.getChannelData(0);
  for (let i = 0; i < d.length; i++) { const t = i / sr; d[i] = (Math.sin(t * 13500) * Math.exp(-t / .011) + .6 * Math.sin(t * 21400) * Math.exp(-t / .006)) * Math.min(1, t / .0004) * .5; }
  return b;
}
const prvniZpev = () => { const o = mix.obalky.zpev ?? [], i = o.findIndex(x => x > .2); return i < 0 ? 0 : Math.max(0, i / mix.naDobu - .25); };

function spust(hned) {
  const sr = ac.sampleRate, P = Object.values(smycky)[0].length, doba = 60 / mix.bpm;
  srovnejZisky(.001);
  uder = mix.bpm < 80 ? .5 : 1;                                           // slow songs are counted in double time
  const uvod = hned ? 0 : HITY * uder * doba;
  start = Math.ceil((ac.currentTime + .08 + uvod) * sr) / sr;             // whole frames, no resampling
  posun = hned ? Math.round(prvniZpev() / mix.doby * P) % P : 0;
  zdroje = Object.entries(smycky).map(([k, b]) => {
    const n = ac.createBufferSource(), clona = ac.createGain();            // every run has its own fade, so a quick restart cannot click
    clona.gain.value = 0; clona.gain.setValueAtTime(0, start); clona.gain.linearRampToValueAtTime(1, start + NABEH);
    n.buffer = b; n.loop = true; n.connect(clona).connect(sbernice[k]); n.start(start, posun / sr);
    return { n, clona };
  });
  if (uvod) for (let i = 0, zvuk = palicky(); i < HITY; i++) {
    const n = ac.createBufferSource(), clona = ac.createGain(); clona.gain.value = i ? .8 : 1;
    n.buffer = zvuk; n.connect(clona).connect(hlavni); n.start(start - uvod + i * uder * doba); zdroje.push({ n, clona });
  }
  hraje = true; show.odpocet = uvod ? HITY : 0;
}

function ukonci(ihned) {
  if (!hraje) return;
  hraje = false; show.odpocet = 0;
  const od = Math.max(ac.currentTime + .01, start + NABEH), stare = zdroje; zdroje = [];
  for (const { n, clona } of stare) {
    if (ihned || ac.currentTime < start) { clona.disconnect(); n.stop(); continue; }   // the clock stands still or the count-in is on, no fade would run
    clona.gain.setValueAtTime(1, od); clona.gain.linearRampToValueAtTime(0, od + DOBEH);
    n.stop(od + DOBEH + .02); n.onended = () => clona.disconnect();
  }
}

function uspi() {                                     // give the audio device back once the fade is over
  clearTimeout(uspani);
  uspani = setTimeout(() => { if (!chce) { ac?.suspend().catch(() => {}); if (navigator.audioSession) navigator.audioSession.type = 'auto'; } }, 500);
}

function konec() {
  if (!chce) return;
  chce = false; pokus++; ukonci(); uspi(); stav(false);
}

const zpozdeni = () => Math.min(.4, ac.outputLatency || ac.baseLatency || 0) + LIMITER;

async function prepni(co) {
  if (chce) return konec();
  chce = true; const tento = ++pokus;
  clearTimeout(uspani);
  try {
    if (navigator.audioSession) navigator.audioSession.type = 'playback'; // iOS: play even with the ringer switched off
    if (!ac) zapoj();
    // resume() has to be called right here inside the gesture; on iOS it may never settle, so do not wait forever
    const bezi = ac.state === 'running' ? null : ac.resume();
    if (bezi || !smycky || co?.pockej) stav(true);
    await Promise.all([nacti(), co?.pockej, Promise.race([bezi, new Promise(r => setTimeout(r, 2500))])]);
    if (tento !== pokus) return;                      // stopped or restarted meanwhile
    if (ac.state !== 'running') throw Object.assign(new Error(ac.state), { zprava: 'Prohlížeč zvuk nespustil. Zkuste to ještě jednou.' });
    spust(co?.hned); stav(false);
  } catch (e) {
    if (tento !== pokus) return;
    console.warn('Zvuk nejde spustit.', e);
    chce = false; uspi(); stav(false, e.zprava ?? 'Zvuk se v tomto prohlížeči nepodařilo spustit.');
  }
}

export function init({ klid }) {
  popis = nactiPopis().then(m => { if (m) nastavMix(m); return m; });
  show.bpm = mix.bpm; show.doby = mix.doby;
  show.on('hrat', prepni);
  document.addEventListener('visibilitychange', () => { if (document.hidden) konec(); });
  addEventListener('pagehide', konec);

  const hladke = Object.fromEntries([...KANALY, 'hlavni'].map(k => [k, show.fader[k]])), poslano = {};
  let zije = 0;                                       // 1 while the band plays, the levels fall off after it stops
  return {
    tik(t, dt) {
      const krok = dt * mix.bpm / 60, d = mix.doby;
      if (hraje) {
        // follow the audio clock, but glide: currentTime moves in blocks and dt is capped after a long frame
        const s = ac.currentTime - zpozdeni() - start, slysi = ((posun / ac.sampleRate + s) * mix.bpm / 60 % d + d) % d;
        show.odpocet = posun ? 0 : Math.min(HITY, Math.max(0, -s * mix.bpm / 60 / uder));
        const ma = (show.doba + krok) % d, chyba = ((slysi - ma) % d + 1.5 * d) % d - d / 2;
        show.doba = Math.abs(chyba) > .5 ? slysi : (ma + Math.max(-.5 * krok, chyba * Math.min(1, dt * 7)) + d) % d;
        for (const k of [...KANALY, 'hlavni']) {
          const g = k === 'hlavni' ? show.fader.hlavni : kanal(k);
          if (poslano[k] !== g) { poslano[k] = g; (k === 'hlavni' ? hlavni : sbernice[k]).gain.setTargetAtTime(zisk(k, g), ac.currentTime, .02); }
        }
      } else if (!klid.matches && zije > .01) show.doba = (show.doba + krok) % d;

      zije += ((hraje ? 1 : 0) - zije) * (1 - Math.exp(-dt / (hraje ? .01 : .2))); if (!hraje && zije < .003) zije = 0;
      const u = show.odpocet, hit = u > 0 ? .3 * Math.exp((u - Math.ceil(u)) * uder * 60 / mix.bpm / .06) : 0;
      const stoji = klid.matches && !hraje, f = 1 - Math.exp(-dt / .035);
      let soucet = 0;
      for (const k of KANALY) {
        const cil = kanal(k);
        hladke[k] += (cil - hladke[k]) * f; if (Math.abs(cil - hladke[k]) < .002) hladke[k] = cil;
        const o = stoji ? (mix.obalky[k]?.length ? .7 : 0) : u > 0 ? (k === 'bici' ? hit : 0) : zije * obalkaHodnota(mix.obalky[k], show.doba);
        soucet += (show.uroven[k] = Math.min(1, o * hladke[k])) ** 2;
      }
      hladke.hlavni += (show.fader.hlavni - hladke.hlavni) * f; if (Math.abs(show.fader.hlavni - hladke.hlavni) < .002) hladke.hlavni = show.fader.hlavni;
      show.uroven.hlavni = Math.min(1, Math.sqrt(soucet) * .8 * hladke.hlavni);
      show.puls = stoji || u > 0 ? 0 : zije * obalkaHodnota(mix.obalky.puls, show.doba);
    },
  };
}
