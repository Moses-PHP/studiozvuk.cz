// Vector redraw of the Studio Zvuk logo and icons, shared by all style studies.
// The logo is a monoline drawing, so it is kept as centre lines + stroke width.
const SZ = {
  logo: {
    w: 700, h: 583, sw: 49,
    strokes: [
      'M25 44L35 24.5H200L34 371H200',
      'M200 173L267 371L391 173V302A69.5 69.5 0 0 0 530 302V24.5',
      'M530 300L675 173',
      'M585 252L675 371',
    ],
    studioSw: 9,
    studio: [
      'M95.500 435C80 433.500 65 433 50 433C25 433 14 440 14 466C14 490 22 499 38 502.500L74 508C92 511 98 520 98 542C98 565 95 577 70 577.500C50 578 30 577 12 575.500',
      'M120.500 435H231.500M176 435V579',
      'M261.500 431V525C261.500 560 275 578 308 578C341 578 355.500 560 355.500 525V431',
      'M405.500 579V435M401.500 435L446 433.500C487 433 502 460 502 507C502 555 487 577.500 450 577L401.500 575',
      'M547.500 431V579',
      'M644.500 433C680 433 695.500 455 695.500 505C695.500 555 680 578 644.500 578C609 578 593 555 593 505C593 455 609 433 644.500 433Z',
    ],
  },

  logoSvg({ studio = true, cls = '', color = 'currentColor' } = {}) {
    const l = this.logo, h = studio ? l.h : 396;
    return `<svg class="logo ${cls}" viewBox="0 0 ${l.w} ${h}" fill="none" stroke="${color}" stroke-linecap="round" stroke-linejoin="round" role="img" aria-label="Studio Zvuk">
      <g stroke-width="${l.sw}">${l.strokes.map((d, i) => `<path class="z z${i}" pathLength="1" d="${d}"/>`).join('')}</g>
      ${studio ? `<g stroke-width="${l.studioSw}" stroke-linecap="butt" stroke-linejoin="miter">${l.studio.map((d, i) => `<path class="s s${i}" pathLength="1" d="${d}"/>`).join('')}</g>` : ''}</svg>`;
  },

  _id: 0,
  icons: {
    stage: {
      w: 661, h: 406,
      body(id, c) {
        const beam = (x, i) => `<path class="beam b${i}" style="transform-origin:${x}px 20px" d="M${x} 20L${x - 122} 330H${x + 122}Z" fill="url(#${id}p)"/>`;
        const spk = (x, i) => `<g class="spk k${i}"><rect x="${x}" y="42" width="48" height="127" rx="5" fill="#1d1c1a" stroke="${c}" stroke-width="15"/>
          <circle class="cone" style="transform-origin:${x + 24}px 78px" cx="${x + 24}" cy="78" r="9" fill="${c}"/><circle class="cone" style="transform-origin:${x + 24}px 129px" cx="${x + 24}" cy="129" r="13" fill="${c}"/></g>`;
        return `<defs>
          <linearGradient id="${id}p" x1="0" y1="0" x2="0" y2="1"><stop stop-color="#a873b4" stop-opacity=".85"/><stop offset="1" stop-color="#a873b4" stop-opacity="0"/></linearGradient>
          <linearGradient id="${id}o" x1="0" y1="0" x2="1" y2="0"><stop stop-color="#ffab00"/><stop offset="1" stop-color="#ff7a00" stop-opacity="0"/></linearGradient>
          <linearGradient id="${id}t" x1="0" y1="0" x2="0" y2="1"><stop stop-color="#12b9d6"/><stop offset="1" stop-color="#12b9d6" stop-opacity="0"/></linearGradient>
          <clipPath id="${id}c"><path d="M10 10H651V396H10Z"/></clipPath></defs>
        <g clip-path="url(#${id}c)">${[158, 264, 368, 470].map(beam).join('')}
          <path class="side l t" style="transform-origin:100px 95px" d="M100 90L175 330H330Z" fill="url(#${id}t)"/>
          <path class="side l o" style="transform-origin:100px 85px" d="M100 76L430 262L340 330Z" fill="url(#${id}o)"/>
          <g transform="matrix(-1 0 0 1 661 0)"><path class="side r t" style="transform-origin:100px 95px" d="M100 90L175 330H330Z" fill="url(#${id}t)"/>
          <path class="side r o" style="transform-origin:100px 85px" d="M100 76L430 262L340 330Z" fill="url(#${id}o)"/></g></g>
        <path class="ln portal" pathLength="1" d="M10 396V10H651V396" stroke="${c}" stroke-width="20" fill="none"/>
        ${spk(47, 0)}${spk(567, 1)}
        ${[119, 234, 348, 463].map((x, i) => `<rect class="mon m${i}" x="${x}" y="336" width="81" height="60" rx="5" fill="#1d1c1a" stroke="${c}" stroke-width="15"/>`).join('')}`;
      },
    },
    mic: {
      w: 480, h: 404,
      body(id, c) {
        return `<defs><clipPath id="${id}c"><rect x="322" y="8" width="129" height="308" rx="64.500"/></clipPath>
          <linearGradient id="${id}o" x1="0" y1="0" x2="1" y2="0"><stop offset=".12" stop-color="#ff9200"/><stop offset=".62" stop-color="#ff9200" stop-opacity=".12"/></linearGradient></defs>
        <g stroke="#0bb5ca" stroke-width="43" fill="none">
          <path class="wave w0" d="M22 124A65 65 0 0 1 26 225" opacity=".25"/><path class="wave w1" d="M80 73A129 129 0 0 1 87 275" opacity=".6"/><path class="wave w2" d="M145 29A183 183 0 0 1 156 319"/></g>
        <g clip-path="url(#${id}c)"><rect x="322" y="8" width="129" height="308" fill="#1d1c1a"/><rect class="level" style="transform-origin:386px 316px" x="322" y="8" width="129" height="308" fill="url(#${id}o)"/></g>
        <rect class="ln cap" pathLength="1" x="322" y="8" width="129" height="308" rx="64.500" stroke="${c}" stroke-width="16" fill="none"/>
        <path class="ln cradle" pathLength="1" d="M301 185H472V266A85.500 85.500 0 0 1 301 266Z" stroke="${c}" stroke-width="16" fill="none"/>
        <path class="ln stem" pathLength="1" d="M386 355V382" stroke="${c}" stroke-width="43" fill="none"/>`;
      },
    },
    camera: {
      w: 560, h: 383,
      body(id, c) {
        return `<defs><linearGradient id="${id}g" x1="0" y1="0" x2="0" y2="1"><stop stop-color="#7d7d7d"/><stop offset=".22" stop-color="#2a2927"/><stop offset="1" stop-color="#1d1c1a"/></linearGradient>
          <linearGradient id="${id}s" x1="0" y1="0" x2="1" y2=".7"><stop offset=".25" stop-color="#a4cedc"/><stop offset=".9" stop-color="#40494c"/></linearGradient>
          <clipPath id="${id}c"><rect x="362" y="174" width="139" height="120" rx="13"/></clipPath></defs>
        <g class="lens"><path d="M206 180L99 151H8V306H99L206 276Z" fill="url(#${id}g)" stroke="${c}" stroke-width="16"/></g>
        <path class="ln handle" pathLength="1" d="M261 107C249 82 246 60 254 42C261 25 275 18 291 18H443" stroke="${c}" stroke-width="36" fill="none"/>
        <rect x="206" y="122" width="346" height="253" rx="38" fill="url(#${id}g)" stroke="${c}" stroke-width="16"/>
        <circle class="rec" cx="288" cy="202" r="19.500" fill="#ff0a0a"/>
        <rect x="362" y="174" width="139" height="120" rx="13" fill="url(#${id}s)"/>
        <g clip-path="url(#${id}c)"><path class="track" d="M362 234${Array.from({ length: 28 }, (_, i) => `l5 ${[-14, 30, -46, 58, -36, 16, -8][i % 7]}l5 ${[14, -30, 46, -58, 36, -16, 8][i % 7]}`).join('')}" stroke="#1d1c1a" stroke-width="6" fill="none"/></g>`;
      },
    },
  },
  iconSvg(name, { cls = '', color = 'currentColor' } = {}) {
    const i = this.icons[name], id = 'i' + (++this._id);
    return `<svg xmlns="http://www.w3.org/2000/svg" class="icon ${name} ${cls}" viewBox="0 0 ${i.w} ${i.h}" width="${i.w}" height="${i.h}" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${i.body(id, color)}</svg>`;
  },

  // Sample an SVG path into evenly spaced points with normals.
  sample(d, n) {
    const p = document.createElementNS('http://www.w3.org/2000/svg', 'path');
    p.setAttribute('d', d);
    const L = p.getTotalLength(), out = [];
    for (let i = 0; i < n; i++) {
      const s = L * i / (n - 1), a = p.getPointAtLength(Math.max(0, s - 1)), b = p.getPointAtLength(Math.min(L, s + 1)), c = p.getPointAtLength(s);
      const l = Math.hypot(b.x - a.x, b.y - a.y) || 1;
      out.push({ x: c.x, y: c.y, nx: -(b.y - a.y) / l, ny: (b.x - a.x) / l, u: i / (n - 1) });
    }
    return out;
  },
  still: matchMedia('(prefers-reduced-motion: reduce)').matches,
};

// Study switcher
addEventListener('DOMContentLoaded', () => {
  const pages = [['kabel', 'Kabel'], ['zvukovka', 'Zvukovka'], ['svetla', 'Světla'], ['pisek', 'Písek'], ['znacky', 'Loga']];
  const here = location.pathname.split('/').pop().replace('.html', '');
  const n = document.createElement('nav');
  n.className = 'prepinac';
  n.setAttribute('aria-label', 'Přepínač návrhů');
  n.innerHTML = pages.map(([f, t]) => `<a href="${f}.html"${f === here ? ' aria-current="page"' : ''}>${t}</a>`).join('');
  document.body.append(n);
});
