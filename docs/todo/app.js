// Ma To-Do — interface. Données 100 % locales (localStorage), aucun réseau, aucun compte.
import * as D from './data.js';

let etat = D.charger();
const ui = {
  vue: 'aujourdhui',   // aujourdhui | demain | semaine | retard | toutes | terminees | reglages
  cat: null,           // null = toutes, '__sans' = sans catégorie, sinon id de catégorie
  recherche: '',
  rechercheOuverte: false
};
let annulable = null;        // copie des tâches avant la dernière action (bouton « Annuler »)
let brouillon = null;        // tâche en cours d'édition dans la feuille
let brouillonCat = null;     // catégorie en cours d'édition
let ignorerClic = false;     // après un glissement, on ignore le clic qui suit
let minuterieRappel = null;
let jourAffiche = D.aujourdhui();

const $ = s => document.querySelector(s);
const vueEl = $('#vue');
const feuille = $('#feuille');
const feuilleFond = $('#feuille-fond');

// ---------- Outils ----------
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const capital = s => s.charAt(0).toUpperCase() + s.slice(1);
const cloner = o => JSON.parse(JSON.stringify(o));
const catDe = id => etat.categories.find(c => c.id === id) || null;
const tacheDe = id => etat.taches.find(t => t.id === id) || null;
const pluriel = (n, un, plusieurs) => `${n} ${n > 1 ? plusieurs : un}`;
const estIOS = /iphone|ipad|ipod/i.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
const estInstallee = () => navigator.standalone === true || matchMedia('(display-mode: standalone)').matches;

function sauver() {
  if (!D.enregistrer(etat)) toast("⚠️ Impossible d'enregistrer : la mémoire du téléphone est peut-être pleine.");
  majBadge();
}

function memoriserPourAnnuler() { annulable = cloner(etat.taches); }

function libelleDate(s) {
  const a = D.aujourdhui();
  const ecart = D.ecartJours(a, s);
  if (ecart === 0) return "Aujourd'hui";
  if (ecart === 1) return 'Demain';
  if (ecart === -1) return 'Hier';
  const d = D.versDate(s);
  if (ecart > 1 && ecart < 7) return capital(new Intl.DateTimeFormat('fr-FR', { weekday: 'long' }).format(d));
  const opts = { weekday: 'short', day: 'numeric', month: 'short' };
  if (d.getFullYear() !== new Date().getFullYear()) opts.year = 'numeric';
  return capital(new Intl.DateTimeFormat('fr-FR', opts).format(d));
}
function libelleDateLongue(s) {
  return capital(new Intl.DateTimeFormat('fr-FR', { weekday: 'long', day: 'numeric', month: 'long' }).format(D.versDate(s)));
}
function libelleHeure(h) {
  const [hh, mm] = h.split(':');
  return `${Number(hh)} h${mm === '00' ? '' : ' ' + mm}`;
}
function libelleEcheance(t) {
  if (!t.echeance) return '';
  return libelleDate(t.echeance) + (t.heure ? ' · ' + libelleHeure(t.heure) : '');
}
function dansCombien(ms) {
  const min = Math.round(ms / 60000);
  if (min <= 0) return 'maintenant';
  if (min < 60) return `dans ${min} min`;
  const h = Math.floor(min / 60), r = min % 60;
  return `dans ${h} h${r ? ' ' + String(r).padStart(2, '0') : ''}`;
}

// ---------- Toast et dialogue ----------
let toastMinuterie = null;
function toast(message, action) {
  const el = $('#toast');
  el.innerHTML = `<span>${esc(message)}</span>` + (action ? `<button type="button" class="toast-action">${esc(action.libelle)}</button>` : '');
  el.hidden = false;
  if (action) el.querySelector('button').onclick = () => { el.hidden = true; action.faire(); };
  clearTimeout(toastMinuterie);
  toastMinuterie = setTimeout(() => { el.hidden = true; }, action ? 5500 : 3200);
}
function toastAnnulable(message) {
  toast(message, {
    libelle: 'Annuler',
    faire: () => {
      if (!annulable) return;
      etat.taches = annulable; annulable = null;
      sauver(); rendre(); toast('Action annulée');
    }
  });
}

// Fenêtre de confirmation. Renvoie l'identifiant du bouton choisi, ou null.
function demander({ titre, texte, boutons }) {
  return new Promise(resolve => {
    const dlg = $('#dialogue'), fond = $('#dialogue-fond');
    dlg.innerHTML = `
      <h2 id="dialogue-titre">${esc(titre)}</h2>
      ${texte ? `<p>${esc(texte)}</p>` : ''}
      <div class="dialogue-boutons">
        ${boutons.map(b => `<button type="button" class="btn ${b.style || ''}" data-choix="${esc(b.id)}">${esc(b.libelle)}</button>`).join('')}
        <button type="button" class="btn contour" data-choix="">Annuler</button>
      </div>`;
    dlg.hidden = false; fond.hidden = false;
    const fermer = choix => { dlg.hidden = true; fond.hidden = true; dlg.onclick = null; fond.onclick = null; resolve(choix || null); };
    dlg.onclick = e => { const b = e.target.closest('[data-choix]'); if (b) fermer(b.dataset.choix); };
    fond.onclick = () => fermer(null);
    dlg.querySelector('button').focus();
  });
}

// ---------- Filtres, tri, vues ----------
function filtreCat(t) {
  if (ui.cat === null) return true;
  if (ui.cat === '__sans') return !catDe(t.categorie);
  return t.categorie === ui.cat;
}
const cleEcheance = t => t.echeance ? t.echeance + ' ' + (t.heure || '99:99') : '9999-99-99';
const parEcheance = (x, y) => cleEcheance(x).localeCompare(cleEcheance(y))
  || D.ORDRE_PRIO[x.priorite] - D.ORDRE_PRIO[y.priorite] || x.creeLe.localeCompare(y.creeLe);
const parPriorite = (x, y) => D.ORDRE_PRIO[x.priorite] - D.ORDRE_PRIO[y.priorite]
  || cleEcheance(x).localeCompare(cleEcheance(y)) || x.creeLe.localeCompare(y.creeLe);

function tachesVue(v, avecFiltre = true) {
  const a = D.aujourdhui(), demain = D.ajouterJours(a, 1), fin = D.ajouterJours(a, 6), now = Date.now();
  const L = etat.taches.filter(t => !t.fait && (!avecFiltre || filtreCat(t)));
  switch (v) {
    case 'aujourdhui': return L.filter(t => t.echeance && t.echeance <= a);
    case 'demain': return L.filter(t => t.echeance === demain);
    case 'semaine': return L.filter(t => t.echeance && t.echeance <= fin);
    case 'retard': return L.filter(t => D.estEnRetard(t, now));
    case 'toutes': return L;
    default: return [];
  }
}

const VUES = [
  { id: 'aujourdhui', nom: "Aujourd'hui", titre: "Aujourd'hui" },
  { id: 'demain', nom: 'Demain', titre: 'Demain' },
  { id: 'semaine', nom: 'Cette semaine', titre: 'Cette semaine' },
  { id: 'retard', nom: 'En retard', titre: 'En retard' },
  { id: 'toutes', nom: 'Toutes', titre: 'Toutes les tâches' },
  { id: 'terminees', nom: 'Terminées', titre: 'Terminées' }
];

// ---------- Rendu général ----------
function rendre() {
  jourAffiche = D.aujourdhui();
  rendreEntete();
  const haut = window.scrollY;
  if (ui.rechercheOuverte && ui.recherche.trim()) vueEl.innerHTML = vueRecherche();
  else if (ui.vue === 'reglages') vueEl.innerHTML = vueReglages();
  else if (ui.vue === 'terminees') vueEl.innerHTML = vueTerminees();
  else vueEl.innerHTML = vueListe();
  window.scrollTo(0, haut);
  $('#fab').hidden = ui.vue === 'reglages';
}

