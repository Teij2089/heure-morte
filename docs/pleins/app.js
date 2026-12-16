// Mes Pleins — application web installable (iPhone, Android, ordinateur).
// Toutes les données restent dans le stockage local du téléphone. Le seul accès réseau
// est la recherche des prix officiels, uniquement quand on la demande.

import * as C from './calculs.js';
import * as S from './stockage.js';
import * as P from './prix.js';

const $ = sel => document.querySelector(sel);
const h = v => String(v ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);
const couleurCss = n => (n ? '#' + ((n >>> 0) & 0xFFFFFF).toString(16).padStart(6, '0') : 'var(--doux)');
const ligneCarbu = k => C.CARBURANTS[k] ? C.CARBURANTS[k].libelle : k;

let D = S.charger();
const ui = {
  vue: 'accueil',
  voitureId: null,
  recherche: '',
  histToutes: false,
  carbuPrix: null,
  resultats: null,      // résultats de recherche des prix officiels
  position: null,
  chargement: false,
  statsToutes: false
};

function sauver() {
  try { S.enregistrer(D); }
  catch (e) { toast("Impossible d'enregistrer : la mémoire du navigateur est pleine."); }
}

function voiture() {
  return D.voitures.find(v => v.id === ui.voitureId) || D.voitures.find(v => v.id === D.reglages.voitureCourante) || D.voitures[0] || null;
}
function pleinsDe(id) { return D.pleins.filter(p => p.voitureId === id); }

// ---------- Petits outils d'interface ----------

let minuterieToast;
function toast(msg) {
  const t = $('#toast');
  t.textContent = msg; t.hidden = false;
  clearTimeout(minuterieToast);
  minuterieToast = setTimeout(() => { t.hidden = true; }, 3200);
}

let feuilleActuelle = null;
function ouvrirFeuille({ titre, corps, pied = '', monter }) {
  const f = $('#feuille');
  f.innerHTML = `<header><h2 id="feuille-titre">${h(titre)}</h2><button type="button" data-action="fermer" aria-label="Fermer">✕</button></header>
    <div class="corps">${corps}</div>${pied ? `<footer>${pied}</footer>` : ''}`;
  f.hidden = false; $('#feuille-fond').hidden = false;
  document.body.style.overflow = 'hidden';
  feuilleActuelle = { monter };
  if (monter) monter(f);
}
function fermerFeuille() {
  $('#feuille').hidden = true; $('#feuille-fond').hidden = true; $('#feuille').innerHTML = '';
  document.body.style.overflow = '';
  feuilleActuelle = null;
}
function confirmer(titre, texte, libelle = 'Confirmer', danger = true) {
  return new Promise(res => {
    ouvrirFeuille({
      titre, corps: `<p>${texte}</p>`,
      pied: `<button type="button" class="btn ${danger ? 'danger' : ''}" id="ok-conf">${h(libelle)}</button><button type="button" class="btn contour" id="non-conf">Annuler</button>`,
      monter: f => {
        f.querySelector('#ok-conf').onclick = () => { fermerFeuille(); res(true); };
        f.querySelector('#non-conf').onclick = () => { fermerFeuille(); res(false); };
      }
    });
  });
}

function champNombre(id, libelle, unite, valeur = '', { aide = '', mode = 'decimal' } = {}) {
  return `<label class="champ"><span>${h(libelle)}</span><div class="avec-unite">
    <input class="saisie" id="${id}" inputmode="${mode}" autocomplete="off" enterkeyhint="next" value="${h(valeur)}">
    <em>${h(unite)}</em></div><div class="aide" id="${id}-aide">${aide}</div></label>`;
}
const fmtSaisie = (v, dec) => (v == null || v === '' ? '' : C.nombre(v, dec).replace(/ /g, ''));

async function partagerFichier(nom, blob) {
  const fichier = new File([blob], nom, { type: blob.type });
  if (navigator.canShare && navigator.canShare({ files: [fichier] })) {
    try { await navigator.share({ files: [fichier], title: nom }); return true; }
    catch (e) { if (e && e.name === 'AbortError') return false; }
  }
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url; a.download = nom; document.body.appendChild(a); a.click(); a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 30000);
  return true;
}

// ---------- Rendu général ----------

const TITRES = { accueil: 'Mes Pleins', historique: 'Historique', prix: 'Prix du carburant', stats: 'Statistiques', plus: 'Plus' };

function rendre() {
  $('#titre').textContent = TITRES[ui.vue];
  document.querySelectorAll('.tabbar button').forEach(b => b.setAttribute('aria-current', b.dataset.vue === ui.vue ? 'page' : 'false'));
  const v = voiture();
  const barre = $('#voitures-barre');
  const montrerBarre = ui.vue !== 'plus' && D.voitures.length > 0;
  barre.hidden = !montrerBarre;
  if (montrerBarre) {
    barre.innerHTML = D.voitures.map(x => `<button type="button" class="chip" role="radio" aria-checked="${v && x.id === v.id && !(ui.vue === 'historique' && ui.histToutes) && !(ui.vue === 'stats' && ui.statsToutes)}" data-action="choisir-voiture" data-id="${x.id}"><span class="pastille" style="background:${couleurCss(x.couleur)}"></span>${h(x.nom)}</button>`).join('')
      + (ui.vue === 'historique' ? `<button type="button" class="chip" role="radio" aria-checked="${ui.histToutes}" data-action="toutes-voitures">Toutes</button>` : '')
      + (ui.vue === 'stats' ? `<button type="button" class="chip" role="radio" aria-checked="${ui.statsToutes}" data-action="toutes-voitures">Toutes</button>` : '');
  }
  $('#fab').hidden = !(ui.vue === 'accueil' || ui.vue === 'historique') || !v;
  const vue = $('#vue');
  vue.innerHTML = ({ accueil: vueAccueil, historique: vueHistorique, prix: vuePrix, stats: vueStats, plus: vuePlus })[ui.vue]();
  if (ui.vue === 'stats') brancherGraphiques();
  if (ui.vue === 'historique') {
    const r = $('#recherche');
    if (r) r.oninput = () => { ui.recherche = r.value; majListeHistorique(); };
  }
}

// ---------- Accueil ----------

