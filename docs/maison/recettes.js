// Notre maison — écran « Recettes » : carnet, fiche reliée au stock, envoi vers les courses,
// « on l'a cuisinée », mode cuisine et minuteurs.

import { CATEGORIES, guessCategory, normalize } from './logique/categories.js';
import {
  UNIT_BY_ID, UNIT_CHOICES, parseIngredient, parseIngredientList, formatAmount, formatName,
  formatIngredient, detectMinutes, formatDuration, isStaple
} from './logique/ingredients.js';
import { planShopping, shoppingLines, shoppingText, looseKey } from './logique/courses-bridge.js';
import { UNIT_BY_ID as STOCK_UNITS, formatQty, unitStep, round3, expiryLevel, expiryLabel, findOnList } from './logique/produits.js';
import { analyseRecipe, suggestRecipes, planMissing, planCook } from './logique/cuisine.js';
import { EXEMPLES } from './logique/exemples.js';
import {
  LS, state, $, $$, esc, newId, plural, strip, stockList, me, cleanName, parseNum, vibrate, save, ready, previousValues,
  toast, openSheet, closeSheet, isSheetOpen, go, goBack, shareText, emptyHtml, loadingHtml, deniedHtml, segHtml
} from './socle.js';
import { historyEntry, openFinished } from './frigo.js';

const HOME = '#/recettes';
const url = (what, id) => `${HOME}/${what}/${encodeURIComponent(id)}`;

const RECIPE_CATS = [
  { id: 'entree', label: 'Entrées', one: 'Entrée', icon: '🥗' },
  { id: 'plat', label: 'Plats', one: 'Plat', icon: '🍲' },
  { id: 'dessert', label: 'Desserts', one: 'Dessert', icon: '🍰' },
  { id: 'gouter', label: 'Goûters', one: 'Goûter', icon: '🧁' },
  { id: 'autre', label: 'Autres', one: 'Autre', icon: '🫙' }
];
const RCAT = Object.fromEntries(RECIPE_CATS.map(c => [c.id, c]));
const catOf = r => RCAT[r.category] || RCAT.autre;
const DIFFICULTY = { 1: 'Facile', 2: 'Moyen', 3: 'Difficile' };
const ORIGINS = ['Mamie', 'Papy', 'Maman', 'Papa', 'Nous', 'Belle-maman', 'Amis', 'Internet'];
const SORTS = {
  recent: ['Récentes', (a, b) => (b.createdAt || 0) - (a.createdAt || 0)],
  cooked: ['Les plus cuisinées', (a, b) => (b.history || []).length - (a.history || []).length],
  rating: ['Les mieux notées', (a, b) => ratingInfo(b).avg - ratingInfo(a).avg],
  quick: ['Les plus rapides', (a, b) => (totalMinutes(a) || 9999) - (totalMinutes(b) || 9999)],
  az: ['De A à Z', () => 0]
};

const home = { q: '', cat: 'all', origin: '', sort: 'recent', showAll: false };
const servings = new Map();    // recette -> nombre de personnes choisi sur ce téléphone
const photos = new Map();      // recette -> { v, data } : photos en grand, chargées à la demande
let cook = null;               // mode cuisine : { id, step, checked }
let timers = [];

const nf1 = new Intl.NumberFormat('fr-FR', { maximumFractionDigits: 1 });
const nf3 = new Intl.NumberFormat('fr-FR', { maximumFractionDigits: 3, useGrouping: false });
const dateFmt = new Intl.DateTimeFormat('fr-FR', { weekday: 'short', day: 'numeric', month: 'long', year: 'numeric' });

const totalMinutes = r => (r.prepMin || 0) + (r.cookMin || 0) + (r.restMin || 0);
const servingsFor = r => servings.get(r.id) || r.servings || 4;
const factorFor = r => servingsFor(r) / (r.servings || 4);
const nameOnly = (i, f) => formatName(i, f).replace(/^(de |d’)/, '');
const minutesOf = s => s.timer || detectMinutes(s.text);
const current = () => state.recipes.get(state.route.id) || null;
const analysis = r => analyseRecipe(r, stockList(), factorFor(r));
const recipesReady = () => state.loaded.has('recettes');

function ratingInfo(r) {
  const vals = Object.values(r.ratings || {}).filter(v => typeof v === 'number' && v > 0);
  return { avg: vals.length ? vals.reduce((a, b) => a + b, 0) / vals.length : 0, count: vals.length };
}

function parseMinutes(v) {
  const t = String(v || '').trim().toLowerCase();
  if (/^\d+([.,]\d+)?$/.test(t)) return Math.round(parseFloat(t.replace(',', '.')) * 100) / 100;
  const m = t.match(/^(\d+)\s*h\s*(\d+)?/);
  return m ? +m[1] * 60 + (+m[2] || 0) : t ? Math.round(detectMinutes(t) || 0) : 0;
}

function parseQtyInput(v) {
  const t = String(v || '').trim();
  const p = t && parseIngredient(t + ' x');
  return p && p.qty !== null ? p.qty : null;
}

const thumbHtml = r => r.thumb ? `<img class="rcard-img" src="${esc(r.thumb)}" alt="" loading="lazy">` : `<span class="rcard-img" aria-hidden="true">${catOf(r).icon}</span>`;

// ---------- Carnet ----------

export function renderRecettes() {
  const sub = state.route.sub || 'carnet';
  $('#recettes-seg').innerHTML = [['carnet', HOME, 'Tout le carnet'], ['frigo', HOME + '/frigo', 'Avec ce qu’on a']]
    .map(([k, h, l]) => `<button type="button" data-goto="${h}" class="${k === sub ? 'on' : ''}" aria-pressed="${k === sub}">${l}</button>`).join('');
  $('#recipe-tools').hidden = sub !== 'carnet';
  const box = $('#recipe-list');
  if (state.denied.has('recettes')) { box.innerHTML = deniedHtml(); return; }
  if (!recipesReady()) { box.innerHTML = loadingHtml(); return; }
  if (!state.recipes.size) {
    $('#recipe-tools').hidden = true;
    box.innerHTML = emptyHtml('📖', 'Le carnet est vide.', 'Touchez <b>＋ Recette</b> pour ajouter la première recette de la famille.',
      '<button type="button" class="btn btn-secondary" data-act="examples">Ajouter 4 recettes d’exemple</button>');
    return;
  }
  if (sub === 'frigo') renderWithStock(box); else renderBook(box);
}

function renderBook(box) {
  const all = [...state.recipes.values()].filter(r => r.name);
  const chip = (id, label) => `<button type="button" class="chip ${home.cat === id ? 'chip-on' : ''}" data-rcat="${id}" aria-pressed="${home.cat === id}">${label}</button>`;
  $('#recipe-cats').innerHTML = chip('all', `Toutes <b>${all.length}</b>`) + chip('fav', '❤️ Favoris')
    + RECIPE_CATS.filter(c => c.id !== 'autre' || all.some(r => r.category === 'autre')).map(c => chip(c.id, `${c.icon} ${c.label}`)).join('');
  const origins = [...new Set(all.map(r => (r.origin || '').trim()).filter(Boolean))].sort((a, b) => a.localeCompare(b, 'fr'));
  if (!origins.includes(home.origin)) home.origin = '';
  $('#recipe-filters').innerHTML = `<select class="input" id="f-sort" aria-label="Trier">${Object.entries(SORTS).map(([k, [l]]) => `<option value="${k}" ${home.sort === k ? 'selected' : ''}>${l}</option>`).join('')}</select>
    ${origins.length > 1 ? `<select class="input" id="f-origin" aria-label="De qui vient la recette"><option value="">De toute la famille</option>${origins.map(o => `<option ${home.origin === o ? 'selected' : ''}>${esc(o)}</option>`).join('')}</select>` : ''}`;

  const words = normalize(home.q).split(' ').filter(Boolean);
  const list = all
    .filter(r => home.cat === 'all' || (home.cat === 'fav' ? r.favorite : catOf(r).id === home.cat))
    .filter(r => !home.origin || (r.origin || '').trim() === home.origin)
    .map(r => ({ r, hit: match(r, words) })).filter(x => x.hit)
    .sort((a, b) => a.hit.rank - b.hit.rank || SORTS[home.sort][1](a.r, b.r) || a.r.name.localeCompare(b.r.name, 'fr'));
  box.innerHTML = list.map(({ r, hit }) => {
    const t = totalMinutes(r), ri = ratingInfo(r), n = (r.history || []).length;
    const meta = [t ? `⏱ ${formatDuration(t)}` : '', ri.count ? `⭐ ${nf1.format(ri.avg)}` : '', n ? `cuisinée ${n} fois` : ''].filter(Boolean);
    return `<button type="button" class="rcard" data-goto="${esc(url('r', r.id))}">${thumbHtml(r)}
      <span class="grow"><span class="rcard-name">${esc(r.name)}${r.favorite ? ' <span aria-label="Favori">❤️</span>' : ''}</span>
      ${r.origin ? `<span class="rcard-from">de ${esc(r.origin)}</span>` : ''}
      <span class="item-meta">${meta.join(' · ')}</span>
      ${hit.ings.length ? `<span class="item-meta">contient : ${esc(hit.ings.join(', '))}</span>` : ''}</span></button>`;
  }).join('') || emptyHtml('🔍', 'Aucune recette trouvée.', 'Essayez un autre mot, ou « Toutes ».');
}

