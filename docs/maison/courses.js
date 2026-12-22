// Notre maison — écran « Courses » : la liste partagée, par rayon, avec prix et magasins.

import { CATEGORIES, CATEGORY_BY_ID, guessCategory, normalize } from './logique/categories.js';
import { memoryKey, capitalize, findOnList } from './logique/produits.js';
import {
  LS, state, $, $$, esc, newId, plural, strip, vibrate, save, ready, toast, openSheet, closeSheet,
  emptyHtml, loadingHtml, deniedHtml
} from './socle.js';
import { storeArticles } from './frigo.js';

const NO_STORE = ' sans';            // clé interne pour « sans magasin » (un nom de magasin ne commence jamais par une espace)
let storeFilter = null;           // null = tous les magasins

const euro = new Intl.NumberFormat('fr-FR', { style: 'currency', currency: 'EUR' });
const num = new Intl.NumberFormat('fr-FR', { maximumFractionDigits: 2 });
const eur = v => euro.format(v || 0);
const hasPrice = x => typeof x.price === 'number';
const lineTotal = it => (hasPrice(it) ? it.price * (it.qty || 1) : 0);
const cleanStore = s => String(s || '').trim().replace(/\s+/g, ' ');
const storeKey = s => cleanStore(s).toLowerCase() || NO_STORE;
const articles = () => [...state.articles.values()];
const proposeFridge = () => localStorage.getItem(LS.fridge) !== '0' && !state.denied.has('inventaire');
const priceAndStore = m => [hasPrice(m) ? eur(m.price) : '', m.store || ''].filter(Boolean).join(' · ');

function parsePrice(text) {
  const v = parseFloat(String(text ?? '').replace(/[€\s]/g, '').replace(',', '.'));
  return Number.isFinite(v) && v >= 0 ? Math.round(v * 100) / 100 : null;
}

function parseQty(text) {
  const v = parseFloat(String(text).replace(/\s/g, '').replace(',', '.'));
  return Number.isFinite(v) && v > 0 ? Math.round(v * 100) / 100 : 1;
}

// ---------- Actions sur la liste ----------

const memoryFor = name => state.memory.get(memoryKey(name)) || null;

// Retient le dernier prix, magasin et rayon de l'article (collection « memoire »).
function rememberOp(it, isNew) {
  const d = { name: it.name, category: it.category, qty: it.qty || 1, lastUsed: Date.now() };
  if (hasPrice(it)) d.price = it.price;
  if (cleanStore(it.store)) d.store = cleanStore(it.store);
  if (isNew) d.count = state.backend.increment(1);
  return { type: 'merge', col: 'memoire', id: memoryKey(it.name), data: d };
}

function addArticle({ name, qty, price, store, category, detail }) {
  if (!ready('articles')) return Promise.resolve(false);
  const now = Date.now();
  const it = {
    name: capitalize(name),
    qty: qty || 1,
    price: price ?? null,
    store: cleanStore(store),
    category: category || guessCategory(name),
    detail: String(detail || '').trim(),
    checked: false,
    createdAt: now,
    updatedAt: now
  };
  return save([{ type: 'set', col: 'articles', id: newId(), data: it }, rememberOp(it, true)]);
}

async function addKnown(m, name = m.name) {
  if (!ready('articles')) return;
  const existing = findOnList(state.articles, name);
  if (existing) { toast(`« ${existing.name} » est déjà dans la liste`); return; }
  if (await addArticle({ ...m, name, detail: '' })) toast(`« ${capitalize(name)} » ajouté`);
}

// Article demandé par une autre application du site (« ?ajouter=Nom », ex. « Mon cycle »).
export function addByName(name) { return addKnown(memoryFor(name) || {}, name); }

function toggle(it) {
  vibrate(12);
  save([{ type: 'update', col: 'articles', id: it.id, data: { checked: !it.checked, updatedAt: Date.now() } }]);
  if (!it.checked && !it.frigo && proposeFridge()) {
    toast(`✓ ${it.name}`, { action: '🧊 Ranger au frigo', onAction: () => {
      const cur = state.articles.get(it.id);
      if (cur && !cur.frigo) storeArticles([{ a: cur }]);
    } });
  }
}