function vueAccueil() {
  const v = voiture();
  if (!v) return `<div class="vide"><p>Aucune voiture pour l'instant.</p></div><button class="btn gros" data-action="voiture" data-id="0">Ajouter une voiture</button>`;
  const auj = C.aujourdhui();
  const pv = pleinsDe(v.id);
  const tr = C.troncons(pv);
  const tri = C.trier(pv);
  const dernier = tri[tri.length - 1];
  let html = `<button type="button" class="btn gros" data-action="nouveau-plein">＋ Nouveau plein — ${h(v.nom)}</button><div style="height:12px"></div>`;

  // Rappels doux (calculés à l'ouverture : les notifications ne sont pas fiables sur iPhone)
  const rappels = [];
  const au = C.autonomie(v, pv, auj);
  if (D.reglages.rappelsActifs) {
    if (au && au.kmRestants < D.reglages.seuilAutonomieKm) rappels.push(`⛽ ${h(v.nom)} : environ ${C.km(au.kmRestants)} d'autonomie estimée. Pensez au plein.`);
    if (dernier && auj - dernier.jour > D.reglages.joursSansPlein) rappels.push(`📝 Aucun plein noté pour ${h(v.nom)} depuis ${auj - dernier.jour} jours. Un oubli ?`);
  }
  if (D.pleins.length >= 5 && (!D.derniereSauvegarde || Date.now() - D.derniereSauvegarde > 30 * 86400000)) {
    rappels.push(`💾 Pensez à sauvegarder vos pleins (onglet Plus → Sauvegarde). Si Safari efface ses données, ils seraient perdus.`);
  }
  for (const r of rappels) html += `<div class="carte alerte"><p style="margin:0">${r}</p></div>`;

  const alerte = C.alerteConso(tr);
  if (alerte) {
    html += `<div class="carte alerte"><div class="etiquette">Conso plus élevée que d'habitude</div>
      <p>Dernier plein : <strong>${C.conso(alerte.derniere)}</strong> contre ${C.conso(alerte.habituelle)} d'habitude (+${C.pourcent(alerte.hausse)}).${alerte.deuxDeSuite ? ' Deux fois de suite.' : ''}</p>
      ${alerte.pistes.length ? `<p class="petit">Noté sur ce plein : ${alerte.pistes.map(h).join(', ')}.</p>` : `<p class="petit">Rien de particulier n'a été noté sur ce plein (trajets, charge…). Si ça continue, un contrôle peut être utile.</p>`}</div>`;
  }

  // Autonomie
  html += `<div class="carte"><div class="etiquette">Autonomie estimée</div>`;
  if (!au) html += `<p>Disponible après 2 pleins complets.</p>`;
  else {
    const pct = Math.max(0, Math.min(1, au.pourcentage));
    html += `<div class="valeur">≈ ${C.nombre(au.kmRestants, 0)} <small>km</small></div>
      <div class="jauge ${pct < 0.1 ? 'vide' : pct < 0.25 ? 'bas' : ''}" role="img" aria-label="Réservoir à ${C.pourcent(pct)}"><span style="width:${(pct * 100).toFixed(0)}%"></span></div>
      <p class="petit doux">≈ ${C.nombre(au.litresRestants, 0)} L sur ${C.nombre(v.reservoirL, 0)} L (${C.pourcent(pct)}) • ${au.viaReleve ? "d'après le compteur noté" : 'estimé selon votre rythme habituel'}</p>`;
  }
  html += `<button type="button" class="lien" data-action="releve">⏱ Noter le compteur actuel</button></div>`;

  // Conso
  const recente = C.consoRecente(tr, auj), globale = C.consoMoyenne(tr);
  html += `<div class="carte"><div class="etiquette">Consommation réelle</div>
    <div class="valeur">${recente != null ? C.nombre(recente, 1) : globale != null ? C.nombre(globale, 1) : '—'} <small>L/100 km</small></div>
    <p class="petit doux">${recente != null ? `Moyenne des 3 derniers mois • depuis le début : ${C.conso(globale)}` : globale != null ? 'Moyenne depuis le début (aucun plein ces 3 derniers mois)' : 'Il faut 2 pleins complets pour calculer la conso.'}</p>
    ${C.coutAuKm(tr) != null ? `<p>Coût carburant : <strong>${C.centimesKm(C.coutAuKm(tr))}</strong></p>` : ''}</div>`;

  // Dernier plein
  html += `<div class="carte"><div class="etiquette">Dernier plein</div>`;
  if (!dernier) html += `<p>Aucun plein noté pour ${h(v.nom)}.</p>`;
  else {
    const t = tr.find(x => x.arrivee.id === dernier.id);
    html += `<p><strong>${C.dateLongue(dernier.jour)}</strong> <span class="doux">(${C.ilYA(auj - dernier.jour)})</span></p>
      <p>${C.litres(dernier.litres)} à ${C.prixLitre(dernier.prixLitre)} = <strong>${C.euros(dernier.montant)}</strong></p>
      <p class="petit doux">${C.km(dernier.km)}${dernier.stationNom ? ' • ' + h(dernier.stationNom) : ''}${t ? ' • ' + C.conso(t.conso) : ''}${dernier.complet ? '' : ' • partiel'}</p>`;
  }
  html += `</div>`;

  // Budget
  const b = D.reglages.budgetMensuel;
  const dep = C.depenseMois(D.pleins, auj);
  html += `<button type="button" class="carte" data-action="budget"><div class="etiquette">Budget de ${C.moisNom(C.moisCle(auj)).toLowerCase()} (toutes voitures)</div>`;
  if (b > 0) {
    const reste = b - dep, pct = Math.min(1, dep / b);
    html += `<div class="valeur">${reste >= 0 ? `${C.eurosRond(reste)} <small>restants</small>` : `${C.eurosRond(-reste)} <small>de dépassement</small>`}</div>
      <div class="jauge ${pct >= 1 ? 'vide' : pct > 0.8 ? 'bas' : ''}"><span style="width:${(pct * 100).toFixed(0)}%"></span></div>
      <p class="petit doux">${C.euros(dep)} dépensés sur ${C.eurosRond(b)}</p>`;
  } else html += `<div class="valeur">${C.euros(dep)}</div><p class="petit doux">dépensés ce mois-ci. Touchez pour fixer un objectif mensuel.</p>`;
  html += `</button>`;

  // Station la moins chère
  const comp = C.comparerStations(D.stations.filter(s => s.favorite), D.prix, v.carburant, C.litresPleinType(v, pv), globale, auj);
  html += `<button type="button" class="carte" data-action="vue" data-vue="prix"><div class="etiquette">Station la moins chère (${h(C.CARBURANTS[v.carburant].court)})</div>`;
  if (!comp.offres.length) html += `<p>Aucun prix noté ces 60 derniers jours. Touchez pour chercher les prix officiels près de chez vous.</p>`;
  else {
    const m = comp.offres[0];
    html += `<p><strong>${h(m.station.nom)}</strong> — ${C.prixLitre(m.prix.prix)} <span class="doux petit">(${C.ilYA(m.ageJours)})</span></p>`;
    if (comp.offres.length > 1 && comp.economie > 0.005) html += `<p class="petit">Économie sur un plein de ${C.nombre(comp.litresPlein, 0)} L : <strong>${C.euros(comp.economie)}</strong> par rapport à ${h(comp.offres[comp.offres.length - 1].station.nom)}${m.coutDetour > 0.005 ? ' (détour compris)' : ''}.</p>`;
  }
  html += `</button>`;
  return html;
}

// ---------- Historique ----------

function pleinsHistorique() {
  const v = voiture();
  let l = ui.histToutes || !v ? D.pleins : pleinsDe(v.id);
  l = l.filter(p => C.correspond(p, ui.recherche));
  return l.sort((a, b) => b.jour - a.jour || b.km - a.km || b.id - a.id);
}

function listeHistoriqueHtml() {
  const l = pleinsHistorique();
  if (!l.length) return `<div class="vide">${ui.recherche ? 'Aucun plein ne correspond.' : 'Aucun plein noté pour l\'instant.<br>Touchez « ＋ Plein » pour commencer.'}</div>`;
  const consoPar = new Map();
  for (const v of D.voitures) for (const t of C.troncons(pleinsDe(v.id))) consoPar.set(t.arrivee.id, t.conso);
  let html = '', moisCourant = null;
  const parMois = new Map();
  for (const p of l) { const k = C.moisCle(p.jour); parMois.set(k, (parMois.get(k) || 0) + p.montant); }
  for (const p of l) {
    const k = C.moisCle(p.jour);
    if (k !== moisCourant) {
      if (moisCourant !== null) html += '</ul>';
      html += `<div class="entete-mois"><span>${C.moisNom(k)}</span><span>${C.euros(parMois.get(k))}</span></div><ul class="liste">`;
      moisCourant = k;
    }
    const vv = D.voitures.find(x => x.id === p.voitureId);
    const c = consoPar.get(p.id);
    html += `<li><button type="button" class="ligne-plein" data-action="plein" data-id="${p.id}">
      <span class="pastille" style="background:${couleurCss(vv && vv.couleur)}"></span>
      <span class="gauche"><span class="titre">${C.date(p.jour)}${ui.histToutes ? ' • ' + h(vv ? vv.nom : '') : ''} ${p.complet ? '' : '<span class="badge">partiel</span>'}</span>
      <span class="sous" style="display:block">${C.litres(p.litres)} • ${C.prixLitre(p.prixLitre)}${p.stationNom ? ' • ' + h(p.stationNom) : ''}</span></span>
      <span class="droite"><strong>${C.euros(p.montant)}</strong><span class="doux petit">${c != null ? C.conso(c) : C.km(p.km)}</span></span>
    </button></li>`;
  }
  return html + '</ul>';
}
function majListeHistorique() { const el = $('#liste-hist'); if (el) el.innerHTML = listeHistoriqueHtml(); }

function vueHistorique() {
  const v = voiture();
  const l = ui.histToutes || !v ? D.pleins : pleinsDe(v.id);
  return `<label class="champ"><span class="visually-hidden" hidden>Rechercher</span>
    <input class="saisie" id="recherche" type="search" placeholder="🔍 Station, mois (mars 2026), carburant…" value="${h(ui.recherche)}" autocomplete="off" enterkeyhint="search"></label>
    <p class="petit doux">${l.length} plein${l.length > 1 ? 's' : ''} • ${C.euros(C.total(l))} au total</p>
    <div id="liste-hist">${listeHistoriqueHtml()}</div>`;
}

// ---------- Formulaire de plein ----------

