// Génère les icônes PNG de l'application à partir d'un SVG (Playwright).
import { createRequire } from 'module';
const { chromium } = createRequire(import.meta.url)('playwright');
import { fileURLToPath } from 'url';
import path from 'path';
const out = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../docs/cendrebrume/icons');
const svg = pad => `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 512 512">
<defs><radialGradient id="b" cx=".5" cy=".42" r=".7"><stop offset="0" stop-color="#3a1a10"/><stop offset=".6" stop-color="#140c10"/><stop offset="1" stop-color="#07080c"/></radialGradient>
<radialGradient id="g"><stop offset="0" stop-color="#ffb347" stop-opacity=".9"/><stop offset="1" stop-color="#ff7a2f" stop-opacity="0"/></radialGradient>
<linearGradient id="o" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#fff3cf"/><stop offset=".5" stop-color="#f3d58a"/><stop offset="1" stop-color="#b9853a"/></linearGradient></defs>
<rect width="512" height="512" fill="url(#b)"/>
<g transform="translate(256 256) scale(${pad}) translate(-256 -256)">
<circle cx="256" cy="250" r="190" fill="url(#g)"/>
<circle cx="256" cy="256" r="200" fill="none" stroke="url(#o)" stroke-width="10"/><circle cx="256" cy="256" r="182" fill="none" stroke="#d9b062" stroke-width="2" opacity=".6"/>
<path d="M96 360 Q176 300 220 330 L256 318 L292 330 Q336 300 416 360 Q340 410 256 412 Q172 410 96 360 Z" fill="#1a0c08"/>
<ellipse cx="256" cy="352" rx="110" ry="26" fill="#ff7a2f" opacity=".85"/>
<path d="M156 300 L176 170 L222 238 L256 130 L290 238 L336 170 L356 300 Z" fill="url(#o)" stroke="#6a4a1a" stroke-width="6" stroke-linejoin="round"/>
<circle cx="176" cy="168" r="14" fill="#ff7a2f"/><circle cx="256" cy="128" r="16" fill="#ff7a2f"/><circle cx="336" cy="168" r="14" fill="#ff7a2f"/>
<path d="M156 300 H356" stroke="#6a4a1a" stroke-width="8"/>
</g></svg>`;
const b = await chromium.launch(); const p = await b.newPage();
for (const [n, s, pad] of [['icon-192.png', 192, 1], ['icon-512.png', 512, 1], ['icon-maskable-512.png', 512, 0.78], ['apple-touch-icon.png', 180, 0.92]]) {
  await p.setViewportSize({ width: s, height: s });
  await p.setContent(`<html><body style="margin:0">${svg(pad).replace('<svg ', `<svg width="${s}" height="${s}" `)}</body></html>`);
  await p.screenshot({ path: path.join(out, n) });
}
await b.close(); console.log('ok');
