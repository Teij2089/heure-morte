// Illustrations vectorielles générées (aucune image externe). Lisibles en niveaux de gris.

function rng(seed) {
  let s = seed >>> 0;
  return () => { s = (s * 1664525 + 1013904223) >>> 0; return s / 4294967296; };
}
const f = (n) => Math.round(n * 10) / 10;

function grainFilter(id, amount = 0.35) {
  return `<filter id="${id}" x="0" y="0" width="100%" height="100%">
    <feTurbulence type="fractalNoise" baseFrequency="0.9" numOctaves="2" seed="7" result="n"/>
    <feColorMatrix type="saturate" values="0"/>
    <feComponentTransfer><feFuncA type="linear" slope="${amount}"/></feComponentTransfer>
    <feBlend in="SourceGraphic" mode="multiply"/>
  </filter>`;
}

function rocks(r, x0, y0, w, h, n, fill = '#3a3a3a', stroke = '#1c1c1c') {
  let out = '';
  for (let i = 0; i < n; i++) {
    const cx = x0 + r() * w, cy = y0 + r() * h, rx = 18 + r() * 46, ry = 10 + r() * 22;
    const pts = [];
    for (let k = 0; k < 7; k++) {
      const a = (k / 7) * Math.PI * 2;
      const j = 0.7 + r() * 0.5;
      pts.push(`${f(cx + Math.cos(a) * rx * j)},${f(cy + Math.sin(a) * ry * j)}`);
    }
    const shade = Math.floor(40 + r() * 40);
    out += `<polygon points="${pts.join(' ')}" fill="rgb(${shade},${shade},${shade + 2})" stroke="${stroke}" stroke-width="1.5"/>`;
  }
  return out;
}

export function scene() {
  const r = rng(42);
  return `<svg viewBox="0 0 640 400" xmlns="http://www.w3.org/2000/svg" role="img" aria-label="Vue générale de la scène : corps sur les rochers au pied de la jetée">
  <defs>${grainFilter('g1', 0.5)}
    <radialGradient id="flash" cx="45%" cy="62%" r="60%"><stop offset="0" stop-color="#d8d8d8"/><stop offset="0.55" stop-color="#6e6e6e"/><stop offset="1" stop-color="#111"/></radialGradient>
  </defs>
  <g filter="url(#g1)">
    <rect width="640" height="400" fill="url(#flash)"/>
    <rect x="0" y="0" width="640" height="70" fill="#2a2a2a"/>
    <rect x="0" y="62" width="640" height="14" fill="#8a8a8a" stroke="#222"/>
    <text x="16" y="56" font-family="Inter, sans-serif" font-size="13" fill="#bbb">Parapet de la jetée (+ 2,60 m)</text>
    <g stroke="#1a1a1a" stroke-width="5"><line x1="520" y1="70" x2="520" y2="300"/><line x1="556" y1="70" x2="556" y2="300"/></g>
    <g stroke="#1a1a1a" stroke-width="4">${Array.from({ length: 9 }, (_, i) => `<line x1="520" y1="${90 + i * 24}" x2="556" y2="${90 + i * 24}"/>`).join('')}</g>
    ${rocks(r, 0, 150, 640, 260, 34)}
    <ellipse cx="160" cy="330" rx="62" ry="20" fill="#1d2326" stroke="#0b0b0b" stroke-width="2"/>
    <rect x="148" y="322" width="26" height="14" rx="3" fill="#050505" stroke="#999" stroke-width="1" transform="rotate(-18 161 329)"/>
    <text x="104" y="372" font-family="Inter, sans-serif" font-size="12" fill="#ddd">flaque : téléphone</text>
    <g transform="translate(300 250) rotate(-8)">
      <ellipse cx="0" cy="0" rx="118" ry="30" fill="#141414" opacity="0.45"/>
      <path d="M-110,-6 C-90,-26 -40,-28 0,-22 L70,-18 C88,-17 96,-6 96,4 C96,16 84,22 70,20 L0,24 C-40,28 -90,24 -110,8 Z" fill="#1a1a1a" stroke="#000"/>
      <circle cx="112" cy="0" r="17" fill="#262626" stroke="#000"/>
      <path d="M-30,-20 L-60,-46 L-50,-50 L-20,-24 Z" fill="#1a1a1a"/>
      <circle cx="-62" cy="-48" r="5" fill="#bdbdbd" stroke="#000"/>
    </g>
    <text x="372" y="214" font-family="Inter, sans-serif" font-size="12" fill="#eee">manteau sec au dos</text>
    <line x1="420" y1="218" x2="380" y2="248" stroke="#eee" stroke-width="1"/>
    <rect x="236" y="186" width="20" height="20" fill="#eee" stroke="#000"/><text x="241" y="201" font-family="Inter" font-size="13" font-weight="700">1</text>
    <rect x="230" y="296" width="20" height="20" fill="#eee" stroke="#000"/><text x="235" y="311" font-family="Inter" font-size="13" font-weight="700">2</text>
    <rect x="186" y="294" width="20" height="20" fill="#eee" stroke="#000"/><text x="191" y="309" font-family="Inter" font-size="13" font-weight="700">3</text>
  </g>
  <text x="530" y="320" font-family="Inter, sans-serif" font-size="12" fill="#eee">échelle</text>
  </svg>`;
}