function formulairePlein(idPlein) {
  const existant = D.pleins.find(p => p.id === idPlein) || null;
  const v0 = existant ? D.voitures.find(v => v.id === existant.voitureId) : voiture();
  if (!v0) return;
  const etat = {
    voitureId: v0.id,
    complet: existant ? existant.complet : true,
    carburant: existant ? existant.carburant : v0.carburant,
    trajets: new Set(existant ? C.trajetsDe(existant) : []),
    conduite: existant ? existant.conduite : null,
    montantAuto: !existant
  };
  const stationsRecentes = [...new Map(C.trier(D.pleins).reverse().filter(p => p.stationNom).map(p => [C.normaliser(p.stationNom), p.stationNom])).values()].slice(0, 6);
  const nomsStations = [...new Set([...D.stations.map(s => s.nom), ...stationsRecentes])];

  const corps = `
    ${D.voitures.length > 1 ? `<div class="chips" id="f-voitures" style="margin-bottom:14px">${D.voitures.map(v => `<button type="button" class="chip" data-v="${v.id}" aria-pressed="${v.id === etat.voitureId}"><span class="pastille" style="background:${couleurCss(v.couleur)}"></span>${h(v.nom)}</button>`).join('')}</div>` : ''}
    <div class="segment" id="f-complet"><button type="button" data-c="1">Plein complet</button><button type="button" data-c="0">Partiel</button></div>
    <p class="aide" id="f-complet-aide" style="margin:-6px 0 14px"></p>
    ${champNombre('f-km', 'Kilométrage au compteur', 'km', existant ? fmtSaisie(existant.km, 0) : '', { mode: 'numeric' })}
    <div class="rangee">
      ${champNombre('f-litres', 'Litres', 'L', existant ? fmtSaisie(existant.litres, 2) : '')}
      ${champNombre('f-prix', 'Prix au litre', '€', existant ? fmtSaisie(existant.prixLitre, 3) : '')}
    </div>
    ${champNombre('f-montant', 'Montant payé', '€', existant ? fmtSaisie(existant.montant, 2) : '', { aide: 'Calculé tout seul, modifiable (arrondi de la pompe).' })}
    <label class="champ"><span>Date</span><input class="saisie" id="f-date" type="date" value="${C.isoDe(existant ? existant.jour : C.aujourdhui())}" max="${C.isoDe(C.aujourdhui() + 1)}"></label>
    <label class="champ"><span>Station</span><input class="saisie" id="f-station" list="f-stations" autocomplete="off" placeholder="Ex. Leclerc Annecy" value="${h(existant ? existant.stationNom : '')}">
      <datalist id="f-stations">${nomsStations.map(n => `<option value="${h(n)}">`).join('')}</datalist></label>
    ${stationsRecentes.length ? `<div class="chips" id="f-recentes" style="margin:-6px 0 14px">${stationsRecentes.map(n => `<button type="button" class="chip" data-s="${h(n)}">${h(n)}</button>`).join('')}</div>` : ''}
    <label class="champ"><span>Carburant</span><select class="saisie" id="f-carbu">${Object.keys(C.CARBURANTS).map(k => `<option value="${k}" ${k === etat.carburant ? 'selected' : ''}>${h(ligneCarbu(k))}</option>`).join('')}</select></label>
    <details ${existant && (existant.trajets || existant.conduite || existant.charge || existant.remorque || existant.note) ? 'open' : ''}>
      <summary style="min-height:44px;font-weight:700;color:var(--accent);padding:10px 0">Détails du trajet (facultatif)</summary>
      <p class="aide">Trajets faits avec le plein précédent : sert à comprendre la conso.</p>
      <div class="chips" id="f-trajets" style="margin:8px 0 12px">${Object.entries(C.TRAJETS).map(([k, l]) => `<button type="button" class="chip" data-t="${k}" aria-pressed="${etat.trajets.has(k)}">${l}</button>`).join('')}</div>
      <div class="chips" id="f-conduite" style="margin-bottom:8px">${Object.entries(C.CONDUITES).map(([k, l]) => `<button type="button" class="chip" data-k="${k}" aria-pressed="${etat.conduite === k}">${l}</button>`).join('')}</div>
      <label class="bascule">Voiture chargée<input type="checkbox" id="f-charge" ${existant && existant.charge ? 'checked' : ''}></label>
      <label class="bascule">Remorque<input type="checkbox" id="f-remorque" ${existant && existant.remorque ? 'checked' : ''}></label>
      <label class="champ"><span>Note</span><textarea class="saisie" id="f-note" rows="2">${h(existant ? existant.note : '')}</textarea></label>
    </details>
    <label class="bascule">Ajouter ce prix à l'historique de la station<input type="checkbox" id="f-memo" checked></label>
    <p class="aide erreur" id="f-erreur"></p>
    ${existant ? `<button type="button" class="btn danger" id="f-suppr" style="margin-top:20px">Supprimer ce plein</button>` : ''}`;

  ouvrirFeuille({
    titre: existant ? 'Modifier le plein' : 'Nouveau plein',
    corps,
    pied: `<button type="button" class="btn gros" id="f-ok">Enregistrer</button>`,
    monter: f => {
      const q = s => f.querySelector(s);
      const majSegment = () => {
        f.querySelectorAll('#f-complet button').forEach(b => b.setAttribute('aria-pressed', String((b.dataset.c === '1') === etat.complet)));
        q('#f-complet-aide').textContent = etat.complet ? 'Réservoir rempli à ras bord : sert au calcul de la conso.' : 'Réservoir pas rempli à ras bord : les litres seront comptés au prochain plein complet.';
      };
      const majKm = () => {
        const kmV = C.lire(q('#f-km').value);
        const autres = C.trier(pleinsDe(etat.voitureId).filter(p => !existant || p.id !== existant.id));
        const dernierP = autres[autres.length - 1];
        const aide = q('#f-km-aide');
        aide.className = 'aide';
        if (!dernierP) { aide.textContent = ''; return; }
        if (kmV != null && kmV <= dernierP.km && !existant) {
          aide.className = 'aide erreur';
          aide.textContent = `Attention : le dernier plein était à ${C.km(dernierP.km)}.`;
        } else aide.textContent = `Dernier plein : ${C.km(dernierP.km)} le ${C.date(dernierP.jour)}${kmV != null && kmV > dernierP.km ? ` • +${C.km(kmV - dernierP.km)}` : ''}`;
      };
      const recalcul = source => {
        const l = C.lire(q('#f-litres').value), p = C.lire(q('#f-prix').value), m = C.lire(q('#f-montant').value);
        if (source === 'montant') etat.montantAuto = q('#f-montant').value.trim() === '';
        if (etat.montantAuto && l != null && p != null) q('#f-montant').value = fmtSaisie(Math.round(l * p * 100) / 100, 2);
        const aide = q('#f-montant-aide');
        if (p == null && l > 0 && m != null) aide.textContent = `Prix au litre calculé : ${C.prixLitre(m / l)}`;
        else aide.textContent = etat.montantAuto ? 'Calculé tout seul, modifiable (arrondi de la pompe).' : 'Montant saisi à la main.';
      };
      majSegment(); majKm(); recalcul();
      f.querySelectorAll('#f-complet button').forEach(b => b.onclick = () => { etat.complet = b.dataset.c === '1'; majSegment(); });
      f.querySelectorAll('#f-voitures .chip').forEach(b => b.onclick = () => {
        etat.voitureId = +b.dataset.v;
        f.querySelectorAll('#f-voitures .chip').forEach(x => x.setAttribute('aria-pressed', String(x === b)));
        const vv = D.voitures.find(x => x.id === etat.voitureId);
        if (vv && !existant) q('#f-carbu').value = vv.carburant;
        majKm();
      });
      f.querySelectorAll('#f-recentes .chip').forEach(b => b.onclick = () => { q('#f-station').value = b.dataset.s; });
      f.querySelectorAll('#f-trajets .chip').forEach(b => b.onclick = () => {
        const t = b.dataset.t;
        etat.trajets.has(t) ? etat.trajets.delete(t) : etat.trajets.add(t);
        b.setAttribute('aria-pressed', String(etat.trajets.has(t)));
      });
      f.querySelectorAll('#f-conduite .chip').forEach(b => b.onclick = () => {
        etat.conduite = etat.conduite === b.dataset.k ? null : b.dataset.k;
        f.querySelectorAll('#f-conduite .chip').forEach(x => x.setAttribute('aria-pressed', String(x.dataset.k === etat.conduite)));
      });
      q('#f-km').oninput = majKm;
      q('#f-litres').oninput = () => recalcul('litres');
      q('#f-prix').oninput = () => recalcul('prix');
      q('#f-montant').oninput = () => recalcul('montant');
      if (q('#f-suppr')) q('#f-suppr').onclick = async () => {
        if (await confirmer('Supprimer ce plein ?', `Plein du ${C.date(existant.jour)} (${C.euros(existant.montant)}). Cette action est définitive.`, 'Supprimer')) {
          D.pleins = D.pleins.filter(p => p.id !== existant.id); sauver(); rendre(); toast('Plein supprimé.');
        }
      };
      q('#f-ok').onclick = () => {
        const kmV = C.lire(q('#f-km').value), l = C.lire(q('#f-litres').value);
        let p = C.lire(q('#f-prix').value), m = C.lire(q('#f-montant').value);
        const jour = C.jourIso(q('#f-date').value);
        if (p == null && m != null && l > 0) p = Math.round(m / l * 1000) / 1000;
        if (m == null && p != null && l != null) m = Math.round(l * p * 100) / 100;
        const err = q('#f-erreur');
        if (kmV == null || kmV < 0 || !(l > 0) || !(p > 0) || jour == null) {
          err.textContent = 'Remplissez au moins le kilométrage, les litres et le prix (ou le montant).'; return;
        }
        if (l > 300 || p > 10) { err.textContent = 'Vérifiez les litres et le prix au litre (valeurs inhabituelles).'; return; }
        const stationNom = q('#f-station').value.trim();
        let stationId = null;
        if (stationNom) {
          let s = S.stationParNom(D, stationNom);
          if (!s) { s = { id: S.prochainId(D.stations), nom: stationNom, adresse: '', ville: '', detourKm: 0, idOfficiel: null, favorite: true }; D.stations.push(s); }
          stationId = s.id;
        }
        const plein = {
          id: existant ? existant.id : S.prochainId(D.pleins), voitureId: etat.voitureId, jour, km: kmV, litres: l, prixLitre: p, montant: m,
          stationId, stationNom, carburant: q('#f-carbu').value, complet: etat.complet,
          trajets: [...etat.trajets].join(','), conduite: etat.conduite, charge: q('#f-charge').checked, remorque: q('#f-remorque').checked,
          note: q('#f-note').value.trim(), photos: ''
        };
        if (existant) Object.assign(existant, plein); else D.pleins.push(plein);
        if (q('#f-memo').checked && stationId) S.ajouterPrix(D, { stationId, carburant: plein.carburant, prix: p, jour, source: 'PLEIN' });
        ui.voitureId = etat.voitureId; D.reglages.voitureCourante = etat.voitureId;
        sauver(); fermerFeuille(); rendre();
        const t = C.troncons(pleinsDe(etat.voitureId)).find(x => x.arrivee.id === plein.id);
        toast(t ? `Plein enregistré • ${C.conso(t.conso)} depuis le dernier plein complet` : 'Plein enregistré.');
      };
      if (!existant) setTimeout(() => q('#f-km').focus(), 250);
    }
  });
}

