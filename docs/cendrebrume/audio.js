// Cendrebrume — ambiance sonore synthétisée (aucun fichier audio) et voix du conteur.
let ctx = null, master = null, ambBus = null, sfxBus = null, courante = null, nodes = [];
const prefs = { son: true, voix: false, volume: 0.7 };

export function configurer(p) { Object.assign(prefs, p); if (master) master.gain.value = prefs.son ? prefs.volume : 0; if (!prefs.voix) taire(); }
export function prefsAudio() { return { ...prefs }; }

export function deverrouiller() {
  if (!ctx) {
    const AC = window.AudioContext || window.webkitAudioContext; if (!AC) return;
    ctx = new AC();
    master = ctx.createGain(); master.gain.value = prefs.son ? prefs.volume : 0; master.connect(ctx.destination);
    ambBus = ctx.createGain(); ambBus.gain.value = 0.55; ambBus.connect(master);
    sfxBus = ctx.createGain(); sfxBus.gain.value = 0.9; sfxBus.connect(master);
  }
  if (ctx.state === 'suspended') ctx.resume();
  // iOS : la synthèse vocale doit être « réveillée » par un geste.
  try { if (prefs.voix && window.speechSynthesis) { const u = new SpeechSynthesisUtterance(' '); u.volume = 0; speechSynthesis.speak(u); } } catch (e) {}
}

function bruit(sec = 2) {
  const b = ctx.createBuffer(1, ctx.sampleRate * sec, ctx.sampleRate); const d = b.getChannelData(0);
  let last = 0; for (let i = 0; i < d.length; i++) { const w = Math.random() * 2 - 1; last = (last + 0.02 * w) / 1.02; d[i] = last * 3.5; }
  return b;
}
function bruitBlanc(sec = 1) { const b = ctx.createBuffer(1, ctx.sampleRate * sec, ctx.sampleRate); const d = b.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1; return b; }
function source(buf, loop = true) { const s = ctx.createBufferSource(); s.buffer = buf; s.loop = loop; return s; }
function lfo(freq, depth, target) { const o = ctx.createOscillator(); o.frequency.value = freq; const g = ctx.createGain(); g.gain.value = depth; o.connect(g); g.connect(target); o.start(); nodes.push(o); return o; }

