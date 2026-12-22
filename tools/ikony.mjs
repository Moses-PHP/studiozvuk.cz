#!/usr/bin/env node
// One-off render of favicon, apple-touch icon and the 1200x630 Open Graph image from the vector logo (js/tvary.js).
// node tools/ikony.mjs      needs chromium (headless) and ImageMagick; writes into foto/
import { execFileSync } from 'node:child_process';
import { writeFileSync, mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
globalThis.matchMedia = () => ({ matches: false });
const { SZ } = await import('../js/tvary.js');
const kde = new URL('../foto/', import.meta.url).pathname;
const L = SZ.logo, INK = '#1d1c1a', ZL = '#ffcd59';
const dir = mkdtempSync(`${process.env.TMPDIR || tmpdir()}/ikony-`);
const cesty = (a, sw, extra = '') => `<g stroke-width="${sw}"${extra}>${a.map(d => `<path d="${d}"/>`).join('')}</g>`;
const logo = studio => `${cesty(L.strokes, L.sw)}${studio ? cesty(L.studio, L.studioSw, ' stroke-linecap="butt" stroke-linejoin="miter"') : ''}`;

// Favicon: the Z-shaped monogram "SZ" is not in the logo, so the K with the cable end is used (logo without the lettering).
const fav = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 512 512"><rect width="512" height="512" rx="104" fill="${ZL}"/>
<g transform="translate(66 88) scale(.54)" fill="none" stroke="${INK}" stroke-linecap="round" stroke-linejoin="round">${logo(false)}</g></svg>`;
writeFileSync(kde + 'favicon.svg', fav);

// Open Graph: logo on yellow, the cable leaves the K and ends in a jack plug.
const k = .78, ox = 110, oy = 82, W = L.sw * k;
const px = (x, y) => [ox + x * k, oy + y * k];
const [sx, sy] = px(675, 371);
const jack = `<g transform="translate(990 500) rotate(0) scale(${W / 36})"><rect x="0" y="-26" width="58" height="52" rx="10" fill="#fff" stroke="${INK}" stroke-width="7"/><path d="M12 -12V12M26 -12V12" stroke="${INK}" stroke-width="6"/><path d="M58 -9H92V-7H100L112 0L100 7H92V9H58Z" fill="#fff" stroke="${INK}" stroke-width="6"/><path d="M80 -9V9" stroke="${INK}" stroke-width="6"/></g>`;
const og = `<svg xmlns="http://www.w3.org/2000/svg" width="1200" height="630" viewBox="0 0 1200 630"><rect width="1200" height="630" fill="${ZL}"/>
<g transform="translate(${ox} ${oy}) scale(${k})" fill="none" stroke="${INK}" stroke-linecap="round" stroke-linejoin="round">${logo(true)}</g>
<path d="M${sx} ${sy}C${sx + 90} ${sy + 110} 720 470 840 500L996 500" fill="none" stroke="${INK}" stroke-width="${W}" stroke-linecap="round"/>${jack}</svg>`;
const html = s => `<!doctype html><meta charset=utf-8><style>html,body{margin:0;background:transparent}svg{display:block}</style>${s}`;
const snimek = (svg, w, h, out) => {
  const f = `${dir}/x.html`; writeFileSync(f, html(svg));
  execFileSync('chromium', ['--headless=new', '--no-sandbox', '--hide-scrollbars', `--user-data-dir=${dir}/p`, `--window-size=${w},${h}`, `--screenshot=${out}`, 'file://' + f], { stdio: 'ignore' });
};
const sized = (s, n) => s.replace('<svg ', `<svg width="${n}" height="${n}" `);
snimek(sized(fav, 512), 512, 512, `${dir}/f512.png`);
execFileSync('magick', [`${dir}/f512.png`, '-resize', '32x32', kde + 'favicon-32.png']);
// apple-touch icon has no rounded corners (iOS rounds it itself)
snimek(sized(fav.replace('rx="104"', 'rx="0"'), 512), 512, 512, `${dir}/a512.png`);
execFileSync('magick', [`${dir}/a512.png`, '-resize', '180x180', kde + 'apple-touch-icon.png']);
snimek(og, 1200, 630, `${dir}/og.png`);
execFileSync('magick', [`${dir}/og.png`, '-strip', kde + 'og.png']);
rmSync(dir, { recursive: true, force: true });
console.log('foto/favicon.svg, favicon-32.png, apple-touch-icon.png, og.png');