function feuilleReleve() {
  const v = voiture(); if (!v) return;
  const tri = C.trier(pleinsDe(v.id));
  const dernierKm = tri.length ? tri[tri.length - 1].km : 0;
  ouvrirFeuille({
    titre: 'Compteur actuel',
    corps: `<p>Pour une autonomie plus juste, tapez le kilométrage affiché au tableau de bord de la ${h(v.nom)}.</p>${champNombre('r-km', 'Kilométrage', 'km', '', { mode: 'numeric', aide: dernierKm ? `Dernier plein : ${C.km(dernierKm)}` : '' })}`,
    pied: `<button type="button" class="btn gros" id="r-ok">Enregistrer</button>`,
    monter: f => {
      f.querySelector('#r-ok').onclick = () => {
        const kmV = C.lire(f.querySelector('#r-km').value);
        if (kmV == null || kmV <= dernierKm) { f.querySelector('#r-km-aide').className = 'aide erreur'; f.querySelector('#r-km-aide').textContent = `Doit dépasser ${C.km(dernierKm)} (dernier plein).`; return; }
        v.releveKm = kmV; v.releveJour = C.aujourdhui(); sauver(); fermerFeuille(); rendre(); toast('Compteur noté.');
      };
      setTimeout(() => f.querySelector('#r-km').focus(), 250);
    }
  });
}

function feuilleBudget() {
  ouvrirFeuille({
    titre: 'Budget carburant mensuel',
    corps: `<p>Objectif de dépense par mois, toutes voitures confondues. Laissez vide pour ne pas en avoir.</p>
      ${champNombre('b-val', 'Budget par mois', '€', D.reglages.budgetMensuel > 0 ? fmtSaisie(D.reglages.budgetMensuel, 0) : '', { aide: `Moyenne des 3 derniers mois : ${C.euros(C.moyenneMensuelle3Mois(D.pleins, C.aujourdhui()))}` })}`,
    pied: `<button type="button" class="btn gros" id="b-ok">Enregistrer</button>`,
    monter: f => {
      f.querySelector('#b-ok').onclick = () => {
        D.reglages.budgetMensuel = Math.max(0, C.lire(f.querySelector('#b-val').value) || 0); sauver(); fermerFeuille(); rendre();
      };
    }
  });
}

// ---------- Prix et comparateur ----------

function vuePrix() {
  const v = voiture();
  const auj = C.aujourdhui();
  const carbu = ui.carbuPrix || (v ? v.carburant : 'SP98');
  const pv = v ? pleinsDe(v.id) : [];
  const litresPlein = v ? C.litresPleinType(v, pv) : 50;
  const consoV = v ? C.consoMoyenne(C.troncons(pv)) : null;
  const comp = C.comparerStations(D.stations.filter(s => s.favorite), D.prix, carbu, litresPlein, consoV, auj);
  let html = `<div class="chips" style="margin-bottom:14px">${Object.keys(C.CARBURANTS).map(k => `<button type="button" class="chip" data-action="carbu-prix" data-c="${k}" aria-pressed="${k === carbu}">${C.CARBURANTS[k].court}</button>`).join('')}</div>`;

  html += `<h2 style="margin-top:4px">Mes stations</h2>`;
  if (!comp.offres.length) html += `<div class="carte"><p>Aucun prix ${h(C.CARBURANTS[carbu].court)} récent dans vos stations. Cherchez ci-dessous les prix officiels et ajoutez vos stations habituelles.</p></div>`;
  else {
    if (comp.offres.length > 1 && comp.economie > 0.005) html += `<div class="carte ok"><p style="margin:0">Pour un plein de <strong>${C.nombre(litresPlein, 0)} L</strong>${v ? ` (${h(v.nom)})` : ''}, aller chez <strong>${h(comp.offres[0].station.nom)}</strong> fait économiser <strong>${C.euros(comp.economie)}</strong> par rapport à la plus chère${consoV ? ', détour compris' : ''}.</p></div>`;
    html += '<ul class="liste">' + comp.offres.map((o, i) => `<li><button type="button" class="ligne-plein" data-action="station" data-id="${o.station.id}">
      <span class="gauche"><span class="titre">${i === 0 ? '🏆 ' : ''}${h(o.station.nom)}</span>
      <span class="sous" style="display:block">${C.ilYA(o.ageJours)}${o.prix.source === 'OFFICIEL' ? ' • officiel' : o.prix.source === 'PLEIN' ? ' • noté au plein' : ''}${o.coutDetour > 0.005 ? ` • détour ${C.euros(o.coutDetour)}` : ''}</span></span>
      <span class="droite"><strong>${C.prixLitre(o.prix.prix)}</strong><span class="doux petit">plein ${C.eurosRond(o.coutTotal)}</span></span></button></li>`).join('') + '</ul>';
  }
  const autres = D.stations.filter(s => !comp.offres.some(o => o.station.id === s.id));
  if (autres.length) html += `<details><summary style="min-height:44px;padding:10px 0;font-weight:700;color:var(--accent)">Autres stations enregistrées (${autres.length})</summary><ul class="liste">${autres.map(s => `<li><button type="button" class="ligne-plein" data-action="station" data-id="${s.id}"><span class="gauche"><span class="titre">${h(s.nom)}</span><span class="sous" style="display:block">${s.favorite ? `pas de prix ${C.CARBURANTS[carbu].court} récent` : 'masquée du comparateur'}</span></span></button></li>`).join('')}</ul></details>`;
  const officielles = D.stations.filter(s => s.idOfficiel);
  html += `<div class="rangee" style="margin-top:8px">
    ${officielles.length ? `<button type="button" class="btn second" data-action="actualiser" ${ui.chargement ? 'disabled' : ''}>🔄 Actualiser</button>` : ''}
    <button type="button" class="btn contour" data-action="station" data-id="0">＋ Station</button></div>`;

  html += `<h2>Prix officiels</h2>
    <div class="carte"><label class="champ" style="margin-bottom:10px"><span>Code postal ou ville</span>
      <input class="saisie" id="cherche-cp" inputmode="search" autocomplete="postal-code" placeholder="Ex. 74000 ou Annecy" enterkeyhint="search" value="${h(ui.saisieCp || '')}"></label>
      <div class="rangee"><button type="button" class="btn" data-action="chercher" ${ui.chargement ? 'disabled' : ''}>Chercher</button>
      <button type="button" class="btn second" data-action="autour" ${ui.chargement ? 'disabled' : ''}>📍 Autour de moi</button></div>
      <p class="aide">Source : prix-carburants.gouv.fr (ministère de l'Économie), via data.economie.gouv.fr. Seul ce que vous tapez (ou votre position si vous choisissez « Autour de moi ») est envoyé.</p></div>`;
  if (ui.chargement) html += `<p class="centre doux">Recherche en cours…</p>`;
  if (ui.resultats) html += resultatsHtml(carbu, litresPlein);
  return html;
}

function resultatsHtml(carbu, litresPlein) {
  const auj = C.aujourdhui();
  const pos = ui.position;
  const liste = ui.resultats.map(s => ({ s, p: s.prix.find(x => x.carburant === carbu), d: pos && s.lat != null ? P.distanceKm(pos.lat, pos.lon, s.lat, s.lon) : null }));
  const avec = liste.filter(x => x.p).sort((a, b) => a.p.prix - b.p.prix);
  const sans = liste.length - avec.length;
  if (!avec.length) return `<div class="carte"><p>${liste.length ? `Aucune des ${liste.length} stations trouvées ne vend du ${h(C.CARBURANTS[carbu].court)}.` : 'Aucune station trouvée.'}</p></div>`;
  const ecart = avec[avec.length - 1].p.prix - avec[0].p.prix;
  return `<p class="petit doux">${avec.length} station${avec.length > 1 ? 's' : ''} avec du ${h(C.CARBURANTS[carbu].court)}${sans ? ` (${sans} sans)` : ''}, de la moins chère à la plus chère.${ecart > 0 ? ` Écart sur un plein de ${C.nombre(litresPlein, 0)} L : ${C.euros(ecart * litresPlein)}.` : ''}</p>
    <ul class="liste">${avec.map((x, i) => {
      const deja = D.stations.some(st => st.idOfficiel === x.s.id);
      return `<li><div class="ligne-plein" style="flex-wrap:wrap">
        <span class="gauche"><span class="titre">${i === 0 ? '🏆 ' : ''}${h(x.s.adresse || 'Station ' + x.s.id)}</span>
        <span class="sous" style="display:block">${h(x.s.cp)} ${h(x.s.ville)}${x.d != null ? ` • ${C.nombre(x.d, 1)} km` : ''} • ${C.ilYA(auj - x.p.jour)}</span></span>
        <span class="droite"><strong>${C.prixLitre(x.p.prix)}</strong><span class="doux petit">plein ${C.eurosRond(x.p.prix * litresPlein)}</span></span>
        <button type="button" class="btn ${deja ? 'contour' : 'second'}" style="min-height:46px;font-size:16px;margin-top:8px" data-action="ajouter-officielle" data-id="${h(x.s.id)}">${deja ? '✓ Dans mes stations (mettre à jour)' : '＋ Ajouter à mes stations'}</button>
      </div></li>`;
    }).join('')}</ul>`;
}

