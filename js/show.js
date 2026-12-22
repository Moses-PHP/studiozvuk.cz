// Shared state of the show. Desks write it, the audio engine and the stage read it.
const posluchaci = {};
export const show = {
  zapojeno: false,          // the cable reached the stage box, the stage has power
  naplno: false,            // the power-up has reached its final hit, everything on the stage works
  hraje: false,             // audio is running, count-in included; until then the stage stands by
  odpocet: 0,               // stick hits left to beat one while the drummer counts in (4 to 0), otherwise 0
  solo: null,               // channel heard alone, over faders and mutes (the microphone further up the page)
  kamera: false,            // the camera display further up shows the stage, so it has to be drawn off screen too
  bpm: 112, doby: 32,       // tempo and loop length in beats, set by the engine
  doba: 0,                  // current position in beats (float, 0..doby), set every frame by the engine
  puls: 0,                  // 0..1 kick envelope before faders, for sound-to-light
  fader: { bici: .8, basa: .75, kytara: .7, zpev: .75, hlavni: .8 },
  mute: { bici: false, basa: false, kytara: false, zpev: false },
  uroven: { bici: 0, basa: 0, kytara: 0, zpev: 0, hlavni: 0 }, // 0..1 after faders and mutes, set every frame by the engine
  svetla: {
    intenzita: .8, kour: .5,
    barvy: ['#a873b4', '#0bb5ca', '#ff9200'],   // colours assigned to the heads in turn
    pohyb: 'houpani',                           // stoji | houpani | kriz | vlna | rucne
    rychlost: .5,
    mireni: { x: .5, y: .6 },                   // aim for "rucne", 0..1 of the stage
    doRytmu: true, blackout: false,
    blinder: 0,                                 // 0..1, set by the light desk, decays there
  },
  on(jmeno, fn) { (posluchaci[jmeno] ??= []).push(fn); },
  emit(jmeno, data) { (posluchaci[jmeno] ?? []).forEach(fn => fn(data)); },
};
// Events: 'zapojeno', 'hrat' (request to toggle playback, always emitted inside a user gesture; { hned: true } starts without
// the count-in at the first sung note; { pult: true, pockej } comes from a play button of the desks, playback waits for the
// promise `pockej`), 'naplno' (final hit of the power-up), 'hraje' (state changed), 'zmena' (a desk value changed), 'kontakt' (true/false: the
// cable is plugged into the phone button)
