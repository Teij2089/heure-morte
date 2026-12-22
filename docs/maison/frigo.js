// Notre maison — écran « Frigo » : inventaire du frigo, du congélateur et des placards.

import { normalize } from './logique/categories.js';
import {
  LOCATIONS, LOCATION_BY_ID, UNITS, FOOD_CATS, FOOD_BY_ID,
  guessFood, guessLocation, memoryKey, looseKey, capitalize, formatQty, unitStep, round3,
  addDays, daysLeft, expiryLevel, expiryLabel, expiryLong, byExpiry,
  habitFrom, findHabit, articleToStock, findOnList, planSend
} from './logique/produits.js';
import {
  state, $, $$, esc, newId, plural, strip, stockList, parseNum, vibrate, save, ready, toast,
  openSheet, closeSheet, emptyHtml, loadingHtml, deniedHtml, segHtml
} from './socle.js';

const HISTORY_DAYS = 60;      // les produits sortis sont affichés pendant 60 jours
const nf = new Intl.NumberFormat('fr-FR', { maximumFractionDigits: 3, useGrouping: false });
const ui = { filter: 'all', q: '', picks: { vite: new Set(), termines: new Set() } };

const isUrgent = it => ['red', 'orange'].includes(expiryLevel(it.expiry));
const foodOf = it => FOOD_BY_ID[it.category] || FOOD_BY_ID.autre;
const placeOf = it => LOCATION_BY_ID[it.location] || LOCATION_BY_ID.placard;
const onList = name => !!findOnList(state.articles, name);
export const urgentCount = () => stockList().filter(isUrgent).length;

function ago(ms) {
  const day = t => { const d = new Date(t); return Date.UTC(d.getFullYear(), d.getMonth(), d.getDate()); };
  const d = Math.round((day(Date.now()) - day(ms || 0)) / 86400000);
  return d <= 0 ? 'aujourd’hui' : d === 1 ? 'hier' : `il y a ${d} j`;
}

// ---------- Affichage ----------

export function renderFrigo() {
  const sub = state.route.sub || 'stock';
  const n = urgentCount();
  $('#frigo-seg').innerHTML = [['stock', '#/frigo', 'En stock'], ['vite', '#/frigo/vite', `À finir vite${n ? ` <b>${n}</b>` : ''}`], ['termines', '#/frigo/termines', 'Terminés']]
    .map(([k, h, l]) => `<button type="button" data-goto="${h}" class="${k === sub ? 'on' : ''}" aria-pressed="${k === sub}">${l}</button>`).join('');
  $('#stock-tools').hidden = sub !== 'stock';
  $('#btn-add-product').hidden = sub !== 'stock';
  const box = $('#frigo-list');
  if (state.denied.has('inventaire')) { $('#inbox').innerHTML = ''; box.innerHTML = deniedHtml(); return; }
  if (!state.loaded.has('inventaire')) { box.innerHTML = loadingHtml(); return; }
  if (sub === 'vite') renderSoon(box);
  else if (sub === 'termines') renderFinished(box);
  else renderStock(box);
}

// Articles cochés dans la liste de courses, pas encore rangés.
const inbox = () => [...state.articles.values()].filter(a => a.checked && !a.frigo && a.name);

function renderStock(box) {
  const waiting = inbox().length;
  $('#inbox').innerHTML = waiting ? `<div class="banner">🛍️ <b>${plural(waiting, 'article acheté', 'articles achetés')}</b> à ranger.
    <button type="button" class="btn btn-primary btn-big" data-act="inbox">Ranger les courses</button></div>` : '';

  const all = stockList();
  const at = id => it => placeOf(it).id === id;
  $('#stock-filters').innerHTML = [['all', 'Tout', all.length], ...LOCATIONS.map(l => [l.id, `${l.icon} ${l.label}`, all.filter(at(l.id)).length])]
    .map(([k, l, n]) => `<button type="button" class="chip ${ui.filter === k ? 'chip-on' : ''}" data-filter="${k}" aria-pressed="${ui.filter === k}">${esc(l)} <b>${n}</b></button>`).join('');

  if (!all.length) {
    box.innerHTML = emptyHtml('🧊', 'L’inventaire est vide.', 'Touchez <b>＋ Produit</b> pour noter ce qu’il y a dans le frigo, le congélateur et les placards. Les courses cochées peuvent aussi être rangées ici en un geste.');
    return;
  }
  const q = normalize(ui.q);
  const items = all
    .filter(it => ui.filter === 'all' || at(ui.filter)(it))
    .filter(it => !q || normalize(it.name + ' ' + foodOf(it).label).includes(q))
    .sort(byExpiry);
  if (!items.length) {
    box.innerHTML = `<div class="empty"><p class="muted">${q ? `Aucun produit pour « ${esc(ui.q)} ».` : 'Rien ici pour l’instant.'}</p></div>`;
    return;
  }
  box.innerHTML = LOCATIONS.map(loc => {
    const arr = items.filter(at(loc.id));
    return arr.length ? `<section class="cat"><h2 class="group-title"><span aria-hidden="true">${loc.icon}</span> ${esc(loc.label)} <span class="count">${arr.length}</span></h2>${arr.map(productHtml).join('')}</section>` : '';
  }).join('');
}