function rendreEntete() {
  const v = VUES.find(x => x.id === ui.vue);
  $('#titre').textContent = ui.vue === 'reglages' ? 'Réglages' : (v ? v.titre : 'Ma To-Do');
  $('#btn-reglages').setAttribute('aria-pressed', ui.vue === 'reglages');
  const nRetard = tachesVue('retard', false).length;
  const nAuj = tachesVue('aujourdhui', false).length;
  $('#vues').innerHTML = VUES.map(x => {
    let n = '';
    if (x.id === 'aujourdhui' && nAuj) n = `<span class="compte">${nAuj}</span>`;
    if (x.id === 'retard' && nRetard) n = `<span class="compte rouge">${nRetard}</span>`;
    return `<button type="button" class="chip vue-chip${x.id === 'retard' && nRetard ? ' chip-retard' : ''}" role="tab" data-action="vue" data-vue="${x.id}" aria-selected="${ui.vue === x.id}">${esc(x.nom)}${n}</button>`;
  }).join('');
  const cats = $('#cats');
  cats.hidden = ui.vue === 'reglages';
  if (!cats.hidden) {
    const sans = etat.taches.some(t => !catDe(t.categorie));
    cats.innerHTML =
      `<button type="button" class="chip petit-chip" data-action="filtre-cat" data-cat="" aria-pressed="${ui.cat === null}">Toutes</button>` +
      etat.categories.map(c => `<button type="button" class="chip petit-chip" data-action="filtre-cat" data-cat="${esc(c.id)}" aria-pressed="${ui.cat === c.id}" style="--c:${c.couleur}"><span class="pastille" style="background:${c.couleur}"></span>${c.emoji ? esc(c.emoji) + ' ' : ''}${esc(c.nom)}</button>`).join('') +
      (sans ? `<button type="button" class="chip petit-chip" data-action="filtre-cat" data-cat="__sans" aria-pressed="${ui.cat === '__sans'}">Sans catégorie</button>` : '') +
      `<button type="button" class="chip petit-chip ajout-chip" data-action="nouvelle-cat" aria-label="Nouvelle catégorie">＋</button>`;
  }
}

// ---------- Ligne de tâche ----------
function ligneTache(t, { demain = false } = {}) {
  const now = Date.now();
  const retard = D.estEnRetard(t, now);
  const bientot = !retard && D.estBientot(t, now);
  const c = catDe(t.categorie);
  const meta = [];
  if (t.echeance) meta.push(`<span class="m-date${retard ? ' rouge' : bientot ? ' orange' : ''}">${retard ? '⚠️ ' : '📅 '}${esc(libelleEcheance(t))}</span>`);
  if (t.priorite === 'urgent') meta.push('<span class="m-prio urgent">Urgent</span>');
  if (t.priorite === 'tranquille') meta.push('<span class="m-prio tranquille">Pas pressé</span>');
  if (c) meta.push(`<span class="m-cat" style="--c:${c.couleur}">${c.emoji ? esc(c.emoji) + ' ' : ''}${esc(c.nom)}</span>`);
  if (t.sousTaches.length) meta.push(`<span>☑️ ${t.sousTaches.filter(s => s.fait).length}/${t.sousTaches.length}</span>`);
  if (t.recurrence) meta.push(`<span title="${esc(D.libelleRecurrence(t.recurrence))}">🔁</span>`);
  if (t.rappel !== 'aucun' && t.echeance && !t.fait) meta.push('<span aria-label="Rappel">🔔</span>');
  if (t.note.trim()) meta.push('<span aria-label="Note">📝</span>');
  if (t.fait && t.faitLe) {
    const d = new Date(t.faitLe);
    meta.unshift(`<span>✓ ${esc(libelleDate(D.versChaine(d)))} à ${esc(libelleHeure(`${d.getHours()}:${String(d.getMinutes()).padStart(2, '0')}`))}</span>`);
  }
  return `
  <li class="tache prio-${t.priorite}${t.fait ? ' faite' : ''}${retard ? ' en-retard' : ''}" data-id="${esc(t.id)}">
    <div class="fond-glisse" aria-hidden="true"><span class="g-fait">✓ ${t.fait ? 'À refaire' : 'Fait'}</span><span class="g-demain">Demain ☀️</span></div>
    <div class="contenu">
      <button type="button" class="coche" data-action="${t.fait ? 'decocher' : 'cocher'}" aria-label="${t.fait ? 'Remettre à faire' : 'Marquer comme faite'} : ${esc(t.titre)}" aria-pressed="${t.fait}"><span></span></button>
      <button type="button" class="t-corps" data-action="ouvrir">
        <span class="t-titre">${esc(t.titre)}</span>
        ${meta.length ? `<span class="t-meta">${meta.join('')}</span>` : ''}
      </button>
      ${demain && !t.fait ? '<button type="button" class="mini" data-action="demain" aria-label="Reporter à demain">☀️<small>Demain</small></button>' : ''}
      ${t.fait ? '<button type="button" class="mini" data-action="supprimer-def" aria-label="Supprimer définitivement">🗑️</button>' : ''}
    </div>
  </li>`;
}

function section(titre, taches, opts = {}) {
  if (!taches.length) return '';
  return `<h2 class="entete-section${opts.rouge ? ' rouge' : ''}">${esc(titre)} <span class="doux">${taches.length}</span></h2>
    <ul class="liste">${taches.map(t => ligneTache(t, opts)).join('')}</ul>`;
}

// ---------- Bandeaux d'alerte ----------
function bandeaux() {
  const now = Date.now();
  const actives = etat.taches.filter(t => !t.fait);
  const retard = actives.filter(t => D.estEnRetard(t, now));
  const bientot = actives.filter(t => D.estBientot(t, now)).sort(parEcheance);
  let h = '';
  if (retard.length && ui.vue !== 'retard') {
    h += `<button type="button" class="bandeau danger" data-action="vue" data-vue="retard">
      <strong>⚠️ ${pluriel(retard.length, 'tâche en retard', 'tâches en retard')}</strong><span>Voir ›</span></button>`;
  }
  if (bientot.length) {
    h += `<div class="bandeau alerte"><strong>⏰ Bientôt l'échéance</strong>
      <ul>${bientot.slice(0, 4).map(t => `<li><button type="button" class="lien-tache" data-action="ouvrir-id" data-id="${esc(t.id)}">${esc(t.titre)}</button> <span>${esc(libelleHeure(t.heure))} · ${esc(dansCombien(D.momentEcheance(t) - now))}</span></li>`).join('')}</ul>
      ${bientot.length > 4 ? `<p class="petit">et ${bientot.length - 4} autre(s)</p>` : ''}</div>`;
  }
  return h;
}

function cartesConseil() {
  let h = '';
  const r = etat.reglages;
  if (estIOS && !estInstallee() && !r.masquerInstall) {
    h += `<div class="carte conseil"><p><strong>📲 Installez Ma To-Do</strong></p>
      <p class="petit">Dans Safari : touchez <strong>Partager</strong> (carré avec une flèche), puis <strong>Sur l'écran d'accueil</strong>. L'application s'ouvrira en plein écran, même hors ligne.</p>
      <button type="button" class="lien" data-action="masquer" data-quoi="masquerInstall">Ne plus afficher</button></div>`;
  }
  const avecRappels = etat.taches.some(t => !t.fait && t.echeance && t.rappel !== 'aucun');
  if ('Notification' in window && Notification.permission === 'default' && avecRappels && !r.masquerNotif) {
    h += `<div class="carte conseil"><p><strong>🔔 Recevoir les rappels ?</strong></p>
      <p class="petit">Autorisez les notifications pour être prévenue avant les échéances.</p>
      <div class="rangee"><button type="button" class="btn" data-action="activer-notif">Autoriser</button>
      <button type="button" class="btn contour" data-action="masquer" data-quoi="masquerNotif">Plus tard</button></div></div>`;
  }
  return h;
}

// ---------- Vue liste ----------
function ajoutRapide() {
  const place = { aujourdhui: "Ajouter pour aujourd'hui…", demain: 'Ajouter pour demain…', semaine: "Ajouter pour aujourd'hui…", toutes: 'Ajouter une tâche…' }[ui.vue];
  if (!place) return '';
  return `<form class="ajout-rapide" data-form="ajout-rapide" autocomplete="off">
    <input type="text" id="ajout-titre" class="saisie" placeholder="${esc(place)}" enterkeyhint="done" aria-label="Titre de la nouvelle tâche" maxlength="300">
    <button type="submit" class="btn ajout-ok" aria-label="Ajouter">＋</button>
  </form>`;
}

function barreTri(n) {
  if (!n) return '';
  const tri = etat.reglages.tri;
  return `<div class="barre-tri"><span class="doux petit">Trier par</span>
    <div class="segment mini-segment" role="group" aria-label="Tri">
      <button type="button" data-action="tri" data-tri="echeance" aria-pressed="${tri === 'echeance'}">Échéance</button>
      <button type="button" data-action="tri" data-tri="priorite" aria-pressed="${tri === 'priorite'}">Priorité</button>
    </div></div>`;
}

