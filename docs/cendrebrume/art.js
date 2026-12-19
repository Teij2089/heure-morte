// Cendrebrume — direction artistique « Enluminure de cendre ».
// Toutes les illustrations sont dessinées en SVG, sans image externe : lieux, personnages, ennemis, carte, dé, objets.
import { HEROS, LIEUX, ROUTES, OBJETS } from './story.js';

// ---------------------------------------------------------------- Outils
let uidc = 0;
const U = p => `${p}${++uidc}`;
function rng(seed) { let a = 0; for (const c of String(seed)) a = (a * 31 + c.charCodeAt(0)) | 0; return () => { a = (a + 0x6D2B79F5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }
const f1 = n => Math.round(n * 10) / 10;

// Crête de montagnes : somme de sinus + pics, fermée vers le bas.
function crete(seed, y, amp, w = 1000, h = 625, pics = 0.6, step = 10) {
  const R = rng(seed); const ph = [R() * 6, R() * 6, R() * 6]; const fr = [0.004 + R() * 0.003, 0.011 + R() * 0.006, 0.03 + R() * 0.02];
  let d = `M0 ${h} L0 ${y}`;
  for (let x = 0; x <= w; x += step) {
    const v = Math.sin(x * fr[0] + ph[0]) * 0.55 + Math.sin(x * fr[1] + ph[1]) * 0.3 * pics + Math.abs(Math.sin(x * fr[2] + ph[2])) * 0.25 * pics;
    d += ` L${x} ${f1(y - v * amp)}`;
  }
  return d + ` L${w} ${h} Z`;
}
function sky(id, stops) { return `<linearGradient id="${id}" x1="0" y1="0" x2="0" y2="1">${stops.map(([o, c]) => `<stop offset="${o}" stop-color="${c}"/>`).join('')}</linearGradient>`; }
function glow(id, c, o = 1) { return `<radialGradient id="${id}"><stop offset="0" stop-color="${c}" stop-opacity="${o}"/><stop offset="1" stop-color="${c}" stop-opacity="0"/></radialGradient>`; }
function etoiles(seed, n, hMax = 300) { const R = rng(seed); let s = ''; for (let i = 0; i < n; i++) { const r = R() < 0.1 ? 1.6 : 0.8; s += `<circle cx="${f1(R() * 1000)}" cy="${f1(R() * hMax)}" r="${r}" fill="#fff" opacity="${f1(0.25 + R() * 0.6)}" class="${R() < 0.3 ? 'twinkle' : ''}" style="animation-delay:${f1(R() * 4)}s"/>`; } return s; }
function brume(y, op, color = '#b9c0cf', cls = 'drift', h = 70) { return `<g class="${cls}" opacity="${op}"><ellipse cx="200" cy="${y}" rx="380" ry="${h * 0.6}" fill="${color}"/><ellipse cx="700" cy="${y + 12}" rx="420" ry="${h * 0.55}" fill="${color}"/><ellipse cx="1150" cy="${y - 6}" rx="380" ry="${h * 0.6}" fill="${color}"/><ellipse cx="-250" cy="${y + 8}" rx="380" ry="${h * 0.6}" fill="${color}"/></g>`; }
function pins(seed, y, n, c, hMin = 40, hMax = 90, x0 = 0, x1 = 1000) { const R = rng(seed); let s = ''; for (let i = 0; i < n; i++) { const x = x0 + R() * (x1 - x0); const h = hMin + R() * (hMax - hMin); const w = h * 0.32; s += `<path d="M${f1(x)} ${f1(y - h)} L${f1(x + w)} ${f1(y)} L${f1(x - w)} ${f1(y)} Z M${f1(x)} ${f1(y - h * 0.7)} L${f1(x + w * 1.2)} ${f1(y - h * 0.15)} L${f1(x - w * 1.2)} ${f1(y - h * 0.15)} Z" fill="${c}"/>`; } return s; }
function arbresMorts(seed, y, n, c, x0 = 0, x1 = 1000, hMin = 80, hMax = 200) {
  const R = rng(seed); let s = '';
  for (let i = 0; i < n; i++) {
    const x = x0 + R() * (x1 - x0); const h = hMin + R() * (hMax - hMin); const w = 5 + h * 0.04;
    let d = `M${f1(x - w)} ${y} L${f1(x - w * 0.4)} ${f1(y - h)} L${f1(x + w * 0.4)} ${f1(y - h)} L${f1(x + w)} ${y} Z`;
    for (let b = 0; b < 5; b++) { const by = y - h * (0.35 + R() * 0.6); const dir = R() < 0.5 ? -1 : 1; const bl = h * (0.15 + R() * 0.25); d += ` M${f1(x)} ${f1(by)} L${f1(x + dir * bl)} ${f1(by - bl * 0.6)} L${f1(x + dir * bl * 0.9)} ${f1(by - bl * 0.5)} L${f1(x)} ${f1(by + 6)} Z`; }
    s += `<path d="${d}" fill="${c}"/>`;
  }
  return s;
}
function vagues(seed, y0, y1, c, n = 40) { const R = rng(seed); let s = ''; for (let i = 0; i < n; i++) { const y = y0 + R() * (y1 - y0); const x = R() * 1000; const w = 20 + R() * 60 * ((y - y0) / (y1 - y0) + 0.3); s += `<path d="M${f1(x)} ${f1(y)} q${f1(w / 2)} -3 ${f1(w)} 0" stroke="${c}" stroke-width="${f1(1 + (y - y0) / (y1 - y0) * 1.5)}" fill="none" opacity="${f1(0.25 + R() * 0.4)}" stroke-linecap="round"/>`; } return s; }
function fenetre(x, y, w = 8, h = 11) { return `<rect x="${x}" y="${y}" width="${w}" height="${h}" fill="#ffc46b" class="flicker"/><rect x="${x - 6}" y="${y - 6}" width="${w + 12}" height="${h + 12}" fill="url(#gWin)" opacity=".7"/>`; }
function maison(x, y, w, h, toit, c, fen = true) { return `<path d="M${x} ${y} v${-h} l${w / 2} ${-toit} l${w / 2} ${toit} v${h} Z" fill="${c}"/>${fen ? fenetre(x + w * 0.35, y - h * 0.65) : ''}`; }
function braises(seed, n, x0, x1, y0, y1, c = '#ffb04a') { const R = rng(seed); let s = ''; for (let i = 0; i < n; i++) { s += `<circle class="ember" cx="${f1(x0 + R() * (x1 - x0))}" cy="${f1(y0 + R() * (y1 - y0))}" r="${f1(1 + R() * 2)}" fill="${c}" style="animation-delay:${f1(R() * 6)}s;animation-duration:${f1(4 + R() * 5)}s"/>`; } return s; }
function vignette(id) { return `<radialGradient id="${id}" cx=".5" cy=".45" r=".75"><stop offset=".55" stop-color="#000" stop-opacity="0"/><stop offset="1" stop-color="#05060a" stop-opacity=".85"/></radialGradient>`; }
function cadre(inner, defs = '', label = '') {
  const v = U('v');
  return `<svg viewBox="0 0 1000 625" preserveAspectRatio="xMidYMid slice" class="scene-art" role="img" aria-label="${label}"><defs>${defs}${vignette(v)}<radialGradient id="gWin"><stop offset="0" stop-color="#ffb347" stop-opacity=".8"/><stop offset="1" stop-color="#ffb347" stop-opacity="0"/></radialGradient></defs>${inner}<rect width="1000" height="625" fill="url(#${v})"/></svg>`;
}


function reineSilhouette(x, y, s, c = '#ff7a2f') {
  const R = rng('reine');
  const fissures = Array.from({ length: 14 }, () => { const x0 = -40 + R() * 80, y0 = 60 + R() * 200; return `<path d="M${f1(x0)} ${f1(y0)} l${f1(-8 + R() * 16)} ${f1(10 + R() * 20)} l${f1(-6 + R() * 12)} ${f1(8 + R() * 16)}" stroke="${c}" stroke-width="2" fill="none" class="flicker" opacity=".85"/>`; }).join('');
  return `<g transform="translate(${x} ${y}) scale(${s})"><g class="breathe">
    <path d="M-150 330 Q-120 220 -70 160 Q-60 120 -40 100 L40 100 Q60 120 70 160 Q120 220 150 330 Z" fill="#1a0a08"/>
    <path d="M-150 330 Q-110 250 -60 200 Q-30 250 -40 330 Z M150 330 Q110 250 60 200 Q30 250 40 330 Z" fill="#2a1210"/>
    <path d="M-40 100 Q-90 120 -150 190 Q-175 220 -190 214 Q-160 160 -110 118 Q-70 92 -40 92 Z" fill="#241010"/>
    <path d="M40 100 Q90 120 150 190 Q175 220 190 214 Q160 160 110 118 Q70 92 40 92 Z" fill="#241010"/>
    <circle cx="-192" cy="212" r="10" fill="${c}" class="flicker" opacity=".9"/><circle cx="192" cy="212" r="10" fill="${c}" class="flicker" opacity=".9"/>
    <path d="M-34 104 Q0 70 34 104 L28 190 Q0 210 -28 190 Z" fill="#2e1410"/>
    ${fissures}
    <path d="M-22 40 Q-26 0 0 -8 Q26 0 22 40 Q18 72 0 78 Q-18 72 -22 40 Z" fill="#2a1210"/>
    <path d="M-22 40 Q-20 70 0 78 Q4 50 0 -8 Q-26 0 -22 40" fill="#3a1a14" opacity=".7"/>
    <path d="M-16 34 q7 -4 12 0 M4 34 q7 -4 12 0" stroke="#ffd27a" stroke-width="3.2" stroke-linecap="round" class="eyeglow"/>
    <path d="M-30 6 L-34 -40 L-18 -14 L-10 -58 L0 -20 L10 -58 L18 -14 L34 -40 L30 6 Q0 -6 -30 6 Z" fill="#ffb347" class="flicker"/>
    <path d="M-30 6 L-34 -40 L-18 -14 L-10 -58 L0 -20 L10 -58 L18 -14 L34 -40 L30 6" fill="none" stroke="#fff1c2" stroke-width="1.5" opacity=".7"/>
    <circle cx="-10" cy="-58" r="4" fill="#fff3c0"/><circle cx="10" cy="-58" r="4" fill="#fff3c0"/><circle cx="-34" cy="-40" r="3" fill="#fff3c0"/><circle cx="34" cy="-40" r="3" fill="#fff3c0"/>
    <path d="M-24 20 Q-60 60 -70 140 Q-50 90 -30 70 Z M24 20 Q60 60 70 140 Q50 90 30 70 Z" fill="#1a0806" opacity=".9"/>
  </g></g>`;
}

// ---------------------------------------------------------------- Lieux
const SCENES_ART = {
  port() {
    const s = U('s'), g = U('g'), m = U('m');
    return cadre(`
      <rect width="1000" height="625" fill="url(#${s})"/>${etoiles('port', 70, 260)}
      <circle cx="770" cy="120" r="120" fill="url(#${g})"/><circle cx="770" cy="120" r="38" fill="#f3e6c8"/><circle cx="782" cy="112" r="34" fill="#d8cdb4" opacity=".35"/>
      <path d="${crete('pm1', 300, 70)}" fill="#2a3042"/><path d="${crete('pm2', 350, 40, 1000, 625, .3)}" fill="#20253a"/>
      ${brume(340, .35)}
      <g fill="#141826">${maison(40, 420, 70, 70, 40, '#141826')}${maison(105, 420, 60, 95, 34, '#171b2b')}${maison(160, 420, 80, 60, 46, '#121624')}${maison(235, 420, 55, 110, 30, '#161a29')}${maison(285, 420, 70, 75, 38, '#141826')}
      <rect x="0" y="418" width="420" height="14" fill="#0f121d"/></g>
      <rect x="0" y="430" width="1000" height="195" fill="url(#${m})"/>
      <path d="M770 430 L740 625 L800 625 Z" fill="#f3e6c8" opacity=".12"/>${vagues('pv', 440, 620, '#9fb3d1', 70)}
      <g class="bob"><path d="M520 470 q60 18 130 0 l-12 22 h-106 Z" fill="#0d101a"/><path d="M585 470 V360 M585 372 l45 70 h-45 Z" stroke="#0d101a" stroke-width="4" fill="#1a2030"/><circle cx="640" cy="460" r="3" fill="#ffc46b" class="flicker"/></g>
      <g class="bob" style="animation-delay:-2s"><path d="M800 500 q40 12 90 0 l-8 16 h-74 Z" fill="#0b0e17"/><path d="M845 500 V430" stroke="#0b0e17" stroke-width="3"/></g>
      <path d="M380 432 h160 v8 h-160 Z M395 440 v40 M440 440 v40 M485 440 v40 M530 440 v40" stroke="#0e111b" stroke-width="5" fill="#0e111b"/>
      <g class="drift-slow" opacity=".45">${brume(470, .5, '#8e99b3', '', 40)}</g>
      ${brume(560, .25, '#c8cfdc', 'drift', 60)}`,
      sky(s, [[0, '#0b1020'], [.55, '#26304a'], [1, '#55607a']]) + glow(g, '#f3e6c8', .45) + sky(m, [[0, '#2a3550'], [1, '#090c15']]), 'Port-Salant de nuit');
  },
  taverne() {
    const w = U('w'), f = U('f'), l = U('l');
    return cadre(`
      <rect width="1000" height="625" fill="url(#${w})"/>
      <g fill="#2a1a10"><rect x="0" y="60" width="1000" height="26"/><rect x="0" y="0" width="1000" height="18"/><rect x="120" y="0" width="22" height="625"/><rect x="860" y="0" width="22" height="625"/></g>
      <path d="M0 86 L1000 86" stroke="#3a2416" stroke-width="3"/>
      <rect x="380" y="250" width="240" height="230" rx="10" fill="#1c120b"/><path d="M360 250 h280 l-20 -40 h-240 Z" fill="#2c1c12"/>
      <rect x="410" y="300" width="180" height="180" fill="#0e0805"/><circle cx="500" cy="420" r="160" fill="url(#${f})" class="flicker"/>
      <g class="flame"><path d="M470 470 q-10 -50 25 -95 q-5 40 20 55 q10 -30 0 -55 q40 45 20 95 Z" fill="#ff8a2a"/><path d="M485 470 q-5 -30 15 -55 q0 25 15 35 q5 -15 0 -30 q20 30 10 50 Z" fill="#ffd27a"/></g>
      ${braises('tav', 18, 440, 560, 260, 460)}
      <g fill="#3b2617"><ellipse cx="190" cy="560" rx="70" ry="16"/><rect x="175" y="560" width="30" height="65"/><ellipse cx="810" cy="560" rx="70" ry="16"/><rect x="795" y="560" width="30" height="65"/></g>
      <g transform="translate(150 380)"><path d="M10 180 q0 -70 45 -90 q-25 -30 0 -60 q30 -20 50 10 q15 30 -10 50 q50 15 50 90 Z" fill="#1b2230"/><circle cx="62" cy="46" r="3" fill="#ffd27a" opacity=".8"/><path d="M50 95 l20 0 l-4 24 h-12 Z" fill="#e0b84a" class="flicker"/></g>
      <g transform="translate(730 370)"><path d="M0 190 q-5 -80 55 -100 q-30 -30 -5 -62 q35 -18 55 12 q12 30 -12 50 q60 20 55 100 Z" fill="#251a22"/><circle cx="25" cy="160" r="4" fill="#ffd27a"/><circle cx="95" cy="160" r="4" fill="#ffd27a"/><circle cx="60" cy="155" r="3" fill="#ffd27a"/></g>
      <g class="sway" style="transform-origin:300px 86px"><path d="M300 86 v60" stroke="#1a0f08" stroke-width="2"/><rect x="288" y="146" width="24" height="30" rx="4" fill="#ffcf73" class="flicker"/><circle cx="300" cy="160" r="70" fill="url(#${l})"/></g>
      <g class="sway" style="transform-origin:700px 86px;animation-delay:-1.5s"><path d="M700 86 v50" stroke="#1a0f08" stroke-width="2"/><rect x="688" y="136" width="24" height="30" rx="4" fill="#ffcf73" class="flicker"/><circle cx="700" cy="150" r="70" fill="url(#${l})"/></g>
      <g transform="translate(470 120)"><path d="M0 40 q30 -40 60 0 q-30 25 -60 0 Z" fill="#9aa3ad"/><path d="M60 40 l18 -12 v24 Z" fill="#9aa3ad"/><path d="M30 0 v20" stroke="#1a0f08" stroke-width="2"/></g>`,
      sky(w, [[0, '#2b1a10'], [.6, '#4a2c18'], [1, '#1d120a']]) + glow(f, '#ff9a3c', .7) + glow(l, '#ffcf73', .35), 'Taverne du Hareng pendu');
  },
  moulin(feu = false) {
    const s = U('s'), r = U('r'), fg = U('fg');
    const ciel = feu ? [[0, '#1a0b08'], [.5, '#5a1e0e'], [1, '#c2551c']] : [[0, '#121726'], [.6, '#3b4560'], [1, '#79839a']];
    return cadre(`
      <rect width="1000" height="625" fill="url(#${s})"/>${feu ? '' : etoiles('moul', 40, 200)}
      <path d="${crete('mo1', 330, 60)}" fill="${feu ? '#2a120c' : '#2c3347'}"/>${pins('mop', 400, 26, feu ? '#1a0b07' : '#1b2131', 40, 90)}
      ${brume(380, feu ? .15 : .3, feu ? '#ff9050' : '#b9c0cf')}
      <path d="M0 470 Q300 430 520 470 T1000 450 V625 H0 Z" fill="url(#${r})"/>${vagues('mv', 470, 600, feu ? '#ffb070' : '#a9bad6', 40)}
      <g transform="translate(420 180)">
        <path d="M0 290 V90 L120 20 L240 90 V290 Z" fill="${feu ? '#140806' : '#151a27'}"/><path d="M-15 95 L120 10 L255 95" stroke="${feu ? '#2a0f08' : '#232a3d'}" stroke-width="16" fill="none"/>
        ${feu ? '' : fenetre(100, 120, 14, 20)}<rect x="40" y="200" width="40" height="90" fill="#0a0d14"/>
        <g class="spin" style="transform-origin:260px 230px"><circle cx="260" cy="230" r="95" fill="none" stroke="${feu ? '#1a0a06' : '#10141f'}" stroke-width="12"/>${Array.from({ length: 12 }, (_, i) => `<rect x="255" y="135" width="10" height="190" fill="${feu ? '#1a0a06' : '#10141f'}" transform="rotate(${i * 15} 260 230)"/>`).join('')}<circle cx="260" cy="230" r="18" fill="${feu ? '#1a0a06' : '#10141f'}"/></g>
      </g>
      ${feu ? `<g class="flame"><path d="M430 470 q-40 -160 60 -280 q0 120 60 150 q40 -90 10 -160 q120 120 70 290 Z" fill="#ff6a1a" opacity=".9"/><path d="M470 470 q-20 -100 40 -180 q0 80 40 100 q20 -60 0 -110 q70 80 40 190 Z" fill="#ffc35a"/></g><circle cx="540" cy="330" r="260" fill="url(#${fg})"/>${braises('mf', 50, 380, 720, 80, 450)}` : ''}
      ${feu ? '' : `<g class="lurk">${[150, 230, 760, 860].map((x, i) => `<g transform="translate(${x} ${430 + (i % 2) * 14})"><path d="M0 40 q2 -26 12 -30 q-6 -10 2 -16 q10 -4 12 8 q2 8 -6 10 q14 6 12 28 Z" fill="#0c0f17"/><circle cx="10" cy="-12" r="1.6" fill="#ff8a3a"/><circle cx="16" cy="-12" r="1.6" fill="#ff8a3a"/></g>`).join('')}</g>`}
      ${brume(560, .3, feu ? '#c86030' : '#c8cfdc')}`,
      sky(s, ciel) + sky(r, feu ? [[0, '#5a1e0e'], [1, '#120605']] : [[0, '#3a4660'], [1, '#0b0e16']]) + glow(fg, '#ff7a2a', .5), feu ? 'Le Moulin noir en flammes' : 'Le Moulin noir');
  },
  moulin_feu() { return SCENES_ART.moulin(true); },
  phare(allume = false) {
    const s = U('s'), b = U('b'), g = U('g'), m = U('m');
    return cadre(`
      <rect width="1000" height="625" fill="url(#${s})"/>${etoiles('phare', 60, 280)}
      ${allume ? `<g class="beam" style="transform-origin:640px 175px"><path d="M640 175 L1300 60 L1300 300 Z" fill="url(#${b})"/><path d="M640 175 L-300 40 L-300 280 Z" fill="url(#${b})" opacity=".6"/></g><circle cx="640" cy="175" r="160" fill="url(#${g})"/>` : ''}
      <rect x="0" y="390" width="1000" height="235" fill="url(#${m})"/>${vagues('phv', 400, 620, allume ? '#e8d6a0' : '#8aa0c0', 70)}
      <path d="M520 625 L560 330 Q640 300 760 320 L1000 380 V625 Z" fill="#141a24"/><path d="M560 330 Q600 360 580 420 L620 625 H520 Z" fill="#0d1118"/>
      <g transform="translate(600 140)"><path d="M10 200 L22 50 H58 L70 200 Z" fill="#1d2433"/><path d="M22 90 H58 M18 130 H62 M14 170 H66" stroke="#9e2b25" stroke-width="10" opacity=".8"/><rect x="16" y="20" width="48" height="32" fill="${allume ? '#fff1c2' : '#232a38'}" ${allume ? 'class="flicker"' : ''}/><path d="M12 20 L40 -4 L68 20 Z" fill="#0f131c"/><rect x="8" y="50" width="64" height="6" fill="#0f131c"/></g>
      ${brume(420, .35)}${brume(520, .2, '#c8cfdc', 'drift-slow')}
      ${allume ? '' : `<g opacity=".55">${brume(330, .4, '#9aa3b8', 'drift', 90)}</g>`}`,
      sky(s, allume ? [[0, '#0c1222'], [.6, '#2c3a5c'], [1, '#6b7898']] : [[0, '#080b14'], [.6, '#1d2538'], [1, '#3c465e']]) + `<linearGradient id="${b}" x1="0" x2="1"><stop offset="0" stop-color="#fff1c2" stop-opacity=".55"/><stop offset="1" stop-color="#fff1c2" stop-opacity="0"/></linearGradient>` + glow(g, '#ffe9a8', .55) + sky(m, [[0, '#24304a'], [1, '#070a12']]), allume ? 'Le phare rallumé' : 'Le phare éteint');
  },
  phare_allume() { return SCENES_ART.phare(true); },
  pont() {
    const s = U('s'), a = U('a');
    return cadre(`
      <rect width="1000" height="625" fill="url(#${s})"/>
      <path d="${crete('po1', 220, 90)}" fill="#3a4258"/><path d="${crete('po2', 290, 60)}" fill="#2a3044"/>${brume(300, .35)}
      <path d="M0 330 L260 330 L300 625 H0 Z" fill="#161b28"/><path d="M1000 330 L740 330 L700 625 H1000 Z" fill="#161b28"/>
      <rect x="250" y="325" width="500" height="22" fill="#1d2333"/><path d="M270 347 Q500 560 730 347" fill="none" stroke="#1d2333" stroke-width="40"/><path d="M270 347 Q500 520 730 347 V360 Q500 540 270 360 Z" fill="#141925"/>
      ${[330, 410, 500, 590, 670].map((x, i) => `<g class="sway" style="transform-origin:${x}px 360px;animation-delay:${-i * .7}s"><path d="M${x} 360 V${430 + (i % 3) * 30}" stroke="#2a2a2a" stroke-width="2"/>${i % 2 === 0 ? `<path d="M${x - 8} ${430 + (i % 3) * 30} q8 -6 16 0 v34 q-8 6 -16 0 Z" fill="#0b0d14"/>` : ''}</g>`).join('')}
      <g transform="translate(700 270)"><rect width="50" height="55" fill="#121620"/><path d="M-6 0 L25 -22 L56 0 Z" fill="#0c0f17"/>${fenetre(18, 18)}</g>
      <path d="M260 312 h80" stroke="#7a2a20" stroke-width="7"/><path d="M260 312 h80" stroke="#e8d6a0" stroke-width="7" stroke-dasharray="10 10"/>
      <rect x="0" y="560" width="1000" height="65" fill="url(#${a})"/>${brume(590, .45, '#8e99b3', 'drift-slow')}`,
      sky(s, [[0, '#1a1f30'], [.5, '#4b5470'], [1, '#8c93a6']]) + sky(a, [[0, '#000', 0], [1, '#05060a']]), 'Le Pont des Pendus');
  },
  tourbieres() {
    const s = U('s'), e = U('e'), g = U('g');
    return cadre(`
      <rect width="1000" height="625" fill="url(#${s})"/><circle cx="260" cy="210" r="90" fill="url(#${g})"/><circle cx="260" cy="210" r="30" fill="#e2e8c8" opacity=".85"/>
      ${arbresMorts('tb', 380, 9, '#1e2a20', 0, 1000, 60, 150)}${brume(360, .4, '#a8b8a0')}
      <rect x="0" y="380" width="1000" height="245" fill="url(#${e})"/>${vagues('te', 390, 600, '#6f8a70', 30)}
      ${[[120, 410], [360, 430], [640, 400], [850, 440]].map(([x, y], i) => `<g transform="translate(${x} ${y})"><path d="M-10 0 V60 M60 0 V60 M25 0 V70" stroke="#121a14" stroke-width="5"/><path d="M-16 0 V-45 L25 -80 L66 -45 V0 Z" fill="#162019"/><path d="M-26 -40 L25 -88 L76 -40" stroke="#2a3a26" stroke-width="10" fill="none"/>${i % 2 ? fenetre(15, -40, 10, 14) : ''}</g>`).join('')}
      <path d="M180 470 L330 470 M420 490 L600 470 M710 470 L830 490" stroke="#2a2016" stroke-width="6" stroke-dasharray="14 4"/>
      ${Array.from({ length: 30 }, (_, i) => { const R = rng('jonc' + i); const x = R() * 1000, y = 470 + R() * 150; return `<path d="M${f1(x)} ${f1(y)} q-4 -24 -2 -40 M${f1(x + 4)} ${f1(y)} q4 -20 8 -32 M${f1(x + 2)} ${f1(y)} v-44" stroke="#2c3a26" stroke-width="2" fill="none"/>`; }).join('')}
      ${Array.from({ length: 10 }, (_, i) => { const R = rng('feu' + i); return `<circle class="wisp" cx="${f1(R() * 1000)}" cy="${f1(420 + R() * 160)}" r="3" fill="#c9f07a" style="animation-delay:${f1(R() * 5)}s"/>`; }).join('')}
      ${brume(520, .35, '#a8b8a0', 'drift-slow')}`,
      sky(s, [[0, '#121a18'], [.6, '#36483e'], [1, '#6c7d6c']]) + sky(e, [[0, '#2a3a30'], [1, '#070b08']]) + glow(g, '#dfe8c0', .35), 'Les Tourbières de Vey');
  },
  abbaye() {
    const s = U('s'), l = U('l'), g = U('g');
    return cadre(`
      <rect width="1000" height="625" fill="url(#${s})"/>${etoiles('abb', 50, 250)}<circle cx="500" cy="150" r="140" fill="url(#${g})"/>
      <path d="${crete('ab1', 330, 80)}" fill="#22283a"/>${pins('abp', 360, 30, '#161b29', 30, 70)}
      <rect x="0" y="360" width="1000" height="265" fill="url(#${l})"/>
      <g transform="translate(450 150)"><path d="M10 220 V60 L50 0 L90 60 V220 Z" fill="#141925"/><path d="M38 70 h24 v40 h-24 Z" fill="#0a0d14"/><path d="M50 82 v18" stroke="#c9a24a" stroke-width="5"/><path d="M50 0 V-26 M40 -16 H60" stroke="#141925" stroke-width="5"/></g>
      <g transform="translate(450 370) scale(1 -1)" opacity=".3"><path d="M10 0 V-160 L50 -220 L90 -160 V0 Z" fill="#141925"/></g>
      ${vagues('abv', 370, 610, '#8b98b8', 40)}<ellipse cx="500" cy="372" rx="90" ry="6" fill="#c9d2e8" opacity=".2" class="ripple"/>
      ${brume(380, .4)}${brume(520, .25, '#c8cfdc', 'drift-slow')}`,
      sky(s, [[0, '#0c1020'], [.6, '#2a3048'], [1, '#596480']]) + sky(l, [[0, '#1b2236'], [1, '#04060c']]) + glow(g, '#c9d2e8', .3), "L'Abbaye engloutie");
  },
  archive() {
    const w = U('w'), g = U('g');
    return cadre(`
      <rect width="1000" height="625" fill="url(#${w})"/>
      ${[0, 1, 2, 3, 4].map(i => `<g transform="translate(${40 + i * 200} 60)"><rect width="160" height="420" fill="#1a1410"/>${Array.from({ length: 6 }, (_, r) => Array.from({ length: 9 }, (_, b) => { const R = rng(`b${i}${r}${b}`); return `<rect x="${8 + b * 16}" y="${20 + r * 66 + R() * 10}" width="${12 + R() * 3}" height="${50 - R() * 10}" fill="${['#5a2a20', '#2a3a4a', '#4a3a20', '#2a4030', '#3a2a40'][Math.floor(R() * 5)]}"/>`; }).join('')).join('')}</g>`).join('')}
      <circle cx="500" cy="380" r="260" fill="url(#${g})"/>
      <path d="M440 625 L470 430 H530 L560 625 Z" fill="#20160f"/><path d="M400 440 L500 400 L600 440 L580 455 L500 425 L420 455 Z" fill="#3a2a18"/>
      <path d="M430 432 Q500 408 570 432 L560 444 Q500 424 440 444 Z" fill="#e9dcc0"/><circle cx="500" cy="420" r="10" fill="#ff7a2f" class="flicker"/>
      <g transform="translate(700 470)"><ellipse rx="28" ry="10" fill="#3a1a28"/><circle cy="-14" r="14" fill="#dfe8f0"/><circle cy="-14" r="7" fill="#5aa0d0" class="look"/><circle cy="-14" r="3" fill="#000" class="look"/></g>
      ${braises('arc', 14, 300, 700, 150, 450, '#ffe2a0')}`,
      sky(w, [[0, '#120d0a'], [1, '#2b1f16']]) + glow(g, '#ffcf8a', .4), "L'archive sous le lac");
  },
  mines() {
    const s = U('s'), m = U('m');
    return cadre(`
      <rect width="1000" height="625" fill="url(#${s})"/>
      <path d="${crete('mi1', 200, 120, 1000, 625, 1)}" fill="url(#${m})"/><path d="${crete('mi2', 300, 70)}" fill="#a8adb5" opacity=".7"/>
      ${[[200, 330], [420, 300], [640, 340], [820, 290], [330, 420], [560, 430]].map(([x, y]) => `<path d="M${x - 22} ${y + 30} V${y} Q${x} ${y - 26} ${x + 22} ${y} V${y + 30} Z" fill="#14161c"/><path d="M${x - 26} ${y + 30} V${y - 4} M${x + 26} ${y + 30} V${y - 4} M${x - 28} ${y - 6} H${x + 28}" stroke="#4a3420" stroke-width="5"/>${fenetre(x - 4, y + 8, 8, 8)}`).join('')}
      <path d="M0 520 L1000 500 V625 H0 Z" fill="#2a2d35"/><path d="M0 535 L1000 515" stroke="#5a4a3a" stroke-width="4"/>
      <g class="march">${Array.from({ length: 8 }, (_, i) => `<g transform="translate(${80 + i * 110} ${520 - i * 2})"><path d="M0 0 q0 -30 10 -34 q-6 -8 0 -14 q10 -4 12 6 q2 8 -4 10 q10 6 10 32 Z" fill="#101218"/><rect x="-4" y="-30" width="16" height="12" rx="3" fill="#d8dde4"/></g>`).join('')}</g>
      <path d="M80 512 L960 495" stroke="#6a6a6a" stroke-width="1.5" stroke-dasharray="3 5"/>
      ${brume(470, .25, '#e8ecf0')}`,
      sky(s, [[0, '#1c2030'], [.6, '#5a6278'], [1, '#a0a6b4']]) + sky(m, [[0, '#f2f4f6'], [1, '#9aa0aa']]), 'Les Mines de sel');
  },
  foret() {
    const s = U('s'), g = U('g'), e = U('e');
    return cadre(`
      <rect width="1000" height="625" fill="url(#${s})"/>
      ${arbresMorts('fo1', 470, 22, '#4c4d52', 0, 1000, 220, 420)}${brume(380, .35, '#9a9ca2')}
      ${arbresMorts('fo2', 520, 14, '#2e2f34', 0, 1000, 260, 480)}
      <rect x="0" y="500" width="1000" height="125" fill="#26272c"/>
      <circle cx="520" cy="400" r="200" fill="url(#${g})"/>
      <g transform="translate(400 240)"><g class="breathe">
        <path d="M30 220 L40 140 Q20 110 30 80 Q60 60 120 70 Q150 50 160 80 L170 140 L180 220 M60 140 L55 220 M150 140 L150 220" stroke="#1c1c20" stroke-width="12" fill="#1c1c20" stroke-linecap="round"/>
        <path d="M120 70 Q130 30 150 20 Q170 18 175 40 L168 70 Z" fill="#1c1c20"/>
        <path d="M150 22 Q120 -40 90 -70 M140 0 Q110 -10 95 -40 M160 20 Q190 -40 230 -70 M170 0 Q205 -10 215 -40 M120 -30 l-25 -10 M200 -30 l20 -16" stroke="#3a3a40" stroke-width="5" fill="none" stroke-linecap="round"/>
        <circle cx="158" cy="38" r="4" fill="#ff7a2f" class="flicker"/><circle cx="170" cy="40" r="3" fill="#ff7a2f" class="flicker"/>
      </g></g>
      ${Array.from({ length: 40 }, (_, i) => { const R = rng('ash' + i); return `<circle class="ash" cx="${f1(R() * 1000)}" cy="${f1(R() * 600)}" r="${f1(1 + R() * 2)}" fill="#cfd0d4" style="animation-delay:${f1(R() * 8)}s;animation-duration:${f1(6 + R() * 6)}s"/>`; }).join('')}
      ${brume(560, .3, '#9a9ca2', 'drift-slow')}`,
      sky(s, [[0, '#4a4b50'], [.6, '#6a6b70'], [1, '#3a3b40']]) + glow(g, '#ff8a3a', .25) + glow(e, '#fff', .2), 'La Forêt de cendre');
  },
  col() {
    const s = U('s');
    return cadre(`
      <rect width="1000" height="625" fill="url(#${s})"/>${etoiles('col', 50, 200)}
      <path d="M0 625 L0 260 L180 120 L300 260 L420 380 L500 330 L580 380 L700 230 L820 90 L1000 240 V625 Z" fill="#2a3146"/>
      <path d="M180 120 L220 170 L190 165 L160 190 L130 160 Z M820 90 L860 150 L830 140 L800 170 L780 130 Z" fill="#e8ecf4" opacity=".85"/>
      <path d="M0 625 L0 380 L200 300 L380 440 L500 400 L620 440 L800 300 L1000 380 V625 Z" fill="#1b2031"/>
      <path d="M440 625 L490 420 L510 420 L560 625 Z" fill="#2c3448"/>
      ${Array.from({ length: 6 }, (_, i) => { const R = rng('ech' + i); const x = 200 + R() * 600, y = 220 + R() * 160; return `<g class="echo" style="animation-delay:${f1(i * 1.1)}s"><path d="M${f1(x)} ${f1(y + 60)} q-4 -40 4 -50 q-8 -10 0 -18 q10 -4 12 8 q2 8 -4 10 q12 8 8 50 Z" fill="#c8d4ff" opacity=".35"/></g>`; }).join('')}
      ${brume(330, .3, '#c8d0e8', 'drift')}${Array.from({ length: 50 }, (_, i) => { const R = rng('sn' + i); return `<circle class="snow" cx="${f1(R() * 1000)}" cy="${f1(R() * 600)}" r="${f1(1 + R() * 1.5)}" fill="#fff" style="animation-delay:${f1(R() * 6)}s;animation-duration:${f1(5 + R() * 5)}s"/>`; }).join('')}`,
      sky(s, [[0, '#0d1222'], [.6, '#3a4670'], [1, '#8a96b8']]), 'Le Col des Échos');
  },
  cratere(aube = false) {
    const s = U('s'), g = U('g'), c = U('c');
    return cadre(`
      <rect width="1000" height="625" fill="url(#${s})"/>${aube ? '' : etoiles('cr', 40, 200)}
      ${aube ? `<circle cx="500" cy="300" r="300" fill="url(#${g})"/>` : ''}
      <path d="M0 625 L0 330 Q250 240 380 300 L500 280 L620 300 Q750 240 1000 330 V625 Z" fill="${aube ? '#4a3a40' : '#1a1012'}"/>
      <ellipse cx="500" cy="470" rx="420" ry="120" fill="${aube ? '#6a4a40' : '#2a0e08'}"/><ellipse cx="500" cy="470" rx="360" ry="90" fill="url(#${c})"/>
      ${aube ? '' : `${Array.from({ length: 9 }, (_, i) => { const x = 330 + i * 42, h = 120 + Math.abs(4 - i) * -14 + 90; return `<path d="M${x} 470 V${470 - h} l18 -10 l18 10 V470 Z" fill="${i % 2 ? '#160a08' : '#1e0e0a'}" stroke="#3a1a10" stroke-width="1"/>`; }).join('')}
      <circle cx="500" cy="230" r="150" fill="url(#${g})" opacity=".5"/>${reineSilhouette(500, 175, 0.95)}`}
      ${aube ? `<path d="M470 470 l18 -20 l12 14 l12 -14 l18 20 Z" fill="#c9a24a"/><path d="M490 470 l-8 -6 M510 470 l8 -6" stroke="#6a4a2a" stroke-width="2"/>` : ''}
      ${braises('crb', aube ? 20 : 60, 100, 900, 150, 520, aube ? '#ffe2a0' : '#ff7a2f')}`,
      sky(s, aube ? [[0, '#3a4a78'], [.5, '#c08070'], [1, '#ffd2a0']] : [[0, '#0a0608'], [.6, '#3a120c'], [1, '#7a2a14']]) + glow(g, aube ? '#fff1c2' : '#ff8a3a', .6) + `<radialGradient id="${c}"><stop offset="0" stop-color="${aube ? '#ffd27a' : '#ff7a2f'}" stop-opacity=".9"/><stop offset="1" stop-color="${aube ? '#8a5a40' : '#3a0e06'}"/></radialGradient>`, aube ? "L'aube sur le cratère" : 'La Couronne de braise');
  },
  cratere_aube() { return SCENES_ART.cratere(true); },
  carte() {
    const p = U('p');
    return cadre(`<rect width="1000" height="625" fill="url(#${p})"/>${carteMini()}`, sky(p, [[0, '#e8d9b8'], [1, '#c9b48a']]), 'La carte');
  },
  objet_lame() { return objetScene('lame', '#7aa0c8', 'La Lame de la Veuve'); },
  objet_anneau() { return objetScene('anneau', '#ff7a2f', "L'Anneau de braise"); },
  portrait_vey() {
    const s = U('s');
    return cadre(`<rect width="1000" height="625" fill="url(#${s})"/>${brume(450, .3, '#a8b8a0')}<g transform="translate(380 70) scale(1.3)">${portraitCorps({ peau: '#9a7a5a', cheveux: '#e8e4d8', coiffe: 'tresses', tenue: '#2a3a26', metal: '#8a7a55', yeux: '#f0f0e0', peinture: true, vieux: true }, '#6fae6a', 'vey')}</g>`, sky(s, [[0, '#1a2a20'], [1, '#4a5a48']]), "L'Ancienne Vey");
  },
  fin_or() { const s = U('s'), g = U('g'); return cadre(`<rect width="1000" height="625" fill="url(#${s})"/>${[120, 300, 700, 880].map(x => `<rect x="${x - 26}" y="60" width="52" height="520" fill="#2a1e10"/><rect x="${x - 34}" y="50" width="68" height="20" fill="#3a2a14"/><rect x="${x - 34}" y="570" width="68" height="20" fill="#3a2a14"/>`).join('')}<path d="M0 590 H1000 V625 H0 Z" fill="#1a1208"/><path d="M420 590 L440 460 H560 L580 590 Z" fill="#3a1a24"/><circle cx="500" cy="330" r="260" fill="url(#${g})"/><rect x="380" y="400" width="240" height="40" rx="8" fill="#5a1a2a"/><path d="M430 400 l20 -60 l20 40 l30 -70 l30 70 l20 -40 l20 60 Z" fill="#e0b84a"/>${braises('or', 30, 300, 700, 200, 450, '#ffe2a0')}`, sky(s, [[0, '#1a1208'], [1, '#4a3418']]) + glow(g, '#e0b84a', .5), "La Couronne d'or"); },
  fin_pacte() { const s = U('s'); return cadre(`<rect width="1000" height="625" fill="url(#${s})"/>${brume(300, .5, '#9aa0a8')}${brume(420, .5, '#9aa0a8', 'drift-slow')}<circle cx="500" cy="250" r="50" fill="#d8dce4" opacity=".5"/>${brume(540, .4, '#c8ccd4')}`, sky(s, [[0, '#3a3e48'], [1, '#8a8e98']]), 'Le Pacte gris'); },
  fin_sacrifice() { const s = U('s'), g = U('g'); return cadre(`<rect width="1000" height="625" fill="url(#${s})"/><circle cx="500" cy="260" r="220" fill="url(#${g})"/><path d="M440 470 L460 330 H540 L560 470 Z" fill="#1a1416"/><circle cx="500" cy="300" r="30" fill="#1a1416"/><path d="M470 270 l8 -22 l8 16 l14 -26 l14 26 l8 -16 l8 22 Z" fill="#ffd27a" class="flicker"/>${braises('sa', 30, 300, 700, 150, 450, '#ffe2a0')}`, sky(s, [[0, '#1a1a30'], [1, '#5a4a6a']]) + glow(g, '#ffe2a0', .4), 'Le nouveau gardien'); },
  fin_nuit() {
    const s = U('s'), g = U('g');
    return cadre(`<rect width="1000" height="625" fill="url(#${s})"/><circle cx="700" cy="150" r="140" fill="url(#${g})"/><circle cx="700" cy="150" r="34" fill="#9aa0b0" opacity=".5"/>
      <path d="${crete('fn1', 300, 80)}" fill="#1a1e28"/>${brume(300, .5, '#5a6070')}
      <g fill="#0c0e14">${maison(120, 470, 70, 70, 40, '#0c0e14', false)}${maison(185, 470, 60, 95, 34, '#0e1018', false)}${maison(240, 470, 80, 60, 46, '#0c0e14', false)}${maison(700, 480, 70, 80, 40, '#0c0e14', false)}${maison(765, 480, 50, 60, 30, '#0e1018', false)}</g>
      <g transform="translate(470 330)"><path d="M10 160 L22 40 H58 L70 160 Z" fill="#10131a"/><rect x="16" y="16" width="48" height="26" fill="#1a1e26"/><path d="M12 16 L40 -6 L68 16 Z" fill="#0a0c12"/></g>
      ${brume(420, .75, '#6a7080', 'drift-slow', 90)}${brume(500, .85, '#7a8090', 'drift', 90)}${brume(590, .95, '#8a90a0', 'drift-slow', 90)}
      ${Array.from({ length: 6 }, (_, i) => `<g class="echo" style="animation-delay:${i * .9}s"><path d="M${160 + i * 130} 540 q-3 -30 5 -38 q-6 -8 0 -14 q8 -3 10 6 q2 6 -3 8 q9 6 6 38 Z" fill="#20242e"/></g>`).join('')}`,
      sky(s, [[0, '#06070c'], [.6, '#1c2030'], [1, '#3a3e4a']]) + glow(g, '#8a90a8', .25), 'La Nuit longue');
  }
};
function objetScene(icone, c, label) {
  const s = U('s'), g = U('g');
  return cadre(`<rect width="1000" height="625" fill="url(#${s})"/><circle cx="500" cy="320" r="240" fill="url(#${g})" class="pulse"/><g transform="translate(423 243) scale(2.4)"><g class="float">${ICONES[icone] || ''}</g></g>${braises('obj' + icone, 24, 280, 720, 120, 520, c)}`, sky(s, [[0, '#0a0b12'], [1, '#1d1a24']]) + glow(g, c, .45), label);
}
export function sceneArt(key) { const f = SCENES_ART[key] || SCENES_ART.carte; try { return f(); } catch (e) { return SCENES_ART.carte(); } }

// ---------------------------------------------------------------- Portraits
function portraitCorps(p, couleur, seed) {
  const sk = U('sk'), sh = U('sh'), cl = U('cl'), rim = U('rm');
  const peauOmbre = shade(p.peau, -0.35);
  const vieux = p.vieux;
  let coiffeArr = '', coiffeAv = '', visage = true;
  switch (p.coiffe) {
    case 'heaume':
      coiffeAv = `<path d="M54 70 Q54 20 100 18 Q146 20 146 70 L146 112 Q100 128 54 112 Z" fill="${p.metal}"/><path d="M54 70 Q54 20 100 18 Q146 20 146 70" fill="none" stroke="#fff" stroke-opacity=".25" stroke-width="3"/><rect x="66" y="80" width="68" height="9" rx="3" fill="#0b0d12"/><path d="M100 18 V128" stroke="${shade(p.metal, -0.3)}" stroke-width="5"/><path d="M58 108 Q100 124 142 108 L140 118 Q100 134 60 118 Z" fill="${shade(p.metal, -0.25)}"/><path d="M100 18 q-10 -16 -2 -26 q14 6 10 26" fill="${couleur}"/>`;
      visage = 'fente'; break;
    case 'capuche':
      coiffeArr = `<path d="M38 150 Q30 40 100 22 Q170 40 162 150 Z" fill="${shade(p.tenue, -0.1)}"/>`;
      coiffeAv = `<path d="M44 140 Q40 50 100 30 Q160 50 156 140 L146 140 Q146 66 100 56 Q54 66 54 140 Z" fill="${p.tenue}"/><path d="M60 64 Q100 50 140 64 L138 82 Q100 70 62 82 Z" fill="#000" opacity=".45"/>`; break;
    case 'tonsure':
      coiffeAv = `<path d="M60 70 Q58 40 72 34 Q66 58 70 76 Z M140 70 Q142 40 128 34 Q134 58 130 76 Z" fill="${p.cheveux}"/>`; break;
    case 'tresses':
      coiffeArr = `<path d="M58 60 Q56 150 66 190 M142 60 Q144 150 134 190" stroke="${p.cheveux}" stroke-width="14" fill="none" stroke-linecap="round" stroke-dasharray="10 3"/>`;
      coiffeAv = `<path d="M56 74 Q52 26 100 22 Q148 26 144 74 Q132 48 100 46 Q68 48 56 74 Z" fill="${p.cheveux}"/><path d="M60 40 q40 -8 80 0" stroke="${couleur}" stroke-width="4" fill="none"/>`; break;
    case 'courts':
      coiffeAv = `<path d="M56 72 Q50 22 100 20 Q150 22 144 72 Q140 50 122 44 Q110 54 92 46 Q70 50 56 72 Z" fill="${p.cheveux}"/>`; break;
    case 'chapeau':
      coiffeAv = `<ellipse cx="100" cy="46" rx="74" ry="14" fill="${shade(p.tenue, -0.2)}"/><path d="M66 46 Q68 6 100 4 Q132 6 134 46 Z" fill="${p.tenue}"/><path d="M68 38 H132" stroke="${p.metal}" stroke-width="5"/>`; break;
    case 'foulard':
      coiffeAv = `<path d="M54 76 Q50 22 100 20 Q150 22 146 76 Q130 44 100 42 Q70 44 54 76 Z" fill="${p.tenue}"/><path d="M140 60 q20 20 12 50" stroke="${p.tenue}" stroke-width="10" fill="none" stroke-linecap="round"/><path d="M60 48 q40 -10 80 0" stroke="${couleur}" stroke-width="3" fill="none" stroke-dasharray="4 4"/>`; break;
  }
  const yeux = visage === 'fente'
    ? `<circle cx="84" cy="84" r="2.6" fill="${p.yeux}" class="eyeglow"/><circle cx="116" cy="84" r="2.6" fill="${p.yeux}" class="eyeglow"/>`
    : `<g class="blink"><path d="M74 84 q10 -7 20 0 q-10 5 -20 0 Z M106 84 q10 -7 20 0 q-10 5 -20 0 Z" fill="#f4ecdf"/><circle cx="84" cy="83.5" r="3.4" fill="${p.yeux}"/><circle cx="116" cy="83.5" r="3.4" fill="${p.yeux}"/><circle cx="84" cy="83.5" r="1.5" fill="#111"/><circle cx="116" cy="83.5" r="1.5" fill="#111"/></g>
       <path d="M72 76 q11 -6 22 -1 M106 75 q11 -5 22 1" stroke="${shade(p.cheveux, -0.2)}" stroke-width="3" fill="none" stroke-linecap="round"/>
       <path d="M100 86 l-5 18 q5 3 10 0" stroke="${peauOmbre}" stroke-width="2" fill="none"/>
       <path d="M88 114 q12 ${vieux ? 2 : 5} 24 0" stroke="${shade(p.peau, -0.5)}" stroke-width="2.5" fill="none" stroke-linecap="round"/>
       ${vieux ? `<path d="M70 92 q4 4 8 4 M122 96 q4 0 8 -4 M84 64 q16 -4 32 0" stroke="${peauOmbre}" stroke-width="1.5" fill="none"/>` : ''}
       ${p.cicatriceJoue ? `<path d="M120 92 l10 18" stroke="#a04a3a" stroke-width="2.5" stroke-linecap="round"/>` : ''}
       ${p.peinture ? `<path d="M70 96 h18 M112 96 h18 M100 60 v14" stroke="${couleur}" stroke-width="4" stroke-linecap="round" opacity=".85"/>` : ''}
       ${p.lunettes ? `<circle cx="84" cy="84" r="11" stroke="${p.metal}" stroke-width="2.5" fill="#fff" fill-opacity=".08"/><circle cx="116" cy="84" r="11" stroke="${p.metal}" stroke-width="2.5" fill="#fff" fill-opacity=".08"/><path d="M95 84 h10" stroke="${p.metal}" stroke-width="2"/>` : ''}`;
  const barbe = p.barbe && visage !== 'fente' ? `<path d="M62 100 Q64 146 100 156 Q136 146 138 100 Q130 124 100 126 Q70 124 62 100 Z" fill="${p.cheveux}"/><path d="M86 112 q14 6 28 0" stroke="${shade(p.cheveux, -0.3)}" stroke-width="3" fill="none"/>` : '';
  return `<defs>
      <linearGradient id="${sk}" x1="0" x2="1"><stop offset="0" stop-color="${shade(p.peau, 0.08)}"/><stop offset=".6" stop-color="${p.peau}"/><stop offset="1" stop-color="${peauOmbre}"/></linearGradient>
      <linearGradient id="${sh}" x1="0" x2="1"><stop offset=".5" stop-color="#000" stop-opacity="0"/><stop offset="1" stop-color="#000" stop-opacity=".45"/></linearGradient>
      <linearGradient id="${cl}" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="${shade(p.tenue, 0.15)}"/><stop offset="1" stop-color="${shade(p.tenue, -0.45)}"/></linearGradient>
      <linearGradient id="${rim}" x1="0" x2="1"><stop offset="0" stop-color="${couleur}" stop-opacity=".9"/><stop offset=".25" stop-color="${couleur}" stop-opacity="0"/></linearGradient>
    </defs>
    ${coiffeArr}
    <path d="M8 240 Q14 168 62 152 L100 168 L138 152 Q186 168 192 240 Z" fill="url(#${cl})"/>
    <path d="M62 152 L100 196 L138 152" fill="none" stroke="${p.metal}" stroke-width="5"/>
    ${p.coiffe === 'heaume' ? `<path d="M20 200 Q30 160 62 152 L70 180 Q40 186 30 220 Z M180 200 Q170 160 138 152 L130 180 Q160 186 170 220 Z" fill="${p.metal}"/><path d="M84 210 l16 -14 l16 14 l-16 14 Z" fill="${couleur}"/>` : ''}
    <path d="M84 132 h32 v26 q-16 10 -32 0 Z" fill="${peauOmbre}"/>
    <ellipse cx="100" cy="86" rx="44" ry="54" fill="url(#${sk})"/>
    <ellipse cx="100" cy="86" rx="44" ry="54" fill="url(#${sh})"/>
    ${visage !== 'fente' && p.coiffe !== 'capuche' ? `<ellipse cx="56" cy="90" rx="6" ry="10" fill="${p.peau}"/><ellipse cx="144" cy="90" rx="6" ry="10" fill="${peauOmbre}"/>` : ''}
    ${barbe}${yeux}${coiffeAv}
    <path d="M8 240 Q14 168 62 152 L100 168 L138 152 Q186 168 192 240 Z" fill="url(#${rim})" opacity=".6"/>`;
}
function shade(hex, amt) {
  const n = parseInt(hex.slice(1), 16); let r = n >> 16, g = (n >> 8) & 255, b = n & 255;
  const t = amt < 0 ? 0 : 255; const a = Math.abs(amt);
  r = Math.round((t - r) * a + r); g = Math.round((t - g) * a + g); b = Math.round((t - b) * a + b);
  return '#' + ((1 << 24) + (r << 16) + (g << 8) + b).toString(16).slice(1);
}
export function portrait(hid, opts = {}) {
  const H = HEROS[hid]; if (!H) return '';
  const bg = U('bg'), cp = U('cp');
  const mort = opts.mort;
  return `<svg viewBox="0 0 200 240" class="portrait ${mort ? 'est-mort' : ''}" role="img" aria-label="${H.nom}">
    <defs><radialGradient id="${bg}" cx=".5" cy=".38" r=".7"><stop offset="0" stop-color="${H.couleur}" stop-opacity=".75"/><stop offset=".6" stop-color="${shade(H.couleur, -0.6)}"/><stop offset="1" stop-color="#07080c"/></radialGradient><clipPath id="${cp}"><rect width="200" height="240" rx="6"/></clipPath></defs>
    <g clip-path="url(#${cp})"><rect width="200" height="240" fill="url(#${bg})"/>
    ${Array.from({ length: 8 }, (_, i) => `<path d="M100 90 L${100 + Math.cos(i / 8 * 6.28) * 300} ${90 + Math.sin(i / 8 * 6.28) * 300}" stroke="${H.couleur}" stroke-opacity=".08" stroke-width="18"/>`).join('')}
    <g transform="translate(0 6)">${portraitCorps(H.portrait, H.couleur, hid)}</g>
    ${(opts.cicatrices || 0) > 0 ? `<path d="M64 70 l14 22" stroke="#b04a3a" stroke-width="2.5" stroke-linecap="round" opacity=".9"/>` : ''}
    ${(opts.cicatrices || 0) > 1 ? `<path d="M126 108 l12 -8" stroke="#b04a3a" stroke-width="2.5" stroke-linecap="round" opacity=".9"/>` : ''}
    ${(opts.maudit || 0) >= 2 ? `<path d="M30 230 q20 -40 10 -80 M170 230 q-24 -50 -6 -90" stroke="#1a0a1a" stroke-width="3" fill="none" opacity=".7"/>` : ''}
    </g></svg>`;
}

// ---------------------------------------------------------------- Ennemis
export function ennemiArt(art) {
  const g = U('g'), b = U('b');
  const E = {
    noye: { c: '#7aa0b8', d: `<path d="M50 200 Q46 120 70 100 Q56 76 70 54 Q100 40 128 54 Q142 76 128 100 Q156 120 150 200 Z" fill="#1c2a34"/><path d="M60 120 q-20 30 -14 60 M140 120 q20 30 14 60" stroke="#1c2a34" stroke-width="12" stroke-linecap="round"/><path d="M70 60 q-4 40 -10 60 M128 60 q6 40 10 60 M100 46 q0 30 0 50" stroke="#2a4050" stroke-width="3" fill="none"/>`, eyes: [[86, 76], [112, 76]], ec: '#cfe8ff' },
    pilleur: { c: '#ff7a2f', d: `<path d="M44 200 Q40 120 72 102 Q58 78 72 54 Q100 38 128 54 Q142 78 128 102 Q160 120 156 200 Z" fill="#2a1a16"/><path d="M76 120 l10 30 l-14 20 M126 110 l-8 40 l16 16" stroke="#ff7a2f" stroke-width="2" fill="none" opacity=".7"/><path d="M150 110 l30 -70" stroke="#5a5a5a" stroke-width="6"/><path d="M172 46 l18 -18 l-6 26 Z" fill="#8a8a8a"/>`, eyes: [[88, 78], [112, 78]], ec: '#ffb347' },
    sbire: { c: '#b8c4cc', d: `<path d="M40 200 Q40 124 74 106 Q60 80 74 56 Q100 40 126 56 Q140 80 126 106 Q160 124 160 200 Z" fill="#1d2228"/><path d="M60 52 Q100 30 140 52 L136 66 Q100 52 64 66 Z" fill="#3a4048"/><path d="M40 160 l-12 -60" stroke="#4a3420" stroke-width="10" stroke-linecap="round"/><path d="M100 120 l-8 14 h16 Z" fill="#b8c4cc"/>`, eyes: [[88, 80], [112, 80]], ec: '#e8eef2' },
    contremaitre: { c: '#d8dde4', d: `<path d="M30 200 Q30 116 72 98 Q56 74 72 46 Q100 30 128 46 Q144 74 128 98 Q170 116 170 200 Z" fill="#22262e"/><ellipse cx="100" cy="40" rx="44" ry="10" fill="#14161c"/><path d="M72 40 Q74 14 100 12 Q126 14 128 40 Z" fill="#1a1c22"/><path d="M160 140 q40 -10 30 -60 q-10 -30 -40 -20" stroke="#5a3a20" stroke-width="4" fill="none"/>`, eyes: [[88, 72], [112, 72]], ec: '#ffd27a' },
    vouivre: { c: '#9fd06a', d: `<path d="M10 210 Q40 140 90 160 Q150 180 150 120 Q150 60 110 50 Q70 46 76 86 Q80 110 110 104" stroke="#1e2e1a" stroke-width="34" fill="none" stroke-linecap="round"/><path d="M90 40 Q130 20 160 44 Q150 70 120 74 Q96 70 90 40 Z" fill="#1e2e1a"/><path d="M158 46 l20 -6 l-14 14 Z" fill="#c9f07a"/>${Array.from({ length: 8 }, (_, i) => `<circle cx="${40 + i * 14}" cy="${170 - Math.sin(i) * 14}" r="3" fill="#3a5a2a"/>`).join('')}`, eyes: [[128, 48], [140, 48]], ec: '#e8ff9a' },
    cerf: { c: '#ff7a2f', d: `<path d="M50 210 L60 150 Q44 120 56 96 Q90 84 120 92 L130 60 Q136 40 150 44 L158 70 L150 100 L160 150 L166 210" fill="#2a2a2e"/><path d="M146 46 Q120 -10 90 -20 M140 30 q-20 -6 -34 -26 M154 44 Q180 0 210 -10 M160 28 q20 -4 30 -20" stroke="#4a4a50" stroke-width="5" fill="none" stroke-linecap="round" transform="translate(0 40)"/>`, eyes: [[144, 62], [152, 62]], ec: '#ff7a2f' },
    ombre: { c: '#9a8aff', d: `<path d="M50 210 Q40 130 70 106 Q54 80 70 54 Q100 34 130 54 Q146 80 130 106 Q160 130 150 210 Q130 190 120 212 Q100 190 86 212 Q70 190 50 210 Z" fill="#0c0a18" opacity=".9"/>`, eyes: [[88, 78], [112, 78]], ec: '#c8b8ff' },
    reine: { c: '#ff7a2f', d: reineSilhouette(100, 78, 0.5), eyes: [], ec: '#ffd27a' }
  };
  const e = E[art] || E.ombre;
  return `<svg viewBox="0 0 200 220" class="ennemi-art" role="img"><defs>${glow(g, e.c, .55)}<linearGradient id="${b}" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#0a0b10"/><stop offset="1" stop-color="#1a1418"/></linearGradient></defs>
    <rect width="200" height="220" fill="url(#${b})"/><circle cx="100" cy="100" r="110" fill="url(#${g})"/>
    <g class="breathe">${e.d}${e.eyes.map(([x, y]) => `<circle cx="${x}" cy="${y}" r="3.4" fill="${e.ec}" class="eyeglow"/>`).join('')}</g>
    ${braises('en' + art, 8, 20, 180, 20, 200, e.c)}</svg>`;
}

// ---------------------------------------------------------------- Icônes d'objets (64 × 64)
export const ICONES = {
  fiole: `<path d="M26 8 h12 v12 q14 6 14 22 q0 16 -20 16 q-20 0 -20 -16 q0 -16 14 -22 Z" fill="#2a4a30" stroke="#d9b062" stroke-width="2"/><path d="M16 42 q16 8 32 0 q0 12 -16 12 q-16 0 -16 -12" fill="#6fd08a"/><rect x="24" y="4" width="16" height="6" rx="2" fill="#8a5a30"/>`,
  fiole_or: `<path d="M26 8 h12 v12 q14 6 14 22 q0 16 -20 16 q-20 0 -20 -16 q0 -16 14 -22 Z" fill="#4a3a10" stroke="#f0d080" stroke-width="2"/><path d="M16 40 q16 8 32 0 q0 14 -16 14 q-16 0 -16 -14" fill="#ffd27a" class="flicker"/><rect x="24" y="4" width="16" height="6" rx="2" fill="#c9a24a"/>`,
  bandage: `<rect x="10" y="22" width="44" height="20" rx="10" fill="#e9dcc0" transform="rotate(-25 32 32)"/><path d="M18 36 l28 -12 M20 42 l28 -12" stroke="#c0a880" stroke-width="2" transform="rotate(0)"/><rect x="28" y="24" width="10" height="14" fill="#b33a2e" transform="rotate(-25 32 32)"/>`,
  sel: `<path d="M14 26 h36 l-4 30 h-28 Z" fill="#6a4a30" stroke="#d9b062" stroke-width="2"/><path d="M14 26 q18 -16 36 0" fill="#f2f4f6"/>${[20, 30, 40].map(x => `<circle cx="${x}" cy="18" r="2" fill="#fff"/>`).join('')}`,
  bombe: `<circle cx="30" cy="38" r="18" fill="#22252c" stroke="#8a8a8a" stroke-width="2"/><path d="M40 22 q8 -10 16 -6" stroke="#8a5a30" stroke-width="3" fill="none"/><circle cx="56" cy="14" r="4" fill="#ffb347" class="flicker"/>`,
  amulette: `<path d="M18 6 Q32 24 46 6" stroke="#d9b062" stroke-width="2" fill="none"/><circle cx="32" cy="38" r="16" fill="#3a2a10" stroke="#e0b84a" stroke-width="3"/><path d="M32 28 v10 l6 6" stroke="#ffd27a" stroke-width="3" fill="none"/><circle cx="32" cy="38" r="4" fill="#ffd27a" class="flicker"/>`,
  arc: `<path d="M18 6 Q56 32 18 58" stroke="#2a2016" stroke-width="5" fill="none"/><path d="M18 6 V58" stroke="#d9c8a0" stroke-width="1.5"/><path d="M14 32 H54 l-6 -4 M54 32 l-6 4" stroke="#6fae6a" stroke-width="2.5" fill="none"/>`,
  carte: `<path d="M8 14 l16 -6 l16 6 l16 -6 v42 l-16 6 l-16 -6 l-16 6 Z" fill="#e9dcc0" stroke="#8a6a3a" stroke-width="2"/><path d="M24 8 v42 M40 14 v42" stroke="#8a6a3a" stroke-width="1.5"/><path d="M14 30 q10 -8 18 2 t18 -4" stroke="#9e2b25" stroke-width="2" fill="none" stroke-dasharray="3 3"/>`,
  corne: `<path d="M10 44 Q20 16 54 10 Q44 22 46 30 Q28 34 18 50 Z" fill="#c8b890" stroke="#6a5a3a" stroke-width="2"/><path d="M14 46 l-6 8 l10 -2 Z" fill="#6a5a3a"/><path d="M26 34 q6 -4 12 -2 M34 24 q6 -3 12 -2" stroke="#6a5a3a" stroke-width="1.5" fill="none"/>`,
  lame: `<path d="M30 4 L36 4 L35 44 L31 44 Z" fill="#cfe0f0" stroke="#7aa0c8" stroke-width="1"/><path d="M33 6 V42" stroke="#fff" stroke-opacity=".6" stroke-width="1"/><path d="M20 44 H46 l-4 4 H24 Z" fill="#14161c" stroke="#7aa0c8" stroke-width="1.5"/><rect x="30" y="48" width="6" height="10" fill="#1a1a22"/><circle cx="33" cy="60" r="3" fill="#7aa0c8" class="eyeglow"/>`,
  anneau: `<circle cx="32" cy="36" r="16" fill="none" stroke="#c9a24a" stroke-width="6"/><circle cx="32" cy="18" r="8" fill="#ff7a2f" stroke="#ffd27a" stroke-width="2" class="flicker"/>`,
  oeil: `<circle cx="32" cy="32" r="20" fill="#e8eef4" stroke="#8a9aaa" stroke-width="2"/><circle cx="32" cy="32" r="10" fill="#4a8ac0" class="look"/><circle cx="32" cy="32" r="4.5" fill="#0a0a10" class="look"/><circle cx="27" cy="27" r="2.5" fill="#fff"/>`,
  epee: `<path d="M30 4 h4 v40 h-4 Z" fill="#c8c8c0"/><path d="M20 44 h24 v4 h-24 Z M30 48 h4 v12 h-4 Z" fill="#6a4a2a"/>`,
  or: `<circle cx="26" cy="38" r="14" fill="#c9a24a" stroke="#7a5a20" stroke-width="2"/><circle cx="38" cy="28" r="14" fill="#e0b84a" stroke="#7a5a20" stroke-width="2"/><path d="M34 22 v12 M42 22 v12" stroke="#7a5a20" stroke-width="2"/>`
};
export function icone(item, size = 40) {
  const k = OBJETS[item]?.icone || item;
  return `<svg viewBox="0 0 64 64" width="${size}" height="${size}" class="icone">${ICONES[k] || ICONES.or}</svg>`;
}
export const PICTO_ACTIONS = {
  attaque: `<path d="M10 54 L44 20 M40 12 L52 24 M14 42 l8 8 M8 56 l6 -6" stroke="currentColor" stroke-width="5" stroke-linecap="round" fill="none"/>`,
  defense: `<path d="M32 6 L54 14 V30 Q54 48 32 58 Q10 48 10 30 V14 Z" fill="none" stroke="currentColor" stroke-width="5" stroke-linejoin="round"/><path d="M32 16 V48" stroke="currentColor" stroke-width="3"/>`,
  ruse: `<path d="M8 30 Q32 6 56 30 Q32 54 8 30 Z" fill="none" stroke="currentColor" stroke-width="4"/><circle cx="32" cy="30" r="7" fill="currentColor"/><path d="M10 52 L54 8" stroke="currentColor" stroke-width="4"/>`,
  soin: `<path d="M32 56 Q8 40 8 22 Q8 10 20 10 Q28 10 32 18 Q36 10 44 10 Q56 10 56 22 Q56 40 32 56 Z" fill="none" stroke="currentColor" stroke-width="4"/><path d="M32 24 v16 M24 32 h16" stroke="currentColor" stroke-width="4" stroke-linecap="round"/>`,
  talent: `<path d="M32 4 L38 24 L58 26 L42 38 L48 58 L32 46 L16 58 L22 38 L6 26 L26 24 Z" fill="none" stroke="currentColor" stroke-width="4" stroke-linejoin="round"/>`,
  objet: `<path d="M14 22 h36 l-4 34 h-28 Z" fill="none" stroke="currentColor" stroke-width="4" stroke-linejoin="round"/><path d="M22 22 q0 -14 10 -14 q10 0 10 14" fill="none" stroke="currentColor" stroke-width="4"/>`
};
export function picto(k, size = 28) { return `<svg viewBox="0 0 64 64" width="${size}" height="${size}" aria-hidden="true">${PICTO_ACTIONS[k] || ''}</svg>`; }

// ---------------------------------------------------------------- Emblèmes de factions
export function embleme(f, size = 36) {
  const E = {
    veilleurs: `<circle cx="32" cy="32" r="28" fill="#2a2210" stroke="#e0b84a" stroke-width="3"/><path d="M24 44 h16 l-2 -22 h-12 Z" fill="#e0b84a"/><path d="M22 22 h20 l-10 -10 Z" fill="#e0b84a"/><circle cx="32" cy="32" r="4" fill="#fff1c2" class="flicker"/>`,
    guilde: `<circle cx="32" cy="32" r="28" fill="#1e2228" stroke="#b8c4cc" stroke-width="3"/><path d="M32 14 V50 M18 22 H46 M18 22 l-6 14 h12 Z M46 22 l-6 14 h12 Z" stroke="#b8c4cc" stroke-width="2.5" fill="#b8c4cc" fill-opacity=".3"/>`,
    tourbieres: `<circle cx="32" cy="32" r="28" fill="#1a2a1a" stroke="#6fae6a" stroke-width="3"/><path d="M32 50 V20 M32 30 q-12 -4 -14 -14 q12 2 14 14 M32 38 q12 -4 14 -14 q-12 2 -14 14" stroke="#6fae6a" stroke-width="3" fill="none"/>`
  };
  return `<svg viewBox="0 0 64 64" width="${size}" height="${size}">${E[f] || ''}</svg>`;
}

// ---------------------------------------------------------------- Dé à vingt faces
export function de20(valeur, etat = '') {
  return `<svg viewBox="0 0 120 120" class="d20 ${etat}" aria-label="Dé : ${valeur ?? ''}">
    <defs><linearGradient id="d20g" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#f3e3b8"/><stop offset="1" stop-color="#b8924a"/></linearGradient></defs>
    <polygon points="60,4 108,32 108,88 60,116 12,88 12,32" fill="#2a1e10" stroke="#d9b062" stroke-width="3"/>
    <polygon points="60,4 108,32 60,40" fill="#4a3418"/><polygon points="60,4 12,32 60,40" fill="#3a2812"/>
    <polygon points="12,32 12,88 34,82" fill="#2e2010"/><polygon points="108,32 108,88 86,82" fill="#3e2c14"/>
    <polygon points="12,88 60,116 34,82" fill="#241808"/><polygon points="108,88 60,116 86,82" fill="#30220e"/>
    <polygon points="60,40 86,82 34,82" fill="url(#d20g)" stroke="#d9b062" stroke-width="1.5"/>
    <polygon points="12,32 60,40 34,82" fill="#5a4220" opacity=".8"/><polygon points="108,32 60,40 86,82" fill="#6a4e26" opacity=".8"/><polygon points="34,82 86,82 60,116" fill="#4a3418" opacity=".8"/>
    <text x="60" y="73" text-anchor="middle" class="d20-num">${valeur ?? ''}</text></svg>`;
}

// ---------------------------------------------------------------- Carte de la vallée
function carteMini() {
  return `<g opacity=".55" transform="translate(300 20) scale(.42)">${fondCarte()}</g>`;
}
function fondCarte() {
  const R = rng('carte');
  let montagnes = '';
  for (let i = 0; i < 46; i++) {
    const x = 40 + R() * 920, y = 40 + R() * 330 + (Math.abs(x - 500) < 120 ? 0 : 60);
    if (Math.hypot(x - 520, y - 110) < 90) continue;
    const h = 36 + R() * 40, w = h * 0.9;
    montagnes += `<path d="M${f1(x - w / 2)} ${f1(y)} L${f1(x)} ${f1(y - h)} L${f1(x + w / 2)} ${f1(y)}" fill="#d8c8a0" stroke="#5a4428" stroke-width="2.4" stroke-linejoin="round"/><path d="M${f1(x)} ${f1(y - h)} L${f1(x + w / 4)} ${f1(y - h / 3)} L${f1(x + w / 2)} ${f1(y)}" fill="#b8a478"/><path d="M${f1(x - w / 4)} ${f1(y - h / 2)} l${f1(w / 8)} 6" stroke="#5a4428" stroke-width="1.4"/>`;
  }
  // Mines : montagne blanche
  for (let i = 0; i < 7; i++) { const x = 760 + R() * 160, y = 560 + R() * 120, h = 40 + R() * 30; montagnes += `<path d="M${f1(x - h / 2)} ${f1(y)} L${f1(x)} ${f1(y - h)} L${f1(x + h / 2)} ${f1(y)}" fill="#f4f1e8" stroke="#5a4428" stroke-width="2.2"/>`; }
  let foret = '';
  for (let i = 0; i < 90; i++) { const a = R() * 6.28, r = R() * 120; const x = 560 + Math.cos(a) * r * 1.4, y = 470 + Math.sin(a) * r * 0.8; foret += `<path d="M${f1(x)} ${f1(y - 16)} q8 8 7 16 h-14 q-1 -8 7 -16 Z M${f1(x)} ${f1(y)} v5" fill="#8a8a7a" stroke="#4a4436" stroke-width="1.4"/>`; }
  for (let i = 0; i < 40; i++) { const x = 680 + R() * 280, y = 900 + R() * 200; foret += `<path d="M${f1(x)} ${f1(y - 14)} l7 14 h-14 Z" fill="#8a9a6a" stroke="#4a4436" stroke-width="1.2"/>`; }
  let marais = '';
  for (let i = 0; i < 60; i++) { const x = 60 + R() * 280, y = 700 + R() * 200; marais += `<path d="M${f1(x)} ${f1(y)} q-2 -8 -6 -10 M${f1(x)} ${f1(y)} v-10 M${f1(x)} ${f1(y)} q2 -8 6 -10" stroke="#4a5a36" stroke-width="1.4" fill="none"/>`; }
  let hachures = '';
  for (let i = 0; i < 70; i++) { const y = 1270 + R() * 120, x = R() * 1000; hachures += `<path d="M${f1(x)} ${f1(y)} q10 -4 20 0 t20 0" stroke="#3a5a7a" stroke-width="1.6" fill="none" opacity=".6"/>`; }
  return `
    <path d="M0 1250 Q120 1220 180 1180 Q230 1150 260 1210 Q330 1260 430 1250 Q520 1280 620 1250 Q760 1230 860 1260 Q940 1280 1000 1240 V1400 H0 Z" fill="#9db4c0" stroke="#3a5a7a" stroke-width="3"/>
    ${hachures}
    <path d="M520 160 Q560 300 600 360 Q680 470 700 600 Q760 760 790 900 Q800 1000 780 1080 Q740 1180 700 1250" stroke="#4a7a9a" stroke-width="7" fill="none" stroke-linecap="round"/>
    <path d="M520 160 Q560 300 600 360 Q680 470 700 600 Q760 760 790 900 Q800 1000 780 1080 Q740 1180 700 1250" stroke="#a8c4d4" stroke-width="2.5" fill="none" stroke-linecap="round"/>
    <path d="M220 520 Q300 470 380 520 Q420 580 360 620 Q280 650 220 610 Q180 570 220 520 Z" fill="#6a8aa0" stroke="#3a5a7a" stroke-width="3"/>
    <path d="M430 820 Q520 880 610 820" stroke="#3a2a1a" stroke-width="3" fill="none" stroke-dasharray="2 4"/>
    ${montagnes}${foret}${marais}
    <circle cx="520" cy="110" r="70" fill="#6a2a1a" stroke="#3a1a0a" stroke-width="3"/><circle cx="520" cy="110" r="44" fill="#c24a1a" class="pulse"/><circle cx="520" cy="110" r="22" fill="#ffb347" class="flicker"/>
  `;
}
export function carte(st, opts = {}) {
  const dec = new Set(st.decouverts || []);
  const toutVoir = Object.values(st.heros || {}).some(h => h.statut !== 'mort' && h.sac.includes('carte_cretes'));
  const visible = l => toutVoir || dec.has(l);
  const mask = U('fog'), tex = U('tex'), par = U('par');
  const ici = LIEUX[st.lieu];
  const quetes = opts.quetes || {};
  const choix = new Set((opts.options || []).map(o => o.id));
  const marchand = opts.marchand;
  const routes = ROUTES.filter(([a, b]) => visible(a) && visible(b)).map(([a, b, j]) => {
    const A = LIEUX[a], B = LIEUX[b]; const mx = (A.x + B.x) / 2 + (A.y - B.y) * 0.08, my = (A.y + B.y) / 2 + (B.x - A.x) * 0.08;
    const active = (st.lieu === a && choix.has(b)) || (st.lieu === b && choix.has(a));
    return `<path d="M${A.x} ${A.y} Q${f1(mx)} ${f1(my)} ${B.x} ${B.y}" class="route ${active ? 'route-active' : ''}" />${active ? `<g transform="translate(${f1((A.x + B.x * 2 + mx) / 4 + 0)} ${f1((A.y + B.y * 2 + my) / 4)})"><circle r="17" fill="#f3e6c8" stroke="#5a4428" stroke-width="2"/><text y="6" text-anchor="middle" class="carte-jours">${j}j</text></g>` : ''}`;
  }).join('');
  const lieux = Object.entries(LIEUX).filter(([k]) => visible(k)).map(([k, L]) => {
    const vu = (st.visites || []).includes(k);
    const q = Object.entries(quetes).find(([, v]) => v.lieu === k);
    const dispo = choix.has(k);
    return `<g class="lieu ${dispo ? 'lieu-dispo' : ''} ${k === st.lieu ? 'lieu-ici' : ''}" data-lieu="${k}" transform="translate(${L.x} ${L.y})">
      ${dispo ? `<circle r="46" class="lieu-halo"/>` : ''}
      <g transform="scale(1.25)">${glypheLieu(k)}</g>
      ${vu && k !== st.lieu ? `<g transform="translate(26 -26)"><circle r="12" fill="#8a1e18" stroke="#5a0e0a" stroke-width="2"/><path d="M-5 0 l3 4 l7 -8" stroke="#f3d0a0" stroke-width="2.4" fill="none"/></g>` : ''}
      ${q ? `<g transform="translate(-30 -30)" class="${q[1].retard ? '' : 'pulse-s'}"><circle r="15" fill="${q[1].echouee ? '#3a2a24' : '#f3e6c8'}" stroke="${q[1].echouee ? '#1a1410' : '#9e2b25'}" stroke-width="2.5"/>${q[1].echouee ? '<path d="M-7 -7 l14 14 M7 -7 l-14 14" stroke="#9e2b25" stroke-width="3"/>' : `<text y="5" text-anchor="middle" class="carte-q">${q[1].reste}</text>`}</g>` : ''}
      ${marchand === k ? `<g transform="translate(30 18)">${charrette()}</g>` : ''}
      <text y="66" text-anchor="middle" class="carte-nom">${L.nom}</text></g>`;
  }).join('');
  const trous = Object.entries(LIEUX).filter(([k]) => visible(k)).map(([k, L]) => `<circle cx="${L.x}" cy="${L.y}" r="${(st.visites || []).includes(k) ? 270 : 200}" fill="url(#${mask}g)" class="${opts.nouveau === k ? 'reveal' : ''}"/>`).join('');
  let vb = '0 0 1000 1400';
  if (opts.recadrer) {
    const pts = Object.entries(LIEUX).filter(([k]) => visible(k)).map(([, L]) => L);
    let x0 = Math.min(...pts.map(p => p.x)) - 150, x1 = Math.max(...pts.map(p => p.x)) + 150, y0 = Math.min(...pts.map(p => p.y)) - 150, y1 = Math.max(...pts.map(p => p.y)) + 130;
    x0 = Math.max(0, x0); x1 = Math.min(1000, x1); y0 = Math.max(0, y0); y1 = Math.min(1400, y1);
    const w = x1 - x0, hh = Math.max(y1 - y0, w * 0.75);
    vb = `${f1(x0)} ${f1(Math.max(0, Math.min(1400 - hh, y0 - (hh - (y1 - y0)) / 2)))} ${f1(w)} ${f1(hh)}`;
  }
  return `<svg viewBox="${vb}" class="carte-svg" role="img" aria-label="Carte de la vallée de Cendrebrume">
    <defs>
      <filter id="${tex}" x="0" y="0" width="100%" height="100%"><feTurbulence type="fractalNoise" baseFrequency=".9" numOctaves="2" seed="3"/><feColorMatrix values="0 0 0 0 .35  0 0 0 0 .25  0 0 0 0 .12  0 0 0 .22 0"/><feComposite in2="SourceGraphic" operator="in"/></filter>
      <radialGradient id="${par}" cx=".5" cy=".5" r=".75"><stop offset=".6" stop-color="#ead9b4"/><stop offset="1" stop-color="#b89a68"/></radialGradient>
      <radialGradient id="${mask}g"><stop offset=".25" stop-color="#000"/><stop offset=".7" stop-color="#000" stop-opacity=".6"/><stop offset="1" stop-color="#000" stop-opacity="0"/></radialGradient>
      <mask id="${mask}"><rect width="1000" height="1400" fill="#fff"/>${trous}</mask>
      <filter id="${mask}b"><feGaussianBlur stdDeviation="18"/></filter>
    </defs>
    <rect width="1000" height="1400" fill="url(#${par})"/><rect width="1000" height="1400" filter="url(#${tex})" fill="#fff"/>
    ${fondCarte()}
    ${routes}
    <g mask="url(#${mask})" class="brouillard"><rect width="1000" height="1400" fill="#3c3f4a" opacity=".93"/>${Array.from({ length: 26 }, (_, i) => { const R = rng('fog' + i); return `<ellipse class="fog-blob" cx="${f1(R() * 1000)}" cy="${f1(R() * 1400)}" rx="${f1(120 + R() * 160)}" ry="${f1(60 + R() * 80)}" fill="#6a6e7a" opacity=".55" filter="url(#${mask}b)" style="animation-delay:${f1(R() * -20)}s"/>`; }).join('')}</g>
    ${lieux}
    ${ici ? `<g transform="translate(${ici.x} ${ici.y - 8})"><g class="jeton"><path d="M0 -70 V-20" stroke="#2a1a0a" stroke-width="3"/><path d="M0 -70 h34 l-8 10 l8 10 h-34 Z" fill="#9e2b25" class="flag"/><circle cy="-20" r="6" fill="#2a1a0a"/></g></g>` : ''}
    <g transform="translate(110 150)" class="rose"><circle r="62" fill="none" stroke="#5a4428" stroke-width="2"/><circle r="50" fill="none" stroke="#5a4428" stroke-width="1"/><path d="M0 -70 L10 0 L0 70 L-10 0 Z" fill="#5a4428"/><path d="M-70 0 L0 -10 L70 0 L0 10 Z" fill="#8a6a3a"/><path d="M0 -70 L10 0 L-10 0 Z" fill="#9e2b25"/><text y="-78" text-anchor="middle" class="carte-rose">N</text></g>
    <g transform="translate(790 70)"><path d="M-170 -36 h340 l-14 36 l14 36 h-340 l14 -36 Z" fill="#e9dcc0" stroke="#5a4428" stroke-width="3"/><text y="-4" text-anchor="middle" class="carte-titre">Cendrebrume</text><text y="20" text-anchor="middle" class="carte-sous">la vallée et ses périls</text></g>
    <rect x="12" y="12" width="976" height="1376" fill="none" stroke="#5a4428" stroke-width="4"/><rect x="22" y="22" width="956" height="1356" fill="none" stroke="#5a4428" stroke-width="1.5"/>
  </svg>`;
}
function charrette() { return `<g class="bob"><rect x="-16" y="-14" width="30" height="16" rx="3" fill="#7a4a2a" stroke="#3a2010" stroke-width="2"/><path d="M-16 -14 q15 -16 30 0" fill="#d8b860" stroke="#3a2010" stroke-width="2"/><circle cx="-8" cy="4" r="6" fill="#3a2010"/><circle cx="8" cy="4" r="6" fill="#3a2010"/></g>`; }
function glypheLieu(k) {
  const s = '#3a2a16', f = '#e9dcc0';
  const G = {
    port: `<path d="M-26 10 h52 l-8 12 h-36 Z" fill="${f}" stroke="${s}" stroke-width="3"/><path d="M0 10 V-28 M0 -24 l20 28 h-20" stroke="${s}" stroke-width="3" fill="${f}"/>`,
    phare: `<path d="M-10 22 L-6 -20 H6 L10 22 Z" fill="${f}" stroke="${s}" stroke-width="3"/><path d="M-6 -6 h12 M-8 8 h16" stroke="#9e2b25" stroke-width="4"/><path d="M-10 -20 L0 -32 L10 -20" fill="${s}"/><circle cy="-24" r="4" fill="#ffb347" class="flicker"/>`,
    moulin: `<rect x="-14" y="-10" width="28" height="30" fill="${f}" stroke="${s}" stroke-width="3"/><path d="M-18 -10 L0 -26 L18 -10" fill="${s}"/><circle cx="20" cy="10" r="12" fill="none" stroke="${s}" stroke-width="3"/><path d="M20 -2 v24 M8 10 h24" stroke="${s}" stroke-width="2"/>`,
    tourbieres: `<path d="M-20 0 V-14 L-8 -24 L4 -14 V0 Z M6 4 V-8 L16 -16 L26 -8 V4 Z" fill="${f}" stroke="${s}" stroke-width="2.5"/><path d="M-18 0 v14 M2 0 v14 M8 4 v12 M24 4 v12" stroke="${s}" stroke-width="2.5"/><path d="M-28 18 h60" stroke="#3a5a7a" stroke-width="2.5"/>`,
    pont: `<path d="M-30 0 h60 v6 h-60 Z" fill="${f}" stroke="${s}" stroke-width="3"/><path d="M-24 6 Q0 30 24 6" fill="none" stroke="${s}" stroke-width="3"/><path d="M-10 6 v14 M8 6 v18" stroke="${s}" stroke-width="1.5"/>`,
    abbaye: `<path d="M-8 18 V-14 L0 -26 L8 -14 V18" fill="${f}" stroke="${s}" stroke-width="3"/><path d="M0 -26 V-36 M-5 -31 H5" stroke="${s}" stroke-width="2.5"/><path d="M-26 18 q13 -6 26 0 t26 0" stroke="#3a5a7a" stroke-width="3" fill="none"/>`,
    mines: `<path d="M-22 18 V0 Q0 -26 22 0 V18 Z" fill="#2a2420" stroke="${s}" stroke-width="3"/><path d="M-12 -14 l24 24 M12 -14 l-24 24" stroke="#c8c8c0" stroke-width="3"/>`,
    foret: `<path d="M-14 16 L-4 -10 L6 16 Z M0 16 L12 -20 L24 16 Z" fill="#9a9a8a" stroke="${s}" stroke-width="2.5"/><circle cx="-16" cy="2" r="3" fill="#ff7a2f" class="flicker"/>`,
    col: `<path d="M-30 18 L-10 -20 L0 -4 L12 -24 L32 18 Z" fill="${f}" stroke="${s}" stroke-width="3"/><path d="M-10 -20 l6 10 h-12 Z M12 -24 l6 12 h-12 Z" fill="#fff"/>`,
    cratere: `<circle r="18" fill="#2a0e06" stroke="${s}" stroke-width="3"/><path d="M-10 -4 l4 -10 l6 8 l6 -12 l6 12 l6 -8 l4 10" fill="#ffb347" stroke="#3a1a0a" stroke-width="1.5" class="flicker"/>`
  };
  return `<circle r="30" fill="#e9dcc0" stroke="${s}" stroke-width="2" opacity=".85"/>${G[k] || ''}`;
}

// ---------------------------------------------------------------- Ornements
export const ORNEMENT = `<svg viewBox="0 0 300 24" class="ornement" aria-hidden="true"><path d="M0 12 H110 M190 12 H300" stroke="currentColor" stroke-width="1.2"/><path d="M118 12 q16 -12 32 0 q16 12 32 0 M150 4 l4 8 l-4 8 l-4 -8 Z" stroke="currentColor" stroke-width="1.4" fill="none"/><circle cx="114" cy="12" r="2.5" fill="currentColor"/><circle cx="186" cy="12" r="2.5" fill="currentColor"/></svg>`;
export const COIN = `<svg viewBox="0 0 40 40" aria-hidden="true"><path d="M2 38 V14 Q2 2 14 2 H38" stroke="currentColor" stroke-width="1.6" fill="none"/><path d="M8 38 V18 Q8 8 18 8 H38" stroke="currentColor" stroke-width=".8" fill="none"/><circle cx="14" cy="14" r="3" fill="currentColor"/></svg>`;
