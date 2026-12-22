#!/usr/bin/env node
// Real-time screenshots of the local site in headless Chromium, for checking animations.
// node tools/snimky.mjs <url> <out-prefix> <width> <height> <step>...
//   step: <scroll fraction 0..1>[@ms]  |  #css-selector[@ms] (scroll there)  |  js:<expression>[@ms]  |  klik:<css selector>[@ms] (real mouse click)
// Prints console errors, exceptions, failed requests and the page width. MOTION=reduce emulates reduced motion.
import { spawn } from 'node:child_process';
import { writeFileSync, mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
const [url, pre, w, h, ...kroky] = process.argv.slice(2);
const dir = mkdtempSync(`${process.env.TMPDIR || tmpdir()}/snimky-`), port = 20000 + process.pid % 20000;
const ch = spawn('chromium', ['--headless=new', `--remote-debugging-port=${port}`, `--user-data-dir=${dir}`, '--hide-scrollbars', '--mute-audio', `--window-size=${w},${h}`, 'about:blank'], { stdio: 'ignore' });
const sl = ms => new Promise(r => setTimeout(r, ms));
let t; for (let i = 0; i < 60 && !t; i++) { await sl(200); try { t = (await (await fetch(`http://127.0.0.1:${port}/json`)).json()).find(x => x.type === 'page'); } catch {} }
const ws = new WebSocket(t.webSocketDebuggerUrl); await new Promise(r => ws.onopen = r);
let id = 0; const cb = {};
const send = (method, params = {}) => new Promise(r => { cb[++id] = r; ws.send(JSON.stringify({ id, method, params })); });
ws.onmessage = m => { const d = JSON.parse(m.data), p = d.params;
  if (d.id) cb[d.id]?.(d.result);
  else if (d.method === 'Runtime.exceptionThrown') console.log('VYJIMKA', p.exceptionDetails.exception?.description || p.exceptionDetails.text);
  else if (d.method === 'Runtime.consoleAPICalled' && ['error', 'warning'].includes(p.type)) console.log(p.type, p.args.map(a => a.value ?? a.description).join(' '));
  else if (d.method === 'Network.responseReceived' && p.response.status >= 400) console.log(p.response.status, p.response.url);
  else if (d.method === 'Network.loadingFailed' && !p.canceled) console.log('NENACTENO', p.errorText); };
await Promise.all(['Runtime', 'Page', 'Network'].map(x => send(x + '.enable')));
await send('Network.setCacheDisabled', { cacheDisabled: true });
await send('Emulation.setDeviceMetricsOverride', { width: +w, height: +h, deviceScaleFactor: 1, mobile: +w < 800 });
if (+w < 800) await send('Emulation.setTouchEmulationEnabled', { enabled: true });
if (process.env.MOTION) await send('Emulation.setEmulatedMedia', { features: [{ name: 'prefers-reduced-motion', value: process.env.MOTION }] });
await send('Page.navigate', { url }); await sl(3500);
const ev = async e => { const r = await send('Runtime.evaluate', { expression: e, returnByValue: true, awaitPromise: true }); if (r.exceptionDetails) console.log('CHYBA', r.exceptionDetails.exception?.description); return r.result?.value; };
let n = 0;
for (const k of kroky) { const m = k.match(/^(.*?)(?:@(\d+))?$/s), a = m[1];
  if (a.startsWith('js:')) { const v = await ev(a.slice(3)); if (v !== undefined) console.log('js', JSON.stringify(v)); }
  else if (a.startsWith('klik:')) { const b = await ev(`(()=>{const r=document.querySelector(${JSON.stringify(a.slice(5))}).getBoundingClientRect();return[r.x+r.width/2,r.y+r.height/2]})()`);
    for (const type of ['mousePressed', 'mouseReleased']) await send('Input.dispatchMouseEvent', { type, x: b[0], y: b[1], button: 'left', clickCount: 1 }); }
  else if (/^[#.]/.test(a)) await ev(`document.querySelector(${JSON.stringify(a)}).scrollIntoView({behavior:'instant'})`);
  else await ev(`scrollTo({top:(document.documentElement.scrollHeight-innerHeight)*${+a},behavior:'instant'})`);
  await sl(+(m[2] || 1500));
  const r = await send('Page.captureScreenshot', { format: 'png' }); writeFileSync(`${pre}${n++}.png`, Buffer.from(r.data, 'base64')); }
console.log('sirka', await ev('document.documentElement.scrollWidth+"/"+innerWidth'));
await send('Browser.close'); await sl(400); try { ch.kill(); } catch {} rmSync(dir, { recursive: true, force: true, maxRetries: 5 }); process.exit();