function grouper(L, { demain }) {
  const now = Date.now();
  if (etat.reglages.tri === 'priorite') {
    L.sort(parPriorite);
    return D.PRIORITES.map(p => section(p.nom, L.filter(t => t.priorite === p.id), { demain })).join('');
  }
  L.sort(parEcheance);
  const retard = L.filter(t => D.estEnRetard(t, now));
  const reste = L.filter(t => !D.estEnRetard(t, now));
  let h = section('En retard', retard, { rouge: true, demain: true });
  const parJour = new Map();
  for (const t of reste) {
    const k = t.echeance || '';
    if (!parJour.has(k)) parJour.set(k, []);
    parJour.get(k).push(t);
  }
  for (const [jour, liste] of parJour) {
    const titre = jour ? (ui.vue === 'semaine' || ui.vue === 'toutes' ? libelleDateLongue(jour) : libelleDate(jour)) : 'Sans date';
    const titreFinal = jour && (ui.vue === 'semaine' || ui.vue === 'toutes') && D.ecartJours(D.aujourdhui(), jour) <= 1
      ? `${libelleDate(jour)} · ${libelleDateLongue(jour)}` : titre;
    h += section(titreFinal, liste, { demain: demain && jour <= D.aujourdhui() });
  }
  return h;
}

function videListe() {
  const filtre = ui.cat ? ' dans cette catégorie' : '';
  const textes = {
    aujourdhui: `Rien de prévu aujourd'hui${filtre}. 🌤️`,
    demain: `Rien de prévu demain${filtre}.`,
    semaine: `Rien de prévu cette semaine${filtre}.`,
    retard: `Aucune tâche en retard${filtre}. Bravo ! 🎉`,
    toutes: `Aucune tâche à faire${filtre}.`
  };
  return `<div class="vide"><p>${textes[ui.vue] || ''}</p></div>`;
}

function vueListe() {
  const L = tachesVue(ui.vue);
  let h = bandeaux() + cartesConseil() + ajoutRapide();
  if (ui.vue === 'semaine') h += '<p class="doux petit sous-titre">Les 7 prochains jours, à partir d\'aujourd\'hui.</p>';
  h += barreTri(L.length);
  h += L.length ? grouper(L, { demain: ui.vue !== 'demain' }) : videListe();
  if (ui.vue === 'aujourdhui' && L.length) {
    const sansDate = etat.taches.filter(t => !t.fait && !t.echeance && filtreCat(t)).length;
    if (sansDate) h += `<p class="centre"><button type="button" class="lien" data-action="vue" data-vue="toutes">+ ${pluriel(sansDate, 'tâche sans date', 'tâches sans date')} dans « Toutes »</button></p>`;
  }
  if (L.length) h += '<p class="aide centre astuce">Astuce : glissez une tâche vers la droite pour la cocher, vers la gauche pour la reporter à demain.</p>';
  return h;
}

// ---------- Vue Terminées ----------
function vueTerminees() {
  const L = etat.taches.filter(t => t.fait && filtreCat(t)).sort((a, b) => (b.faitLe || '').localeCompare(a.faitLe || ''));
  if (!L.length) return '<div class="vide"><p>Aucune tâche terminée pour l\'instant.</p></div>';
  const groupes = new Map();
  for (const t of L) {
    const k = t.faitLe ? D.versChaine(new Date(t.faitLe)) : '';
    if (!groupes.has(k)) groupes.set(k, []);
    groupes.get(k).push(t);
  }
  let h = '<p class="doux petit sous-titre">Touchez le rond pour remettre une tâche à faire, 🗑️ pour la supprimer définitivement.</p>';
  for (const [jour, liste] of groupes) h += section(jour ? 'Terminées · ' + libelleDate(jour) : 'Terminées', liste);
  h += `<button type="button" class="btn danger" data-action="vider-historique">Effacer tout l'historique (${L.length})</button>`;
  return h;
}

// ---------- Recherche ----------
function vueRecherche() {
  const q = ui.recherche.trim().toLocaleLowerCase('fr');
  const sansAccent = s => s.normalize('NFD').replace(/[̀-ͯ]/g, '');
  const qq = sansAccent(q);
  const ok = t => {
    const c = catDe(t.categorie);
    const tout = [t.titre, t.note, c ? c.nom : '', ...t.sousTaches.map(s => s.texte)].join(' ').toLocaleLowerCase('fr');
    return sansAccent(tout).includes(qq);
  };
  const tri = etat.reglages.tri === 'priorite' ? parPriorite : parEcheance;
  const actives = etat.taches.filter(t => !t.fait && filtreCat(t) && ok(t)).sort(tri);
  const faites = etat.taches.filter(t => t.fait && filtreCat(t) && ok(t)).sort((a, b) => (b.faitLe || '').localeCompare(a.faitLe || ''));
  if (!actives.length && !faites.length) return `<div class="vide"><p>Aucune tâche ne contient « ${esc(ui.recherche.trim())} ».</p></div>`;
  return barreTri(actives.length) + section('À faire', actives) + section('Terminées', faites);
}

// ---------- Réglages ----------
function etatNotifications() {
  if (!('Notification' in window)) {
    return estIOS && !estInstallee()
      ? '<p class="petit">Sur iPhone, les notifications ne sont possibles qu\'une fois l\'application <strong>installée sur l\'écran d\'accueil</strong> (iOS 16.4 ou plus récent). Installez-la, puis revenez ici.</p>'
      : '<p class="petit">Ce navigateur ne permet pas les notifications. Les rappels s\'affichent dans le bandeau en haut de l\'application.</p>';
  }
  if (Notification.permission === 'granted') {
    return `<p class="petit">✅ Notifications autorisées.</p>
      <button type="button" class="btn second" data-action="tester-notif">Envoyer une notification d'essai</button>`;
  }
  if (Notification.permission === 'denied') {
    return '<p class="petit">🚫 Notifications refusées. Pour les réactiver : app <strong>Réglages</strong> de l\'iPhone → <strong>Notifications</strong> → <strong>Ma To-Do</strong>.</p>';
  }
  return '<button type="button" class="btn" data-action="activer-notif">🔔 Autoriser les notifications</button>';
}