function importerOfficielle(s) {
  let st = D.stations.find(x => x.idOfficiel === s.id);
  if (!st) {
    st = { id: S.prochainId(D.stations), nom: P.nomPropose(s), adresse: s.adresse, ville: `${s.cp} ${s.ville}`.trim(), detourKm: 0, idOfficiel: s.id, favorite: true };
    D.stations.push(st);
  }
  for (const p of s.prix) S.ajouterPrix(D, { stationId: st.id, carburant: p.carburant, prix: p.prix, jour: p.jour, source: 'OFFICIEL' });
  return st;
}

async function lancerRecherche(fn) {
  ui.chargement = true; rendre();
  try {
    ui.resultats = await fn();
  } catch (e) {
    toast(e.message || 'Recherche impossible.');
  } finally {
    ui.chargement = false; rendre();
  }
}

async function actualiserOfficielles() {
  const ids = D.stations.filter(s => s.idOfficiel).map(s => s.idOfficiel);
  ui.chargement = true; rendre();
  try {
    const res = await P.parIds(ids);
    res.forEach(importerOfficielle); sauver();
    toast(`Prix mis à jour pour ${res.length} station${res.length > 1 ? 's' : ''}.`);
  } catch (e) { toast(e.message || 'Actualisation impossible.'); }
  finally { ui.chargement = false; rendre(); }
}

function feuilleStation(id) {
  const st = D.stations.find(s => s.id === id) || null;
  const historique = st ? D.prix.filter(p => p.stationId === st.id).sort((a, b) => b.jour - a.jour || b.id - a.id).slice(0, 40) : [];
  const carbuDefaut = ui.carbuPrix || (voiture() ? voiture().carburant : 'SP98');
  ouvrirFeuille({
    titre: st ? st.nom : 'Nouvelle station',
    corps: `<label class="champ"><span>Nom</span><input class="saisie" id="s-nom" value="${h(st ? st.nom : '')}" placeholder="Ex. Intermarché Seynod"></label>
      ${st && (st.adresse || st.ville) ? `<p class="petit doux">${h([st.adresse, st.ville].filter(Boolean).join(', '))}${st.idOfficiel ? ` • n° officiel ${h(st.idOfficiel)}` : ''}</p>` : ''}
      ${champNombre('s-detour', 'Détour (aller-retour) par rapport à mon trajet habituel', 'km', st && st.detourKm ? fmtSaisie(st.detourKm, 1) : '', { aide: 'Le coût du détour est ajouté dans le comparateur.' })}
      <label class="bascule">Utiliser dans le comparateur<input type="checkbox" id="s-fav" ${!st || st.favorite ? 'checked' : ''}></label>
      <div class="separateur"></div>
      <div class="etiquette">Noter un prix vu aujourd'hui</div>
      <div class="rangee"><label class="champ"><span>Carburant</span><select class="saisie" id="s-carbu">${Object.keys(C.CARBURANTS).map(k => `<option value="${k}" ${k === carbuDefaut ? 'selected' : ''}>${C.CARBURANTS[k].court}</option>`).join('')}</select></label>
      ${champNombre('s-prix', 'Prix', '€/L', '')}</div>
      ${historique.length ? `<div class="etiquette" style="margin-top:8px">Historique des prix</div><table class="tab"><tr><th>Date</th><th>Carburant</th><th>Prix</th><th></th></tr>${historique.map(p => `<tr><td>${C.date(p.jour)}</td><td>${C.CARBURANTS[p.carburant].court}</td><td>${C.nombre(p.prix, 3)}</td><td><button type="button" class="lien" data-suppr-prix="${p.id}" aria-label="Supprimer ce prix">✕</button></td></tr>`).join('')}</table>` : ''}
      ${st ? `<button type="button" class="btn danger" id="s-suppr" style="margin-top:20px">Supprimer la station</button>` : ''}`,
    pied: `<button type="button" class="btn gros" id="s-ok">Enregistrer</button>`,
    monter: f => {
      const q = s => f.querySelector(s);
      f.querySelectorAll('[data-suppr-prix]').forEach(b => b.onclick = () => {
        D.prix = D.prix.filter(p => p.id !== +b.dataset.supprPrix); sauver(); b.closest('tr').remove();
      });
      if (q('#s-suppr')) q('#s-suppr').onclick = async () => {
        if (await confirmer('Supprimer la station ?', `« ${h(st.nom)} » et son historique de prix. Les pleins faits là-bas sont gardés.`, 'Supprimer')) {
          D.stations = D.stations.filter(s => s.id !== st.id); D.prix = D.prix.filter(p => p.stationId !== st.id);
          D.pleins.forEach(p => { if (p.stationId === st.id) p.stationId = null; });
          sauver(); rendre();
        }
      };
      q('#s-ok').onclick = () => {
        const nom = q('#s-nom').value.trim();
        if (!nom) { toast('Donnez un nom à la station.'); return; }
        const autre = S.stationParNom(D, nom);
        if (autre && (!st || autre.id !== st.id)) { toast('Une station porte déjà ce nom.'); return; }
        const s = st || { id: S.prochainId(D.stations), adresse: '', ville: '', idOfficiel: null };
        s.nom = nom; s.detourKm = Math.max(0, C.lire(q('#s-detour').value) || 0); s.favorite = q('#s-fav').checked;
        if (!st) D.stations.push(s);
        const prixV = C.lire(q('#s-prix').value);
        if (prixV > 0 && prixV < 10) S.ajouterPrix(D, { stationId: s.id, carburant: q('#s-carbu').value, prix: prixV, jour: C.aujourdhui(), source: 'MANUEL' });
        sauver(); fermerFeuille(); rendre(); toast('Station enregistrée.');
      };
    }
  });
}

// ---------- Statistiques ----------

function graphConso(points) {
  if (points.length < 2) return `<p class="doux">Il faut au moins 3 pleins complets pour tracer la courbe.</p>`;
  const W = 340, H = 180, g = 34, d = 10, hm = 12, b = 24;
  const vals = points.flatMap(p => [p.valeur, p.moyenne3Mois]);
  let min = Math.min(...vals), max = Math.max(...vals);
  const marge = Math.max(0.5, (max - min) * 0.15); min = Math.max(0, Math.floor(min - marge)); max = Math.ceil(max + marge);
  const x0 = points[0].jour, x1 = points[points.length - 1].jour;
  const X = j => g + (x1 === x0 ? (W - g - d) / 2 : (j - x0) / (x1 - x0) * (W - g - d));
  const Y = v => hm + (1 - (v - min) / (max - min)) * (H - hm - b);
  const pas = (max - min) / 4;
  let s = '';
  for (let i = 0; i <= 4; i++) { const v = min + pas * i; s += `<line class="grille" x1="${g}" x2="${W - d}" y1="${Y(v)}" y2="${Y(v)}"/><text class="axe" x="${g - 6}" y="${Y(v) + 4}" text-anchor="end">${C.nombre(v, max - min < 5 ? 1 : 0)}</text>`; }
  s += `<text class="axe" x="${g}" y="${H - 6}">${C.date(x0)}</text><text class="axe" x="${W - d}" y="${H - 6}" text-anchor="end">${C.date(x1)}</text>`;
  s += `<polyline class="moyenne" points="${points.map(p => `${X(p.jour).toFixed(1)},${Y(p.moyenne3Mois).toFixed(1)}`).join(' ')}"/>`;
  points.forEach((p, i) => {
    s += `<circle class="point" cx="${X(p.jour).toFixed(1)}" cy="${Y(p.valeur).toFixed(1)}" r="5" data-i="${i}"/>`;
    s += `<circle class="cible" cx="${X(p.jour).toFixed(1)}" cy="${Y(p.valeur).toFixed(1)}" r="16" data-i="${i}" data-info="${h(`${C.date(p.jour)} : ${C.conso(p.valeur)} • moyenne 3 mois ${C.conso(p.moyenne3Mois)}`)}"/>`;
  });
  return `<div class="legende"><span><i class="rond"></i>Chaque plein complet</span><span><i class="pointille"></i>Moyenne sur 3 mois</span></div>
    <div class="graphique"><svg viewBox="0 0 ${W} ${H}" role="img" aria-label="Consommation par plein, en litres aux 100 km">${s}</svg></div>
    <p class="info-graph" aria-live="polite">Touchez un point pour voir le détail.</p>`;
}