function productHtml(it) {
  const listed = onList(it.name);
  return `<div class="item lvl-${expiryLevel(it.expiry)}" data-id="${esc(it.id)}">
    <div class="item-top">
      <button type="button" class="item-open" data-act="edit" aria-label="Modifier ${esc(it.name)}">
        ${it.photo ? `<img class="item-photo" src="${esc(it.photo)}" alt="">` : ''}
        <span><span class="item-name">${esc(it.name)}</span><span class="item-meta">${foodOf(it).icon} ${esc(foodOf(it).label)}</span></span>
      </button>
      ${it.expiry ? `<span class="badge" title="${esc(expiryLong(it.expiry))}">${esc(expiryLabel(it.expiry))}</span>` : ''}
    </div>
    <div class="item-ctrl">
      <button type="button" class="mini" data-act="send" aria-label="${listed ? `${esc(it.name)} : déjà dans la liste de courses` : `Ajouter ${esc(it.name)} à la liste de courses`}">🛒${listed ? '<span class="on-list" aria-hidden="true">✓</span>' : ''}</button>
      <button type="button" class="mini mini-done" data-act="done" aria-label="${esc(it.name)} terminé">✓ Fini</button>
      <span class="item-qty"><button type="button" class="mini" data-act="minus" aria-label="Moins de ${esc(it.name)}">−</button>
      <span class="qty">${esc(formatQty(it.qty, it.unit))}</span>
      <button type="button" class="mini" data-act="plus" aria-label="Plus de ${esc(it.name)}">+</button></span>
    </div>
  </div>`;
}

const datedSoon = () => stockList().filter(it => { const d = daysLeft(it.expiry); return d !== null && d <= 7; }).sort(byExpiry);

function sendBar(picks, sendable, sendAct, allAct) {
  return `<div class="sticky-actions">
    <button type="button" class="btn btn-primary btn-big" data-act="${sendAct}" ${picks.size ? '' : 'disabled'}>🛒 Ajouter aux courses${picks.size ? ` (${picks.size})` : ''}</button>
    ${sendable ? `<button type="button" class="btn btn-ghost" data-act="${allAct}">${picks.size >= sendable ? 'Tout décocher' : 'Tout cocher'}</button>` : ''}
  </div>`;
}