export function watch({ h = 23, m = 34, date = 15, broken = true } = {}) {
  const ma = (m / 60) * 360; const ha = ((h % 12) / 12) * 360 + (m / 60) * 30;
  const ticks = Array.from({ length: 60 }, (_, i) => {
    const a = (i / 60) * Math.PI * 2; const r1 = i % 5 ? 150 : 138;
    return `<line x1="${f(200 + Math.sin(a) * r1)}" y1="${f(200 - Math.cos(a) * r1)}" x2="${f(200 + Math.sin(a) * 158)}" y2="${f(200 - Math.cos(a) * 158)}" stroke="#e8e8e8" stroke-width="${i % 5 ? 1.5 : 5}"/>`;
  }).join('');
  const nums = [12, 6, 9].map((n) => {
    const a = (n / 12) * Math.PI * 2;
    return `<text x="${f(200 + Math.sin(a) * 112)}" y="${f(200 - Math.cos(a) * 112 + 12)}" text-anchor="middle" font-family="Oswald, sans-serif" font-size="34" fill="#f0f0f0">${n}</text>`;
  }).join('');
  const cracks = broken ? `<g stroke="#ffffff" stroke-width="1.6" opacity="0.85" fill="none">
      <path d="M260,90 L215,170 L240,215 L190,260 L210,330"/><path d="M215,170 L130,140 L80,170"/><path d="M240,215 L330,250"/><path d="M190,260 L110,280"/><path d="M215,170 L230,60"/></g>` : '';
  return `<svg viewBox="0 0 400 400" xmlns="http://www.w3.org/2000/svg" role="img" aria-label="Gros plan de la montre : aiguilles sur ${h} h ${String(m).padStart(2, '0')}, guichet de date à 3 heures">
  <rect width="400" height="400" fill="#2b2b2b"/>
  <rect x="150" y="0" width="100" height="60" fill="#151515"/><rect x="150" y="340" width="100" height="60" fill="#151515"/>
  <circle cx="200" cy="200" r="182" fill="#9a9a9a" stroke="#333" stroke-width="6"/>
  <circle cx="200" cy="200" r="168" fill="#121418"/>
  <rect x="378" y="186" width="18" height="28" rx="3" fill="#888"/>
  ${ticks}${nums}
  <rect x="276" y="184" width="44" height="34" rx="3" fill="#fafafa" stroke="#888" stroke-width="2"/>
  <text x="298" y="210" text-anchor="middle" font-family="Oswald, sans-serif" font-size="26" font-weight="600" fill="#111">${date}</text>
  <text x="200" y="148" text-anchor="middle" font-family="Oswald, sans-serif" font-size="15" letter-spacing="3" fill="#cfcfcf">NAUTILIA</text>
  <text x="200" y="262" text-anchor="middle" font-family="Inter, sans-serif" font-size="11" letter-spacing="2" fill="#aaa">MARINE 300 · AUTOMATIC</text>
  <g transform="rotate(${f(ha)} 200 200)"><rect x="193" y="104" width="14" height="110" rx="5" fill="#f2f2f2" stroke="#000"/></g>
  <g transform="rotate(${f(ma)} 200 200)"><rect x="196" y="52" width="8" height="160" rx="4" fill="#f2f2f2" stroke="#000"/></g>
  <circle cx="200" cy="200" r="9" fill="#ddd" stroke="#000"/>
  ${cracks}
  </svg>`;
}