async function removeArticles(list, message) {
  if (!await save(list.map(it => ({ type: 'delete', col: 'articles', id: it.id })))) return;
  toast(message, { action: 'Annuler', onAction: () => save(list.map(it => ({ type: 'set', col: 'articles', id: it.id, data: strip(it) }))) });
}

// ---------- Calculs ----------

const visible = () => articles().filter(it => storeFilter === null || storeKey(it.store) === storeFilter);

function storeSummary() {
  const map = new Map();
  for (const it of articles()) {
    const k = storeKey(it.store);
    if (!map.has(k)) map.set(k, { key: k, name: k === NO_STORE ? 'Sans magasin' : cleanStore(it.store), total: 0, cart: 0, count: 0 });
    const s = map.get(k);
    s.total += lineTotal(it);
    s.count++;
    if (it.checked) s.cart += lineTotal(it);
  }
  return [...map.values()].sort((a, b) => (a.key === NO_STORE) - (b.key === NO_STORE) || b.total - a.total || a.name.localeCompare(b.name, 'fr'));
}

function knownStores() {
  const set = new Map();
  const add = s => { const c = cleanStore(s); if (c && !set.has(c.toLowerCase())) set.set(c.toLowerCase(), c); };
  articles().forEach(it => add(it.store));
  [...state.memory.values()].sort((a, b) => (b.count || 0) - (a.count || 0)).forEach(m => add(m.store));
  return [...set.values()].slice(0, 12);
}

// ---------- Affichage ----------

export function renderCourses() {
  const stores = storeSummary();
  if (storeFilter !== null && !stores.some(s => s.key === storeFilter)) storeFilter = null;
  renderTotals();
  renderStores(stores);
  renderList();
  renderSuggestions();
}

function renderTotals() {
  const items = visible();
  const sum = list => list.reduce((s, it) => s + lineTotal(it), 0);
  const left = items.filter(it => !it.checked).length;
  const noPrice = items.filter(it => !hasPrice(it)).length;
  const cart = sum(items.filter(it => it.checked));
  $('#total-label').textContent = storeFilter === null ? 'Total estimé' : 'Total du magasin';
  $('#total-value').textContent = eur(sum(items));
  $('#total-sub').textContent = !items.length ? 'Liste vide' : [
    left ? `${left} à prendre` : 'tout est pris 🎉',
    cart > 0 ? `caddie ${eur(cart)}` : '',
    noPrice ? `${noPrice} sans prix` : ''
  ].filter(Boolean).join(' · ');
}

function renderStores(stores) {
  const box = $('#store-chips');
  box.hidden = !stores.some(s => s.key !== NO_STORE);
  if (box.hidden) return;
  const chip = (key, label, amount) => `<button type="button" class="chip ${storeFilter === key ? 'chip-on' : ''}" data-store="${key === null ? '' : esc(key)}" aria-pressed="${storeFilter === key}">${esc(label)} <b>${eur(amount)}</b></button>`;
  box.innerHTML = chip(null, 'Tous', stores.reduce((s, x) => s + x.total, 0)) + stores.map(s => chip(s.key, s.name, s.total)).join('');
}