function couche(type) {
  const out = ctx.createGain(); out.gain.value = 0; out.connect(ambBus);
  const add = n => nodes.push(n);
  if (type === 'vent' || type === 'mer' || type === 'riviere' || type === 'marais' || type === 'lac' || type === 'foret' || type === 'cratere' || type === 'mine') {
    const s = source(bruit(4)); const f = ctx.createBiquadFilter(); f.type = 'bandpass';
    const conf = { vent: [500, 0.8, 0.12, 300], mer: [380, 0.5, 0.15, 200], riviere: [1200, 0.7, 0.4, 300], marais: [300, 1, 0.08, 100], lac: [250, 1, 0.06, 80], foret: [700, 1.2, 0.07, 300], cratere: [120, 1, 0.1, 60], mine: [200, 1, 0.05, 80] }[type];
    f.frequency.value = conf[0]; f.Q.value = conf[1];
    const g = ctx.createGain(); g.gain.value = 0.6;
    s.connect(f); f.connect(g); g.connect(out); s.start(); add(s);
    lfo(conf[2], conf[3], f.frequency);
    if (type === 'mer') lfo(0.09, 0.35, g.gain);
  }
  // Bourdon grave commun : l'inquiétude de la Brume.
  const drone = (freqs, vol, typeO = 'sawtooth', cut = 300) => {
    const f = ctx.createBiquadFilter(); f.type = 'lowpass'; f.frequency.value = cut; f.Q.value = 3;
    const g = ctx.createGain(); g.gain.value = vol; f.connect(g); g.connect(out);
    freqs.forEach((fr, i) => { const o = ctx.createOscillator(); o.type = typeO; o.frequency.value = fr; o.detune.value = (i - 1) * 7; o.connect(f); o.start(); add(o); });
    lfo(0.05, cut * 0.4, f.frequency);
  };
  if (type === 'taverne') {
    drone([110, 164.8, 220], 0.05, 'triangle', 900);
    const s = source(bruit(3)); const f = ctx.createBiquadFilter(); f.type = 'bandpass'; f.frequency.value = 600; f.Q.value = 0.6; const g = ctx.createGain(); g.gain.value = 0.25; s.connect(f); f.connect(g); g.connect(out); s.start(); add(s); lfo(0.3, 0.12, g.gain);
  } else if (type === 'combat' || type === 'boss') {
    drone(type === 'boss' ? [41.2, 61.7, 82.4] : [55, 82.4, 110], 0.12, 'sawtooth', type === 'boss' ? 260 : 420);
  } else drone([55, 82.4, 65.4], 0.06, 'sawtooth', 240);
  return out;
}
let crepitement = null, tambour = null;
function evenementiels(type) {
  clearInterval(crepitement); clearInterval(tambour);
  if (['taverne', 'cratere', 'foret'].includes(type) || type === 'feu') crepitement = setInterval(() => { if (Math.random() < 0.55) clic(1800 + Math.random() * 3000, 0.04 + Math.random() * 0.05); }, 140);
  if (type === 'combat' || type === 'boss') { let n = 0; tambour = setInterval(() => { tam(n % 4 === 0 ? 1 : 0.5, type === 'boss' ? 50 : 70); n++; }, type === 'boss' ? 520 : 600); }
}
export function ambiance(type) {
  if (!ctx || type === courante) return;
  courante = type;
  const vieux = nodes; nodes = [];
  const t = ctx.currentTime;
  const ancien = ambBus; const nouveau = ctx.createGain(); nouveau.gain.value = 0; nouveau.connect(master);
  ambBus = nouveau;
  const c = couche(type); c.gain.value = 1;
  nouveau.gain.linearRampToValueAtTime(0.55, t + 2.5);
  ancien.gain.cancelScheduledValues(t); ancien.gain.setValueAtTime(ancien.gain.value, t); ancien.gain.linearRampToValueAtTime(0, t + 2.5);
  setTimeout(() => { vieux.forEach(n => { try { n.stop(); } catch (e) {} }); try { ancien.disconnect(); } catch (e) {} }, 2800);
  evenementiels(type);
}

function env(g, t, a, d, peak) { g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(peak, t + a); g.gain.exponentialRampToValueAtTime(0.0001, t + a + d); }
function clic(freq, vol) {
  if (!ctx) return; const t = ctx.currentTime;
  const s = source(bruitBlanc(0.05), false); const f = ctx.createBiquadFilter(); f.type = 'bandpass'; f.frequency.value = freq; f.Q.value = 2;
  const g = ctx.createGain(); env(g, t, 0.002, 0.04, vol); s.connect(f); f.connect(g); g.connect(ambBus); s.start(t); s.stop(t + 0.06);
}
function tam(vol, freq) {
  if (!ctx) return; const t = ctx.currentTime;
  const o = ctx.createOscillator(); o.frequency.setValueAtTime(freq * 2, t); o.frequency.exponentialRampToValueAtTime(freq, t + 0.15);
  const g = ctx.createGain(); env(g, t, 0.005, 0.35, 0.25 * vol); o.connect(g); g.connect(ambBus); o.start(t); o.stop(t + 0.4);
}
function cloche(freq, vol = 0.2, dur = 2.5) {
  if (!ctx) return; const t = ctx.currentTime;
  [1, 2.76, 5.4, 8.9].forEach((m, i) => { const o = ctx.createOscillator(); o.type = 'sine'; o.frequency.value = freq * m; const g = ctx.createGain(); env(g, t, 0.005, dur / (i + 1), vol / (i + 1.5)); o.connect(g); g.connect(sfxBus); o.start(t); o.stop(t + dur); });
}