function graphMois(mois) {
  const W = 340, H = 170, g = 40, d = 6, hm = 14, b = 22;
  const max = Math.max(10, ...mois.map(m => m.montant));
  const pasY = max > 400 ? 200 : max > 200 ? 100 : max > 80 ? 50 : 20;
  const haut = Math.ceil(max / pasY) * pasY;
  const Y = v => hm + (1 - v / haut) * (H - hm - b);
  const lb = (W - g - d) / mois.length;
  let s = '';
  for (let v = 0; v <= haut; v += pasY) s += `<line class="grille" x1="${g}" x2="${W - d}" y1="${Y(v)}" y2="${Y(v)}"/><text class="axe" x="${g - 6}" y="${Y(v) + 4}" text-anchor="end">${v} €</text>`;
  mois.forEach((m, i) => {
    const x = g + i * lb + 2, w = Math.max(2, lb - 4), y = Y(m.montant), hh = Y(0) - y;
    if (m.montant > 0) s += `<path class="barre" d="M${x},${Y(0)} v${-Math.max(0, hh - 4)} q0,-4 4,-4 h${w - 8} q4,0 4,4 v${Math.max(0, hh - 4)} z"/>`;
    s += `<rect class="cible" x="${x - 2}" y="${hm}" width="${lb}" height="${H - hm - b}" data-info="${h(`${C.moisNom(m.mois)} : ${C.euros(m.montant)}`)}"/>`;
    if (i % 2 === (mois.length - 1) % 2) s += `<text class="axe" x="${x + w / 2}" y="${H - 6}" text-anchor="middle">${C.moisCourt(m.mois)}</text>`;
  });
  return `<div class="graphique"><svg viewBox="0 0 ${W} ${H}" role="img" aria-label="Dépenses de carburant par mois sur 12 mois">${s}</svg></div>
    <p class="info-graph" aria-live="polite">Touchez une barre pour voir le montant.</p>`;
}

function brancherGraphiques() {
  document.querySelectorAll('.graphique').forEach(gr => {
    const info = gr.nextElementSibling;
    gr.querySelectorAll('.cible').forEach(c => c.addEventListener('click', () => {
      gr.querySelectorAll('.actif').forEach(x => x.classList.remove('actif'));
      if (c.dataset.i != null) { const pt = gr.querySelector(`.point[data-i="${c.dataset.i}"]`); if (pt) pt.classList.add('actif'); }
      if (info) info.textContent = c.dataset.info;
    }));
  });
}

function vueStats() {
  const auj = C.aujourdhui();
  const v = voiture();
  const toutes = ui.statsToutes || !v;
  const pv = toutes ? D.pleins : pleinsDe(v.id);
  let html = '';
  if (!toutes) {
    const tr = C.troncons(pv);
    const tri = C.trier(pv);
    html += `<div class="grille2">
      <div class="carte tuile"><div class="etiquette">Conso moyenne</div><div class="valeur">${C.consoMoyenne(tr) != null ? C.nombre(C.consoMoyenne(tr), 1) : '—'}</div><div class="doux petit">L/100 km</div></div>
      <div class="carte tuile"><div class="etiquette">Coût au km</div><div class="valeur">${C.coutAuKm(tr) != null ? C.nombre(C.coutAuKm(tr) * 100, 1) : '—'}</div><div class="doux petit">centimes/km</div></div>
      <div class="carte tuile"><div class="etiquette">Total dépensé</div><div class="valeur">${C.eurosRond(C.total(pv))}</div><div class="doux petit">${pv.length} plein${pv.length > 1 ? 's' : ''}</div></div>
      <div class="carte tuile"><div class="etiquette">Distance suivie</div><div class="valeur">${tri.length > 1 ? C.nombre(tri[tri.length - 1].km - tri[0].km, 0) : '—'}</div><div class="doux petit">km • ${C.nombre(pv.reduce((s, p) => s + p.litres, 0), 0)} L</div></div>
    </div>`;
    html += `<h2>Consommation de la ${h(v.nom)}</h2><div class="carte">${graphConso(C.courbeConso(tr))}</div>`;
    const st = C.statsParTrajet(tr);
    if (st.length) html += `<h2>Conso par type de trajet</h2><div class="carte"><table class="tab"><tr><th>Trajet</th><th>Conso</th><th>Distance</th></tr>${st.map(x => `<tr><td>${C.TRAJETS[x.type]}</td><td>${C.conso(x.conso)}</td><td>${C.km(x.distance)}</td></tr>`).join('')}</table><p class="aide">Un plein compte pour chaque type de trajet noté.</p></div>`;
  }
  const ce = C.moisCle(auj);
  html += `<h2>Dépenses par mois${toutes ? ' (toutes voitures)' : ''}</h2><div class="carte">${graphMois(C.depensesMoisContinus(pv, ce, 12))}
    <p class="petit">Moyenne des 3 derniers mois : <strong>${C.euros(C.moyenneMensuelle3Mois(pv, auj))}</strong> par mois.</p></div>`;
  const ans = C.depensesParAn(pv);
  if (ans.length) html += `<h2>Par année</h2><div class="carte"><table class="tab"><tr><th>Année</th><th>Pleins</th><th>Litres</th><th>Dépensé</th></tr>${ans.reverse().map(([y, m]) => { const l = pv.filter(p => C.dateDe(p.jour).y === y); return `<tr><td>${y}</td><td>${l.length}</td><td>${C.nombre(l.reduce((s, p) => s + p.litres, 0), 0)}</td><td>${C.euros(m)}</td></tr>`; }).join('')}</table></div>`;
  const cl = C.classement(D.voitures, D.pleins);
  if (D.voitures.length > 1) html += `<h2>Classement des voitures</h2><div class="carte"><table class="tab"><tr><th>Voiture</th><th>L/100</th><th>c€/km</th><th>Total</th></tr>${cl.map(x => `<tr><td><span class="pastille" style="display:inline-block;background:${couleurCss(x.voiture.couleur)};margin-right:6px"></span>${h(x.voiture.nom)}</td><td>${x.conso != null ? C.nombre(x.conso, 1) : '—'}</td><td>${x.coutKm != null ? C.nombre(x.coutKm * 100, 1) : '—'}</td><td>${C.eurosRond(x.total)}</td></tr>`).join('')}</table><p class="aide">De la moins chère à la plus chère au kilomètre (carburant seulement).</p></div>`;
  return html;
}

// ---------- Plus : voitures, trajet, réglages, sauvegarde ----------

function estInstallee() { return window.navigator.standalone === true || matchMedia('(display-mode: standalone)').matches; }

