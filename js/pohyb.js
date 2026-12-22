// Every motion constant of the cable lives in this one object, js/kabel.js reads it live.
// Open the page with ?ladeni to tune the values by hand; the panel copies them as JSON, paste them back here.
export const pohyb = {
  psani: 1.75,            // s, writing of the logo
  cara: .66,              // where in the viewport the plug travels, 0 top .. 1 bottom
  maxRychlost: 3.2,       // px of cable per px of scroll, evens out loops
  brzda: 1.8,             // slowing down in tight bends
  tuhost: 8.5,            // rad/s, spring of the plug along the cable
  utlum: .7,              // damping ratio, below 1 overshoots
  natoceni: 12,           // rad/s, plug turning after the cable
  natoceniUtlum: .5,
  prevaha: .13,           // rad, the heavy plug nods down when the cable runs sideways
  zatacka: 1,             // how far the plug swings out of corners
  bokMax: 16,             // px, limit of that swing
  bokTuhost: 10,
  bokUtlum: .3,
  pruves: 24,             // px, slack thrown by fast scrolling
  pruvesTuhost: 7.5,
  pruvesUtlum: .26,
  vlna: 9,                // px, ripple running along the cable
  vlnaDelka: 430,         // px
  vlnaRychlost: 8,        // rad/s
  vlnaDoznivani: .75,     // s
  mezera: 8,              // px between the tip and the hole while the plug aims
  napruh: 11,             // px, back swing before the push
  mireni: .19,            // s, aiming
  zasunuti: .11,          // s, the push
  dotlaceni: 6,           // px, how deep it hits
  odrazTuhost: 34,        // rad/s, recoil
  odrazUtlum: .32,
  signalRozestup: 460,    // px between two beats on the cable
  signalDelka: 58,        // px
  signalVydut: .16,       // swelling of the cable around the signal
  klidRozestup: 1150,     // px between two quiet marks while nothing plays
  klidRychlost: 430,      // px/s of those marks
  skok: 1.1,              // screens; after a longer jump the plug starts this far away
  pobidka: 230,           // px/s, nudge of the resting plug on the first screen
  pobidkaPo: 4.2,         // s
};

const KLIC = 'studiozvuk-ladeni';
const POPISY = {
  psani: ['Psaní loga (s)', .6, 4, .05, 'Logo a cesta'],
  cara: ['Výška konektoru na obrazovce', .4, .85, .01],
  maxRychlost: ['Největší rychlost ve smyčkách', 1.2, 6, .1],
  brzda: ['Přibrzdění v zatáčkách', 0, 5, .1],
  tuhost: ['Tuhost', 3, 20, .1, 'Konektor podél kabelu'],
  utlum: ['Útlum', .25, 1.2, .01],
  pobidka: ['Pobídka v úvodu (px/s)', 0, 700, 10],
  pobidkaPo: ['Pobídka po (s)', 1.5, 10, .1],
  natoceni: ['Rychlost natáčení', 4, 30, .5, 'Natočení a zatáčky'],
  natoceniUtlum: ['Útlum natáčení', .15, 1.2, .01],
  prevaha: ['Převaha konektoru', 0, .5, .01],
  zatacka: ['Vyhození ze zatáčky', 0, 3, .05],
  bokMax: ['Nejvíc do strany (px)', 0, 40, 1],
  bokTuhost: ['Tuhost do strany', 3, 25, .5],
  bokUtlum: ['Útlum do strany', .1, 1.2, .01],
  pruves: ['Průvěs (px)', 0, 60, 1, 'Volný kabel při scrollování'],
  pruvesTuhost: ['Tuhost průvěsu', 2, 20, .1],
  pruvesUtlum: ['Útlum průvěsu', .05, 1, .01],
  vlna: ['Vlna (px)', 0, 30, .5],
  vlnaDelka: ['Délka vlny (px)', 150, 1000, 10],
  vlnaRychlost: ['Rychlost vlny', 1, 25, .5],
  vlnaDoznivani: ['Doznívání vlny (s)', .1, 3, .05],
  mezera: ['Zastavení před zdířkou (px)', 0, 60, 1, 'Zapojení'],
  napruh: ['Nápřah (px)', 0, 40, 1],
  mireni: ['Míření (s)', .02, .8, .01],
  zasunuti: ['Zasunutí (s)', .04, .5, .01],
  dotlaceni: ['Dotlačení (px)', 0, 14, .5],
  odrazTuhost: ['Tuhost odrazu', 10, 70, 1],
  odrazUtlum: ['Útlum odrazu', .1, 1, .01],
  signalRozestup: ['Rozestup dob (px)', 200, 1000, 10, 'Signál v kabelu'],
  signalDelka: ['Délka signálu (px)', 10, 160, 2],
  signalVydut: ['Vyboulení kabelu', 0, .5, .01],
  klidRozestup: ['Rozestup značek v klidu (px)', 500, 2500, 50],
  klidRychlost: ['Rychlost značek v klidu (px/s)', 100, 900, 10],
};