function vueReglages() {
  const r = etat.reglages;
  const nbFaites = etat.taches.filter(t => t.fait).length;
  const nbActives = etat.taches.length - nbFaites;
  const derniere = r.derniereSauvegarde ? libelleDateLongue(D.versChaine(new Date(r.derniereSauvegarde))) : 'jamais';
  return `
  <h2>🔔 Rappels</h2>
  <div class="carte">
    <p class="etiquette">Rappel par défaut des nouvelles tâches</p>
    <div class="chips">${D.RAPPELS.map(x => `<button type="button" class="chip" data-action="reg-rappel" data-val="${x.id}" aria-pressed="${r.rappelDefaut === x.id}">${esc(x.nom)}</button>`).join('')}</div>
    <div class="separateur"></div>
    ${etatNotifications()}
    <label class="bascule"><span>Pastille sur l'icône (nombre de tâches du jour et en retard)</span>
      <input type="checkbox" data-reglage="badge" ${r.badge ? 'checked' : ''}></label>
    <div class="aide-encadre">
      <p><strong>À savoir sur iPhone</strong></p>
      <p>Une application web ne peut pas programmer une alarme à l'avance comme l'app Rappels. Les rappels de Ma To-Do s'affichent quand l'application est ouverte ou vient d'être utilisée. <strong>Si elle est complètement fermée, un rappel peut ne pas sonner</strong> : il apparaîtra alors dans le bandeau en haut, dès la prochaine ouverture.</p>
      <p>Pour une chose vraiment importante (rendez-vous médical, examen…), doublez avec une alarme ou l'app Rappels.</p>
      <p>Sans heure précise, le rappel est calculé à partir de 9 h le jour de l'échéance.</p>
    </div>
  </div>

  <h2>🏷️ Catégories</h2>
  <div class="carte">
    <p class="etiquette">Catégorie par défaut</p>
    <div class="chips">
      ${etat.categories.map(c => `<button type="button" class="chip" data-action="reg-cat" data-val="${esc(c.id)}" aria-pressed="${r.categorieDefaut === c.id}"><span class="pastille" style="background:${c.couleur}"></span>${c.emoji ? esc(c.emoji) + ' ' : ''}${esc(c.nom)}</button>`).join('')}
      <button type="button" class="chip" data-action="reg-cat" data-val="" aria-pressed="${r.categorieDefaut === null}">Aucune</button>
    </div>
    <div class="separateur"></div>
    <p class="etiquette">Mes catégories</p>
    <ul class="liste">
      ${etat.categories.map(c => {
        const n = etat.taches.filter(t => !t.fait && t.categorie === c.id).length;
        return `<li><button type="button" class="ligne-cat" data-action="modifier-cat" data-id="${esc(c.id)}">
          <span class="emoji-rond" style="background:${c.couleur}22;border-color:${c.couleur}">${esc(c.emoji || '•')}</span>
          <span class="flex1"><strong>${esc(c.nom)}</strong><br><span class="doux petit">${pluriel(n, 'tâche à faire', 'tâches à faire')}</span></span>
          <span class="doux">Modifier ›</span></button></li>`;
      }).join('')}
    </ul>
    <button type="button" class="btn second" data-action="nouvelle-cat">＋ Nouvelle catégorie</button>
  </div>

  <h2>🎨 Apparence</h2>
  <div class="carte">
    <div class="segment" role="group" aria-label="Thème">
      <button type="button" data-action="reg-theme" data-val="auto" aria-pressed="${r.theme === 'auto'}">Auto</button>
      <button type="button" data-action="reg-theme" data-val="clair" aria-pressed="${r.theme === 'clair'}">Clair</button>
      <button type="button" data-action="reg-theme" data-val="sombre" aria-pressed="${r.theme === 'sombre'}">Sombre</button>
    </div>
    <p class="aide">« Auto » suit le réglage clair/sombre de l'iPhone.</p>
  </div>

  <h2>💾 Sauvegarde</h2>
  <div class="carte">
    <p class="petit">${pluriel(nbActives, 'tâche à faire', 'tâches à faire')}, ${pluriel(nbFaites, 'terminée', 'terminées')}, ${pluriel(etat.categories.length, 'catégorie', 'catégories')}.<br>Dernière sauvegarde : <strong>${esc(derniere)}</strong>.</p>
    <button type="button" class="btn" data-action="exporter">⬆️ Exporter mes données (JSON)</button>
    <button type="button" class="btn second" data-action="importer">⬇️ Importer une sauvegarde</button>
    <p class="aide">Pour changer de téléphone : exportez le fichier (enregistrez-le dans Fichiers ou envoyez-le-vous), puis importez-le sur le nouveau téléphone.</p>
    <div class="separateur"></div>
    <button type="button" class="btn danger" data-action="tout-effacer">Tout effacer</button>
  </div>

  <h2>❓ Aide</h2>
  <div class="carte petit">
    <p><strong>Gestes :</strong> glissez une tâche vers la droite pour la cocher, vers la gauche pour la reporter à demain. Touchez-la pour la modifier.</p>
    <p><strong>Tâches récurrentes :</strong> quand vous cochez une tâche qui se répète, la suivante est créée automatiquement.</p>
    <p><strong>Confidentialité :</strong> tout reste sur ce téléphone. Pas de compte, pas de serveur, pas de publicité, aucun traceur, aucune donnée envoyée.</p>
    <p class="doux">Attention : si vous effacez les données de Safari ou supprimez l'application, les tâches sont perdues. Pensez à exporter de temps en temps.</p>
  </div>
  <p class="centre doux petit">Ma To-Do · version 1</p>`;
}

// ---------- Actions sur les tâches ----------
function nouvelleTache(champs = {}) {
  const r = etat.reglages;
  const t = D.normaliserTache({
    id: D.nouvelId(),
    priorite: 'normal',
    categorie: ui.cat && ui.cat !== '__sans' ? ui.cat : r.categorieDefaut,
    rappel: r.rappelDefaut,
    creeLe: new Date().toISOString(),
    ...champs,
    titre: champs.titre || 'provisoire'
  });
  if (!champs.titre) t.titre = '';
  return t;
}

function dateParDefautVue() {
  const a = D.aujourdhui();
  if (ui.vue === 'aujourdhui' || ui.vue === 'semaine') return a;
  if (ui.vue === 'demain') return D.ajouterJours(a, 1);
  return null;
}

function ajouterRapide(titre) {
  titre = titre.trim();
  if (!titre) return;
  const t = nouvelleTache({ titre, echeance: dateParDefautVue() });
  D.recalerRappel(t);
  etat.taches.push(t);
  sauver();
  rendre();
  const champ = $('#ajout-titre');
  if (champ) champ.focus();
  toast(`Ajoutée : ${titre}`);
}

function cocher(id) {
  const t = tacheDe(id);
  if (!t || t.fait) return;
  memoriserPourAnnuler();
  t.fait = true;
  t.faitLe = new Date().toISOString();
  let msg = 'Bien joué ! ✓';
  if (t.recurrence) {
    const n = cloner(t);
    n.id = D.nouvelId();
    n.fait = false; n.faitLe = null; n.suivanteId = null;
    n.creeLe = new Date().toISOString();
    n.echeance = D.prochaineDate(t.recurrence, t.echeance);
    n.sousTaches.forEach(s => { s.id = D.nouvelId(); s.fait = false; });
    D.recalerRappel(n);
    t.suivanteId = n.id;
    etat.taches.push(n);
    msg = `Bien joué ! Prochaine fois : ${libelleDate(n.echeance).toLowerCase()}`;
  }
  sauver(); rendre();
  toastAnnulable(msg);
}

function decocher(id) {
  const t = tacheDe(id);
  if (!t || !t.fait) return;
  memoriserPourAnnuler();
  t.fait = false; t.faitLe = null;
  let msg = 'Remise dans les tâches à faire';
  if (t.suivanteId) {
    const n = tacheDe(t.suivanteId);
    if (n && !n.fait) { etat.taches = etat.taches.filter(x => x.id !== n.id); msg += ' (occurrence suivante retirée)'; }
    t.suivanteId = null;
  }
  D.recalerRappel(t);
  sauver(); rendre();
  toastAnnulable(msg);
}

function reporterDemain(id, silencieux = false) {
  const t = tacheDe(id);
  if (!t || t.fait) return;
  if (!silencieux) memoriserPourAnnuler();
  const a = D.aujourdhui();
  t.echeance = !t.echeance || t.echeance <= a ? D.ajouterJours(a, 1) : D.ajouterJours(t.echeance, 1);
  if (t.recurrence && t.recurrence.type === 'mois' && !t.recurrence.jourMois) t.recurrence.jourMois = D.versDate(t.echeance).getDate();
  D.recalerRappel(t);
  sauver();
  if (!silencieux) { rendre(); toastAnnulable(`Reportée à ${libelleDate(t.echeance).toLowerCase()}`); }
}

async function supprimer(id, definitif = false) {
  const t = tacheDe(id);
  if (!t) return false;
  const choix = await demander({
    titre: definitif ? 'Supprimer définitivement ?' : 'Supprimer cette tâche ?',
    texte: `« ${t.titre} » sera supprimée${definitif ? ' de l\'historique' : ''}.`,
    boutons: [{ id: 'oui', libelle: 'Supprimer', style: 'danger' }]
  });
  if (choix !== 'oui') return false;
  memoriserPourAnnuler();
  etat.taches = etat.taches.filter(x => x.id !== id);
  sauver(); rendre();
  toastAnnulable('Tâche supprimée');
  return true;
}

// ---------- Feuille (panneau du bas) ----------
function ouvrirFeuille(html) {
  feuille.innerHTML = html;
  feuille.hidden = false; feuilleFond.hidden = false;
  document.body.classList.add('fige');
}
function fermerFeuille() {
  if (brouillon && !brouillon.nouveau) {
    const t = tacheDe(brouillon.t.id);
    if (t && !t.titre.trim()) { t.titre = brouillon.titreOrigine; sauver(); }
  }
  brouillon = null; brouillonCat = null;
  feuille.hidden = true; feuilleFond.hidden = true;
  feuille.innerHTML = '';
  document.body.classList.remove('fige');
  rendre();
}
function rerendreFeuille(fn) {
  const corps = feuille.querySelector('.corps');
  const haut = corps ? corps.scrollTop : 0;
  feuille.innerHTML = fn();
  const c2 = feuille.querySelector('.corps');
  if (c2) c2.scrollTop = haut;
}

// --- Feuille tâche ---
function ouvrirTache(id) {
  if (id) {
    const t = tacheDe(id);
    if (!t) return;
    brouillon = { t, nouveau: false, titreOrigine: t.titre };
  } else {
    brouillon = { t: nouvelleTache({ echeance: dateParDefautVue() }), nouveau: true };
  }
  ouvrirFeuille(htmlFeuilleTache());
  if (!id) setTimeout(() => { const f = $('#f-titre'); if (f) f.focus(); }, 60);
}