// Chaque mot cherché doit se trouver dans le nom, l'origine, la catégorie, les ingrédients ou les notes.
function match(r, words) {
  let rank = 0;
  const ings = [];
  const name = normalize(r.name), about = normalize(`${r.origin || ''} ${catOf(r).label}`);
  for (const w of words) {
    if (name.includes(w)) continue;
    if (about.includes(w)) { rank = Math.max(rank, 1); continue; }
    const ing = (r.ingredients || []).find(i => normalize(i.name).includes(w));
    if (ing) { rank = Math.max(rank, 2); if (!ings.includes(ing.name)) ings.push(ing.name); continue; }
    if (!normalize(r.notes).includes(w)) return null;
    rank = 3;
  }
  return { rank, ings };
}

// ---------- Recettes classées selon le stock ----------

function renderWithStock(box) {
  if (!state.loaded.has('inventaire')) { box.innerHTML = loadingHtml(); return; }
  if (!state.stock.size) {
    box.innerHTML = emptyHtml('🧊', 'Le frigo est vide dans l’appli.', 'Notez d’abord ce que vous avez : les recettes seront classées selon ce qui est déjà là.', '<button type="button" class="btn btn-secondary" data-goto="#/frigo">Remplir le frigo</button>');
    return;
  }
  const all = suggestRecipes(state.recipes.values(), stockList());
  const lack = a => a.missing + a.partial;
  const card = a => {
    const names = a.lines.filter(l => l.status === 'manque' || l.status === 'partiel').map(l => l.ing.name);
    return `<button type="button" class="rcard" data-goto="${esc(url('r', a.recipe.id))}">${thumbHtml(a.recipe)}
      <span class="grow"><span class="rcard-name">${esc(a.recipe.name)}</span>
      <span class="item-meta">${a.ok}/${a.total} en stock${names.length ? ` · manque : ${esc(names.slice(0, 3).join(', '))}${names.length > 3 ? '…' : ''}` : ''}</span>
      ${a.usesSoon ? `<span class="item-meta soon">utilise ${plural(a.usesSoon, 'produit', 'produits')} à finir vite</span>` : ''}
      <span class="meter ${lack(a) ? 'mid' : ''}"><span style="width:${Math.round(a.ratio * 100)}%"></span></span></span></button>`;
  };
  const group = (title, list) => list.length ? `<h2 class="group-title">${title} <span class="count">${list.length}</span></h2>${list.map(card).join('')}` : '';
  const rest = all.filter(a => lack(a) > 2 && a.ratio < 0.5);
  box.innerHTML = group('Tout est là', all.filter(a => !lack(a)))
    + group('Il manque 1 ou 2 choses', all.filter(a => lack(a) > 0 && lack(a) <= 2))
    + group('Plus de la moitié en stock', all.filter(a => lack(a) > 2 && a.ratio >= 0.5))
    + (home.showAll || rest.length === all.length ? group('Les autres recettes', rest)
      : rest.length ? `<button type="button" class="btn btn-ghost btn-big" data-act="show-all">Voir les autres recettes (${rest.length})</button>` : '');
}

// ---------- Fiche recette ----------

export function renderRecipe() {
  const box = $('#screen-recipe');
  const r = current();
  if (!r) {
    box.innerHTML = `<div class="rtop"><button type="button" class="icon-btn" data-act="back" aria-label="Retour">←</button></div>${recipesReady() ? emptyHtml('📖', 'Cette recette n’existe plus.') : loadingHtml()}`;
    return;
  }
  const f = factorFor(r), n = servingsFor(r), a = analysis(r), ri = ratingInfo(r);
  const mine = (r.ratings || {})[me()] || 0;
  const others = Object.entries(r.ratings || {}).filter(([who, v]) => who !== me() && v > 0);
  const hist = [...(r.history || [])].sort((x, y) => (y.at || 0) - (x.at || 0));
  const photo = photos.get(r.id);
  const hero = photo && photo.v === r.photoV ? photo.data : r.thumb;
  const facts = [['Préparation', r.prepMin && formatDuration(r.prepMin)], ['Cuisson', r.cookMin && formatDuration(r.cookMin)],
    ['Repos', r.restMin && formatDuration(r.restMin)], ['Difficulté', DIFFICULTY[r.difficulty]]].filter(x => x[1]);

  // Le stock n'est montré que si l'inventaire est utilisé (sinon tout serait « à acheter »).
  const useStock = state.stock.size > 0;
  const needed = a.lines.filter(l => l.status === 'manque' || l.status === 'partiel');
  const toSend = needed.filter(l => !findOnList(state.articles, l.ing.name)).length;
  const lineHtml = l => {
    const listed = findOnList(state.articles, l.ing.name);
    let sub = '';
    if (useStock && l.status !== 'maison') {
      if (l.status === 'manque') sub = 'À acheter';
      else {
        const have = l.matches.map(x => `${x.name} (${formatQty(x.qty, x.unit)})`).join(', ');
        sub = (l.status === 'partiel' ? 'Pas assez : ' : 'En stock : ') + have;
        const soon = l.matches.find(x => ['red', 'orange'].includes(expiryLevel(x.expiry)));
        if (soon) sub += ` · ${expiryLabel(soon.expiry).toLowerCase()}`;
      }
    }
    if (listed) sub += (sub ? ' · ' : '') + '✓ sur la liste de courses';
    return `<li class="st-${useStock ? l.status : 'none'}"><span class="ing-qty">${esc(formatAmount(l.ing, f))}</span>
      <span class="grow">${esc(nameOnly(l.ing, f))}${l.ing.note ? ` <span class="muted">(${esc(l.ing.note)})</span>` : ''}${sub ? `<span class="ing-sub">${esc(sub)}</span>` : ''}</span></li>`;
  };
  const sendLabel = !needed.length ? '✓ Tout est en stock' : !toSend ? '✓ Tout est sur la liste de courses'
    : `🛒 ${useStock ? 'Ajouter ce qui manque' : 'Ajouter aux courses'} (${toSend})`;

  box.innerHTML = `
    <div class="rtop">
      <button type="button" class="icon-btn" data-act="back" aria-label="Retour">←</button><span class="grow"></span>
      <button type="button" class="icon-btn" data-act="fav" aria-pressed="${!!r.favorite}" aria-label="${r.favorite ? 'Retirer des favoris' : 'Ajouter aux favoris'}">${r.favorite ? '❤️' : '🤍'}</button>
      <button type="button" class="icon-btn" data-act="menu" aria-label="Modifier, partager, supprimer">⋯</button>
    </div>
    ${hero ? `<img class="hero" id="hero" src="${esc(hero)}" alt="">` : ''}
    <div class="view-pad">
      <h1 class="rtitle">${esc(r.name)}</h1>
      <p class="muted">${catOf(r).icon} ${catOf(r).one}${r.origin ? ` · recette de <b>${esc(r.origin)}</b>` : ''}</p>
      ${facts.length ? `<div class="facts">${facts.map(([k, v]) => `<div class="fact"><b>${esc(v)}</b><span>${k}</span></div>`).join('')}</div>` : ''}
      <h2 class="section-title">Ingrédients</h2>
      <div class="servings">
        <button type="button" class="btn btn-ghost" data-serv="-1" aria-label="Une personne de moins">−</button>
        <span class="servings-val">${plural(n, 'personne', 'personnes')}</span>
        <button type="button" class="btn btn-ghost" data-serv="1" aria-label="Une personne de plus">+</button>
      </div>
      <ul class="ing-list">${a.lines.map(lineHtml).join('') || '<li class="muted">Aucun ingrédient.</li>'}</ul>
      <div class="actions">
        <button type="button" class="btn btn-primary btn-big" data-act="send-missing" ${toSend ? '' : 'disabled'}>${sendLabel}</button>
        <button type="button" class="btn btn-ghost btn-big" data-act="shopping">Choisir quoi ajouter aux courses</button>
      </div>
      <h2 class="section-title">Préparation</h2>
      ${(r.steps || []).length ? '<button type="button" class="btn btn-secondary btn-big" data-act="cook">👩‍🍳 Mode cuisine (étape par étape)</button>' : ''}
      <ol class="steps">${(r.steps || []).map((s, i) => {
        const min = minutesOf(s);
        return `<li><div class="grow"><span class="step-text">${esc(s.text)}</span>${min ? `<button type="button" class="btn btn-ghost timer-btn" data-timer="${i}">⏱ Minuteur ${formatDuration(min)}</button>` : ''}</div></li>`;
      }).join('') || '<li class="muted">Aucune étape.</li>'}</ol>
      ${r.notes ? `<h2 class="section-title">Astuces et souvenirs</h2><div class="notes">${esc(r.notes)}</div>` : ''}
      <div class="actions"><button type="button" class="btn btn-primary btn-big" data-act="cooked">✅ On l’a cuisinée</button></div>
      <h2 class="section-title">Notre avis</h2>
      <div class="stars" role="group" aria-label="Votre note">${[1, 2, 3, 4, 5].map(s => `<button type="button" class="star ${s <= mine ? 'on' : ''}" data-rate="${s}" aria-pressed="${s === mine}" aria-label="${s} sur 5">★</button>`).join('')}</div>
      <p class="muted small">${ri.count ? `Famille : ${nf1.format(ri.avg)} sur 5${others.length ? ' · ' + others.map(([w, v]) => `${esc(w)} ${v}/5`).join(' · ') : ''}` : 'Pas encore notée.'}</p>
      ${hist.length ? `<h2 class="section-title">Cuisinée ${hist.length} fois</h2>
      <ul class="mem-list">${hist.map(e => `<li><div>${esc(dateFmt.format(new Date(e.at)))}${e.by ? ` · ${esc(e.by)}` : ''}${e.servings ? ` · ${e.servings} pers.` : ''}</div>
        <button type="button" class="del" data-del-hist="${e.at}" aria-label="Supprimer cette date">✕</button></li>`).join('')}</ul>` : ''}
    </div>`;
  if (r.photoV && !(photo && photo.v === r.photoV)) loadPhoto(r);
}