function renderList() {
  const box = $('#courses-list');
  if (state.denied.has('articles')) { box.innerHTML = deniedHtml(); return; }
  if (!state.loaded.has('articles')) { box.innerHTML = loadingHtml(); return; }
  if (!state.articles.size) {
    const nothing = state.loaded.has('memoire') && !state.memory.size && !state.stock.size && !state.recipes.size;
    box.innerHTML = emptyHtml('🛒', 'La liste est vide.', 'Tapez un article en bas de l’écran, ou touchez ⭐ pour retrouver vos articles habituels.')
      + (nothing ? `<p class="banner">Vous aviez déjà une liste ? Vérifiez le code familial dans les réglages : ici, c’est <b>${esc(state.family)}</b>.</p>` : '');
    return;
  }
  const byCat = new Map(CATEGORIES.map(c => [c.id, []]));
  for (const it of visible()) (byCat.get(it.category) || byCat.get('autre')).push(it);
  let html = '';
  for (const cat of CATEGORIES) {
    const arr = byCat.get(cat.id);
    if (!arr.length) continue;
    arr.sort((a, b) => (!!a.checked - !!b.checked) || String(a.name).localeCompare(String(b.name), 'fr'));
    const left = arr.filter(i => !i.checked).length;
    html += `<section class="cat"><h2 class="group-title"><span aria-hidden="true">${cat.icon}</span> ${esc(cat.label)} <span class="count">${left || '✓'}</span></h2>${arr.map(articleHtml).join('')}</section>`;
  }
  const checked = articles().filter(i => i.checked).length;
  if (checked) html += `<button type="button" class="btn btn-secondary btn-big clear-btn" data-act="clear">Vider les articles cochés (${checked})</button>`;
  box.innerHTML = html;
}

function articleHtml(it) {
  const q = it.qty || 1;
  const meta = [];
  if (it.detail) meta.push(it.detail);
  if (q !== 1) meta.push(hasPrice(it) ? `${num.format(q)} × ${eur(it.price)}` : `× ${num.format(q)}`);
  if (it.store && storeFilter === null) meta.push(it.store);
  if (Array.isArray(it.recettes) && it.recettes.length) meta.push('🍳 ' + it.recettes.map(r => r && r.name).filter(Boolean).join(', '));
  if (it.frigo && it.frigo !== 'ignore') meta.push('🧊 rangé');
  return `<div class="art ${it.checked ? 'is-checked' : ''}" data-id="${esc(it.id)}">
    <button type="button" class="check" data-act="toggle" aria-pressed="${!!it.checked}" aria-label="${it.checked ? 'Décocher' : 'Cocher'} ${esc(it.name)}"><span>✓</span></button>
    <button type="button" class="art-body" data-act="edit" aria-label="Modifier ${esc(it.name)}">
      <span class="art-name">${esc(it.name)}</span>
      ${meta.length ? `<span class="art-meta">${esc(meta.join(' · '))}</span>` : ''}
    </button>
    ${hasPrice(it) ? `<span class="art-total">${eur(lineTotal(it))}</span>` : ''}
    <button type="button" class="art-del" data-act="delete" aria-label="Supprimer ${esc(it.name)}">✕</button>
  </div>`;
}

// Articles connus proposés pendant la saisie.
function renderSuggestions() {
  const box = $('#suggestions');
  const q = normalize($('#add-input').value);
  const matches = !q ? [] : [...state.memory.values()]
    .map(m => ({ m, n: normalize(m.name) }))
    .filter(x => x.n.includes(q))
    .sort((a, b) => (b.n.startsWith(q) - a.n.startsWith(q)) || (b.m.count || 0) - (a.m.count || 0))
    .slice(0, 4);
  box.hidden = !matches.length;
  box.innerHTML = matches.map(({ m }) => {
    const on = !!findOnList(state.articles, m.name);
    return `<button type="button" class="known ${on ? 'is-on' : ''}" data-known="${esc(m.id)}"><span>${on ? '✓' : '＋'} ${esc(m.name)}</span><small>${esc(priceAndStore(m))}</small></button>`;
  }).join('');
}

// ---------- Fenêtre : ajouter ou modifier un article ----------