function renderSoon(box) {
  const items = datedSoon(), picks = ui.picks.vite;
  for (const id of [...picks]) if (!state.stock.has(id)) picks.delete(id);
  if (!items.length) {
    box.innerHTML = emptyHtml('👍', 'Rien ne périme cette semaine.', 'Les produits à finir dans les 7 jours apparaîtront ici, les plus urgents en premier.');
    return;
  }
  const groups = [['Périmés', d => d < 0], ['Aujourd’hui', d => d === 0], ['Dans les 3 jours', d => d >= 1 && d <= 3], ['Dans la semaine', d => d >= 4]];
  box.innerHTML = `<button type="button" class="btn btn-secondary btn-big" data-goto="#/recettes/frigo">🍳 Des recettes pour les finir</button>
    <p class="hint">Cochez ce qu’il faudra racheter.</p>`
    + groups.map(([title, fn]) => {
      const arr = items.filter(it => fn(daysLeft(it.expiry)));
      return arr.length ? `<h2 class="group-title">${title} <span class="count">${arr.length}</span></h2>` + arr.map(it => `<div class="item lvl-${expiryLevel(it.expiry)}" data-id="${esc(it.id)}">
        <div class="item-top">
          <button type="button" class="pick ${picks.has(it.id) ? 'on' : ''}" data-pick="${esc(it.id)}" aria-pressed="${picks.has(it.id)}">
            <span class="box" aria-hidden="true">✓</span>
            <span class="grow"><span class="item-name">${esc(it.name)}</span><span class="item-meta">${esc(formatQty(it.qty, it.unit))} · ${placeOf(it).icon} ${esc(placeOf(it).one || placeOf(it).label)}${onList(it.name) ? ' · déjà dans la liste' : ''}</span></span>
          </button>
          <span class="badge">${esc(expiryLabel(it.expiry))}</span>
        </div>
        <div class="item-ctrl">
          <button type="button" class="mini" data-act="edit">Modifier</button><span class="grow"></span>
          <button type="button" class="mini mini-done" data-act="done">✓ Fini</button>
          <button type="button" class="mini" data-act="toss">Jeté</button>
        </div>
      </div>`).join('') : '';
    }).join('')
    + sendBar(picks, items.filter(it => !onList(it.name)).length, 'send-picks', 'pick-all');
}

// ---------- Produits terminés ----------

const REASONS = { fini: 'Terminé', jete: 'Jeté', cuisine: 'Cuisiné' };

function finishedGroups() {
  const limit = Date.now() - HISTORY_DAYS * 86400000;
  const groups = new Map();
  for (const e of state.history.values()) {
    if (!e.name || (e.at || 0) < limit) continue;
    const k = looseKey(e.name), g = groups.get(k);
    if (!g) groups.set(k, { key: k, last: e, count: 1 });
    else { g.count++; if (e.at > g.last.at) g.last = e; }
  }
  return [...groups.values()].sort((a, b) => b.last.at - a.last.at);
}

function renderFinished(box) {
  const groups = finishedGroups(), picks = ui.picks.termines;
  if (!groups.length) {
    box.innerHTML = emptyHtml('✅', 'Aucun produit terminé.', `Un produit marqué « Fini » reste ici ${HISTORY_DAYS} jours : pratique pour préparer les courses.`);
    return;
  }
  const inStock = new Set(stockList().map(it => looseKey(it.name)));
  box.innerHTML = '<p class="hint">Cochez ce qu’il faut racheter. ↩︎ remet un produit dans l’inventaire.</p>'
    + groups.map(g => {
      const e = g.last;
      const meta = [`${REASONS[e.reason] || 'Terminé'} ${ago(e.at)}`, g.count > 1 ? `${g.count} fois en ${HISTORY_DAYS} j` : '', inStock.has(g.key) ? 'encore en stock' : '', onList(e.name) ? 'déjà dans la liste' : ''];
      return `<div class="pick-row"><button type="button" class="pick ${picks.has(g.key) ? 'on' : ''}" data-hpick="${esc(g.key)}" aria-pressed="${picks.has(g.key)}">
        <span class="box" aria-hidden="true">✓</span><span class="grow"><span class="item-name">${esc(e.name)}</span><span class="item-meta">${esc(meta.filter(Boolean).join(' · '))}</span></span></button>
        <button type="button" class="mini" data-restore="${esc(e.id)}" aria-label="Remettre ${esc(e.name)} dans l’inventaire">↩︎</button></div>`;
    }).join('')
    + sendBar(picks, groups.filter(g => !onList(g.last.name)).length, 'send-hpicks', 'hpick-all');
}

export function historyEntry(it, reason, at = Date.now()) {
  return {
    id: newId(), name: it.name, qty: it.qty, unit: it.unit, location: it.location, category: it.category,
    expiry: it.expiry || null, reason, at, stockId: it.id
  };
}

async function finish(it, reason) {
  const e = historyEntry(it, reason);
  if (!await save([
    { type: 'delete', col: 'inventaire', id: it.id },
    { type: 'set', col: 'historique', id: e.id, data: strip(e) }
  ])) return;
  openFinished([it], reason, () => save([
    { type: 'set', col: 'inventaire', id: it.id, data: strip(it) },
    { type: 'delete', col: 'historique', id: e.id }
  ]).then(ok => ok && toast('Remis dans l’inventaire')));
}