const loading = new Set();
async function loadPhoto(r) {
  if (!state.backend || loading.has(r.id)) return;
  loading.add(r.id);
  const data = await state.backend.getPhoto(r.id);
  loading.delete(r.id);
  if (!data) return;
  photos.set(r.id, { v: r.photoV, data });
  if ($('#hero') && state.route.name === 'recipe' && state.route.id === r.id) $('#hero').src = data;
}

const patchRecipe = (r, data) => save([{ type: 'update', col: 'recettes', id: r.id, data }]);

async function rate(r, stars) {
  const who = me() || await askName();
  if (!who) return;
  const same = ((r.ratings || {})[who] || 0) === stars;
  save([{ type: 'field', col: 'recettes', id: r.id, path: ['ratings', who], value: same ? state.backend.deleteField() : stars }]);
}

function askName() {
  return new Promise(resolve => {
    let name = null;
    openSheet(`<form id="name-form" autocomplete="off"><h2 class="sheet-title">Votre prénom</h2>
      <p class="hint">Il apparaît à côté de vos notes. Demandé une seule fois sur ce téléphone.</p>
      <input id="name-in" class="input" autocapitalize="words" maxlength="30" aria-label="Votre prénom">
      <div class="sheet-actions"><button class="btn btn-primary btn-big" type="submit">Valider</button>
      <button class="btn btn-ghost btn-big" type="button" data-close>Annuler</button></div></form>`, root => {
      $('#name-in', root).focus();
      $('#name-form', root).addEventListener('submit', e => {
        e.preventDefault();
        name = cleanName($('#name-in', root).value) || null;
        if (!name) return;
        localStorage.setItem(LS.me, name);
        closeSheet();
      });
    }, { onClose: () => resolve(name) });
  });
}

// ---------- Recette → courses (sans doublon) ----------

async function applyPlan({ adds, updates, skipped }) {
  if (!adds.length && !updates.length) { toast(skipped.length ? 'Tout est déjà sur la liste de courses' : 'Rien à ajouter'); return; }
  const undo = [
    ...adds.map(a => ({ type: 'delete', col: 'articles', id: a.id })),
    ...updates.map(u => ({ type: 'update', col: 'articles', id: u.id, data: previousValues(state.articles.get(u.id), u.patch) }))
  ];
  if (!await save([
    ...adds.map(a => ({ type: 'set', col: 'articles', id: a.id, data: strip(a) })),
    ...updates.map(u => ({ type: 'update', col: 'articles', id: u.id, data: u.patch }))
  ])) return;
  vibrate(20);
  const already = skipped.filter(s => s.reason === 'deja').length;
  toast('🛒 ' + [adds.length ? plural(adds.length, 'ajouté', 'ajoutés') : '', updates.length ? plural(updates.length, 'complété', 'complétés') : '', already ? `${already} déjà sur la liste` : ''].filter(Boolean).join(', '),
    { action: 'Annuler', onAction: () => save(undo).then(ok => ok && toast('Annulé')) });
}

function sendMissing(r) {
  if (!ready('articles', 'memoire', 'inventaire')) return;
  applyPlan(planMissing(analysis(r), { articles: state.articles, memory: state.memory, newId }));
}

function openShopping(r) {
  if (!ready('articles', 'memoire', 'inventaire')) return;
  // Décochés au départ : ce qu'on a toujours (sel, eau…) et ce qui est en stock.
  const excluded = new Set(analysis(r).lines.filter(l => l.status === 'ok' || isStaple(l.ing.name)).map(l => looseKey(l.ing.name)));
  const draw = root => {
    const lines = shoppingLines(r, factorFor(r), { articles: state.articles, memory: state.memory });
    const count = lines.filter(l => !excluded.has(l.key)).length;
    root.innerHTML = `<h2 class="sheet-title">Ajouter aux courses</h2>
      <p class="hint">Pour ${plural(servingsFor(r), 'personne', 'personnes')}. Ce que vous avez déjà est décoché.</p>
      ${CATEGORIES.map(c => {
        const arr = lines.filter(l => l.category === c.id);
        return arr.length ? `<h3 class="group-title">${c.icon} ${esc(c.label)}</h3>` + arr.map(l => {
          const on = !excluded.has(l.key);
          return `<button type="button" class="pick ${on ? 'on' : ''}" data-key="${esc(l.key)}" aria-pressed="${on}"><span class="box" aria-hidden="true">✓</span>
            <span class="grow"><span class="item-name">${esc(l.name)}</span>${l.existing ? '<span class="item-meta">déjà sur la liste</span>' : ''}</span><b>${esc(l.detail || (l.qty > 1 ? '× ' + l.qty : ''))}</b></button>`;
        }).join('') : '';
      }).join('')}
      <div class="sheet-actions sheet-sticky"><button type="button" class="btn btn-primary btn-big" data-do="send" ${count ? '' : 'disabled'}>🛒 Ajouter ${plural(count, 'article', 'articles')}</button></div>
      <div class="sheet-actions"><button type="button" class="btn btn-ghost btn-big" data-do="share">Partager la liste (SMS, WhatsApp)</button>
      <button type="button" class="btn btn-ghost btn-big" data-close>Fermer</button></div>`;
  };
  openSheet('', root => {
    draw(root);
    root.addEventListener('click', e => {
      const b = e.target.closest('button');
      if (!b) return;
      if (b.dataset.key) { if (!excluded.delete(b.dataset.key)) excluded.add(b.dataset.key); draw(root); }
      else if (b.dataset.do === 'send') closeSheet(() => applyPlan(planShopping({ recipe: r, factor: factorFor(r), articles: state.articles, memory: state.memory, excluded, newId })));
      else if (b.dataset.do === 'share') shareText(r.name, shoppingText(r, servingsFor(r), shoppingLines(r, factorFor(r), { articles: state.articles, memory: state.memory }), excluded));
    });
  }, { onRefresh: () => draw($('#sheet-content')) });
}

// ---------- « On l'a cuisinée » : date notée et quantités retirées du stock ----------