function openArticle({ item = null, name = '' } = {}) {
  const mem = item ? null : memoryFor(name);
  const filterName = storeFilter && storeFilter !== NO_STORE ? storeSummary().find(s => s.key === storeFilter)?.name : '';
  const v = item || {
    name: mem ? mem.name : capitalize(name),
    qty: (mem && mem.qty) || 1,
    price: mem ? mem.price : null,
    store: (mem && mem.store) || filterName || '',
    category: (mem && mem.category) || guessCategory(name)
  };
  let category = CATEGORY_BY_ID[v.category] ? v.category : 'autre';
  let catTouched = !!(item || mem);
  const stores = knownStores();

  openSheet(`<form id="art-form" autocomplete="off">
    <h2 class="sheet-title">${item ? 'Modifier l’article' : 'Ajouter un article'}</h2>
    ${mem ? '<p class="hint">Dernier prix et magasin connus déjà remplis.</p>' : ''}
    <label class="label" for="f-name">Article</label>
    <input id="f-name" class="input" value="${esc(v.name)}" required autocapitalize="sentences">
    <div class="row2">
      <div>
        <label class="label" for="f-qty">Quantité</label>
        <div class="stepper">
          <button type="button" class="btn btn-ghost" data-step="-1" aria-label="Moins">−</button>
          <input id="f-qty" class="input" inputmode="decimal" value="${num.format(v.qty || 1)}">
          <button type="button" class="btn btn-ghost" data-step="1" aria-label="Plus">+</button>
        </div>
      </div>
      <div>
        <label class="label" for="f-price">Prix à l’unité</label>
        <div class="price-wrap"><input id="f-price" class="input" inputmode="decimal" placeholder="0,00" value="${hasPrice(v) ? String(v.price).replace('.', ',') : ''}"><span>€</span></div>
      </div>
    </div>
    <p class="line-total" id="f-total"></p>
    <label class="label" for="f-store">Magasin</label>
    <input id="f-store" class="input" placeholder="ex. Leclerc, Lidl, marché…" value="${esc(v.store || '')}" autocapitalize="words">
    ${stores.length ? `<div class="wrap">${stores.map(s => `<button type="button" class="chip" data-pick="${esc(s)}">${esc(s)}</button>`).join('')}</div>` : ''}
    <label class="label" for="f-detail">Précision (facultatif)</label>
    <input id="f-detail" class="input" value="${esc(v.detail || '')}" placeholder="ex. 200 g, bio, en promo…">
    <span class="label">Rayon</span>
    <div class="cat-grid">${CATEGORIES.map(c => `<button type="button" class="cat-opt" data-cat="${c.id}"><span aria-hidden="true">${c.icon}</span>${esc(c.label)}</button>`).join('')}</div>
    <div class="sheet-actions sheet-sticky">
      <button type="submit" class="btn btn-primary btn-big">${item ? 'Enregistrer' : 'Ajouter à la liste'}</button>
    </div>
    <div class="sheet-actions">
      ${item ? '<button type="button" class="btn btn-danger-outline btn-big" id="f-delete">Supprimer l’article</button>' : ''}
      <button type="button" class="btn btn-ghost btn-big" data-close>Annuler</button>
    </div>
  </form>`, root => {
    const el = id => $('#' + id, root);
    const sync = () => {
      const p = parsePrice(el('f-price').value);
      el('f-total').textContent = p !== null ? `Total : ${eur(p * parseQty(el('f-qty').value))}` : '';
      $$('[data-cat]', root).forEach(b => { b.classList.toggle('on', b.dataset.cat === category); b.setAttribute('aria-pressed', b.dataset.cat === category); });
      $$('[data-pick]', root).forEach(b => b.classList.toggle('chip-on', storeKey(b.dataset.pick) === storeKey(el('f-store').value)));
    };
    sync();
    root.addEventListener('input', e => {
      if (e.target.id === 'f-name' && !catTouched) category = guessCategory(e.target.value);
      sync();
    });
    root.addEventListener('click', e => {
      const b = e.target.closest('button');
      if (!b) return;
      if (b.dataset.step) el('f-qty').value = num.format(Math.max(1, Math.round((parseQty(el('f-qty').value) + +b.dataset.step) * 100) / 100));
      else if (b.dataset.cat) { category = b.dataset.cat; catTouched = true; }
      else if (b.dataset.pick) el('f-store').value = storeKey(el('f-store').value) === storeKey(b.dataset.pick) ? '' : b.dataset.pick;
      else if (b.id === 'f-delete') { closeSheet(() => removeArticles([item], `« ${item.name} » supprimé`)); return; }
      sync();
    });
    el('art-form').addEventListener('submit', async e => {
      e.preventDefault();
      const data = {
        name: capitalize(el('f-name').value), qty: parseQty(el('f-qty').value), price: parsePrice(el('f-price').value),
        store: cleanStore(el('f-store').value), category, detail: el('f-detail').value.trim()
      };
      if (!data.name) { el('f-name').focus(); return; }
      if (!item) {
        // Même article déjà à prendre : on le dit au lieu de créer un doublon.
        const existing = findOnList(state.articles, data.name);
        if (existing) { clearInput(); closeSheet(() => toast(`« ${existing.name} » est déjà dans la liste`, { action: 'Modifier', onAction: () => openArticle({ item: state.articles.get(existing.id) || existing }) })); return; }
        if (!ready('articles')) return;
        clearInput();
        closeSheet(() => addArticle(data));
        return;
      }
      // Précision changée à la main : les recettes n'additionneront plus de quantités dessus.
      if (data.detail !== (item.detail || '')) data.amount = null;
      closeSheet(() => save([{ type: 'update', col: 'articles', id: item.id, data: { ...data, updatedAt: Date.now() } }, rememberOp(data, false)]));
    });
  });
}