// « Terminé ! Ajouter aux courses ? »
export function openFinished(items, reason, undo) {
  const toAdd = items.filter(it => !onList(it.name));
  const names = items.map(it => `<b>${esc(it.name)}</b>`).join(', ');
  openSheet(`<h2 class="sheet-title">${reason === 'jete' ? 'Produit jeté' : items.length > 1 ? 'Produits terminés' : 'Produit terminé'}</h2>
    <p>${names} : sorti${items.length > 1 ? 's' : ''} de l’inventaire.${toAdd.length ? ' Faut-il en racheter ?' : ' Déjà dans la liste de courses.'}</p>
    <div class="sheet-actions">
      ${toAdd.length ? `<button type="button" class="btn btn-primary btn-big" id="fin-add">🛒 Ajouter aux courses${toAdd.length > 1 ? ` (${toAdd.length})` : ''}</button>` : ''}
      <button type="button" class="btn ${toAdd.length ? 'btn-secondary' : 'btn-primary'} btn-big" data-close>${toAdd.length ? 'Non merci' : 'OK'}</button>
      <button type="button" class="btn btn-ghost btn-big" id="fin-undo">↩︎ Annuler</button>
    </div>`, root => {
    $('#fin-add', root)?.addEventListener('click', () => closeSheet(() => sendProducts(toAdd)));
    $('#fin-undo', root).addEventListener('click', () => closeSheet(undo));
  });
}

async function restore(id) {
  const e = state.history.get(id);
  if (!e) return;
  const { id: hid, reason, at, stockId, ...rest } = e;
  const now = Date.now();
  const ok = await save([
    { type: 'set', col: 'inventaire', id: stockId && !state.stock.has(stockId) ? stockId : newId(), data: { ...rest, photo: null, createdAt: now, updatedAt: now } },
    { type: 'delete', col: 'historique', id: hid }
  ]);
  if (ok) toast(`« ${e.name} » remis dans l’inventaire`);
}

function changeQty(it, dir) {
  const step = unitStep(it.unit, dir < 0 ? it.qty - 1e-9 : it.qty);
  const next = round3((Number(it.qty) || 0) + dir * step);
  vibrate(10);
  if (next <= 0) finish(it, 'fini');
  else save([{ type: 'update', col: 'inventaire', id: it.id, data: { qty: next, updatedAt: Date.now() } }]);
}

// ---------- Frigo → courses (sans doublon) ----------

export async function sendProducts(products) {
  if (!ready('articles', 'memoire')) return;
  const { adds, skipped } = planSend(products, { articles: state.articles, memory: state.memory, newId });
  if (!adds.length) {
    toast(skipped.length === 1 ? `« ${skipped[0].name} » est déjà dans la liste de courses` : 'Tout est déjà dans la liste de courses');
    return;
  }
  ui.picks.vite.clear();
  ui.picks.termines.clear();
  if (!await save(adds.map(a => ({ type: 'set', col: 'articles', id: a.id, data: strip(a) })))) return;
  toast(`🛒 ${adds.length === 1 ? `« ${adds[0].name} » ajouté` : `${adds.length} articles ajoutés`} aux courses${skipped.length ? ` (${skipped.length} déjà dedans)` : ''}`, {
    action: 'Annuler', onAction: () => save(adds.map(a => ({ type: 'delete', col: 'articles', id: a.id })))
  });
}

// ---------- Courses → frigo ----------

// rows : [{ a: article, loc?: emplacement choisi }]
export async function storeArticles(rows) {
  if (!ready('inventaire', 'habitudes')) return false;
  const now = Date.now(), ops = [];
  let last = null;
  for (const { a, loc } of rows) {
    const habit = findHabit(state.habits, a.name);
    const stock = articleToStock(a, { habit, id: newId(), now });
    if (loc) stock.location = loc;
    last = stock;
    ops.push({ type: 'set', col: 'inventaire', id: stock.id, data: strip(stock) },
      { type: 'update', col: 'articles', id: a.id, data: { frigo: stock.id, updatedAt: now } },
      { type: 'merge', col: 'habitudes', id: memoryKey(stock.name), data: habitFrom(stock, habit) });
  }
  const ok = await save(ops);
  if (ok) toast(rows.length === 1 ? `🧊 « ${last.name} » rangé : ${(placeOf(last).one || placeOf(last).label).toLowerCase()}` : `🧊 ${rows.length} produits rangés`);
  return ok;
}