function openCooked(r) {
  if (!ready('inventaire', 'recettes')) return;
  const rows = planCook(analysis(r)).map(x => ({ ...x, on: x.use > 0 }));
  const n = servingsFor(r);
  if (!rows.length) { applyCooked(r, n, []); return; }
  const left = row => { const v = round3(row.before - row.use); return v <= 0 ? 'il n’en restera plus' : `il restera ${formatQty(v, row.unit)}`; };
  openSheet(`<h2 class="sheet-title">On l’a cuisinée</h2>
    <p class="hint">Voici ce qui sera retiré du frigo et des placards (${plural(n, 'personne', 'personnes')}). Corrigez si besoin.</p>
    ${rows.map((row, i) => `<div class="use-row" data-i="${i}">
      <label class="check-line"><input type="checkbox" ${row.on ? 'checked' : ''}><span><b>${esc(row.name)}</b> <span class="muted small">pour ${esc(row.ingLabel)}</span></span></label>
      <div class="use-edit">
        <button type="button" class="mini" data-ustep="-1" aria-label="Moins">−</button>
        <input class="input use-in" inputmode="decimal" value="${nf3.format(row.use)}" aria-label="Quantité utilisée de ${esc(row.name)}">
        <span>${esc((STOCK_UNITS[row.unit] || STOCK_UNITS.piece).many)}</span>
        <button type="button" class="mini" data-ustep="1" aria-label="Plus">+</button>
        <button type="button" class="mini" data-uall>Tout</button>
      </div>
      <p class="hint use-left">${row.auto ? '' : 'Quantité à indiquer · '}${esc(left(row))}</p>
    </div>`).join('')}
    <div class="sheet-actions sheet-sticky"><button type="button" class="btn btn-primary btn-big" id="cook-ok">Valider</button></div>
    <div class="sheet-actions">
      <button type="button" class="btn btn-ghost btn-big" id="cook-date">Noter la date sans toucher au stock</button>
      <button type="button" class="btn btn-ghost btn-big" data-close>Annuler</button>
    </div>`, root => {
    const rowOf = e => { const el = e.target.closest('.use-row'); return el && { el, row: rows[+el.dataset.i] }; };
    const set = ({ el, row }, use, writeInput = true) => {
      row.use = Math.max(0, Math.min(row.before, round3(use)));
      row.on = row.use > 0;
      if (writeInput) $('.use-in', el).value = nf3.format(row.use);
      $('input[type=checkbox]', el).checked = row.on;
      $('.use-left', el).textContent = left(row);
    };
    root.addEventListener('click', e => {
      const x = rowOf(e);
      if (!x) return;
      const st = e.target.closest('[data-ustep]');
      if (st) set(x, x.row.use + unitStep(x.row.unit, x.row.use) * +st.dataset.ustep);
      else if (e.target.closest('[data-uall]')) set(x, x.row.before);
    });
    root.addEventListener('input', e => { if (e.target.classList.contains('use-in')) set(rowOf(e), parseNum(e.target.value) || 0, false); });
    root.addEventListener('change', e => { if (e.target.type === 'checkbox') rowOf(e).row.on = e.target.checked; });
    $('#cook-ok', root).addEventListener('click', () => closeSheet(() => applyCooked(r, n, rows.filter(x => x.on && x.use > 0))));
    $('#cook-date', root).addEventListener('click', () => closeSheet(() => applyCooked(r, n, [])));
  });
}

async function applyCooked(r, n, rows) {
  if (!ready('recettes')) return;
  const now = Date.now();
  const entry = { at: now, by: me(), servings: n };
  const ops = [{ type: 'update', col: 'recettes', id: r.id, data: { history: state.backend.arrayUnion(entry) } }];
  const undoOps = [{ type: 'update', col: 'recettes', id: r.id, data: { history: state.backend.arrayRemove(entry) } }];
  const finished = [];
  for (const row of rows) {
    const it = state.stock.get(row.itemId);
    if (!it) continue;
    const left = round3((Number(it.qty) || 0) - row.use);
    if (left > 0) {
      ops.push({ type: 'update', col: 'inventaire', id: it.id, data: { qty: left, updatedAt: now } });
      undoOps.push({ type: 'update', col: 'inventaire', id: it.id, data: { qty: it.qty, updatedAt: now } });
    } else {
      const e = historyEntry(it, 'cuisine', now);
      finished.push(it);
      ops.push({ type: 'delete', col: 'inventaire', id: it.id }, { type: 'set', col: 'historique', id: e.id, data: strip(e) });
      undoOps.push({ type: 'set', col: 'inventaire', id: it.id, data: strip(it) }, { type: 'delete', col: 'historique', id: e.id });
    }
  }
  if (!await save(ops)) return;
  const undo = () => save(undoOps).then(ok => ok && toast('Annulé : tout est comme avant'));
  if (finished.length) openFinished(finished, 'cuisine', undo);
  else toast(rows.length ? '✅ Date notée, stock mis à jour' : '✅ Date notée', { action: 'Annuler', onAction: undo });
}

// ---------- Menu d'une recette ----------

function recipeText(r) {
  const f = factorFor(r);
  const times = [r.prepMin && `préparation ${formatDuration(r.prepMin)}`, r.cookMin && `cuisson ${formatDuration(r.cookMin)}`, r.restMin && `repos ${formatDuration(r.restMin)}`].filter(Boolean);
  return `📖 ${r.name}${r.origin ? ` (recette de ${r.origin})` : ''}\n${[plural(servingsFor(r), 'personne', 'personnes'), ...times].join(' · ')}`
    + '\n\nIngrédients :\n' + (r.ingredients || []).map(i => '• ' + formatIngredient(i, f)).join('\n')
    + '\n\nPréparation :\n' + (r.steps || []).map((s, i) => `${i + 1}. ${s.text}`).join('\n')
    + (r.notes ? `\n\n💡 ${r.notes}` : '');
}

function openMenu(r) {
  openSheet(`<h2 class="sheet-title">${esc(r.name)}</h2><div class="opt-list">
      <button type="button" class="opt" data-m="edit">✏️ Modifier la recette</button>
      <button type="button" class="opt" data-m="share">📤 Envoyer la recette</button>
      <button type="button" class="opt danger" data-m="delete">🗑️ Supprimer la recette</button></div>
    <div class="sheet-actions"><button type="button" class="btn btn-ghost btn-big" data-close>Fermer</button></div>`, root => {
    root.addEventListener('click', e => {
      const m = e.target.closest('[data-m]')?.dataset.m;
      if (m) closeSheet(() => m === 'edit' ? go(url('modifier', r.id)) : m === 'share' ? shareText(r.name, recipeText(r)) : confirmDelete(r));
    });
  });
}

function confirmDelete(r) {
  openSheet(`<h2 class="sheet-title">Supprimer « ${esc(r.name)} » ?</h2>
    <p>La recette disparaîtra des deux téléphones, et aussi de « Nos recettes ».</p>
    <div class="sheet-actions">
      <button type="button" class="btn btn-danger btn-big" id="del-yes">Oui, supprimer</button>
      <button type="button" class="btn btn-ghost btn-big" data-close>Non, la garder</button>
    </div>`, root => {
    $('#del-yes', root).addEventListener('click', async e => {
      if (!ready('recettes')) return;
      e.target.disabled = true;
      const cached = photos.get(r.id);
      const photo = r.photoV ? (cached && cached.v === r.photoV ? cached.data : await state.backend.getPhoto(r.id)) : null;
      const ops = [{ type: 'delete', col: 'recettes', id: r.id }];
      // La photo n'est effacée que si on en a une copie pour « Annuler ».
      if (photo) ops.push({ type: 'delete', col: 'photos', id: r.id });
      const undo = [{ type: 'set', col: 'recettes', id: r.id, data: strip(r) }];
      if (photo) undo.push({ type: 'set', col: 'photos', id: r.id, data: { data: photo, updatedAt: Date.now() } });
      closeSheet(async () => {
        if (!await save(ops)) return;
        goBack(HOME);
        toast('Recette supprimée', { action: 'Annuler', duration: 10000, onAction: () => save(undo).then(ok => ok && toast('Recette restaurée')) });
      });
    });
  });
}

// ---------- Ajouter ou modifier une recette ----------

let editPhoto = null;       // { full, thumb } : nouvelle photo, ou 'remove'
let dirty = false, draftTimer = null, offered = null;   // offered : brouillon proposé à l'écran
const readDraft = () => { try { return JSON.parse(localStorage.getItem(LS.draft)); } catch { return null; } };
const afterEdit = () => state.route.id ? url('r', state.route.id) : HOME;