function clearInput() { $('#add-input').value = ''; renderSuggestions(); }

// ---------- Fenêtres : articles fréquents, totaux, vider ----------

function openFrequent() {
  const on = m => !!findOnList(state.articles, m.name);
  const list = [...state.memory.values()].filter(m => m.name)
    .sort((a, b) => (on(a) - on(b)) || (b.count || 0) - (a.count || 0) || (b.lastUsed || 0) - (a.lastUsed || 0)).slice(0, 60);
  openSheet(`<h2 class="sheet-title">Articles fréquents</h2>
    <p class="hint">${list.length ? 'Touchez un article pour l’ajouter avec son dernier prix et magasin.' : 'Les articles que vous ajoutez apparaîtront ici, avec leur dernier prix et magasin.'}</p>
    <div class="cat-grid" id="freq"></div>
    <div class="sheet-actions"><button type="button" class="btn btn-ghost btn-big" data-close>Fermer</button></div>`, root => {
    drawFrequent(list, root);
    root.addEventListener('click', e => {
      const m = state.memory.get(e.target.closest('[data-key]')?.dataset.key);
      if (m) addKnown(m);
    });
  }, { onRefresh: () => drawFrequent(list) });
}

function drawFrequent(list, root = document) {
  $('#freq', root).innerHTML = list.map(m => {
    const on = !!findOnList(state.articles, m.name);
    return `<button type="button" class="freq ${on ? 'on' : ''}" data-key="${esc(m.id)}"><b>${on ? '✓ ' : ''}${esc(m.name)}</b><small>${esc(priceAndStore(m))}</small></button>`;
  }).join('');
}

function openTotals() {
  const stores = storeSummary();
  const sum = k => stores.reduce((s, x) => s + x[k], 0);
  openSheet(`<h2 class="sheet-title">Totaux par magasin</h2>
    <table class="totals-table">
      <thead><tr><th>Magasin</th><th>Articles</th><th>Caddie</th><th>Total</th></tr></thead>
      <tbody>${stores.map(s => `<tr><td>${esc(s.name)}</td><td>${s.count}</td><td>${eur(s.cart)}</td><td><b>${eur(s.total)}</b></td></tr>`).join('') || '<tr><td colspan="4">Liste vide</td></tr>'}</tbody>
      <tfoot><tr><td>Total</td><td>${sum('count')}</td><td>${eur(sum('cart'))}</td><td>${eur(sum('total'))}</td></tr></tfoot>
    </table>
    <p class="hint">Quantité × prix à l’unité. Un article sans prix compte pour 0 €.</p>
    <div class="sheet-actions"><button type="button" class="btn btn-ghost btn-big" data-close>Fermer</button></div>`);
}

