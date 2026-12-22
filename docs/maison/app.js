// Notre maison — démarrage, code familial, onglets et réglages.
// Les écrans : courses.js, frigo.js, recettes.js. La base commune : socle.js.

import {
  LS, OLD_FAMILY_KEYS, USE_EMULATOR, state, $, $$, esc, me, cleanName, normalizeCode, connect, setRouter, go,
  openSheet, closeSheet, refreshSheet, isSheetOpen, toast, copyText, shareText, explainError, segHtml
} from './socle.js';
import { bindCourses, renderCourses, addByName, openMemory } from './courses.js';
import { bindFrigo, renderFrigo, openHabits, urgentCount } from './frigo.js';
import {
  bindRecettes, renderRecettes, renderRecipe, renderEditor, renderCook, enterCook, leaveCook, leaveEditor,
  startTimers, exportRecipes, importRecipes
} from './recettes.js';

const VERSION = self.MAISON_VERSION;

// ---------- Écrans ----------
//   #/courses
//   #/frigo          #/frigo/vite       #/frigo/termines
//   #/recettes       #/recettes/frigo   #/recettes/nouvelle
//   #/recettes/r/ID  #/recettes/modifier/ID  #/recettes/cuisine/ID

function parseRoute() {
  const hash = location.hash;
  let p = [];
  try { p = hash.replace(/^#\/?/, '').split('/').filter(Boolean).map(decodeURIComponent); } catch { /* adresse abîmée */ }
  const [tab, sub, id] = p;
  if (tab === 'frigo') return { hash, tab, name: 'frigo', sub: ['vite', 'termines'].includes(sub) ? sub : 'stock' };
  if (tab === 'recettes') {
    if (sub === 'r' && id) return { hash, tab, name: 'recipe', id };
    if (sub === 'modifier' && id) return { hash, tab, name: 'edit', id };
    if (sub === 'nouvelle') return { hash, tab, name: 'edit', id: null };
    if (sub === 'cuisine' && id) return { hash, tab, name: 'cook', id };
    return { hash, tab, name: 'recettes', sub: sub === 'frigo' ? 'frigo' : 'carnet' };
  }
  return { hash, tab: 'courses', name: 'courses' };
}

const FULL_SCREEN = ['edit', 'cook'];      // sans la barre d'onglets

function onRoute() {
  if (!state.family) return;
  const prev = state.route, r = parseRoute();
  if (prev.name === 'cook' && r.name !== 'cook') leaveCook();
  if (prev.name === 'edit' && (r.name !== 'edit' || r.id !== prev.id)) leaveEditor();
  state.route = r;
  showScreen('screen-' + r.name);
  document.body.classList.toggle('no-tabs', FULL_SCREEN.includes(r.name));
  $$('#tabbar button').forEach(b => { const on = b.dataset.tab === r.tab; b.classList.toggle('on', on); b.setAttribute('aria-current', on ? 'page' : 'false'); });
  if (r.name === 'edit') renderEditor();
  else if (r.name === 'cook') enterCook();
  else render();
  if (prev.name !== r.name || prev.id !== r.id || prev.sub !== r.sub) window.scrollTo(0, 0);
}

function showScreen(id) { $$('.screen').forEach(s => { s.hidden = s.id !== id; }); }

// Redessine l'écran affiché quand des données arrivent (jamais un formulaire en cours).
function render() {
  const n = state.route.name;
  if (n === 'courses') renderCourses();
  else if (n === 'frigo') renderFrigo();
  else if (n === 'recettes') renderRecettes();
  else if (n === 'recipe') renderRecipe();
  else if (n === 'cook') renderCook();
  else if (n === 'edit' && !$('#edit-form')) renderEditor();
  const urgent = urgentCount();
  $('#badge-frigo').hidden = !urgent;
  $('#badge-frigo').textContent = urgent;
}

let pending = false;
function onData() {
  if (pending) return;
  pending = true;
  // Plusieurs collections arrivent souvent ensemble : un seul dessin.
  queueMicrotask(() => { pending = false; render(); refreshSheet(); addPending(); });
}

const STATUS = { ok: 'Synchronisé', pending: 'Envoi en cours', offline: 'Hors ligne : tout partira au retour du réseau', loading: 'Connexion…' };
function setStatus(s) {
  if (s === state.status && $('.sync').dataset.status === s) return;
  state.status = s;
  $$('.sync').forEach(el => { el.dataset.status = s; el.title = STATUS[s]; });
}

// ---------- Ajout demandé par une autre application du site (?ajouter=Nom) ----------

let toAdd = null;
function takeRequest() {
  const u = new URL(location.href);
  if (!u.searchParams.has('ajouter')) return;
  toAdd = u.searchParams.get('ajouter').trim().slice(0, 60) || null;
  u.searchParams.delete('ajouter');
  history.replaceState(history.state, '', u.pathname + u.search + u.hash);
}
function addPending() {
  if (!toAdd || !state.backend || !state.loaded.has('articles') || !state.loaded.has('memoire')) return;
  const name = toAdd;
  toAdd = null;
  addByName(name);
}

// ---------- Code familial ----------

async function start(code) {
  state.family = code;
  localStorage.setItem(LS.family, code);
  // Le code reste dans l'adresse : sur iPhone, l'icône de l'écran d'accueil a sa propre
  // mémoire et rouvre cette adresse (c'est aussi pourquoi le manifeste n'a pas de start_url).
  const u = new URL(location.href);
  u.searchParams.set('famille', code);
  history.replaceState({ depth: 0 }, '', u.pathname + u.search + (u.hash || '#/courses'));
  $('#tabbar').hidden = false;
  setStatus('loading');
  onRoute();
  startTimers();
  try {
    state.backend = await connect(code, { onData, onStatus: setStatus });
    addPending();
  } catch (err) {
    console.error(err);
    setStatus('offline');
    const el = $('#error-banner');
    el.textContent = 'Connexion impossible. La toute première ouverture a besoin d’internet. ' + explainError(err);
    el.hidden = false;
    window.addEventListener('online', () => location.reload(), { once: true });
  }
}

function join(raw) {
  const code = normalizeCode(raw);
  $('#join-error').hidden = code.length >= 6;
  if (code.length >= 6) start(code);
}

function showJoin(prefill = '') {
  showScreen('screen-join');
  $('#join-code').value = prefill;
  const stored = [localStorage.getItem(LS.family), ...OLD_FAMILY_KEYS.map(k => localStorage.getItem(k))];
  const found = [...new Set(stored.map(normalizeCode))].filter(c => c.length >= 6 && c !== prefill);
  const box = $('#join-found');
  box.hidden = !found.length;
  box.innerHTML = `<b>Code trouvé sur ce téléphone</b>${found.map(c => `<div class="code-box">${esc(c)}</div><button type="button" class="btn btn-primary btn-big" data-use="${esc(c)}">Utiliser ce code</button>`).join('')}`;
}

function newCode() {
  const words = ['FRAISE', 'POMME', 'KIWI', 'CITRON', 'MANGUE', 'PRUNE', 'FIGUE', 'CERISE', 'POIRE', 'MELON', 'OLIVE', 'BANANE', 'ORANGE', 'ABRICOT', 'CASSIS', 'AMANDE'];
  const chars = 'ABCDEFGHJKMNPQRSTUVWXYZ23456789';
  const rnd = crypto.getRandomValues(new Uint32Array(8));
  return words[rnd[0] % words.length] + '-' + [...rnd.slice(1)].map(x => chars[x % chars.length]).join('');
}

// ---------- Réglages ----------

function openSettings() {
  const theme = localStorage.getItem(LS.theme) || 'auto', text = localStorage.getItem(LS.text) || 'normal';
  openSheet(`<h2 class="sheet-title">Réglages</h2>
    <span class="label">Code familial</span>
    <div class="code-box">${esc(state.family)}</div>
    <div class="row2"><button type="button" class="btn btn-primary" data-do="share">Envoyer le lien</button><button type="button" class="btn btn-secondary" data-do="copy">Copier le code</button></div>
    <p class="hint">Le même code que dans « Nos courses », « Notre frigo » et « Nos recettes » : les données sont communes.</p>
    <label class="label" for="s-name">Mon prénom (notes des recettes)</label>
    <input id="s-name" class="input" value="${esc(me())}" maxlength="30" autocapitalize="words">
    <span class="label">Affichage</span>
    ${segHtml('theme-opt', theme, [['auto', 'Auto'], ['light', 'Clair'], ['dark', 'Sombre']])}
    <div class="seg-gap">${segHtml('text-opt', text, [['normal', 'Texte normal'], ['grand', 'Grand texte']])}</div>
    <span class="label">Courses</span>
    <label class="check-line"><input type="checkbox" id="s-fridge" ${localStorage.getItem(LS.fridge) !== '0' ? 'checked' : ''}><span>Quand je coche un article, proposer de le ranger au frigo</span></label>
    <span class="label">Mémoire et sauvegarde</span>
    <div class="opt-list">
      <button type="button" class="opt" data-do="memory">Articles mémorisés (${state.memory.size})</button>
      <button type="button" class="opt" data-do="habits">Produits du frigo mémorisés (${state.habits.size})</button>
      <button type="button" class="opt" data-do="export">Sauvegarder les recettes dans un fichier</button>
      <label class="opt file-opt">Reprendre une sauvegarde de recettes<input type="file" id="s-import" accept=".json,application/json"></label>
    </div>
    <div class="sheet-actions">
      <button type="button" class="btn btn-ghost btn-big" data-do="leave">Changer de code familial</button>
      <button type="button" class="btn btn-primary btn-big" data-close>Fermer</button>
    </div>
    <p class="muted small center" id="s-version">Notre maison · version ${esc(VERSION)}</p>`, root => {
    root.addEventListener('click', e => {
      const b = e.target.closest('button');
      if (!b) return;
      const d = b.dataset;
      if (d.themeOpt || d.textOpt) {
        localStorage.setItem(d.themeOpt ? LS.theme : LS.text, d.themeOpt || d.textOpt);
        applyDisplay();
        $$('button', b.parentElement).forEach(x => x.classList.toggle('on', x === b));
      }
      else if (d.do === 'share') shareText('Notre maison', `Notre maison (courses, frigo, recettes) : ouvre ce lien ${location.origin + location.pathname}?famille=${encodeURIComponent(state.family)}\nCode familial : ${state.family}`);
      else if (d.do === 'copy') copyText(state.family, 'Code copié');
      else if (d.do === 'memory') openMemory();
      else if (d.do === 'habits') openHabits();
      else if (d.do === 'export') exportRecipes();
      else if (d.do === 'leave') confirmLeave();
    });
    $('#s-name', root).addEventListener('change', e => { localStorage.setItem(LS.me, cleanName(e.target.value)); toast('Prénom enregistré'); });
    $('#s-fridge', root).addEventListener('change', e => localStorage.setItem(LS.fridge, e.target.checked ? '1' : '0'));
    $('#s-import', root).addEventListener('change', e => { const f = e.target.files[0]; if (f) closeSheet(() => importRecipes(f)); });
  });
}

function confirmLeave() {
  openSheet(`<h2 class="sheet-title">Changer de code familial ?</h2>
    <p>Rien n’est effacé : tout reste enregistré sous le code <b>${esc(state.family)}</b>. Notez-le pour pouvoir revenir.</p>
    <div class="sheet-actions"><button type="button" class="btn btn-danger btn-big" id="leave-ok">Changer de code</button>
    <button type="button" class="btn btn-ghost btn-big" data-close>Annuler</button></div>`, root => {
    $('#leave-ok', root).addEventListener('click', () => {
      localStorage.removeItem(LS.family);
      location.replace(location.pathname + (USE_EMULATOR ? '?emulateur=1' : ''));
    });
  });
}

const lightQuery = matchMedia('(prefers-color-scheme: light)');
function applyDisplay() {
  let t = localStorage.getItem(LS.theme) || 'auto';
  if (t === 'auto') t = lightQuery.matches ? 'light' : 'dark';
  document.documentElement.dataset.theme = t;
  document.documentElement.dataset.text = localStorage.getItem(LS.text) || 'normal';
  $('meta[name=theme-color]').content = t === 'dark' ? '#101615' : '#f5f7f5';
}

// ---------- Clavier affiché : la barre d'ajout et les fenêtres restent au-dessus ----------

function followKeyboard() {
  const vv = window.visualViewport;
  if (!vv) return;
  const update = () => {
    const hidden = window.innerHeight - vv.height - vv.offsetTop;
    const kb = vv.scale > 1.05 || hidden < 120 ? 0 : Math.round(hidden);
    document.documentElement.style.setProperty('--kb', kb + 'px');
    document.body.classList.toggle('kb-on', kb > 0);
  };
  vv.addEventListener('resize', update);
  vv.addEventListener('scroll', update);
}

// ---------- Démarrage ----------

function init() {
  applyDisplay();
  lightQuery.addEventListener?.('change', applyDisplay);
  followKeyboard();
  setRouter(onRoute);
  bindCourses();
  bindFrigo();
  bindRecettes();
  $('#join-version').textContent = 'version ' + VERSION;
  $('#form-join').addEventListener('submit', e => { e.preventDefault(); join($('#join-code').value); });
  $('#join-found').addEventListener('click', e => { const b = e.target.closest('[data-use]'); if (b) join(b.dataset.use); });
  $('#btn-create').addEventListener('click', () => { start(newCode()); openSettings(); });
  document.addEventListener('click', e => {
    if (e.target.closest('.btn-settings')) { openSettings(); return; }
    const tab = e.target.closest('#tabbar [data-tab]'), link = e.target.closest('[data-goto]');
    if (tab) {
      const hash = '#/' + tab.dataset.tab;
      if (location.hash === hash) window.scrollTo({ top: 0, behavior: 'smooth' });
      // D'un onglet à l'autre, on n'empile pas l'historique : « retour » quitte l'application.
      else go(hash, { replace: state.route.name !== 'recipe' });
    } else if (link) go(link.dataset.goto, { replace: !!link.closest('.subtabs') });
  });
  $('#sheet-backdrop').addEventListener('click', () => closeSheet());
  $('#sheet').addEventListener('click', e => { if (e.target.closest('[data-close]')) closeSheet(); });
  document.addEventListener('keydown', e => { if (e.key === 'Escape' && isSheetOpen()) closeSheet(); });

  takeRequest();
  const fromLink = normalizeCode(new URLSearchParams(location.search).get('famille'));
  const stored = normalizeCode(localStorage.getItem(LS.family));
  const installed = matchMedia('(display-mode: standalone)').matches || navigator.standalone === true;
  if (stored.length >= 6 && (fromLink.length < 6 || fromLink === stored || installed)) start(stored);
  else if (fromLink.length >= 6 && stored.length < 6) start(fromLink);
  else showJoin(fromLink);      // premier lancement, ou lien d'une autre famille : on demande

  if ('serviceWorker' in navigator) {
    const updating = !!navigator.serviceWorker.controller;
    navigator.serviceWorker.register('sw.js', { updateViaCache: 'none' }).catch(() => {});
    navigator.serviceWorker.addEventListener('controllerchange', () => {
      if (updating) toast('Nouvelle version prête', { action: 'Recharger', duration: 15000, onAction: () => location.reload() });
    });
  }
}

init();