export function renderEditor(fromDraft = null) {
  const root = $('#screen-edit'), id = state.route.id;
  const existing = id ? state.recipes.get(id) : null;
  if (id && !existing && !fromDraft) {
    root.innerHTML = `<div class="rtop"><button type="button" class="icon-btn" data-act="cancel" aria-label="Retour">←</button></div>${recipesReady() ? emptyHtml('📖', 'Cette recette n’existe plus.') : loadingHtml()}`;
    return;
  }
  const r = fromDraft || existing || { name: '', category: 'plat', origin: '', servings: 4, difficulty: 1, ingredients: [], steps: [], notes: '' };
  if (!fromDraft) editPhoto = null;
  dirty = !!fromDraft;
  const thumb = editPhoto === 'remove' ? null : editPhoto ? editPhoto.thumb : existing && existing.thumb;
  const draft = readDraft();
  const offerDraft = !fromDraft && draft && draft.id === (id || 'new') && draft.at > ((existing && existing.updatedAt) || 0);
  offered = offerDraft ? draft : null;
  const origins = [...new Map([...[...state.recipes.values()].map(x => (x.origin || '').trim()).filter(Boolean), ...ORIGINS].map(o => [o.toLowerCase(), o])).values()].slice(0, 8);
  const time = (k, l, v) => `<div><label class="label" for="${k}">${l}</label><input id="${k}" class="input" placeholder="min" value="${v || ''}"></div>`;

  root.innerHTML = `
    <div class="rtop"><button type="button" class="icon-btn" data-act="cancel" aria-label="Annuler">✕</button>
      <b class="grow">${id ? 'Modifier la recette' : 'Nouvelle recette'}</b>
      <button type="button" class="btn btn-primary" data-act="save">Enregistrer</button></div>
    <form id="edit-form" class="view-pad" autocomplete="off" novalidate>
      ${offerDraft ? `<div class="banner" id="draft">Un brouillon non enregistré a été retrouvé.<div class="row2"><button type="button" class="btn btn-primary" data-act="draft-use">Reprendre</button><button type="button" class="btn btn-ghost" data-act="draft-drop">Effacer</button></div></div>` : ''}
      <label class="photo-pick">${thumb ? `<img src="${esc(thumb)}" alt="">` : '<span class="photo-ico">📷</span><span>Ajouter une photo</span>'}<input type="file" id="e-photo" accept="image/*"></label>
      ${thumb ? '<button type="button" class="btn btn-ghost btn-big" data-act="photo-remove">Retirer la photo</button>' : ''}
      <label class="label" for="e-name">Nom de la recette</label>
      <input id="e-name" class="input" value="${esc(r.name)}" placeholder="ex. Tarte aux pommes de mamie" autocapitalize="sentences">
      <span class="label">Catégorie</span>
      <div id="e-cat">${segHtml('v', catOf(r).id, RECIPE_CATS.map(c => [c.id, `${c.icon} ${c.one}`]))}</div>
      <label class="label" for="e-origin">De qui vient la recette ?</label>
      <input id="e-origin" class="input" value="${esc(r.origin)}" placeholder="Mamie, Maman, Nous…" autocapitalize="words">
      <div class="wrap">${origins.map(o => `<button type="button" class="chip" data-origin="${esc(o)}">${esc(o)}</button>`).join('')}</div>
      <label class="label" for="e-serv">Nombre de personnes</label>
      <input id="e-serv" class="input" type="number" inputmode="numeric" min="1" max="60" value="${r.servings || 4}">
      <span class="label">Difficulté</span>
      <div id="e-diff">${segHtml('v', r.difficulty || 1, Object.entries(DIFFICULTY))}</div>
      <div class="row3">${time('e-prep', 'Préparation', r.prepMin)}${time('e-cook', 'Cuisson', r.cookMin)}${time('e-rest', 'Repos', r.restMin)}</div>
      <p class="hint">En minutes, ou « 1h30 ».</p>
      <h2 class="section-title">Ingrédients</h2>
      <p class="hint">Tapez la ligne entière, par exemple « 200 g de farine » : la quantité se range toute seule.</p>
      <div id="e-ings"></div>
      <div class="actions"><button type="button" class="btn btn-secondary btn-big" data-act="add-ing">＋ Ingrédient</button>
      <button type="button" class="btn btn-ghost btn-big" data-act="paste">Coller une liste d’ingrédients</button></div>
      <h2 class="section-title">Étapes</h2>
      <div id="e-steps"></div>
      <div class="actions"><button type="button" class="btn btn-secondary btn-big" data-act="add-step">＋ Étape</button></div>
      <label class="label" for="e-notes">Astuces, souvenirs, variantes</label>
      <textarea id="e-notes" class="input" placeholder="Le secret de mamie…">${esc(r.notes || '')}</textarea>
      <div class="actions"><button type="button" class="btn btn-primary btn-big" data-act="save">Enregistrer la recette</button></div>
    </form>`;
  const ings = r.ingredients || [], steps = r.steps || [];
  (ings.length ? ings : [null, null, null]).forEach(i => addIng(i, false));
  (steps.length ? steps : [null, null]).forEach(s => addStep(s, false));
  $$('textarea', root).forEach(autosize);
}

const unitOptions = sel => (sel && !UNIT_CHOICES.includes(sel) ? [...UNIT_CHOICES, sel] : UNIT_CHOICES)
  .map(u => `<option value="${u}" ${u === (sel || '') ? 'selected' : ''}>${u ? esc(UNIT_BY_ID[u]?.label || u) : '—'}</option>`).join('');

function addIng(i, focus = true) {
  i = i || { qty: null, unit: '', name: '', note: '', cat: '' };
  const auto = guessCategory(i.name), cat = i.cat || auto;
  $('#e-ings').insertAdjacentHTML('beforeend', `<div class="ing-block" data-ing data-manual="${cat !== auto ? 1 : ''}">
    <input class="input n-in" placeholder="ex. 200 g de farine" value="${esc(i.name)}" autocapitalize="sentences" aria-label="Ingrédient">
    <button type="button" class="del" data-act="del-row" aria-label="Supprimer l’ingrédient">✕</button>
    <div class="ing-more"><input class="input q-in" inputmode="decimal" placeholder="Qté" value="${i.qty == null ? '' : nf3.format(i.qty)}" aria-label="Quantité">
      <select class="input u-in" aria-label="Unité">${unitOptions(i.unit)}</select>
      <select class="input c-in" aria-label="Rayon">${CATEGORIES.map(c => `<option value="${c.id}" ${cat === c.id ? 'selected' : ''}>${c.icon} ${esc(c.label)}</option>`).join('')}</select>
      <input class="input note-in" placeholder="précision (facultatif)" value="${esc(i.note || '')}" aria-label="Précision"></div></div>`);
  if (focus) $('#e-ings').lastElementChild.querySelector('.n-in').focus();
}

const timerHint = text => { const m = detectMinutes(text); return m ? `auto : ${formatDuration(m)}` : 'aucun'; };
function addStep(s, focus = true) {
  s = s || { text: '', timer: null };
  $('#e-steps').insertAdjacentHTML('beforeend', `<div class="step-row" data-step>
    <textarea class="input s-in" rows="2" placeholder="Décrivez l’étape…" aria-label="Texte de l’étape">${esc(s.text)}</textarea>
    <button type="button" class="del" data-act="del-row" aria-label="Supprimer l’étape">✕</button>
    <label class="step-timer">Minuteur (min) <input class="input t-in" inputmode="decimal" placeholder="${esc(timerHint(s.text))}" value="${s.timer ? nf3.format(s.timer) : ''}"></label></div>`);
  if (focus) $('#e-steps').lastElementChild.querySelector('textarea').focus();
}

function autosize(ta) { ta.style.height = 'auto'; ta.style.height = Math.max(ta.scrollHeight + 4, 60) + 'px'; }

// « 200 g de farine » tapé d'un bloc : quantité, unité et nom vont dans les bonnes cases.
function splitIngredient(block) {
  const n = $('.n-in', block), q = $('.q-in', block);
  const text = n.value.trim();
  if (text && !q.value.trim() && /^[\d½¼¾⅓⅔]|^(une?|deux|trois|quatre|cinq|six|douze)\s/i.test(text)) {
    const p = parseIngredient(text);
    if (p && p.qty !== null && p.name) {
      q.value = nf3.format(p.qty);
      $('.u-in', block).innerHTML = unitOptions(p.unit);
      n.value = p.name;
      if (p.note && !$('.note-in', block).value) $('.note-in', block).value = p.note;
    }
  }
  if (!block.dataset.manual) $('.c-in', block).value = guessCategory(n.value);
}