export function graffiti() {
  return `<svg viewBox="0 0 640 360" xmlns="http://www.w3.org/2000/svg" role="img" aria-label="Porte du phare portant l'inscription ASSASSIN DU PHARE">
  <defs>${grainFilter('g2', 0.45)}</defs>
  <g filter="url(#g2)">
  <rect width="640" height="360" fill="#5b5b5b"/>
  ${Array.from({ length: 10 }, (_, i) => `<rect x="0" y="${i * 36}" width="640" height="36" fill="none" stroke="#3d3d3d"/>`).join('')}
  <path d="M190,360 L190,90 Q320,10 450,90 L450,360 Z" fill="#2b2b2b" stroke="#111" stroke-width="6"/>
  ${Array.from({ length: 6 }, (_, i) => `<line x1="${212 + i * 42}" y1="70" x2="${212 + i * 42}" y2="360" stroke="#1e1e1e" stroke-width="3"/>`).join('')}
  <g font-family="Special Elite, Courier, monospace" font-size="54" fill="#c8c8c8" stroke="#000" stroke-width="1" transform="rotate(-4 320 200)">
    <text x="120" y="190">ASSASSIN</text><text x="160" y="260">DU PHARE</text></g>
  <path d="M170,200 q4,30 2,60 M300,205 q3,26 1,48 M455,262 q2,24 1,40" stroke="#c8c8c8" stroke-width="5" fill="none" opacity="0.8"/>
  </g></svg>`;
}

export function boat() {
  return `<svg viewBox="0 0 640 380" xmlns="http://www.w3.org/2000/svg" role="img" aria-label="Le voilier Alcyone, nom peint sur la poupe">
  <defs>${grainFilter('g3', 0.4)}<linearGradient id="sky" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#d9d4c7"/><stop offset="1" stop-color="#a39d8e"/></linearGradient></defs>
  <g filter="url(#g3)">
  <rect width="640" height="380" fill="url(#sky)"/>
  <rect y="250" width="640" height="130" fill="#6f6a60"/>
  ${Array.from({ length: 12 }, (_, i) => `<path d="M0,${262 + i * 10} q80,-6 160,0 t160,0 t160,0 t160,0" stroke="#59544b" fill="none" stroke-width="1.5"/>`).join('')}
  <path d="M120,250 L520,250 L480,300 L170,300 Z" fill="#f2efe6" stroke="#2a2a2a" stroke-width="3"/>
  <line x1="320" y1="40" x2="320" y2="250" stroke="#2a2a2a" stroke-width="5"/>
  <path d="M325,50 L325,240 L470,240 Z" fill="#ebe7da" stroke="#2a2a2a" stroke-width="2"/>
  <path d="M315,70 L315,240 L200,240 Z" fill="#e0dccd" stroke="#2a2a2a" stroke-width="2"/>
  <text x="330" y="288" text-anchor="middle" font-family="Libre Baskerville, Georgia, serif" font-size="28" font-weight="700" letter-spacing="6" fill="#1a1a1a">ALCYONE</text>
  <path d="M60,170 L120,120 L150,170 Z" fill="#8b857a"/><rect x="560" y="140" width="16" height="110" fill="#8b857a"/><rect x="552" y="128" width="32" height="14" fill="#8b857a"/>
  </g></svg>`;
}

export function bankShot() {
  const rows = [['06/01', 'VIR MORVAN CONSEIL', '8 000,00'], ['03/03', 'VIR MORVAN CONSEIL', '12 500,00'], ['12/05', 'VIR MORVAN CONSEIL', '9 800,00'], ['21/07', 'VIR MORVAN CONSEIL', '14 200,00'], ['02/09', 'VIR MORVAN CONSEIL', '9 500,00'], ['14/10', 'VIR MORVAN CONSEIL', '8 000,00']];
  return `<svg viewBox="0 0 400 300" xmlns="http://www.w3.org/2000/svg" role="img" aria-label="Capture d'écran d'un relevé bancaire listant six virements Morvan Conseil">
  <rect width="400" height="300" fill="#f4f4f4"/><rect width="400" height="40" fill="#2f3b45"/>
  <text x="16" y="26" font-family="Inter" font-size="15" fill="#fff" font-weight="600">BCA — Le Grand Large</text>
  ${rows.map((rw, i) => `<g font-family="Inter" font-size="14" fill="#111"><text x="16" y="${76 + i * 36}">${rw[0]}</text><text x="80" y="${76 + i * 36}">${rw[1]}</text><text x="384" y="${76 + i * 36}" text-anchor="end">−${rw[2]}</text></g><line x1="10" x2="390" y1="${88 + i * 36}" y2="${88 + i * 36}" stroke="#ccc"/>`).join('')}
  </svg>`;
}