function openInbox() {
  const rows = inbox().sort((a, b) => String(a.name).localeCompare(String(b.name), 'fr'))
    .map(a => ({ a, on: true, loc: articleToStock(a, { habit: findHabit(state.habits, a.name) }).location }));
  if (!rows.length) return;
  openSheet(`<h2 class="sheet-title">Ranger les courses</h2>
    <p class="hint">Vérifiez où va chaque article. Décochez ce qui ne se range pas ici. Les dates de péremption s’ajoutent ensuite, si vous voulez.</p>
    ${rows.map((r, i) => `<div class="use-row" data-i="${i}">
      <label class="check-line"><input type="checkbox" checked><span><b>${esc(r.a.name)}</b> <span class="muted small">${esc(r.a.detail || (r.a.qty > 1 ? '× ' + nf.format(r.a.qty) : ''))}</span></span></label>
      ${segHtml('loc', r.loc, LOCATIONS.map(l => [l.id, `${l.icon} ${esc(l.one || l.label)}`]))}</div>`).join('')}
    <div class="sheet-actions sheet-sticky"><button type="button" class="btn btn-primary btn-big" id="in-ok">Ranger (${rows.length})</button></div>
    <div class="sheet-actions">
      <button type="button" class="btn btn-ghost btn-big" id="in-ignore">Ne plus proposer ces articles</button>
      <button type="button" class="btn btn-ghost btn-big" data-close>Plus tard</button>
    </div>`, root => {
    const chosen = () => rows.filter(r => r.on);
    root.addEventListener('click', e => {
      const b = e.target.closest('[data-loc]');
      if (!b) return;
      rows[+b.closest('.use-row').dataset.i].loc = b.dataset.loc;
      $$('[data-loc]', b.parentElement).forEach(x => x.classList.toggle('on', x === b));
    });
    root.addEventListener('change', e => {
      rows[+e.target.closest('.use-row').dataset.i].on = e.target.checked;
      $('#in-ok', root).textContent = `Ranger (${chosen().length})`;
      $('#in-ok', root).disabled = !chosen().length;
    });
    $('#in-ok', root).addEventListener('click', () => closeSheet(() => storeArticles(chosen())));
    $('#in-ignore', root).addEventListener('click', () => closeSheet(async () => {
      const ok = await save(rows.map(r => ({ type: 'update', col: 'articles', id: r.a.id, data: { frigo: 'ignore', updatedAt: Date.now() } })));
      if (ok) toast('Ces articles ne seront plus proposés');
    }));
  });
}

// ---------- Fenêtre : ajouter ou modifier un produit ----------

function readPhoto(file) {
  return new Promise((resolve, reject) => {
    const url = URL.createObjectURL(file), img = new Image();
    img.onload = () => {
      const k = Math.min(1, 360 / Math.max(img.naturalWidth, img.naturalHeight));
      const c = document.createElement('canvas');
      c.width = Math.max(1, Math.round(img.naturalWidth * k));
      c.height = Math.max(1, Math.round(img.naturalHeight * k));
      c.getContext('2d').drawImage(img, 0, 0, c.width, c.height);
      URL.revokeObjectURL(url);
      resolve(c.toDataURL('image/jpeg', 0.72));
    };
    img.onerror = () => { URL.revokeObjectURL(url); reject(new Error('photo')); };
    img.src = url;
  });
}

function knownProducts(q) {
  const k = normalize(q);
  return [...state.habits.values()]
    .filter(h => h.name && (!k || normalize(h.name).includes(k)) && normalize(h.name) !== k)
    .sort((a, b) => (k ? normalize(b.name).startsWith(k) - normalize(a.name).startsWith(k) : 0) || (b.count || 0) - (a.count || 0) || (b.lastUsed || 0) - (a.lastUsed || 0))
    .slice(0, 8);
}