function collect() {
  const root = $('#screen-edit'), val = s => $(s, root).value;
  $$('[data-ing]', root).forEach(splitIngredient);
  return {
    name: val('#e-name').trim(),
    category: $('#e-cat .on', root)?.dataset.v || 'plat',
    origin: val('#e-origin').trim(),
    servings: Math.max(1, Math.min(60, parseInt(val('#e-serv'), 10) || 4)),
    difficulty: +($('#e-diff .on', root)?.dataset.v || 1),
    prepMin: parseMinutes(val('#e-prep')), cookMin: parseMinutes(val('#e-cook')), restMin: parseMinutes(val('#e-rest')),
    ingredients: $$('[data-ing]', root).map(b => {
      const name = $('.n-in', b).value.trim();
      return name && { qty: parseQtyInput($('.q-in', b).value), unit: $('.u-in', b).value, name: name.charAt(0).toUpperCase() + name.slice(1), note: $('.note-in', b).value.trim(), cat: $('.c-in', b).value };
    }).filter(Boolean),
    steps: $$('[data-step]', root).map(b => {
      const text = $('.s-in', b).value.trim();
      return text && { text, timer: parseMinutes($('.t-in', b).value) || null };
    }).filter(Boolean),
    notes: val('#e-notes').trim()
  };
}

function touch() {
  dirty = true;
  clearTimeout(draftTimer);
  const id = state.route.id || 'new';
  draftTimer = setTimeout(() => {
    if (state.route.name !== 'edit' || (state.route.id || 'new') !== id || !$('#edit-form')) return;
    // On évite de réorganiser une ligne en cours de frappe : le tri se fait en quittant la case.
    const active = document.activeElement?.closest?.('[data-ing]');
    if (active) { touch(); return; }
    storeDraft();
  }, 800);
}
function storeDraft() { try { localStorage.setItem(LS.draft, JSON.stringify({ id: state.route.id || 'new', at: Date.now(), data: collect() })); } catch { /* mémoire pleine */ } }
function clearDraft() { clearTimeout(draftTimer); localStorage.removeItem(LS.draft); dirty = false; }

// En quittant l'écran (bouton retour, appli mise en arrière-plan) : garder le brouillon.
export function leaveEditor() {
  if (dirty && $('#edit-form')) storeDraft();
  // Vider l'écran retire la case en cours de frappe, ce qui déclenche un dernier « change » :
  // on arrête donc le minuteur après, sinon il écraserait le brouillon plus tard.
  $('#screen-edit').innerHTML = '';
  clearTimeout(draftTimer);
  dirty = false;
}
document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'hidden' && state.route.name === 'edit' && dirty && $('#edit-form')) storeDraft(); });

async function saveRecipe() {
  if (!ready('recettes')) return;
  const data = collect();
  if (!data.name) { toast('Donnez un nom à la recette'); $('#e-name').focus(); return; }
  const id = state.route.id || newId(), existing = state.recipes.get(id), now = Date.now();
  const payload = { ...data, updatedAt: now };
  if (!existing) Object.assign(payload, { createdAt: now, createdBy: me(), favorite: false, ratings: {}, history: [] });
  const ops = [];
  if (editPhoto === 'remove') {
    Object.assign(payload, { thumb: null, photoV: null });
    ops.push({ type: 'delete', col: 'photos', id });
  } else if (editPhoto) {
    Object.assign(payload, { thumb: editPhoto.thumb, photoV: now });
    ops.push({ type: 'set', col: 'photos', id, data: { data: editPhoto.full, updatedAt: now } });
    photos.set(id, { v: now, data: editPhoto.full });
  }
  ops.push({ type: 'merge', col: 'recettes', id, data: payload });
  const buttons = $$('#screen-edit [data-act="save"]');
  buttons.forEach(b => { b.disabled = true; });
  if (!await save(ops)) { buttons.forEach(b => { b.disabled = false; }); return; }
  clearDraft();
  toast(existing ? 'Recette enregistrée' : 'Recette ajoutée au carnet');
  if (existing) goBack(url('r', id)); else go(url('r', id), { replace: true });
}

function cancelEdit() {
  if (!dirty) { goBack(afterEdit()); return; }
  openSheet(`<h2 class="sheet-title">Abandonner les modifications ?</h2><div class="sheet-actions">
    <button type="button" class="btn btn-primary btn-big" data-close>Non, continuer</button>
    <button type="button" class="btn btn-danger-outline btn-big" id="drop">Oui, abandonner</button></div>`, root => {
    $('#drop', root).addEventListener('click', () => { clearDraft(); closeSheet(() => goBack(afterEdit())); });
  });
}

function openPaste() {
  openSheet(`<h2 class="sheet-title">Coller des ingrédients</h2>
    <p class="hint">Un ingrédient par ligne.</p>
    <textarea id="paste-in" class="input" rows="7" placeholder="250 g de farine&#10;3 œufs&#10;50 cl de lait" aria-label="Liste d’ingrédients"></textarea>
    <div class="sheet-actions"><button type="button" class="btn btn-primary btn-big" id="paste-ok">Ajouter</button>
    <button type="button" class="btn btn-ghost btn-big" data-close>Annuler</button></div>`, root => {
    $('#paste-ok', root).addEventListener('click', () => {
      const list = parseIngredientList($('#paste-in', root).value);
      if (list.length) {
        $$('#e-ings [data-ing]').forEach(b => { if (!$('.n-in', b).value.trim()) b.remove(); });
        list.forEach(i => addIng(i, false));
        touch();
      }
      closeSheet();
    });
  });
}

// Photos réduites avant l'envoi : une fiche Firebase est limitée à 1 Mo.
async function readPhoto(file) {
  const src = URL.createObjectURL(file);
  try {
    const img = new Image();
    img.src = src;
    await img.decode();
    const draw = (max, square, quality) => {
      let sx = 0, sy = 0, sw = img.naturalWidth, sh = img.naturalHeight;
      if (square) { const s = Math.min(sw, sh); sx = (sw - s) / 2; sy = (sh - s) / 2; sw = sh = s; }
      const k = Math.min(1, max / Math.max(sw, sh));
      const c = document.createElement('canvas');
      c.width = Math.round(sw * k); c.height = Math.round(sh * k);
      const ctx = c.getContext('2d');
      ctx.fillStyle = '#fff';
      ctx.fillRect(0, 0, c.width, c.height);
      ctx.drawImage(img, sx, sy, sw, sh, 0, 0, c.width, c.height);
      return c.toDataURL('image/jpeg', quality);
    };
    let full = draw(1280, false, 0.72);
    if (full.length > 700000) full = draw(1024, false, 0.62);
    if (full.length > 700000) full = draw(800, false, 0.55);
    return { full, thumb: draw(240, true, 0.68) };
  } finally { setTimeout(() => URL.revokeObjectURL(src), 2000); }
}

// ---------- Mode cuisine : une étape par écran, écran allumé ----------

let wakeLock = null;
const showWake = () => { const el = $('#wake'); if (el) el.textContent = wakeLock ? 'L’écran reste allumé' : ''; };

async function keepAwake() {
  if (wakeLock || !('wakeLock' in navigator)) return;
  try {
    wakeLock = await navigator.wakeLock.request('screen');
    wakeLock.addEventListener('release', () => { wakeLock = null; showWake(); });
    if (state.route.name !== 'cook') leaveCook();
  } catch { /* batterie faible, ou refusé par le téléphone */ }
  showWake();
}

export function enterCook() {
  if (!cook || cook.id !== state.route.id) cook = { id: state.route.id, step: -1, checked: new Set() };
  renderCook();
  keepAwake();
}
export function leaveCook() { if (wakeLock) wakeLock.release().catch(() => {}); }