export function renderIll() {
  return `<svg viewBox="0 0 640 360" xmlns="http://www.w3.org/2000/svg" role="img" aria-label="Maquette de la résidence Les Terrasses du Phare">
  <rect width="640" height="360" fill="#e9eef1"/><rect y="250" width="640" height="110" fill="#9fb3bf"/>
  <rect x="400" y="80" width="34" height="170" fill="#fff" stroke="#333"/><rect x="394" y="66" width="46" height="16" fill="#333"/>
  ${[0, 1, 2, 3].map((i) => `<rect x="${60 + i * 14}" y="${200 - i * 34}" width="${300 - i * 40}" height="34" fill="#f8f8f8" stroke="#333"/>${Array.from({ length: 8 - i }, (_, k) => `<rect x="${72 + i * 14 + k * 34}" y="${208 - i * 34}" width="20" height="18" fill="#7fa1b5"/>`).join('')}`).join('')}
  <text x="20" y="34" font-family="Oswald" font-size="22" fill="#223">LES TERRASSES DU PHARE</text><text x="20" y="56" font-family="Inter" font-size="12" fill="#445">SCI Albatros — perspective non contractuelle</text>
  </svg>`;
}

export function port() {
  return `<svg viewBox="0 0 900 640" xmlns="http://www.w3.org/2000/svg" role="img" aria-label="Plan du port d'Ombreval : jetée, phare, quai des Brisants filmé par la caméra CAM-02, plage, Roche Percée, sentier des douaniers fermé">
  <defs><pattern id="sea" width="16" height="16" patternUnits="userSpaceOnUse"><path d="M0,8 q4,-4 8,0 t8,0" stroke="#9aa" fill="none" stroke-width="1"/></pattern>
  <pattern id="hatch" width="8" height="8" patternUnits="userSpaceOnUse" patternTransform="rotate(45)"><line x1="0" y1="0" x2="0" y2="8" stroke="#777" stroke-width="2"/></pattern></defs>
  <rect width="900" height="640" fill="#fbfaf6"/>
  <path d="M0,0 L900,0 L900,330 C760,300 700,360 620,350 C560,340 520,300 470,300 L470,0 Z" fill="url(#sea)" stroke="#555"/>
  <text x="640" y="80" font-family="Libre Baskerville, serif" font-style="italic" font-size="26" fill="#556">Baie d’Ombreval</text>
  <text x="700" y="140" font-family="Inter" font-size="13" fill="#556">→ Pointe de Kerlouan (3 milles)</text>
  <!-- côte -->
  <path d="M0,330 L470,300 C520,300 560,340 620,350 C700,360 760,300 900,330 L900,640 L0,640 Z" fill="#efece2" stroke="#444" stroke-width="2"/>
  <!-- plage -->
  <path d="M470,300 C520,300 560,340 620,350 L640,380 C560,372 510,340 460,330 Z" fill="#e2dcc4" stroke="#999"/>
  <text x="520" y="368" font-family="Inter" font-size="13" fill="#333">Plage</text>
  <!-- jetée -->
  <rect x="300" y="60" width="36" height="250" fill="#cfcfcf" stroke="#222" stroke-width="2"/>
  <text x="250" y="200" font-family="Inter" font-size="13" fill="#222" transform="rotate(-90 280 200)">Jetée du phare — 400 m</text>
  <circle cx="318" cy="58" r="26" fill="#fff" stroke="#111" stroke-width="3"/><circle cx="318" cy="58" r="9" fill="#111"/>
  <text x="352" y="46" font-family="Oswald" font-size="18" fill="#111">PHARE (éteint)</text>
  <!-- rochers de la Vieille -->
  <g fill="url(#hatch)" stroke="#333"><ellipse cx="380" cy="96" rx="40" ry="20"/><ellipse cx="420" cy="120" rx="26" ry="14"/></g>
  <text x="372" y="150" font-family="Inter" font-size="12" fill="#111">Rochers de la Vieille (cote + 5,20 m)</text>
  <line x1="336" y1="96" x2="352" y2="96" stroke="#111" stroke-width="4" stroke-dasharray="2 2"/><text x="340" y="84" font-family="Inter" font-size="11">échelle</text>
  <!-- Roche Percée -->
  <path d="M456,140 L470,300" stroke="#333" stroke-width="2" stroke-dasharray="6 5" fill="none"/>
  <circle cx="452" cy="210" r="14" fill="#bbb" stroke="#222"/><text x="472" y="214" font-family="Inter" font-size="12">Roche Percée : passage si eau &lt; 2,00 m</text>
  <!-- parking -->
  <rect x="270" y="310" width="100" height="44" fill="#fff" stroke="#222" stroke-width="2"/><text x="292" y="337" font-family="Oswald" font-size="16">PARKING</text>
  <!-- quai des Brisants -->
  <path d="M320,354 L320,470 L150,520 L0,560" stroke="#222" stroke-width="16" fill="none" stroke-linejoin="round"/>
  <path d="M320,354 L320,470 L150,520 L0,560" stroke="#fff" stroke-width="10" fill="none" stroke-linejoin="round"/>
  <text x="330" y="430" font-family="Inter" font-size="13" font-weight="600">Quai des Brisants</text>
  <!-- caméra -->
  <path d="M320,410 L250,370 L250,450 Z" fill="#000" opacity="0.12"/>
  <rect x="226" y="398" width="34" height="22" fill="#111"/><text x="152" y="414" font-family="Inter" font-size="12" font-weight="700">CAM-02</text>
  <rect x="190" y="430" width="70" height="30" fill="#fff" stroke="#222"/><text x="196" y="450" font-family="Inter" font-size="11">Capitainerie</text>
  <!-- sentier des douaniers -->
  <path d="M370,330 C420,380 520,420 640,420 L900,430" stroke="#444" stroke-width="2.5" stroke-dasharray="3 5" fill="none"/>
  <g stroke="#000" stroke-width="5"><line x1="388" y1="340" x2="412" y2="364"/><line x1="412" y1="340" x2="388" y2="364"/></g>
  <text x="560" y="412" font-family="Inter" font-size="12">Sentier des douaniers — FERMÉ (arrêté 2025-88)</text>
  <!-- routes -->
  <text x="20" y="590" font-family="Inter" font-size="12">← Centre-ville · Hôtel Le Grand Large · Mairie · rue des Haubans · Lanvic (18 km)</text>
  <path d="M620,640 L700,470 L900,460" stroke="#666" stroke-width="6" fill="none"/><text x="700" y="500" font-family="Inter" font-size="12">Route de la Corniche</text>
  <text x="610" y="520" font-family="Inter" font-size="12">→ Villa Les Embruns (3 km)</text>
  <text x="380" y="520" font-family="Inter" font-size="12">Venelle des Pêcheurs</text><rect x="400" y="530" width="60" height="14" fill="#ddd" stroke="#555"/>
  <!-- rose & échelle -->
  <g transform="translate(830 560)"><path d="M0,-34 L8,0 L0,-6 L-8,0 Z" fill="#111"/><text x="-5" y="-40" font-family="Oswald" font-size="14">N</text></g>
  <g transform="translate(60 610)"><rect width="100" height="6" fill="#111"/><rect x="50" width="50" height="6" fill="#fff" stroke="#111"/><text y="-6" font-family="Inter" font-size="11">0</text><text x="88" y="-6" font-family="Inter" font-size="11">200 m</text></g>
  </svg>`;
}