export const sfx = {
  de() { if (!ctx) return; for (let i = 0; i < 14; i++) setTimeout(() => clicSfx(900 + Math.random() * 1600, 0.25 * (1 - i / 16)), i * (40 + i * 9)); },
  critique() { cloche(523.25, 0.25); setTimeout(() => cloche(659.25, 0.2), 120); setTimeout(() => cloche(783.99, 0.22, 3.5), 240); },
  echecCritique() { if (!ctx) return; const t = ctx.currentTime; const o = ctx.createOscillator(); o.type = 'sawtooth'; o.frequency.setValueAtTime(120, t); o.frequency.exponentialRampToValueAtTime(30, t + 1.2); const f = ctx.createBiquadFilter(); f.type = 'lowpass'; f.frequency.value = 500; const g = ctx.createGain(); env(g, t, 0.01, 1.3, 0.35); o.connect(f); f.connect(g); g.connect(sfxBus); o.start(t); o.stop(t + 1.4); crack(); },
  reussite() { cloche(440, 0.18, 1.6); },
  echec() { if (!ctx) return; const t = ctx.currentTime; const o = ctx.createOscillator(); o.type = 'triangle'; o.frequency.setValueAtTime(220, t); o.frequency.linearRampToValueAtTime(160, t + 0.5); const g = ctx.createGain(); env(g, t, 0.01, 0.6, 0.18); o.connect(g); g.connect(sfxBus); o.start(t); o.stop(t + 0.7); },
  epee() { if (!ctx) return; const t = ctx.currentTime; const s = source(bruitBlanc(0.3), false); const f = ctx.createBiquadFilter(); f.type = 'highpass'; f.frequency.setValueAtTime(5000, t); f.frequency.exponentialRampToValueAtTime(800, t + 0.2); const g = ctx.createGain(); env(g, t, 0.005, 0.22, 0.4); s.connect(f); f.connect(g); g.connect(sfxBus); s.start(t); s.stop(t + 0.3); setTimeout(() => cloche(1800, 0.06, 0.6), 60); },
  coup() { tamSfx(1, 60); crack(0.15); },
  soin() { [523.25, 659.25, 783.99, 1046.5].forEach((f, i) => setTimeout(() => cloche(f, 0.08, 1.4), i * 90)); },
  revelation() { if (!ctx) return; const t = ctx.currentTime; [261.6, 329.6, 392, 523.25].forEach(fr => { const o = ctx.createOscillator(); o.type = 'sawtooth'; o.frequency.value = fr; const f = ctx.createBiquadFilter(); f.type = 'lowpass'; f.frequency.setValueAtTime(200, t); f.frequency.exponentialRampToValueAtTime(3000, t + 2); const g = ctx.createGain(); g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(0.06, t + 1.5); g.gain.exponentialRampToValueAtTime(0.0001, t + 4); o.connect(f); f.connect(g); g.connect(sfxBus); o.start(t); o.stop(t + 4.2); }); setTimeout(() => cloche(1046.5, 0.15, 3), 1500); },
  mort() { cloche(98, 0.4, 6); setTimeout(() => cloche(98, 0.3, 6), 2200); },
  page() { if (!ctx) return; const t = ctx.currentTime; const s = source(bruitBlanc(0.4), false); const f = ctx.createBiquadFilter(); f.type = 'bandpass'; f.frequency.setValueAtTime(2500, t); f.frequency.linearRampToValueAtTime(5000, t + 0.25); const g = ctx.createGain(); env(g, t, 0.03, 0.25, 0.12); s.connect(f); f.connect(g); g.connect(sfxBus); s.start(t); s.stop(t + 0.4); },
  vote() { cloche(880, 0.08, 0.5); },
  pieces() { for (let i = 0; i < 5; i++) setTimeout(() => cloche(2400 + Math.random() * 800, 0.05, 0.4), i * 70); },
  malediction() { if (!ctx) return; const t = ctx.currentTime; [100, 106].forEach(fr => { const o = ctx.createOscillator(); o.type = 'sawtooth'; o.frequency.value = fr; const f = ctx.createBiquadFilter(); f.type = 'lowpass'; f.frequency.value = 400; const g = ctx.createGain(); env(g, t, 0.3, 1.8, 0.12); o.connect(f); f.connect(g); g.connect(sfxBus); o.start(t); o.stop(t + 2.2); }); },
  carte() { sfx.page(); setTimeout(() => cloche(660, 0.06, 1), 200); }
};
function clicSfx(freq, vol) { if (!ctx) return; const t = ctx.currentTime; const s = source(bruitBlanc(0.04), false); const f = ctx.createBiquadFilter(); f.type = 'bandpass'; f.frequency.value = freq; f.Q.value = 4; const g = ctx.createGain(); env(g, t, 0.001, 0.035, vol); s.connect(f); f.connect(g); g.connect(sfxBus); s.start(t); s.stop(t + 0.05); }
function tamSfx(vol, freq) { if (!ctx) return; const t = ctx.currentTime; const o = ctx.createOscillator(); o.frequency.setValueAtTime(freq * 2.5, t); o.frequency.exponentialRampToValueAtTime(freq, t + 0.12); const g = ctx.createGain(); env(g, t, 0.003, 0.3, 0.5 * vol); o.connect(g); g.connect(sfxBus); o.start(t); o.stop(t + 0.35); }
function crack(vol = 0.3) { if (!ctx) return; const t = ctx.currentTime; const s = source(bruitBlanc(0.2), false); const f = ctx.createBiquadFilter(); f.type = 'lowpass'; f.frequency.value = 2000; const g = ctx.createGain(); env(g, t, 0.001, 0.15, vol); s.connect(f); f.connect(g); g.connect(sfxBus); s.start(t); s.stop(t + 0.2); }