export function renderCook() {
  const box = $('#screen-cook'), r = state.recipes.get(cook && cook.id);
  if (!r) { box.innerHTML = `<div class="cook-top"><button type="button" class="icon-btn" data-act="back" aria-label="Quitter">✕</button></div>${recipesReady() ? emptyHtml('📖', 'Cette recette n’existe plus.') : loadingHtml()}`; return; }
  const steps = r.steps || [], f = factorFor(r);
  cook.step = Math.max(-1, Math.min(steps.length, cook.step));
  let main;
  if (cook.step === -1) {
    main = `<p class="cook-n">Avant de commencer</p><p>Sortez les ingrédients (${plural(servingsFor(r), 'personne', 'personnes')}) :</p>
      ${(r.ingredients || []).map((i, k) => `<button type="button" class="pick cook-ing ${cook.checked.has(k) ? 'on' : ''}" data-ck="${k}" aria-pressed="${cook.checked.has(k)}"><span class="box" aria-hidden="true">✓</span><span class="grow">${esc(formatIngredient(i, f))}</span></button>`).join('')}`;
  } else if (cook.step < steps.length) {
    const s = steps[cook.step], min = minutesOf(s);
    main = `<p class="cook-n">Étape ${cook.step + 1} sur ${steps.length}</p><p class="cook-text">${esc(s.text)}</p>
      ${min ? `<button type="button" class="btn btn-secondary btn-big cook-timer" data-timer="${cook.step}">⏱ Lancer le minuteur · ${formatDuration(min)}</button>` : ''}`;
  } else {
    main = `<p class="cook-text center">Bon appétit !</p><button type="button" class="btn btn-primary btn-big cook-timer" data-act="done">✅ On l’a cuisinée</button>`;
  }
  box.style.setProperty('--cook-size', (localStorage.getItem(LS.cookSize) || 30) + 'px');
  box.innerHTML = `<div class="cook-top">
      <button type="button" class="icon-btn" data-act="back" aria-label="Quitter le mode cuisine">✕</button>
      <div class="grow"><div class="cook-name">${esc(r.name)}</div><div id="wake" class="muted small"></div></div>
      <button type="button" class="icon-btn" data-act="ings" aria-label="Voir les ingrédients">🥕</button>
      <button type="button" class="icon-btn" data-size="-3" aria-label="Texte plus petit">A−</button>
      <button type="button" class="icon-btn" data-size="3" aria-label="Texte plus grand">A+</button></div>
    <div class="cook-progress"><div style="width:${Math.round((cook.step + 1) / (steps.length + 1) * 100)}%"></div></div>
    <div class="cook-main">${main}</div>
    <div class="cook-nav"><button type="button" class="btn btn-ghost" data-move="-1" ${cook.step < 0 ? 'disabled' : ''}>Retour</button>
      ${cook.step < steps.length ? `<button type="button" class="btn btn-primary" data-move="1">${cook.step < 0 ? 'Commencer' : cook.step === steps.length - 1 ? 'Terminer' : 'Suivant'}</button>` : '<button type="button" class="btn btn-secondary" data-act="back">Quitter</button>'}</div>`;
  showWake();
}

function moveStep(d) {
  const r = state.recipes.get(cook && cook.id);
  if (!r) return;
  const next = Math.max(-1, Math.min((r.steps || []).length, cook.step + d));
  if (next === cook.step) return;
  cook.step = next;
  vibrate(10);
  renderCook();
  window.scrollTo(0, 0);
}

// ---------- Minuteurs (continuent quand on change d'écran) ----------

let audio = null, alarmLoop = null, tick = null, barKey = '', alarmKey = '';
const saveTimers = () => localStorage.setItem(LS.timers, JSON.stringify(timers));
const remaining = t => t.paused ?? t.end - Date.now();
const clock = ms => {
  const s = Math.max(0, Math.ceil(ms / 1000)), h = Math.floor(s / 3600), m = Math.floor((s % 3600) / 60);
  return (h ? h + ':' + String(m).padStart(2, '0') : m) + ':' + String(s % 60).padStart(2, '0');
};

function unlockAudio() {
  try { audio = audio || new (window.AudioContext || window.webkitAudioContext)(); if (audio.state === 'suspended') audio.resume(); } catch { /* pas de son */ }
}

function ring() {
  vibrate([300, 150, 300]);
  if (!audio) return;
  for (const d of [0, 0.25, 0.5]) {
    const t = audio.currentTime + d, o = audio.createOscillator(), g = audio.createGain();
    o.frequency.value = 880;
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(0.6, t + 0.02);
    g.gain.exponentialRampToValueAtTime(0.0001, t + 0.2);
    o.connect(g).connect(audio.destination);
    o.start(t); o.stop(t + 0.22);
  }
}

function startTimer(r, i) {
  const min = minutesOf(r.steps[i]);
  unlockAudio();
  const label = `Étape ${i + 1} · ${r.name}`;
  if (timers.some(t => t.label === label && !t.done)) { toast('Ce minuteur tourne déjà'); return; }
  timers.push({ id: newId(), label, end: Date.now() + min * 60000, paused: null, done: false });
  toast(`⏱ Minuteur lancé : ${formatDuration(min)}`);
  tickTimers();
}

export function startTimers() {
  try { timers = JSON.parse(localStorage.getItem(LS.timers)) || []; } catch { timers = []; }
  tickTimers();
}

function tickTimers() {
  for (const t of timers) if (!t.done && t.paused == null && remaining(t) <= 0) t.done = true;
  const bar = $('#timer-bar'), key = timers.map(t => [t.id, t.end, t.done, t.paused].join()).join('|');
  document.body.classList.toggle('has-timers', timers.length > 0);
  bar.hidden = !timers.length;
  if (key !== barKey) {
    barKey = key;
    saveTimers();
    bar.innerHTML = timers.map(t => `<button type="button" class="tchip" data-tid="${t.id}"><b></b><span>${t.paused != null ? 'En pause · ' : ''}${esc(t.label)}</span></button>`).join('');
  }
  timers.forEach((t, i) => { bar.children[i].firstElementChild.textContent = clock(remaining(t)); });
  const clockEl = $('#t-clock');
  if (clockEl) { const t = timers.find(x => x.id === clockEl.dataset.id); if (t) clockEl.textContent = clock(remaining(t)); }
  alarm(timers.filter(t => t.done));
  clearTimeout(tick);
  if (timers.length) tick = setTimeout(tickTimers, 500);
}

function alarm(done) {
  const box = $('#alarm'), key = done.map(t => t.id).join('|');
  if (key === alarmKey) return;
  alarmKey = key;
  box.hidden = !done.length;
  clearInterval(alarmLoop);
  try { if (navigator.audioSession) navigator.audioSession.type = done.length ? 'playback' : 'auto'; } catch { /* iPhone ancien */ }
  if (!done.length) return;
  box.innerHTML = `<h2>C’est prêt !</h2><p>${done.map(t => esc(t.label)).join('<br>')}</p><button type="button" class="btn">Arrêter la sonnerie</button>`;
  $('button', box).onclick = () => { timers = timers.filter(t => !t.done); tickTimers(); };
  unlockAudio();
  ring();
  const until = Date.now() + 120000;
  alarmLoop = setInterval(() => { if (Date.now() < until) ring(); else clearInterval(alarmLoop); }, 1400);
}

function openTimer(id) {
  const draw = root => {
    const t = timers.find(x => x.id === id);
    if (!t) { closeSheet(); return; }
    root.innerHTML = `<h2 class="sheet-title">${esc(t.label)}</h2><div class="code-box" id="t-clock" data-id="${id}">${clock(remaining(t))}</div>
      <div class="row3"><button type="button" class="btn btn-secondary" data-add="1">+ 1 min</button><button type="button" class="btn btn-secondary" data-add="5">+ 5 min</button><button type="button" class="btn btn-secondary" data-pause>${t.paused != null ? 'Reprendre' : 'Pause'}</button></div>
      <div class="sheet-actions"><button type="button" class="btn btn-danger-outline btn-big" data-stop>Arrêter ce minuteur</button><button type="button" class="btn btn-primary btn-big" data-close>Fermer</button></div>`;
  };
  openSheet('', root => {
    draw(root);
    root.addEventListener('click', e => {
      const b = e.target.closest('button'), t = timers.find(x => x.id === id);
      if (!b || !t || b.dataset.close !== undefined) return;
      if (b.dataset.add) { if (t.paused != null) t.paused += b.dataset.add * 60000; else t.end += b.dataset.add * 60000; }
      else if (b.dataset.pause !== undefined) { if (t.paused != null) { t.end = Date.now() + t.paused; t.paused = null; } else t.paused = Math.max(0, remaining(t)); }
      else if (b.dataset.stop !== undefined) { timers = timers.filter(x => x !== t); tickTimers(); closeSheet(); return; }
      tickTimers();
      draw(root);
    });
  });
}

// ---------- Sauvegarde, exemples ----------

async function addExamples() {
  if (!ready('recettes')) return;
  const now = Date.now();
  await save(EXEMPLES.filter(x => !state.recipes.has(x.id)).map((x, i) => ({
    type: 'set', col: 'recettes', id: x.id, data: { ...strip(x), createdAt: now - i * 1000, updatedAt: now, createdBy: '', favorite: false, ratings: {}, history: [] }
  })));
}