function htmlFeuilleTache() {
  const { t, nouveau } = brouillon;
  const a = D.aujourdhui();
  const raccourcis = [
    { id: '', nom: 'Aucune' },
    { id: a, nom: "Aujourd'hui" },
    { id: D.ajouterJours(a, 1), nom: 'Demain' },
    { id: new Date().getDay() === 6 ? D.prochainJourSemaine(a, 6) : D.prochainJourSemaine(D.ajouterJours(a, -1), 6), nom: 'Samedi' },
    { id: D.prochainJourSemaine(a, 1), nom: 'Lundi' }
  ];
  const rec = t.recurrence;
  const typeRec = rec ? rec.type : null;
  const aideRappel = !t.echeance ? 'Choisissez une date pour activer le rappel.'
    : (!t.heure && t.rappel !== 'aucun' ? 'Sans heure, le rappel est calculé à partir de 9 h.' : '');
  return `
  <header>
    <h2 id="feuille-titre">${nouveau ? 'Nouvelle tâche' : (t.fait ? 'Tâche terminée' : 'Modifier la tâche')}</h2>
    <button type="button" data-action="fermer-feuille" aria-label="Fermer">✕</button>
  </header>
  <div class="corps">
    <label class="champ"><span>Titre</span>
      <textarea id="f-titre" class="saisie titre-saisie" rows="2" maxlength="300" data-champ="titre" placeholder="Que faut-il faire ?" enterkeyhint="done">${esc(t.titre)}</textarea></label>

    <div class="champ"><span class="etiquette-champ">Échéance</span>
      <div class="chips">${raccourcis.map(r => `<button type="button" class="chip" data-action="f-date" data-val="${r.id}" aria-pressed="${(t.echeance || '') === r.id}">${r.nom}</button>`).join('')}</div>
      <div class="rangee champs-date">
        <input type="date" class="saisie" data-champ="echeance" value="${t.echeance || ''}" aria-label="Date d'échéance">
        <div class="heure-zone">
          <input type="time" class="saisie" data-champ="heure" value="${t.heure || ''}" aria-label="Heure" ${t.echeance ? '' : 'disabled'}>
          ${t.heure ? '<button type="button" class="efface" data-action="f-sans-heure" aria-label="Retirer l\'heure">✕</button>' : ''}
        </div>
      </div>
      ${t.echeance ? `<p class="aide">${esc(libelleDateLongue(t.echeance))}${t.heure ? ' à ' + esc(libelleHeure(t.heure)) : ' · sans heure'}</p>` : ''}
    </div>

    <div class="champ"><span class="etiquette-champ">Priorité</span>
      <div class="segment prio-segment" role="group" aria-label="Priorité">
        ${D.PRIORITES.map(p => `<button type="button" class="p-${p.id}" data-action="f-prio" data-val="${p.id}" aria-pressed="${t.priorite === p.id}">${p.nom}</button>`).join('')}
      </div>
    </div>

    <div class="champ"><span class="etiquette-champ">Catégorie</span>
      <div class="chips">
        ${etat.categories.map(c => `<button type="button" class="chip chip-cat" data-action="f-cat" data-val="${esc(c.id)}" aria-pressed="${t.categorie === c.id}" style="--c:${c.couleur}"><span class="pastille" style="background:${c.couleur}"></span>${c.emoji ? esc(c.emoji) + ' ' : ''}${esc(c.nom)}</button>`).join('')}
        <button type="button" class="chip" data-action="f-cat" data-val="" aria-pressed="${!catDe(t.categorie)}">Aucune</button>
      </div>
    </div>

    <div class="champ"><span class="etiquette-champ">Rappel</span>
      <div class="chips">${D.RAPPELS.map(x => `<button type="button" class="chip" data-action="f-rappel" data-val="${x.id}" aria-pressed="${t.rappel === x.id}" ${!t.echeance && x.id !== 'aucun' ? 'disabled' : ''}>${esc(x.nom)}</button>`).join('')}</div>
      ${aideRappel ? `<p class="aide">${esc(aideRappel)}</p>` : ''}
    </div>

    <div class="champ"><span class="etiquette-champ">Répétition</span>
      <div class="chips">${D.RECURRENCES.map(x => `<button type="button" class="chip" data-action="f-rec" data-val="${x.id || ''}" aria-pressed="${typeRec === x.id}">${esc(x.nom)}</button>`).join('')}</div>
      ${typeRec === 'jours' ? `<div class="jours" role="group" aria-label="Jours de la semaine">${D.JOURS_SEMAINE.map(j => `<button type="button" data-action="f-jour" data-val="${j.n}" aria-pressed="${rec.jours.includes(j.n)}" aria-label="${j.nom}">${j.court}</button>`).join('')}</div>` : ''}
      ${typeRec ? `<p class="aide">🔁 ${esc(D.libelleRecurrence(rec))}${typeRec === 'mois' && rec.jourMois ? ' (le ' + rec.jourMois + ')' : ''} · En cochant la tâche, la suivante est créée automatiquement.</p>` : ''}
    </div>

    <div class="champ"><span class="etiquette-champ">Sous-tâches</span>
      <ul class="sous-taches">
        ${t.sousTaches.map(s => `<li>
          <button type="button" class="coche petite" data-action="st-cocher" data-sid="${esc(s.id)}" aria-pressed="${s.fait}" aria-label="${s.fait ? 'Décocher' : 'Cocher'}"><span></span></button>
          <input type="text" class="st-texte${s.fait ? ' barre' : ''}" data-st="${esc(s.id)}" value="${esc(s.texte)}" maxlength="300" aria-label="Sous-tâche">
          <button type="button" class="efface" data-action="st-suppr" data-sid="${esc(s.id)}" aria-label="Supprimer la sous-tâche">✕</button>
        </li>`).join('')}
      </ul>
      <div class="rangee st-ajout">
        <input type="text" id="st-nouveau" class="saisie" placeholder="Ajouter une sous-tâche…" maxlength="300" enterkeyhint="enter" aria-label="Nouvelle sous-tâche">
        <button type="button" class="btn second st-plus" data-action="st-ajouter" aria-label="Ajouter la sous-tâche">＋</button>
      </div>
    </div>

    <label class="champ"><span>Note</span>
      <textarea class="saisie" rows="3" maxlength="5000" data-champ="note" placeholder="Détails, adresse, numéro…">${esc(t.note)}</textarea></label>

    ${nouveau ? '' : `
    <div class="actions-tache">
      ${t.fait
        ? '<button type="button" class="btn second" data-action="f-decocher">↩︎ Remettre à faire</button>'
        : `<div class="rangee">
            <button type="button" class="btn second" data-action="f-cocher">✓ Fait</button>
            <button type="button" class="btn second" data-action="f-demain">☀️ Demain</button>
          </div>`}
      <button type="button" class="btn danger" data-action="f-supprimer">🗑️ Supprimer</button>
    </div>`}
  </div>
  <footer>
    ${nouveau
      ? '<button type="button" class="btn gros" data-action="f-ajouter">Ajouter la tâche</button>'
      : '<button type="button" class="btn gros" data-action="fermer-feuille">OK</button>'}
  </footer>`;
}

// Après chaque modification d'une tâche existante, on enregistre tout de suite.
function apresModif({ rafraichir = true, recaler = false } = {}) {
  const t = brouillon.t;
  if (recaler) D.recalerRappel(t);
  if (!brouillon.nouveau && t.titre.trim()) sauver();
  if (rafraichir) rerendreFeuille(htmlFeuilleTache);
}

function definirDate(t, val) {
  t.echeance = val || null;
  if (!t.echeance) { t.heure = null; }
  if (t.recurrence && t.recurrence.type === 'mois') t.recurrence.jourMois = t.echeance ? D.versDate(t.echeance).getDate() : null;
}

function validerNouvelle() {
  const t = brouillon.t;
  t.titre = t.titre.trim();
  if (!t.titre) { toast('Donnez un titre à la tâche'); const f = $('#f-titre'); if (f) f.focus(); return; }
  if (t.recurrence && !t.echeance) definirDate(t, D.premiereDate(t.recurrence));
  t.sousTaches = t.sousTaches.filter(s => s.texte.trim());
  D.recalerRappel(t);
  etat.taches.push(t);
  sauver();
  brouillon = null;
  fermerFeuille();
  toast(`Ajoutée : ${t.titre}`);
}

function ajouterSousTache() {
  const champ = $('#st-nouveau');
  const texte = champ ? champ.value.trim() : '';
  if (!texte) return;
  brouillon.t.sousTaches.push({ id: D.nouvelId(), texte, fait: false });
  apresModif();
  const c = $('#st-nouveau'); if (c) c.focus();
}