const zprava = co => document.dispatchEvent(new CustomEvent('ladeni', { detail: co }));

if (new URLSearchParams(location.search).has('ladeni')) {
  const vychozi = { ...pohyb };
  const uloz = () => { try { localStorage.setItem(KLIC, JSON.stringify(pohyb)); } catch { /* private mode */ } };
  try {
    const u = JSON.parse(localStorage.getItem(KLIC)) ?? {};
    for (const k in vychozi) if (Number.isFinite(u[k])) pohyb[k] = u[k];
  } catch { /* broken or blocked storage, keep the defaults */ }

  const panel = document.createElement('details');
  panel.className = 'ladeni';
  panel.open = innerWidth > 760;
  panel.innerHTML = `<summary>Ladění kabelu</summary>
    <div class="ladeni-akce"><button type="button" data-a="logo">Napsat logo</button><button type="button" data-a="zapojit">Zapojit znovu</button>
      <button type="button" data-a="signal" aria-pressed="false">Zkušební signál</button></div>
    <div class="ladeni-pole">${Object.entries(POPISY).map(([k, [n, min, max, step, sk]]) => `${sk ? `<h4>${sk}</h4>` : ''}
      <label for="lad-${k}">${n}</label><output id="lad-o-${k}" for="lad-${k}"></output>
      <input type="range" id="lad-${k}" data-k="${k}" min="${min}" max="${max}" step="${step}">`).join('')}</div>
    <div class="ladeni-akce"><button type="button" data-a="kopie">Zkopírovat hodnoty</button><button type="button" data-a="reset">Výchozí</button></div>`;
  const ukaz = () => {
    for (const k in POPISY) {
      panel.querySelector('#lad-' + k).value = pohyb[k];
      const o = panel.querySelector('#lad-o-' + k);
      o.textContent = String(pohyb[k]).replace('.', ',');
      o.classList.toggle('jinak', pohyb[k] !== vychozi[k]);
    }
  };
  panel.addEventListener('input', e => {
    const k = e.target.dataset.k;
    if (!k) return;
    pohyb[k] = +e.target.value; ukaz(); uloz(); zprava('hodnota');
  });
  panel.addEventListener('click', async e => {
    const b = e.target.closest('button');
    if (!b) return;
    const a = b.dataset.a;
    if (a === 'reset') { Object.assign(pohyb, vychozi); try { localStorage.removeItem(KLIC); } catch { /* blocked */ } ukaz(); zprava('hodnota'); }
    else if (a === 'kopie') {
      const text = JSON.stringify(pohyb, null, 2), puvodni = b.textContent;
      let ok = false;
      try { await navigator.clipboard.writeText(text); ok = true; } catch {
        const t = document.createElement('textarea');
        t.value = text; panel.append(t); t.select(); ok = document.execCommand('copy'); t.remove();
      }
      b.textContent = ok ? 'Zkopírováno' : 'Nešlo zkopírovat';
      setTimeout(() => { b.textContent = puvodni; }, 1400);
    } else {
      if (a === 'signal') b.setAttribute('aria-pressed', b.getAttribute('aria-pressed') !== 'true');
      zprava(a);
    }
  });
  ukaz();
  document.body.append(panel);
}