// ---------------------------------------------------------------- Voix du conteur (synthèse vocale du téléphone)
let voixChoisie = null;
function choisirVoix() {
  if (!window.speechSynthesis) return null;
  const v = speechSynthesis.getVoices().filter(x => /^fr/i.test(x.lang));
  // On préfère une voix grave et posée quand le téléphone en propose plusieurs.
  const pref = ['Thomas', 'Daniel', 'Paul', 'Henri', 'Google français', 'Microsoft Paul', 'Amélie', 'Audrey', 'Marie'];
  for (const p of pref) { const f = v.find(x => x.name.includes(p)); if (f) return f; }
  return v[0] || null;
}
if (typeof window !== 'undefined' && window.speechSynthesis) speechSynthesis.onvoiceschanged = () => { voixChoisie = choisirVoix(); };
export function voixDisponible() { return typeof window !== 'undefined' && !!window.speechSynthesis; }
export function raconter(texte) {
  if (!prefs.voix || !voixDisponible()) return;
  taire();
  voixChoisie = voixChoisie || choisirVoix();
  const morceaux = texte.replace(/\s+/g, ' ').split(/(?<=[.!?…»])\s+/).filter(Boolean);
  if (ambBus && ctx) ambBus.gain.setTargetAtTime(0.25, ctx.currentTime, 0.5);
  morceaux.forEach((m, i) => {
    const u = new SpeechSynthesisUtterance(m);
    u.lang = 'fr-FR'; if (voixChoisie) u.voice = voixChoisie;
    u.rate = 0.9; u.pitch = 0.82; u.volume = 1;
    if (i === morceaux.length - 1) u.onend = () => { if (ambBus && ctx) ambBus.gain.setTargetAtTime(0.55, ctx.currentTime, 1); };
    speechSynthesis.speak(u);
  });
}
export function taire() { try { if (window.speechSynthesis) speechSynthesis.cancel(); } catch (e) {} }