// --- Feuille catégorie ---
function ouvrirCategorie(id) {
  if (id) {
    const c = catDe(id);
    if (!c) return;
    brouillonCat = { c: { ...c }, nouveau: false };
  } else {
    const libre = D.COULEURS.find(x => !etat.categories.some(c => c.couleur === x)) || D.COULEURS[0];
    brouillonCat = { c: { id: D.nouvelId(), nom: '', emoji: '📌', couleur: libre }, nouveau: true };
  }
  ouvrirFeuille(htmlFeuilleCategorie());
  if (!id) setTimeout(() => { const f = $('#c-nom'); if (f) f.focus(); }, 60);
}

function htmlFeuilleCategorie() {
  const { c, nouveau } = brouillonCat;
  return `
  <header>
    <h2 id="feuille-titre">${nouveau ? 'Nouvelle catégorie' : 'Modifier la catégorie'}</h2>
    <button type="button" data-action="fermer-feuille" aria-label="Fermer sans enregistrer">✕</button>
  </header>
  <div class="corps">
    <p class="centre"><span class="chip apercu" style="border-color:${c.couleur};background:${c.couleur}22"><span class="pastille" style="background:${c.couleur}"></span>${esc(c.emoji)} ${esc(c.nom || 'Aperçu')}</span></p>
    <label class="champ"><span>Nom</span>
      <input type="text" id="c-nom" class="saisie" maxlength="40" data-cchamp="nom" value="${esc(c.nom)}" placeholder="Ex. : Sport, Santé, Projets…" enterkeyhint="done"></label>
    <div class="champ"><span class="etiquette-champ">Couleur</span>
      <div class="couleurs">${D.COULEURS.map(x => `<button type="button" data-action="c-couleur" data-val="${x}" aria-pressed="${c.couleur === x}" style="background:${x}" aria-label="Couleur ${x}"></button>`).join('')}</div>
    </div>
    <div class="champ"><span class="etiquette-champ">Icône</span>
      <div class="emojis">
        <button type="button" data-action="c-emoji" data-val="" aria-pressed="${!c.emoji}" aria-label="Aucune icône">∅</button>
        ${D.EMOJIS.map(x => `<button type="button" data-action="c-emoji" data-val="${x}" aria-pressed="${c.emoji === x}">${x}</button>`).join('')}
      </div>
      <label class="champ autre-emoji"><span>Ou tapez votre propre emoji</span>
        <input type="text" class="saisie" maxlength="8" data-cchamp="emoji" value="${esc(c.emoji)}" aria-label="Emoji personnalisé"></label>
    </div>
    ${nouveau ? '' : '<button type="button" class="btn danger" data-action="c-supprimer">🗑️ Supprimer la catégorie</button>'}
  </div>
  <footer><button type="button" class="btn gros" data-action="c-enregistrer">${nouveau ? 'Créer la catégorie' : 'Enregistrer'}</button></footer>`;
}

function enregistrerCategorie() {
  const c = brouillonCat.c;
  c.nom = c.nom.trim();
  c.emoji = c.emoji.trim();
  if (!c.nom) { toast('Donnez un nom à la catégorie'); return; }
  if (etat.categories.some(x => x.id !== c.id && x.nom.toLocaleLowerCase('fr') === c.nom.toLocaleLowerCase('fr'))) {
    toast('Une catégorie porte déjà ce nom'); return;
  }
  const i = etat.categories.findIndex(x => x.id === c.id);
  if (i >= 0) etat.categories[i] = c; else etat.categories.push(c);
  sauver();
  const nouveau = brouillonCat.nouveau;
  fermerFeuille();
  toast(nouveau ? `Catégorie « ${c.nom} » créée` : 'Catégorie enregistrée');
}

async function supprimerCategorie() {
  const c = catDe(brouillonCat.c.id);
  if (!c) return;
  const n = etat.taches.filter(t => t.categorie === c.id).length;
  const choix = await demander({
    titre: `Supprimer « ${c.nom} » ?`,
    texte: n ? `${pluriel(n, 'tâche passera', 'tâches passeront')} en « Sans catégorie ». Aucune tâche n'est supprimée.` : 'Aucune tâche n\'utilise cette catégorie.',
    boutons: [{ id: 'oui', libelle: 'Supprimer la catégorie', style: 'danger' }]
  });
  if (choix !== 'oui') return;
  etat.categories = etat.categories.filter(x => x.id !== c.id);
  for (const t of etat.taches) if (t.categorie === c.id) t.categorie = null;
  if (etat.reglages.categorieDefaut === c.id) etat.reglages.categorieDefaut = etat.categories[0] ? etat.categories[0].id : null;
  if (ui.cat === c.id) ui.cat = null;
  sauver();
  fermerFeuille();
  toast('Catégorie supprimée');
}

// ---------- Rappels, notifications, pastille ----------
async function afficherNotification(titre, options) {
  if (!('Notification' in window) || Notification.permission !== 'granted') return false;
  const opts = { icon: 'icons/icon-192.png', badge: 'icons/icon-192.png', lang: 'fr', ...options };
  try {
    if ('serviceWorker' in navigator) {
      const reg = await navigator.serviceWorker.ready;
      await reg.showNotification(titre, opts);
      return true;
    }
  } catch (err) { /* repli ci-dessous */ }
  try { new Notification(titre, opts); return true; } catch (err) { return false; }
}

async function activerNotifications() {
  if (!('Notification' in window)) { ui.vue = 'reglages'; rendre(); return; }
  try {
    const rep = await Notification.requestPermission();
    if (rep === 'granted') {
      toast('Notifications activées 🔔');
      afficherNotification('Ma To-Do', { body: 'Les rappels sont activés. Gardez l\'application ouverte ou en arrière-plan pour qu\'ils sonnent.', tag: 'essai' });
    } else toast('Notifications non autorisées');
  } catch (err) { toast('Impossible de demander l\'autorisation'); }
  rendre();
}

function corpsRappel(t) {
  const c = catDe(t.categorie);
  const morceaux = [`Échéance : ${libelleEcheance(t).toLowerCase()}`];
  if (t.priorite === 'urgent') morceaux.unshift('🔴 Urgent');
  if (c) morceaux.push(`${c.emoji ? c.emoji + ' ' : ''}${c.nom}`);
  return morceaux.join(' · ');
}

function verifierRappels() {
  clearTimeout(minuterieRappel);
  const now = Date.now();
  const aEnvoyer = [];
  let change = false;
  for (const t of etat.taches) {
    if (t.fait) continue;
    const rp = D.momentRappel(t);
    if (rp === null || rp > now || t.rappelEnvoye === rp) continue;
    t.rappelEnvoye = rp;
    change = true;
    if (now - rp < 12 * 3600 * 1000) aEnvoyer.push(t); // un rappel très ancien n'est pas renvoyé : le bandeau suffit
  }
  if (change) sauver();
  if (aEnvoyer.length) {
    if (aEnvoyer.length <= 3) {
      for (const t of aEnvoyer) afficherNotification(`⏰ ${t.titre}`, { body: corpsRappel(t), tag: 'rappel-' + t.id });
    } else {
      afficherNotification(`⏰ ${aEnvoyer.length} rappels`, { body: aEnvoyer.map(t => t.titre).join(' · '), tag: 'rappels' });
    }
    if (document.visibilityState === 'visible') {
      toast(aEnvoyer.length === 1 ? `⏰ Rappel : ${aEnvoyer[0].titre}` : `⏰ ${aEnvoyer.length} rappels`);
    }
  }
  // Prochain rappel : on programme une vérification précise (tant que l'application tourne).
  let prochain = Infinity;
  for (const t of etat.taches) {
    const rp = D.momentRappel(t);
    if (rp !== null && rp > now && rp < prochain) prochain = rp;
  }
  if (prochain !== Infinity) minuterieRappel = setTimeout(verifierRappels, Math.min(prochain - now + 500, 2147483000));
  return change || aEnvoyer.length > 0;
}

function majBadge() {
  if (!('setAppBadge' in navigator)) return;
  const n = etat.reglages.badge ? tachesVue('aujourdhui', false).length : 0;
  try {
    (n ? navigator.setAppBadge(n) : navigator.clearAppBadge()).catch(() => {});
  } catch (err) { /* non pris en charge */ }
}