function vuePlus() {
  const r = D.reglages;
  const derniere = D.derniereSauvegarde ? C.date(Math.floor((D.derniereSauvegarde - new Date().getTimezoneOffset() * 60000) / 86400000)) : 'jamais';
  return `
    ${estInstallee() ? '' : `<div class="carte alerte"><div class="etiquette">Installer sur l'iPhone</div><ol class="etapes">
      <li>Ouvrez cette page dans <strong>Safari</strong>.</li><li>Touchez <strong>Partager</strong> (carré avec une flèche ↑).</li>
      <li>Choisissez <strong>« Sur l'écran d'accueil »</strong>, puis <strong>Ajouter</strong>.</li></ol>
      <p class="petit">L'icône « Mes Pleins » apparaît alors comme une vraie appli, en plein écran et utilisable hors ligne.</p></div>`}
    <h2 style="margin-top:4px">Voitures</h2>
    <ul class="liste">${D.voitures.map(v => `<li><button type="button" class="ligne-plein" data-action="voiture" data-id="${v.id}"><span class="pastille" style="background:${couleurCss(v.couleur)}"></span>
      <span class="gauche"><span class="titre">${h(v.nom)}</span><span class="sous" style="display:block">${h(C.CARBURANTS[v.carburant].libelle)} • réservoir ${C.nombre(v.reservoirL, 0)} L</span></span><span class="doux">›</span></button></li>`).join('')}</ul>
    <button type="button" class="btn contour" data-action="voiture" data-id="0">＋ Ajouter une voiture</button>

    <h2>Outils</h2>
    <button type="button" class="btn second" data-action="trajet">🧮 Coût d'un trajet / partage des frais</button>
    <button type="button" class="btn second" data-action="budget">🎯 Budget mensuel : ${r.budgetMensuel > 0 ? C.eurosRond(r.budgetMensuel) : 'aucun'}</button>

    <h2>Sauvegarde et transfert</h2>
    <div class="carte">
      <p class="petit">Dernière sauvegarde : <strong>${derniere}</strong>. Les pleins ne sont que sur ce téléphone : sauvegardez de temps en temps (dans Fichiers, iCloud Drive, un e-mail…).</p>
      <button type="button" class="btn" data-action="export-zip">💾 Sauvegarder (fichier ZIP)</button>
      <p class="aide">Même format que l'appli Android : se restaure sur Android (Plus → Restaurer) comme sur iPhone.</p>
      <div class="rangee" style="margin-top:10px"><button type="button" class="btn second" data-action="export-csv">📄 Tableur (CSV)</button><button type="button" class="btn second" data-action="export-json">{ } JSON</button></div>
      <button type="button" class="btn contour" data-action="importer" style="margin-top:10px">📥 Importer un fichier (ZIP, JSON ou CSV)</button>
      <p class="aide">Accepte la sauvegarde ZIP ou l'export CSV de l'appli Android. Vous pourrez choisir d'ajouter les pleins à ceux déjà là, sans doublons, ou de tout remplacer.</p>
    </div>

    <h2>Rappels</h2>
    <div class="carte">
      <label class="bascule">Afficher les rappels à l'ouverture<input type="checkbox" data-reglage="rappelsActifs" ${r.rappelsActifs ? 'checked' : ''}></label>
      ${champNombre('reg-seuil', "Prévenir quand l'autonomie estimée passe sous", 'km', String(r.seuilAutonomieKm), { mode: 'numeric' })}
      ${champNombre('reg-jours', 'Signaler un oubli après', 'jours', String(r.joursSansPlein), { mode: 'numeric' })}
      <p class="aide">Sur iPhone, une appli web ne peut pas envoyer de notification sans serveur : les rappels s'affichent en haut de l'accueil.</p>
    </div>

    <h2>Apparence</h2>
    <div class="segment" id="seg-theme">${['Auto', 'Clair', 'Sombre'].map((l, i) => `<button type="button" data-action="theme" data-t="${i}" aria-pressed="${r.theme === i}">${l}</button>`).join('')}</div>

    <h2>Confidentialité</h2>
    <div class="carte"><p class="petit">Aucun compte, aucun serveur, aucune publicité, aucun traceur. Les pleins, stations et réglages sont enregistrés uniquement dans ce téléphone. La seule connexion possible est la recherche des prix officiels (data.economie.gouv.fr), et seulement quand vous la lancez.</p>
    <p class="petit">⚠️ Si vous effacez les données de Safari pour ce site, ou si l'appli n'est pas installée sur l'écran d'accueil et reste longtemps inutilisée, iOS peut effacer les pleins : d'où l'intérêt des sauvegardes.</p></div>
    <button type="button" class="btn danger" data-action="tout-effacer">Effacer toutes les données</button>
    <p class="centre petit doux" style="margin-top:18px">Mes Pleins • version web 1</p>`;
}

const COULEURS = [0xFF1E5AA8, 0xFFC62828, 0xFFEF6C00, 0xFF455A64, 0xFF2E7D32, 0xFF6A1B9A, 0xFF00838F, 0xFF8D6E63].map(c => c | 0);

function feuilleVoiture(id) {
  const v = D.voitures.find(x => x.id === id) || null;
  let couleur = v ? v.couleur : COULEURS[D.voitures.length % COULEURS.length];
  ouvrirFeuille({
    titre: v ? v.nom : 'Nouvelle voiture',
    corps: `<label class="champ"><span>Nom court</span><input class="saisie" id="v-nom" value="${h(v ? v.nom : '')}" placeholder="Ex. Subaru WRX"></label>
      <label class="champ"><span>Modèle (facultatif)</span><input class="saisie" id="v-modele" value="${h(v ? v.modele : '')}"></label>
      <label class="champ"><span>Carburant habituel</span><select class="saisie" id="v-carbu">${Object.keys(C.CARBURANTS).map(k => `<option value="${k}" ${v && v.carburant === k ? 'selected' : ''}>${h(ligneCarbu(k))}</option>`).join('')}</select></label>
      ${champNombre('v-res', 'Capacité du réservoir', 'L', v ? fmtSaisie(v.reservoirL, 0) : '50', { aide: "Sert à l'autonomie estimée. Vérifiez la valeur dans le carnet de la voiture." })}
      <div class="etiquette">Couleur</div><div class="chips" id="v-couleurs" style="margin-bottom:14px">${COULEURS.map(c => `<button type="button" class="chip" data-c="${c}" aria-pressed="${c === couleur}" aria-label="Couleur"><span class="pastille" style="background:${couleurCss(c)};width:22px;height:22px"></span></button>`).join('')}</div>
      <label class="champ"><span>Notes</span><textarea class="saisie" id="v-notes" rows="2">${h(v ? v.notes : '')}</textarea></label>
      ${v ? `<button type="button" class="btn danger" id="v-suppr" style="margin-top:12px">Supprimer la voiture et ses pleins</button>` : ''}`,
    pied: `<button type="button" class="btn gros" id="v-ok">Enregistrer</button>`,
    monter: f => {
      const q = s => f.querySelector(s);
      f.querySelectorAll('#v-couleurs .chip').forEach(b => b.onclick = () => {
        couleur = +b.dataset.c; f.querySelectorAll('#v-couleurs .chip').forEach(x => x.setAttribute('aria-pressed', String(x === b)));
      });
      if (q('#v-suppr')) q('#v-suppr').onclick = async () => {
        const n = pleinsDe(v.id).length;
        if (await confirmer('Supprimer la voiture ?', `${h(v.nom)} et ses ${n} plein${n > 1 ? 's' : ''} seront effacés définitivement.`, 'Supprimer')) {
          D.voitures = D.voitures.filter(x => x.id !== v.id); D.pleins = D.pleins.filter(p => p.voitureId !== v.id);
          if (D.reglages.voitureCourante === v.id) D.reglages.voitureCourante = 0;
          ui.voitureId = null; sauver(); rendre();
        }
      };
      q('#v-ok').onclick = () => {
        const nom = q('#v-nom').value.trim();
        if (!nom) { toast('Donnez un nom à la voiture.'); return; }
        if (D.voitures.some(x => C.normaliser(x.nom) === C.normaliser(nom) && (!v || x.id !== v.id))) { toast('Une voiture porte déjà ce nom.'); return; }
        const res = C.lire(q('#v-res').value);
        const x = v || { id: S.prochainId(D.voitures), releveKm: 0, releveJour: 0 };
        Object.assign(x, { nom, modele: q('#v-modele').value.trim(), carburant: q('#v-carbu').value, reservoirL: res > 0 ? res : 50, couleur, notes: q('#v-notes').value.trim() });
        if (!v) D.voitures.push(x);
        sauver(); fermerFeuille(); rendre(); toast('Voiture enregistrée.');
      };
    }
  });
}

function feuilleTrajet() {
  const v = voiture();
  const auj = C.aujourdhui();
  const consoV = v ? (C.consoRecente(C.troncons(pleinsDe(v.id)), auj) ?? C.consoMoyenne(C.troncons(pleinsDe(v.id)))) : null;
  const dernierPrix = v ? (C.trier(pleinsDe(v.id)).pop() || {}).prixLitre : null;
  ouvrirFeuille({
    titre: "Coût d'un trajet",
    corps: `${v ? `<p class="petit doux">Avec la conso réelle de la ${h(v.nom)} (changez de voiture en haut de l'écran).</p>` : ''}
      ${champNombre('t-dist', 'Distance (aller)', 'km', '', { mode: 'numeric' })}
      <label class="bascule">Aller-retour<input type="checkbox" id="t-ar" checked></label>
      <div class="rangee">${champNombre('t-conso', 'Conso', 'L/100', consoV ? fmtSaisie(consoV, 1) : '')}${champNombre('t-prix', 'Prix', '€/L', dernierPrix ? fmtSaisie(dernierPrix, 3) : '')}</div>
      <div class="rangee">${champNombre('t-peage', 'Péages (total)', '€', '')}${champNombre('t-pers', 'Personnes', '', '1', { mode: 'numeric' })}</div>
      <div class="carte" id="t-res"><p class="doux">Tapez la distance.</p></div>`,
    monter: f => {
      const q = s => f.querySelector(s);
      const calc = () => {
        const d = C.lire(q('#t-dist').value), c = C.lire(q('#t-conso').value), p = C.lire(q('#t-prix').value);
        if (!(d > 0) || !(c > 0) || !(p > 0)) { q('#t-res').innerHTML = '<p class="doux">Tapez la distance, la conso et le prix.</p>'; return; }
        const r = C.trajet(d, q('#t-ar').checked, c, p, C.lire(q('#t-peage').value) || 0, Math.round(C.lire(q('#t-pers').value) || 1));
        q('#t-res').innerHTML = `<div class="etiquette">Total</div><div class="valeur">${C.euros(r.coutTotal)}</div>
          <p>${C.km(r.distanceTotale)} • ${C.litres(r.litres)} • carburant ${C.euros(r.coutCarburant)}</p>
          ${Math.round(C.lire(q('#t-pers').value) || 1) > 1 ? `<p><strong>${C.euros(r.parPersonne)} par personne</strong></p>` : ''}`;
      };
      f.querySelectorAll('input').forEach(i => { i.oninput = calc; i.onchange = calc; });
      calc();
    }
  });
}

// ---------- Export / import ----------

function nomFichier(prefixe, ext) { return `${prefixe}-${C.isoDe(C.aujourdhui())}.${ext}`; }

async function exporter(type) {
  let ok;
  if (type === 'zip') {
    const json = JSON.stringify(S.contenuSauvegarde(D), null, 2);
    ok = await partagerFichier(nomFichier('mes-pleins-sauvegarde', 'zip'), S.creerZip([{ nom: 'sauvegarde.json', data: json }]));
  } else if (type === 'json') {
    ok = await partagerFichier(nomFichier('mes-pleins', 'json'), new Blob([JSON.stringify(S.contenuSauvegarde(D), null, 2)], { type: 'application/json' }));
  } else {
    ok = await partagerFichier(nomFichier('mes-pleins', 'csv'), new Blob([S.exporterCsv(D)], { type: 'text/csv;charset=utf-8' }));
  }
  if (ok && type !== 'csv') { D.derniereSauvegarde = Date.now(); sauver(); rendre(); }
}

async function lireFichier(fichier) {
  const octets = new Uint8Array(await fichier.arrayBuffer());
  const nom = (fichier.name || '').toLowerCase();
  if (octets[0] === 0x50 && octets[1] === 0x4b) {
    const j = await S.lireDansZip(octets, 'sauvegarde.json');
    if (!j) throw new Error("Ce ZIP ne contient pas de sauvegarde Mes Pleins (sauvegarde.json).");
    return { type: 'sauvegarde', donnees: S.lireSauvegarde(JSON.parse(new TextDecoder().decode(j))) };
  }
  const texte = new TextDecoder().decode(octets);
  const debut = texte.replace(/^﻿/, '').trimStart();
  if (nom.endsWith('.json') || debut.startsWith('{')) {
    let obj;
    try { obj = JSON.parse(debut); } catch (e) { throw new Error("Ce fichier JSON est illisible."); }
    return { type: 'sauvegarde', donnees: S.lireSauvegarde(obj) };
  }
  const r = S.csvVersDonnees(texte, D);
  return { type: 'csv', donnees: r.donnees, ignorees: r.lignesIgnorees };
}

async function importer(fichier) {
  let lu;
  try { lu = await lireFichier(fichier); }
  catch (e) { toast(e.message || 'Fichier illisible.'); return; }
  const src = lu.donnees;
  const resume = `${src.pleins.length} plein${src.pleins.length > 1 ? 's' : ''}, ${src.voitures.length} voiture${src.voitures.length > 1 ? 's' : ''}, ${src.stations.length} station${src.stations.length > 1 ? 's' : ''}`;
  ouvrirFeuille({
    titre: 'Importer',
    corps: `<p>Le fichier contient <strong>${resume}</strong>.${lu.ignorees && lu.ignorees.length ? ` ${lu.ignorees.length} ligne(s) illisible(s) ignorée(s).` : ''}</p>
      <p><strong>Ajouter</strong> : les pleins sont ajoutés à ceux déjà là, sans doublons (voitures et stations reconnues par leur nom).</p>
      ${lu.type === 'sauvegarde' ? `<p><strong>Remplacer</strong> : toutes les données de ce téléphone sont effacées et remplacées par celles du fichier.</p>` : ''}`,
    pied: `<button type="button" class="btn gros" id="i-ajout">Ajouter</button>${lu.type === 'sauvegarde' ? `<button type="button" class="btn danger" id="i-rempl">Tout remplacer</button>` : ''}`,
    monter: f => {
      f.querySelector('#i-ajout').onclick = () => {
        const r = S.fusionner(D, src); sauver(); fermerFeuille(); ui.voitureId = null; rendre();
        toast(`${r.pleins} plein${r.pleins > 1 ? 's' : ''} ajouté${r.pleins > 1 ? 's' : ''}${r.doublons ? `, ${r.doublons} déjà présent${r.doublons > 1 ? 's' : ''}` : ''}.`);
      };
      const rem = f.querySelector('#i-rempl');
      if (rem) rem.onclick = async () => {
        if (!(await confirmer('Tout remplacer ?', 'Les pleins actuellement sur ce téléphone seront effacés.', 'Remplacer'))) return;
        const garde = D.derniereSauvegarde;
        D = src; D.derniereSauvegarde = garde; sauver(); ui.voitureId = null; rendre(); toast('Données restaurées.');
      };
    }
  });
}

// ---------- Événements ----------

document.addEventListener('click', async e => {
  const t = e.target.closest('[data-action], [data-vue]');
  if (!t) return;
  if (t.matches('.tabbar button')) { ui.vue = t.dataset.vue; rendre(); window.scrollTo(0, 0); return; }
  const a = t.dataset.action;
  switch (a) {
    case 'fermer': fermerFeuille(); break;
    case 'vue': ui.vue = t.dataset.vue; rendre(); window.scrollTo(0, 0); break;
    case 'choisir-voiture':
      ui.voitureId = +t.dataset.id; D.reglages.voitureCourante = ui.voitureId; ui.histToutes = false; ui.statsToutes = false; ui.carbuPrix = null;
      sauver(); rendre(); break;
    case 'toutes-voitures': if (ui.vue === 'historique') ui.histToutes = true; else ui.statsToutes = true; rendre(); break;
    case 'nouveau-plein': formulairePlein(0); break;
    case 'plein': formulairePlein(+t.dataset.id); break;
    case 'releve': feuilleReleve(); break;
    case 'budget': feuilleBudget(); break;
    case 'carbu-prix': ui.carbuPrix = t.dataset.c; rendre(); break;
    case 'station': feuilleStation(+t.dataset.id); break;
    case 'actualiser': actualiserOfficielles(); break;
    case 'chercher': {
      const s = $('#cherche-cp').value; ui.saisieCp = s; ui.position = null;
      lancerRecherche(() => P.chercher(s)); break;
    }
    case 'autour':
      if (!navigator.geolocation) { toast('Position indisponible sur cet appareil.'); break; }
      ui.chargement = true; rendre();
      navigator.geolocation.getCurrentPosition(
        pos => { ui.position = { lat: pos.coords.latitude, lon: pos.coords.longitude }; ui.chargement = false; lancerRecherche(() => P.autour(ui.position.lat, ui.position.lon, 10)); },
        () => { ui.chargement = false; rendre(); toast("Position refusée ou introuvable. Tapez plutôt un code postal."); },
        { enableHighAccuracy: false, timeout: 15000, maximumAge: 300000 }
      );
      break;
    case 'ajouter-officielle': {
      const s = (ui.resultats || []).find(x => x.id === t.dataset.id);
      if (s) { const st = importerOfficielle(s); sauver(); rendre(); toast(`« ${st.nom} » ajoutée à vos stations.`); }
      break;
    }
    case 'voiture': feuilleVoiture(+t.dataset.id); break;
    case 'trajet': feuilleTrajet(); break;
    case 'export-zip': exporter('zip'); break;
    case 'export-json': exporter('json'); break;
    case 'export-csv': exporter('csv'); break;
    case 'importer': $('#fichier').value = ''; $('#fichier').click(); break;
    case 'theme':
      D.reglages.theme = +t.dataset.t; sauver();
      try { localStorage.setItem('pleins.theme', String(D.reglages.theme)); } catch (er) { /* rien */ }
      appliquerTheme(); rendre(); break;
    case 'tout-effacer':
      if (await confirmer('Effacer toutes les données ?', 'Tous les pleins, stations et réglages de ce téléphone seront effacés. Pensez à sauvegarder avant.', 'Tout effacer')) {
        localStorage.removeItem('pleins.donnees'); D = S.charger(); ui.voitureId = null; sauver(); rendre(); toast('Données effacées.');
      }
      break;
  }
});

document.addEventListener('change', e => {
  const t = e.target;
  if (t.id === 'fichier' && t.files && t.files[0]) { importer(t.files[0]); return; }
  if (t.dataset.reglage === 'rappelsActifs') { D.reglages.rappelsActifs = t.checked; sauver(); }
  if (t.id === 'reg-seuil') { const v = C.lire(t.value); if (v >= 0) { D.reglages.seuilAutonomieKm = Math.round(v); sauver(); } }
  if (t.id === 'reg-jours') { const v = C.lire(t.value); if (v >= 1) { D.reglages.joursSansPlein = Math.round(v); sauver(); } }
});

$('#feuille-fond').addEventListener('click', fermerFeuille);
document.addEventListener('keydown', e => { if (e.key === 'Escape' && feuilleActuelle) fermerFeuille(); });

function appliquerTheme() {
  const t = D.reglages.theme;
  const sombre = t === 2 || (t === 0 && matchMedia('(prefers-color-scheme: dark)').matches);
  document.documentElement.dataset.mode = sombre ? 'sombre' : 'clair';
}
matchMedia('(prefers-color-scheme: dark)').addEventListener('change', appliquerTheme);

// Autre onglet ou retour dans l'appli : relire les données
window.addEventListener('storage', e => { if (e.key === 'pleins.donnees') { D = S.charger(); rendre(); } });

// Démarrage
if (!localStorage.getItem('pleins.donnees')) sauver();
try { localStorage.setItem('pleins.theme', String(D.reglages.theme)); } catch (e) { /* rien */ }
appliquerTheme();
rendre();
if (navigator.storage && navigator.storage.persist) navigator.storage.persist().catch(() => {});
if ('serviceWorker' in navigator && location.protocol !== 'file:') navigator.serviceWorker.register('sw.js').catch(() => {});