function openProduct({ item = null, name = '' } = {}) {
  const f = item ? { ...item } : { name: capitalize(name), qty: 1, unit: 'piece', location: LOCATION_BY_ID[ui.filter] ? ui.filter : null, expiry: null, category: null, photo: null };
  const touched = { cat: !!item, loc: !!f.location, unit: !!item };
  let habit = null;
  const guess = () => {
    if (item) return;
    habit = findHabit(state.habits, f.name);
    if (!touched.cat) f.category = (habit && habit.category) || guessFood(f.name);
    if (!touched.loc) f.location = (habit && habit.location) || guessLocation(f.name, f.category);
    if (!touched.unit && habit) { f.unit = habit.unit || f.unit; f.qty = habit.qty || f.qty; }
  };
  guess();
  const dates = () => {
    const opts = [['', 'Sans date'], [addDays(3), '+ 3 jours'], [addDays(7), '+ 1 semaine'], [addDays(30), '+ 1 mois']];
    if (habit && habit.shelfDays && ![3, 7, 30].includes(habit.shelfDays)) opts.splice(1, 0, [addDays(habit.shelfDays), `Comme d’habitude (+ ${habit.shelfDays} j)`]);
    return opts.map(([v, l]) => `<button type="button" class="chip ${(f.expiry || '') === v ? 'chip-on' : ''}" data-date="${v}">${l}</button>`).join('');
  };
  const known = () => item ? '' : knownProducts(f.name).map(h => `<button type="button" class="chip" data-habit="${esc(h.id)}">${esc(h.name)}</button>`).join('');
  const photo = () => `<label class="photo-pick photo-small">${f.photo ? `<img src="${esc(f.photo)}" alt="">` : '📷'} <span>${f.photo ? 'Changer la photo' : 'Prendre ou choisir une photo'}</span><input type="file" id="p-photo" accept="image/*"></label>
    ${f.photo ? '<button type="button" class="btn btn-ghost" data-photo-del>Retirer la photo</button>' : ''}`;

  openSheet(`<form id="p-form" autocomplete="off">
    <h2 class="sheet-title">${item ? 'Modifier le produit' : 'Ajouter un produit'}</h2>
    <label class="label" for="p-name">Produit</label>
    <input id="p-name" class="input" value="${esc(f.name)}" placeholder="ex. Yaourts nature, steak haché…" autocapitalize="sentences" enterkeyhint="done">
    <div class="wrap" id="p-known"></div>
    <span class="label">Quantité</span>
    <div class="stepper">
      <button type="button" class="btn btn-ghost" data-qstep="-1" aria-label="Moins">−</button>
      <input id="p-qty" class="input" inputmode="decimal" aria-label="Quantité">
      <button type="button" class="btn btn-ghost" data-qstep="1" aria-label="Plus">+</button>
    </div>
    <div class="seg-gap">${segHtml('unit', f.unit, UNITS.map(u => [u.id, esc(u.many)]))}</div>
    <span class="label">Où ?</span>
    ${segHtml('loc', f.location, LOCATIONS.map(l => [l.id, `${l.icon} ${esc(l.one || l.label)}`]), 'seg-big')}
    <label class="label" for="p-expiry">Date de péremption (facultatif)</label>
    <div class="wrap" id="p-dates"></div>
    <input id="p-expiry" class="input" type="date" value="${esc(f.expiry || '')}">
    <span class="label">Catégorie</span>
    <div class="cat-grid">${FOOD_CATS.map(c => `<button type="button" class="cat-opt" data-cat="${c.id}"><span aria-hidden="true">${c.icon}</span>${esc(c.label)}</button>`).join('')}</div>
    <span class="label">Photo (facultatif)</span>
    <div id="p-photo-box">${photo()}</div>
    <div class="sheet-actions sheet-sticky"><button type="submit" class="btn btn-primary btn-big">${item ? 'Enregistrer' : 'Ajouter à l’inventaire'}</button></div>
    <div class="sheet-actions">
      ${item ? `<button type="button" class="btn btn-secondary btn-big" data-do="send">🛒 Ajouter aux courses</button>
      <div class="row2"><button type="button" class="btn btn-secondary" data-do="fini">✓ Fini</button><button type="button" class="btn btn-secondary" data-do="jete">Jeté</button></div>
      <button type="button" class="btn btn-danger-outline btn-big" data-do="delete">Supprimer (erreur de saisie)</button>` : ''}
      <button type="button" class="btn btn-ghost btn-big" data-close>Annuler</button>
    </div>
  </form>`, root => {
    const nameEl = $('#p-name', root), qtyEl = $('#p-qty', root), expEl = $('#p-expiry', root);
    const sync = ({ qty = true } = {}) => {
      for (const [attr, val] of [['unit', f.unit], ['loc', f.location], ['cat', f.category]]) $$(`[data-${attr}]`, root).forEach(b => b.classList.toggle('on', b.dataset[attr] === val));
      if (qty) qtyEl.value = nf.format(f.qty);
      $('#p-dates', root).innerHTML = dates();
      $('#p-known', root).innerHTML = known();
    };
    sync();
    if (!f.name) setTimeout(() => nameEl.focus(), 250);
    root.addEventListener('input', e => {
      if (e.target === nameEl) { f.name = nameEl.value; guess(); sync(); }
      else if (e.target === qtyEl) { const v = parseNum(qtyEl.value); if (v > 0) { f.qty = v; touched.unit = true; } }
      else if (e.target === expEl) { f.expiry = expEl.value || null; sync({ qty: false }); }
    });
    root.addEventListener('change', async e => {
      if (e.target.id !== 'p-photo' || !e.target.files[0]) return;
      try { f.photo = await readPhoto(e.target.files[0]); $('#p-photo-box', root).innerHTML = photo(); }
      catch { toast('Impossible de lire cette photo'); }
    });
    root.addEventListener('click', e => {
      const b = e.target.closest('button');
      if (!b) return;
      const d = b.dataset;
      if (d.qstep) {
        const step = unitStep(f.unit, +d.qstep < 0 ? f.qty - 1e-9 : f.qty);
        f.qty = Math.max(step, round3(f.qty + +d.qstep * step));
        touched.unit = true;
      } else if (d.unit) {
        const from = f.unit;
        f.unit = d.unit;
        touched.unit = true;
        if ((from === 'kg' && f.unit === 'g') || (from === 'l' && f.unit === 'ml')) f.qty = round3(f.qty * 1000);
        else if ((from === 'g' && f.unit === 'kg') || (from === 'ml' && f.unit === 'l')) f.qty = round3(f.qty / 1000);
        else if (['g', 'ml'].includes(f.unit) && f.qty < 10) f.qty = f.unit === 'g' ? 250 : 500;
        else if (['piece', 'paquet'].includes(f.unit) && f.qty > 50) f.qty = 1;
      } else if (d.loc) { f.location = d.loc; touched.loc = true; }
      else if (d.cat) { f.category = d.cat; touched.cat = true; }
      else if (d.date !== undefined) { f.expiry = d.date || null; expEl.value = d.date; }
      else if (d.habit) {
        const h = state.habits.get(d.habit);
        if (!h) return;
        f.name = nameEl.value = h.name;
        touched.cat = touched.loc = touched.unit = false;
        guess();
      } else if (d.photoDel !== undefined) { f.photo = null; $('#p-photo-box', root).innerHTML = photo(); }
      else if (d.do) {
        closeSheet(() => d.do === 'send' ? sendProducts([item]) : d.do === 'delete' ? removeProduct(item) : finish(item, d.do));
        return;
      } else return;
      sync();
    });
    $('#p-form', root).addEventListener('submit', e => {
      e.preventDefault();
      f.name = capitalize(nameEl.value);
      const q = parseNum(qtyEl.value);
      if (q > 0) f.qty = round3(q);
      f.expiry = expEl.value || null;
      if (!f.name) { nameEl.focus(); return; }
      if (!ready('inventaire', 'habitudes')) return;
      closeSheet(() => saveProduct(f, item));
    });
  });
}