// ---------- Sauvegarde : export / import ----------
async function exporter() {
  const donnees = { app: 'ma-todo', version: D.VERSION_DONNEES, exporteLe: new Date().toISOString(), ...etat };
  const nom = `ma-todo-sauvegarde-${D.aujourdhui()}.json`;
  const blob = new Blob([JSON.stringify(donnees, null, 2)], { type: 'application/json' });
  const marquer = () => { etat.reglages.derniereSauvegarde = new Date().toISOString(); sauver(); rendre(); };
  try {
    const fichier = new File([blob], nom, { type: 'application/json' });
    if (navigator.canShare && navigator.canShare({ files: [fichier] })) {
      await navigator.share({ files: [fichier], title: 'Sauvegarde Ma To-Do' });
      marquer(); toast('Sauvegarde exportée ✓');
      return;
    }
  } catch (err) {
    if (err && err.name === 'AbortError') return;
  }
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url; a.download = nom;
  document.body.append(a); a.click(); a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 20000);
  marquer(); toast('Fichier de sauvegarde créé ✓');
}

async function importerFichier(fichier) {
  let donnees;
  try { donnees = D.normaliserEtat(JSON.parse(await fichier.text())); } catch (err) { donnees = null; }
  if (!donnees) { toast('⚠️ Ce fichier n\'est pas une sauvegarde Ma To-Do valide.'); return; }
  const n = donnees.taches.length;
  const choix = await demander({
    titre: 'Importer la sauvegarde ?',
    texte: `Le fichier contient ${pluriel(n, 'tâche', 'tâches')} et ${pluriel(donnees.categories.length, 'catégorie', 'catégories')}. « Remplacer » efface les données actuelles de ce téléphone ; « Ajouter » garde les deux.`,
    boutons: [
      { id: 'ajouter', libelle: 'Ajouter aux tâches actuelles' },
      { id: 'remplacer', libelle: 'Tout remplacer', style: 'danger' }
    ]
  });
  if (!choix) return;
  memoriserPourAnnuler();
  if (choix === 'remplacer') {
    etat = { ...donnees, reglages: { ...donnees.reglages, derniereSauvegarde: etat.reglages.derniereSauvegarde } };
  } else {
    const idsCats = new Set(etat.categories.map(c => c.id));
    for (const c of donnees.categories) if (!idsCats.has(c.id)) etat.categories.push(c);
    const idsT = new Set(etat.taches.map(t => t.id));
    let ajoutees = 0;
    for (const t of donnees.taches) if (!idsT.has(t.id)) { etat.taches.push(t); ajoutees++; }
    toast(`${pluriel(ajoutees, 'tâche ajoutée', 'tâches ajoutées')}`);
  }
  if (ui.cat && !catDe(ui.cat)) ui.cat = null;
  sauver(); appliquerTheme(); verifierRappels(); rendre();
  if (choix === 'remplacer') toast('Sauvegarde importée ✓');
}

async function toutEffacer() {
  const choix = await demander({
    titre: 'Tout effacer ?',
    texte: 'Toutes les tâches, catégories personnalisées et réglages de ce téléphone seront supprimés. Exportez d\'abord une sauvegarde si vous voulez les garder.',
    boutons: [{ id: 'oui', libelle: 'Tout effacer définitivement', style: 'danger' }]
  });
  if (choix !== 'oui') return;
  etat = D.etatInitial();
  annulable = null;
  ui.cat = null;
  sauver(); appliquerTheme(); rendre();
  toast('Toutes les données ont été effacées');
}

// ---------- Thème ----------
const requeteSombre = matchMedia('(prefers-color-scheme: dark)');
function appliquerTheme() {
  const t = etat.reglages.theme;
  const sombre = t === 'sombre' || (t === 'auto' && requeteSombre.matches);
  document.documentElement.dataset.mode = sombre ? 'sombre' : 'clair';
}
requeteSombre.addEventListener ? requeteSombre.addEventListener('change', appliquerTheme) : requeteSombre.addListener(appliquerTheme);

// ---------- Événements ----------
document.addEventListener('click', async e => {
  if (ignorerClic) { ignorerClic = false; e.preventDefault(); return; }
  const el = e.target.closest('[data-action]');
  if (!el) return;
  const action = el.dataset.action;
  const ligne = el.closest('.tache[data-id]');
  const id = ligne ? ligne.dataset.id : el.dataset.id;
  const t = brouillon ? brouillon.t : null;

  switch (action) {
    // Navigation
    case 'vue':
      ui.vue = el.dataset.vue;
      if (ui.rechercheOuverte) fermerRecherche(false);
      rendre(); window.scrollTo(0, 0);
      break;
    case 'reglages':
      ui.vue = ui.vue === 'reglages' ? 'aujourdhui' : 'reglages';
      if (ui.rechercheOuverte) fermerRecherche(false);
      rendre(); window.scrollTo(0, 0);
      break;
    case 'filtre-cat':
      ui.cat = el.dataset.cat || null;
      rendre();
      break;
    case 'recherche':
      ouvrirRecherche();
      break;
    case 'fermer-recherche':
      fermerRecherche(true);
      break;
    case 'tri':
      etat.reglages.tri = el.dataset.tri; sauver(); rendre();
      break;
    case 'masquer':
      etat.reglages[el.dataset.quoi] = true; sauver(); rendre();
      break;

    // Tâches dans la liste
    case 'cocher': cocher(id); break;
    case 'decocher': decocher(id); break;
    case 'demain': reporterDemain(id); break;
    case 'ouvrir': case 'ouvrir-id': ouvrirTache(id); break;
    case 'supprimer-def': supprimer(id, true); break;
    case 'nouvelle': ouvrirTache(null); break;
    case 'vider-historique': {
      const faites = etat.taches.filter(x => x.fait && filtreCat(x));
      const choix = await demander({
        titre: 'Effacer l\'historique ?',
        texte: `${pluriel(faites.length, 'tâche terminée sera supprimée', 'tâches terminées seront supprimées')} définitivement.`,
        boutons: [{ id: 'oui', libelle: 'Effacer', style: 'danger' }]
      });
      if (choix === 'oui') {
        memoriserPourAnnuler();
        const ids = new Set(faites.map(x => x.id));
        etat.taches = etat.taches.filter(x => !ids.has(x.id));
        sauver(); rendre(); toastAnnulable('Historique effacé');
      }
      break;
    }

    // Feuille tâche
    case 'fermer-feuille': fermerFeuille(); break;
    case 'f-ajouter': validerNouvelle(); break;
    case 'f-date': definirDate(t, el.dataset.val); apresModif({ recaler: true }); break;
    case 'f-sans-heure': t.heure = null; apresModif({ recaler: true }); break;
    case 'f-prio': t.priorite = el.dataset.val; apresModif(); break;
    case 'f-cat': t.categorie = el.dataset.val || null; apresModif(); break;
    case 'f-rappel': t.rappel = el.dataset.val; apresModif({ recaler: true }); break;
    case 'f-rec': {
      const type = el.dataset.val || null;
      if (!type) t.recurrence = null;
      else {
        t.recurrence = { type };
        if (type === 'jours') t.recurrence.jours = t.echeance ? [D.versDate(t.echeance).getDay()] : [1, 2, 3, 4, 5];
        if (!t.echeance) definirDate(t, D.premiereDate(t.recurrence));
        if (type === 'mois') t.recurrence.jourMois = D.versDate(t.echeance).getDate();
      }
      apresModif({ recaler: true });
      break;
    }
    case 'f-jour': {
      const n = Number(el.dataset.val);
      const j = t.recurrence.jours;
      if (j.includes(n)) { if (j.length > 1) j.splice(j.indexOf(n), 1); else toast('Gardez au moins un jour'); }
      else { j.push(n); j.sort(); }
      apresModif();
      break;
    }
    case 'st-ajouter': ajouterSousTache(); break;
    case 'st-cocher': {
      const s = t.sousTaches.find(x => x.id === el.dataset.sid);
      if (s) { s.fait = !s.fait; apresModif(); }
      break;
    }
    case 'st-suppr':
      t.sousTaches = t.sousTaches.filter(x => x.id !== el.dataset.sid);
      apresModif();
      break;
    case 'f-cocher': { const tid = t.id; fermerFeuille(); cocher(tid); break; }
    case 'f-decocher': { const tid = t.id; fermerFeuille(); decocher(tid); break; }
    case 'f-demain': { const tid = t.id; fermerFeuille(); reporterDemain(tid); break; }
    case 'f-supprimer': {
      const tid = t.id;
      if (await supprimer(tid)) { brouillon = null; fermerFeuille(); }
      break;
    }

    // Catégories
    case 'nouvelle-cat': ouvrirCategorie(null); break;
    case 'modifier-cat': ouvrirCategorie(el.dataset.id); break;
    case 'c-couleur': brouillonCat.c.couleur = el.dataset.val; rerendreFeuille(htmlFeuilleCategorie); break;
    case 'c-emoji': brouillonCat.c.emoji = el.dataset.val; rerendreFeuille(htmlFeuilleCategorie); break;
    case 'c-enregistrer': enregistrerCategorie(); break;
    case 'c-supprimer': supprimerCategorie(); break;

    // Réglages
    case 'reg-rappel': etat.reglages.rappelDefaut = el.dataset.val; sauver(); rendre(); break;
    case 'reg-cat': etat.reglages.categorieDefaut = el.dataset.val || null; sauver(); rendre(); break;
    case 'reg-theme': etat.reglages.theme = el.dataset.val; sauver(); appliquerTheme(); rendre(); break;
    case 'activer-notif': activerNotifications(); break;
    case 'tester-notif':
      if (!(await afficherNotification('⏰ Exemple de rappel', { body: 'Voici à quoi ressemblera un rappel de Ma To-Do.', tag: 'essai' }))) toast('La notification n\'a pas pu être affichée');
      break;
    case 'exporter': exporter(); break;
    case 'importer': $('#fichier').value = ''; $('#fichier').click(); break;
    case 'tout-effacer': toutEffacer(); break;
  }
});