function openClear() {
  const checked = articles().filter(i => i.checked);
  if (!checked.length) return;
  const toStore = proposeFridge() ? checked.filter(i => !i.frigo) : [];
  const n = checked.length;
  openSheet(`<h2 class="sheet-title">Vider les articles cochés ?</h2>
    <p>${plural(n, 'article coché sera retiré', 'articles cochés seront retirés')} de la liste, sur les deux téléphones. Ils restent dans vos articles fréquents.</p>
    ${toStore.length ? `<p class="hint">🧊 ${plural(toStore.length, 'article n’est pas encore rangé', 'articles ne sont pas encore rangés')} dans le frigo ou les placards.</p>` : ''}
    <div class="sheet-actions">
      ${toStore.length ? '<button type="button" class="btn btn-primary btn-big" id="clear-store">🧊 Ranger, puis vider la liste</button>' : ''}
      <button type="button" class="btn ${toStore.length ? 'btn-secondary' : 'btn-primary'} btn-big" id="clear-ok">${toStore.length ? 'Vider sans ranger' : 'Oui, vider'}</button>
      <button type="button" class="btn btn-ghost btn-big" data-close>Annuler</button>
    </div>`, root => {
    $('#clear-ok', root).addEventListener('click', () => closeSheet(() => removeArticles(checked, plural(n, 'article retiré', 'articles retirés'))));
    $('#clear-store', root)?.addEventListener('click', () => closeSheet(async () => {
      if (!await storeArticles(toStore.map(a => ({ a })))) return;
      if (await save(checked.map(i => ({ type: 'delete', col: 'articles', id: i.id })))) toast(`🧊 ${plural(toStore.length, 'article rangé', 'articles rangés')}, liste vidée`);
    }));
  });
}

export function openMemory() {
  const list = [...state.memory.values()].filter(m => m.name).sort((a, b) => a.name.localeCompare(b.name, 'fr'));
  openSheet(`<h2 class="sheet-title">Articles mémorisés</h2>
    <p class="hint">Dernier prix, magasin et rayon connus. ✕ pour oublier un article.</p>
    <ul class="mem-list">${list.map(m => `<li><div><b>${esc(m.name)}</b><br><span class="muted small">${esc([priceAndStore(m), CATEGORY_BY_ID[m.category]?.label].filter(Boolean).join(' · '))}</span></div>
      <button type="button" class="del" data-forget="${esc(m.id)}" aria-label="Oublier ${esc(m.name)}">✕</button></li>`).join('')}</ul>
    <div class="sheet-actions"><button type="button" class="btn btn-ghost btn-big" data-close>Fermer</button></div>`, root => {
    root.addEventListener('click', async e => {
      const b = e.target.closest('[data-forget]');
      if (b && await save([{ type: 'delete', col: 'memoire', id: b.dataset.forget }])) b.closest('li').remove();
    });
  });
}

// ---------- Boutons de l'écran ----------

export function bindCourses() {
  $('#courses-list').addEventListener('click', e => {
    const b = e.target.closest('[data-act]');
    if (!b) return;
    if (b.dataset.act === 'clear') { openClear(); return; }
    const it = state.articles.get(b.closest('.art')?.dataset.id);
    if (!it) return;
    if (b.dataset.act === 'toggle') toggle(it);
    else if (b.dataset.act === 'edit') openArticle({ item: it });
    else if (b.dataset.act === 'delete') removeArticles([it], `« ${it.name} » supprimé`);
  });
  $('#store-chips').addEventListener('click', e => {
    const c = e.target.closest('.chip');
    if (!c) return;
    storeFilter = c.dataset.store || null;
    renderCourses();
  });
  $('#totals').addEventListener('click', openTotals);
  $('#btn-frequent').addEventListener('click', openFrequent);
  $('#add-input').addEventListener('input', renderSuggestions);
  $('#form-add').addEventListener('submit', e => {
    e.preventDefault();
    const name = $('#add-input').value.trim();
    if (!name) { openFrequent(); return; }
    $('#add-input').blur();
    openArticle({ name });
  });
  $('#suggestions').addEventListener('click', e => {
    const m = state.memory.get(e.target.closest('[data-known]')?.dataset.known);
    if (!m) return;
    clearInput();
    addKnown(m);
  });
}