async function saveProduct(f, item) {
  const now = Date.now();
  const data = { name: f.name, qty: f.qty, unit: f.unit, location: f.location, category: f.category, expiry: f.expiry || null, photo: f.photo || null, updatedAt: now };
  const prev = findHabit(state.habits, f.name);
  const habit = habitFrom(data, prev);
  if (item) habit.count = (prev && prev.count) || 1;
  const ops = [{ type: 'merge', col: 'habitudes', id: memoryKey(f.name), data: habit }];
  if (item) {
    ops.push({ type: 'update', col: 'inventaire', id: item.id, data });
    await save(ops);
    return;
  }
  // Même produit, même endroit, même unité et même date : on additionne.
  const same = stockList().find(it => looseKey(it.name) === looseKey(f.name) && it.location === f.location && it.unit === f.unit && (it.expiry || null) === data.expiry);
  const total = same ? round3(same.qty + f.qty) : f.qty;
  ops.push(same
    ? { type: 'update', col: 'inventaire', id: same.id, data: { qty: total, updatedAt: now, ...(data.photo ? { photo: data.photo } : {}) } }
    : { type: 'set', col: 'inventaire', id: newId(), data: { ...data, source: 'frigo', createdAt: now } });
  if (await save(ops)) toast(same ? `« ${same.name} » : ${formatQty(total, f.unit)} en tout` : `« ${f.name} » ajouté`);
}