feuilleFond.addEventListener('click', () => fermerFeuille());

// Saisie de texte dans les feuilles (enregistrée sans redessiner, pour garder le clavier).
feuille.addEventListener('input', e => {
  const el = e.target;
  if (brouillon) {
    const t = brouillon.t;
    if (el.dataset.champ === 'titre') { t.titre = el.value.replace(/\n/g, ' '); apresModif({ rafraichir: false }); }
    else if (el.dataset.champ === 'note') { t.note = el.value; apresModif({ rafraichir: false }); }
    else if (el.dataset.st) {
      const s = t.sousTaches.find(x => x.id === el.dataset.st);
      if (s) { s.texte = el.value; apresModif({ rafraichir: false }); }
    }
  } else if (brouillonCat && el.dataset.cchamp) {
    brouillonCat.c[el.dataset.cchamp] = el.value;
    const apercu = feuille.querySelector('.apercu');
    if (apercu) {
      const c = brouillonCat.c;
      apercu.innerHTML = `<span class="pastille" style="background:${c.couleur}"></span>${esc(c.emoji)} ${esc(c.nom || 'Aperçu')}`;
    }
  }
});
feuille.addEventListener('change', e => {
  const el = e.target;
  if (!brouillon) return;
  const t = brouillon.t;
  if (el.dataset.champ === 'echeance') { definirDate(t, el.value); apresModif({ recaler: true }); }
  else if (el.dataset.champ === 'heure') { t.heure = el.value || null; apresModif({ recaler: true }); }
  else if (el.dataset.st && !el.value.trim()) {
    t.sousTaches = t.sousTaches.filter(x => x.id !== el.dataset.st);
    apresModif();
  }
});
feuille.addEventListener('keydown', e => {
  if (e.key !== 'Enter') return;
  if (e.target.id === 'st-nouveau') { e.preventDefault(); ajouterSousTache(); }
  else if (e.target.id === 'f-titre') { e.preventDefault(); if (brouillon && brouillon.nouveau) validerNouvelle(); else e.target.blur(); }
  else if (e.target.id === 'c-nom') { e.preventDefault(); enregistrerCategorie(); }
  else if (e.target.dataset.st) { e.preventDefault(); e.target.blur(); }
});

// Ajout rapide
vueEl.addEventListener('submit', e => {
  if (e.target.dataset.form !== 'ajout-rapide') return;
  e.preventDefault();
  const champ = $('#ajout-titre');
  ajouterRapide(champ.value);
});

// Recherche
function ouvrirRecherche() {
  ui.rechercheOuverte = true;
  $('#recherche-barre').hidden = false;
  $('#btn-recherche').hidden = true;
  $('#recherche').focus();
}
function fermerRecherche(redessiner) {
  ui.rechercheOuverte = false; ui.recherche = '';
  $('#recherche').value = '';
  $('#recherche-barre').hidden = true;
  $('#btn-recherche').hidden = false;
  if (redessiner) rendre();
}
$('#recherche').addEventListener('input', e => { ui.recherche = e.target.value; rendre(); });
$('#recherche').addEventListener('keydown', e => { if (e.key === 'Enter') e.target.blur(); if (e.key === 'Escape') fermerRecherche(true); });

// Import
$('#fichier').addEventListener('change', e => { const f = e.target.files && e.target.files[0]; if (f) importerFichier(f); });

// Réglages à cocher
vueEl.addEventListener('change', e => {
  const cle = e.target.dataset.reglage;
  if (!cle) return;
  etat.reglages[cle] = e.target.checked;
  sauver();
});

// ---------- Glisser une tâche (droite = fait, gauche = demain) ----------
let glisse = null;
const SEUIL = 80;
vueEl.addEventListener('pointerdown', e => {
  if (e.pointerType === 'mouse' && e.button !== 0) return;
  const li = e.target.closest('.tache[data-id]');
  if (!li) return;
  glisse = { li, contenu: li.querySelector('.contenu'), x: e.clientX, y: e.clientY, dx: 0, actif: false, pid: e.pointerId };
});
vueEl.addEventListener('pointermove', e => {
  if (!glisse || e.pointerId !== glisse.pid) return;
  const dx = e.clientX - glisse.x, dy = e.clientY - glisse.y;
  if (!glisse.actif) {
    if (Math.abs(dy) > 12 && Math.abs(dy) > Math.abs(dx)) { glisse = null; return; }
    if (Math.abs(dx) > 14 && Math.abs(dx) > Math.abs(dy) * 1.3) {
      glisse.actif = true;
      glisse.li.classList.add('glisse');
      try { glisse.li.setPointerCapture(e.pointerId); } catch (err) { /* rien */ }
    } else return;
  }
  const fait = glisse.li.classList.contains('faite');
  let d = dx;
  if (fait && d < 0) d = 0; // une tâche terminée ne se reporte pas
  glisse.dx = d;
  glisse.contenu.style.transform = `translateX(${d}px)`;
  glisse.li.classList.toggle('vers-droite', d > 0);
  glisse.li.classList.toggle('vers-gauche', d < 0);
  glisse.li.classList.toggle('pret', Math.abs(d) >= SEUIL);
});
function finGlisse(annule) {
  if (!glisse) return;
  const { li, contenu, dx, actif } = glisse;
  glisse = null;
  if (!actif) return;
  ignorerClic = true;
  setTimeout(() => { ignorerClic = false; }, 350);
  li.classList.remove('glisse', 'pret');
  contenu.style.transition = 'transform .18s ease-out';
  contenu.style.transform = '';
  setTimeout(() => { contenu.style.transition = ''; li.classList.remove('vers-droite', 'vers-gauche'); }, 200);
  if (annule || Math.abs(dx) < SEUIL) return;
  const id = li.dataset.id;
  if (navigator.vibrate) navigator.vibrate(10);
  if (dx > 0) { if (li.classList.contains('faite')) decocher(id); else cocher(id); }
  else reporterDemain(id);
}
vueEl.addEventListener('pointerup', () => finGlisse(false));
vueEl.addEventListener('pointercancel', () => finGlisse(true));

// ---------- Cycle de vie ----------
function rafraichirSiPossible() {
  // On évite de redessiner pendant une saisie (le clavier se fermerait).
  const actif = document.activeElement;
  if (actif && vueEl.contains(actif) && actif.matches('input, textarea')) return;
  if (!feuille.hidden) return;
  rendre();
}
document.addEventListener('visibilitychange', () => {
  if (document.visibilityState !== 'visible') return;
  verifierRappels();
  majBadge();
  rafraichirSiPossible();
});
// Toutes les 30 s : rappels, changement de jour, bandeaux « bientôt ».
setInterval(() => {
  if (document.visibilityState !== 'visible') return;
  const change = verifierRappels();
  if (change || jourAffiche !== D.aujourdhui() || etat.taches.some(t => D.estBientot(t) || D.estEnRetard(t))) rafraichirSiPossible();
}, 30000);
// Si une autre fenêtre de l'application modifie les données, on se recharge.
window.addEventListener('storage', e => {
  if (e.key !== D.CLE) return;
  etat = D.charger(); appliquerTheme(); rafraichirSiPossible();
});

if ('serviceWorker' in navigator) {
  window.addEventListener('load', () => { navigator.serviceWorker.register('sw.js').catch(() => {}); });
}
if (navigator.storage && navigator.storage.persist) navigator.storage.persist().catch(() => {});

if ('scrollRestoration' in history) history.scrollRestoration = 'manual';
appliquerTheme();
verifierRappels();
majBadge();
rendre();
window.scrollTo(0, 0);