// Vignettes de vidéosurveillance
export function cctv({ t = '00:00:00', cam = 'CAM-02', scene: sc = 'suv' } = {}) {
  const r = rng(sc.length * 97 + 13);
  const dark = sc !== 'corridor';
  let body = '';
  // lights : 'P' = feu côté passager (à gauche de l'image quand la voiture arrive), 'D' = côté conducteur
  const car = (x, y, color, lights, back = false) => {
    const lamp = (lx, on) => {
      if (back) return `<rect x="${lx - 10}" y="${y + 46}" width="20" height="10" fill="#8a8a8a" stroke="#000"/>`;
      return on
        ? `<path d="M${lx},${y + 52} L${lx - 34},${y + 200} L${lx + 34},${y + 200} Z" fill="#fff" opacity="0.16"/><circle cx="${lx}" cy="${y + 52}" r="10" fill="#fff"/>`
        : `<circle cx="${lx}" cy="${y + 52}" r="9" fill="#2a2a2a" stroke="#666" stroke-width="2"/>`;
    };
    return `<g><path d="M${x},${y + 40} L${x + 14},${y} L${x + 146},${y} L${x + 160},${y + 40} L${x + 160},${y + 74} L${x},${y + 74} Z" fill="${color}" stroke="#000" stroke-width="2"/>
      <rect x="${x + 24}" y="${y + 6}" width="112" height="24" fill="#222"/>
      ${lamp(x + 22, lights.includes('P'))}${lamp(x + 138, lights.includes('D'))}</g>`;
  };
  switch (sc) {
    case 'suv': body = car(230, 150, '#1b1b1b', 'PD'); break;
    case 'onelight': body = car(230, 150, '#bdbdbd', 'P'); break;
    case 'onelight-back': body = car(230, 150, '#bdbdbd', 'PD', true); break;
    case 'peugeot': body = car(230, 150, '#d6d6d6', 'P') + '<rect x="276" y="230" width="68" height="16" fill="#eee" stroke="#000"/><text x="310" y="243" text-anchor="middle" font-family="Courier Prime, monospace" font-size="12" fill="#000">GH-418-KT</text>'; break;
    case 'clio': body = car(230, 150, '#d0d0d0', 'PD'); break;
    case 'taxi': body = car(230, 150, '#3a3a3a', 'PD') + '<rect x="286" y="138" width="48" height="14" fill="#ddd"/><text x="310" y="149" text-anchor="middle" font-family="Inter" font-size="10" font-weight="700">TAXI</text><g fill="#cfcfcf"><circle cx="420" cy="170" r="10"/><rect x="410" y="180" width="20" height="44" rx="6"/></g>'; break;
    case 'scooter': case 'scooter-back':
      body = `<g transform="translate(280 150)"><circle cx="0" cy="80" r="18" fill="#222" stroke="#666"/><circle cx="70" cy="80" r="18" fill="#222" stroke="#666"/><path d="M0,80 L20,40 L60,40 L70,80" fill="#555" stroke="#000"/><rect x="26" y="0" width="22" height="40" rx="8" fill="#444"/><circle cx="37" cy="-8" r="14" fill="#9a9a9a" stroke="#000" stroke-width="2"/>${sc === 'scooter' ? '<circle cx="-4" cy="44" r="7" fill="#fff"/>' : '<rect x="66" y="40" width="10" height="6" fill="#888"/>'}</g>`; break;
    case 'corridor':
      body = `<rect x="0" y="0" width="640" height="360" fill="#9b9b9b"/><path d="M0,360 L220,150 L420,150 L640,360 Z" fill="#7d7d7d"/><rect x="220" y="40" width="200" height="110" fill="#b5b5b5" stroke="#555"/><rect x="460" y="90" width="80" height="200" fill="#6d6d6d" stroke="#333"/><text x="470" y="84" font-family="Inter" font-size="12">ADMINISTRATION</text>
        <g transform="translate(330 150)"><circle cx="0" cy="0" r="18" fill="#3a3a3a"/><path d="M-8,-14 q8,-12 26,4 l-4,40" fill="#1e1e1e"/><rect x="-22" y="20" width="44" height="80" rx="10" fill="#444"/><rect x="-34" y="44" width="68" height="40" fill="#b08a5a" stroke="#000"/><rect x="-18" y="100" width="14" height="60" fill="#333"/><rect x="4" y="100" width="14" height="60" fill="#333"/></g>`; break;
    default: body = '';
  }
  const noise = Array.from({ length: 140 }, () => `<rect x="${f(r() * 640)}" y="${f(r() * 360)}" width="2" height="2" fill="#fff" opacity="${f(r() * 0.5)}"/>`).join('');
  const bg = dark
    ? `<rect width="640" height="360" fill="#151515"/><path d="M0,360 L250,170 L390,170 L640,360 Z" fill="#262626"/><line x1="320" y1="180" x2="320" y2="360" stroke="#444" stroke-dasharray="14 12" stroke-width="4"/><rect x="560" y="60" width="10" height="190" fill="#2e2e2e"/><circle cx="565" cy="56" r="14" fill="#5a5a5a" opacity="0.6"/>`
    : '';
  return `<svg viewBox="0 0 640 360" xmlns="http://www.w3.org/2000/svg" role="img" aria-label="Vignette de vidéosurveillance ${cam} à ${t}">
  <defs>${grainFilter('gc' + sc.replace(/\W/g, ''), 0.55)}</defs>
  <g filter="url(#gc${sc.replace(/\W/g, '')})">${bg}${body}${noise}</g>
  <rect x="0" y="0" width="640" height="30" fill="#000" opacity="0.7"/>
  <text x="12" y="21" font-family="Courier Prime, monospace" font-size="16" fill="#fff">${cam}</text>
  <text x="628" y="21" text-anchor="end" font-family="Courier Prime, monospace" font-size="16" fill="#fff">${t}</text>
  <circle cx="300" cy="15" r="5" fill="#fff"/><text x="310" y="20" font-family="Courier Prime, monospace" font-size="13" fill="#fff">REC</text>
  </svg>`;
}