async function removeProduct(item) {
  if (await save([{ type: 'delete', col: 'inventaire', id: item.id }])) toast(`« ${item.name} » supprimé`, { action: 'Annuler', onAction: () => save([{ type: 'set', col: 'inventaire', id: item.id, data: strip(item) }]) });
}

export function openHabits() {
  const list = [...state.habits.values()].filter(h => h.name).sort((a, b) => a.name.localeCompare(b.name, 'fr'));
  openSheet(`<h2 class="sheet-title">Produits mémorisés</h2>
    <p class="hint">Emplacement, quantité et durée de conservation habituels. ✕ pour oublier un produit.</p>
    <ul class="mem-list">${list.map(h => `<li><div><b>${esc(h.name)}</b><br><span class="muted small">${esc([LOCATION_BY_ID[h.location]?.one || LOCATION_BY_ID[h.location]?.label, h.shelfDays ? `se garde environ ${h.shelfDays} j` : ''].filter(Boolean).join(' · '))}</span></div>
      <button type="button" class="del" data-forget="${esc(h.id)}" aria-label="Oublier ${esc(h.name)}">✕</button></li>`).join('')}</ul>
    <div class="sheet-actions"><button type="button" class="btn btn-ghost btn-big" data-close>Fermer</button></div>`, root => {
    root.addEventListener('click', async e => {
      const b = e.target.closest('[data-forget]');
      if (b && await save([{ type: 'delete', col: 'habitudes', id: b.dataset.forget }])) b.closest('li').remove();
    });
  });
}

// ---------- Boutons de l'écran ----------

const toggleIn = (set, k) => { if (set.has(k)) set.delete(k); else set.add(k); renderFrigo(); };
const toggleAll = (set, keys) => { const all = set.size >= keys.length; set.clear(); if (!all) keys.forEach(k => set.add(k)); renderFrigo(); };

export function bindFrigo() {
  $('#stock-search').addEventListener('input', e => { ui.q = e.target.value; renderFrigo(); });
  $('#btn-add-product').addEventListener('click', () => openProduct({ name: ui.q }));
  $('#screen-frigo').addEventListener('click', e => {
    const t = e.target.closest('[data-act],[data-filter],[data-pick],[data-hpick],[data-restore]');
    if (!t) return;
    const d = t.dataset;
    if (d.filter) { ui.filter = d.filter; renderFrigo(); return; }
    if (d.pick) { toggleIn(ui.picks.vite, d.pick); return; }
    if (d.hpick) { toggleIn(ui.picks.termines, d.hpick); return; }
    if (d.restore) { restore(d.restore); return; }
    if (d.act === 'inbox') openInbox();
    else if (d.act === 'send-picks') sendProducts([...ui.picks.vite].map(x => state.stock.get(x)).filter(Boolean));
    else if (d.act === 'pick-all') toggleAll(ui.picks.vite, datedSoon().filter(x => !onList(x.name)).map(x => x.id));
    else if (d.act === 'send-hpicks') sendProducts(finishedGroups().filter(g => ui.picks.termines.has(g.key)).map(g => g.last));
    else if (d.act === 'hpick-all') toggleAll(ui.picks.termines, finishedGroups().filter(g => !onList(g.last.name)).map(g => g.key));
    const it = state.stock.get(t.closest('[data-id]')?.dataset.id);
    if (!it) return;
    if (d.act === 'edit') openProduct({ item: it });
    else if (d.act === 'plus') changeQty(it, 1);
    else if (d.act === 'minus') changeQty(it, -1);
    else if (d.act === 'done') finish(it, 'fini');
    else if (d.act === 'toss') finish(it, 'jete');
    else if (d.act === 'send') sendProducts([it]);
  });
}