// Même format de fichier que « Nos recettes ».
export async function exportRecipes() {
  if (!ready('recettes')) return;
  toast('Préparation du fichier…');
  const recipes = [];
  let lost = 0;
  for (const r of state.recipes.values()) {
    const photo = r.photoV ? await state.backend.getPhoto(r.id) : null;
    if (r.photoV && !photo) lost++;
    recipes.push(photo ? { ...r, photo } : { ...r });
  }
  const type = 'application/json', name = `recettes-${new Date().toISOString().slice(0, 10)}.json`;
  const blob = new Blob([JSON.stringify({ format: 'nos-recettes', version: 1, exportedAt: new Date().toISOString(), recipes }, null, 1)], { type });
  const file = new File([blob], name, { type });
  if (lost) toast(`Attention : ${plural(lost, 'photo n’a pas pu être lue', 'photos n’ont pas pu être lues')} (réseau ?)`, { duration: 7000 });
  if (navigator.canShare && navigator.canShare({ files: [file] })) {
    try { await navigator.share({ files: [file], title: 'Sauvegarde des recettes' }); return; } catch (e) { if (e.name === 'AbortError') return; }
  }
  const a = document.createElement('a');
  a.href = URL.createObjectURL(blob);
  a.download = name;
  a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 5000);
}

// N'ajoute que les recettes absentes du carnet : rien n'est écrasé.
export async function importRecipes(file) {
  if (!ready('recettes')) return;
  let list;
  try {
    const data = JSON.parse(await file.text());
    if (data.format !== 'nos-recettes') throw new Error('format');
    list = data.recipes.filter(r => r && r.name && r.id && !String(r.id).includes('/') && !state.recipes.has(String(r.id)));
  } catch { toast('Ce fichier n’est pas une sauvegarde de recettes'); return; }
  let n = 0;
  for (const { id, photo, ...data } of list) {
    const ops = [{ type: 'set', col: 'recettes', id: String(id), data }];
    if (photo) ops.unshift({ type: 'set', col: 'photos', id: String(id), data: { data: photo, updatedAt: Date.now() } });
    if (!await save(ops)) break;
    n++;
  }
  toast(n ? plural(n, 'recette ajoutée', 'recettes ajoutées') : 'Rien à ajouter : tout est déjà dans le carnet');
}

// ---------- Boutons des écrans ----------

export function bindRecettes() {
  $('#recipe-search').addEventListener('input', e => { home.q = e.target.value; renderRecettes(); });
  $('#screen-recettes').addEventListener('click', e => {
    const c = e.target.closest('[data-rcat]'), a = e.target.closest('[data-act]');
    if (c) { home.cat = c.dataset.rcat; renderRecettes(); }
    else if (a && a.dataset.act === 'examples') addExamples();
    else if (a && a.dataset.act === 'show-all') { home.showAll = true; renderRecettes(); }
  });
  $('#recipe-filters').addEventListener('change', e => { home[e.target.id === 'f-sort' ? 'sort' : 'origin'] = e.target.value; renderRecettes(); });

  $('#screen-recipe').addEventListener('click', e => {
    const t = e.target.closest('[data-act],[data-serv],[data-rate],[data-timer],[data-del-hist]');
    if (!t) return;
    const d = t.dataset, r = current();
    if (d.act === 'back') { goBack(HOME); return; }
    if (!r) return;
    if (d.serv) { servings.set(r.id, Math.max(1, Math.min(60, servingsFor(r) + +d.serv))); renderRecipe(); }
    else if (d.rate) rate(r, +d.rate);
    else if (d.timer) startTimer(r, +d.timer);
    else if (d.delHist) {
      const entry = (r.history || []).find(x => String(x.at) === d.delHist);
      if (!entry || !ready('recettes')) return;
      patchRecipe(r, { history: state.backend.arrayRemove(entry) }).then(ok => ok && toast('Date supprimée', { action: 'Annuler', onAction: () => patchRecipe(r, { history: state.backend.arrayUnion(entry) }) }));
    }
    else if (d.act === 'fav') patchRecipe(r, { favorite: !r.favorite });
    else if (d.act === 'menu') openMenu(r);
    else if (d.act === 'send-missing') sendMissing(r);
    else if (d.act === 'shopping') openShopping(r);
    else if (d.act === 'cook') go(url('cuisine', r.id));
    else if (d.act === 'cooked') openCooked(r);
  });

  const edit = $('#screen-edit');
  edit.addEventListener('submit', e => e.preventDefault());
  edit.addEventListener('click', e => {
    const t = e.target.closest('button');
    if (!t) return;
    const act = t.dataset.act;
    if (act === 'save') saveRecipe();
    else if (act === 'cancel') cancelEdit();
    else if (act === 'add-ing') { addIng(); touch(); }
    else if (act === 'add-step') { addStep(); touch(); }
    else if (act === 'paste') openPaste();
    else if (act === 'del-row') { t.closest('[data-ing],[data-step]').remove(); touch(); }
    else if (act === 'photo-remove') { editPhoto = 'remove'; renderEditor(collect()); }
    else if (act === 'draft-use') { if (offered) renderEditor(offered.data); }
    else if (act === 'draft-drop') { clearDraft(); $('#draft').remove(); }
    else if (t.dataset.origin) { $('#e-origin').value = t.dataset.origin; touch(); }
    else if (t.dataset.v) { $$('button', t.parentElement).forEach(b => b.classList.toggle('on', b === t)); touch(); }
  });
  edit.addEventListener('input', e => {
    if (e.target.tagName === 'TEXTAREA') autosize(e.target);
    if (e.target.classList.contains('s-in')) $('.t-in', e.target.closest('[data-step]')).placeholder = timerHint(e.target.value);
    touch();
  });
  edit.addEventListener('change', async e => {
    const el = e.target;
    if (el.id === 'e-photo') {
      if (!el.files[0]) return;
      toast('Préparation de la photo…');
      try { const p = await readPhoto(el.files[0]); if ($('#edit-form')) { editPhoto = p; renderEditor(collect()); } }
      catch { toast('Impossible de lire cette photo'); }
      return;
    }
    if (el.classList.contains('n-in')) splitIngredient(el.closest('[data-ing]'));
    if (el.classList.contains('c-in')) el.closest('[data-ing]').dataset.manual = '1';
    touch();
  });

  const screen = $('#screen-cook');
  screen.addEventListener('click', e => {
    const t = e.target.closest('button');
    keepAwake();
    if (!t) return;
    const r = state.recipes.get(cook && cook.id), d = t.dataset;
    if (d.act === 'back') { goBack(r ? url('r', r.id) : HOME); return; }
    if (!r) return;
    if (d.move) moveStep(+d.move);
    else if (d.timer) startTimer(r, +d.timer);
    else if (d.ck) { if (!cook.checked.delete(+d.ck)) cook.checked.add(+d.ck); renderCook(); }
    else if (d.act === 'done') openCooked(r);
    else if (d.size) {
      const v = Math.max(20, Math.min(48, +(localStorage.getItem(LS.cookSize) || 30) + +d.size));
      localStorage.setItem(LS.cookSize, v);
      screen.style.setProperty('--cook-size', v + 'px');
    } else if (d.act === 'ings') {
      const f = factorFor(r);
      openSheet(`<h2 class="sheet-title">Ingrédients (${plural(servingsFor(r), 'personne', 'personnes')})</h2><ul class="ing-list">${(r.ingredients || []).map(i => `<li><span class="ing-qty">${esc(formatAmount(i, f))}</span><span class="grow">${esc(nameOnly(i, f))}${i.note ? ` <span class="muted">(${esc(i.note)})</span>` : ''}</span></li>`).join('')}</ul>
        <div class="sheet-actions"><button type="button" class="btn btn-primary btn-big" data-close>Fermer</button></div>`);
    }
  });
  // Balayer vers la gauche ou la droite pour changer d'étape.
  let x0 = null, y0 = 0;
  screen.addEventListener('touchstart', e => { x0 = e.touches[0].clientX; y0 = e.touches[0].clientY; }, { passive: true });
  screen.addEventListener('touchend', e => {
    if (x0 === null) return;
    const dx = e.changedTouches[0].clientX - x0, dy = e.changedTouches[0].clientY - y0;
    x0 = null;
    if (!isSheetOpen() && Math.abs(dx) > 70 && Math.abs(dx) > Math.abs(dy) * 1.5) moveStep(dx < 0 ? 1 : -1);
  }, { passive: true });
  document.addEventListener('visibilitychange', () => {
    if (document.visibilityState !== 'visible') return;
    if (state.route.name === 'cook') keepAwake();
    tickTimers();
  });

  $('#timer-bar').addEventListener('click', e => { const t = e.target.closest('[data-tid]'); if (t) openTimer(t.dataset.tid); });
}