// Portraits stylisés (silhouettes de fiches signalétiques)
export function portrait(p = {}, name = '') {
  const g = Math.round(60 + (p.shade || 0.4) * 80);
  const skin = `rgb(${g + 60},${g + 52},${g + 46})`;
  let hair = '';
  switch (p.hair) {
    case 'bob': hair = '<path d="M62,70 Q100,20 138,70 L142,120 L124,118 L122,78 Q100,62 78,78 L76,118 L58,120 Z" fill="#2a2a2a"/>'; break;
    case 'beanie': hair = '<path d="M64,66 Q100,18 136,66 L136,74 L64,74 Z" fill="#555"/><rect x="62" y="68" width="76" height="12" rx="4" fill="#444"/>'; break;
    case 'long': hair = '<path d="M60,72 Q100,16 140,72 L148,170 L126,168 L122,80 Q100,64 78,80 L74,168 L52,170 Z" fill="#1f1f1f"/>'; break;
    case 'messy': hair = '<path d="M64,70 L70,44 L84,56 L92,34 L104,52 L116,36 L122,56 L136,48 L136,74 Q100,56 64,74 Z" fill="#3a3a3a"/>'; break;
    case 'updo': hair = '<circle cx="100" cy="38" r="18" fill="#2d2d2d"/><path d="M64,76 Q100,30 136,76 Q100,58 64,76 Z" fill="#2d2d2d"/>'; break;
    case 'bald': hair = '<path d="M66,84 Q64,70 70,66 M134,84 Q136,70 130,66" stroke="#888" stroke-width="6" fill="none"/>'; break;
    default: hair = '<path d="M66,74 Q100,34 134,74 Q100,60 66,74 Z" fill="#3b3b3b"/>';
  }
  const beard = p.beard ? '<path d="M74,110 Q100,150 126,110 Q124,132 100,138 Q76,132 74,110 Z" fill="#9a9a9a"/>' : '';
  const glasses = p.glasses ? '<g fill="none" stroke="#111" stroke-width="3"><circle cx="86" cy="94" r="10"/><circle cx="114" cy="94" r="10"/><line x1="96" y1="94" x2="104" y2="94"/></g>' : '';
  return `<svg viewBox="0 0 200 220" xmlns="http://www.w3.org/2000/svg" role="img" aria-label="Portrait de ${name}">
  <rect width="200" height="220" fill="#d9d9d9"/>
  ${Array.from({ length: 5 }, (_, i) => `<line x1="0" x2="200" y1="${40 + i * 40}" y2="${40 + i * 40}" stroke="#bbb"/><text x="4" y="${36 + i * 40}" font-family="Inter" font-size="9" fill="#888">${190 - i * 10}</text>`).join('')}
  <path d="M30,220 Q34,160 100,154 Q166,160 170,220 Z" fill="#3a3a3a"/>
  <rect x="88" y="128" width="24" height="30" fill="${skin}"/>
  <ellipse cx="100" cy="96" rx="36" ry="44" fill="${skin}" stroke="#333"/>
  ${hair}${beard}${glasses}
  <rect x="40" y="176" width="120" height="30" fill="#111"/><text x="100" y="196" text-anchor="middle" font-family="Courier Prime, monospace" font-size="12" fill="#fff">${(name.split(' ').pop() || '').toUpperCase()}</text>
  </svg>`;
}

export function illustration(id, params = {}) {
  switch (id) {
    case 'scene': return scene();
    case 'watch': return watch(params);
    case 'graffiti': return graffiti();
    case 'boat': return boat();
    case 'bank': return bankShot();
    case 'render': return renderIll();
    case 'port': return port();
    case 'cctv': return cctv(params);
    default: return `<svg viewBox="0 0 10 10"></svg>`;
  }
}
