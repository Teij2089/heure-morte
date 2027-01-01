// Tests des fonctions pures : node --test vinted/tests/logique.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import * as L from '../../docs/vinted/logique.js';
import * as O from '../../docs/vinted/aurum/vinted-aurum.mjs';

const lire = p => readFileSync(new URL('../../' + p, import.meta.url), 'utf8');

test('application et outil : mêmes statuts, champs, états et noms de photos', () => {
  assert.deepEqual(Object.entries(O.STATUTS), L.STATUTS.map(s => [s.id, s.label]));
  assert.deepEqual([...O.CHAMPS].sort(), L.CHAMPS.map(c => c.id).sort());
  assert.deepEqual(O.ETATS, L.ETATS);
  for (const n of ['Veste à capuche Été', '', '../../etc', 'x'.repeat(80)]) assert.equal(O.nomPhoto(n, 2), L.nomPhoto(n, 2));
  assert.equal(L.nomPhoto('../../etc', 0), 'etc-01.jpg');
});

test('les règles existantes sont reprises à l’identique', () => {
  const regles = s => s.split('\n').map(l => l.trim()).filter(l => l && !l.startsWith('//'));
  const avant = regles(lire('cendrebrume/firestore.rules')), apres = regles(lire('vinted/firestore.rules'));
  const fin = avant.slice(0, -2);                 // sans les deux accolades finales
  assert.deepEqual(apres.slice(0, fin.length), fin);
  assert.deepEqual(apres.slice(fin.length).filter(l => l.startsWith('match')),
    ['match /familles/{code}/vinted/{docId} {', 'match /familles/{code}/vinted_photos/{docId} {']);
});

test('tous les fichiers du service worker existent', () => {
  for (const [, f] of lire('docs/vinted/sw.js').matchAll(/'\.\/([^']+)'/g)) assert.ok(readFileSync(new URL('../../docs/vinted/' + f, import.meta.url)).length, f);
});

test('tout copier : ordre Vinted, sans les champs internes', () => {
  const t = L.toutCopier({ titre: 'T', description: 'D1\nD2', marque: 'Nike', couleur: 'Noir', etat: 'Bon état', taille: 'M', matiere: 'Coton', categorie: 'Hommes > Vestes', prixConseille: 15, motsCles: 'a, b', fourchette: '12-18', infosManquantes: 'mesures', notesRecherche: 'secret' });
  assert.equal(t, 'T\n\nD1\nD2\n\nCatégorie : Hommes > Vestes\nMarque : Nike\nTaille : M\nÉtat : Bon état\nCouleur : Noir\nMatière : Coton\nPrix : 15 €\nMots-clés : a, b');
  assert.equal(L.toutCopier({ titre: 'T' }), 'T');
  assert.equal(L.toutCopier(undefined), '');
});

test('prix', () => {
  assert.equal(L.lirePrix('15,50 €'), 15.5);
  assert.equal(L.lirePrix(''), null);
  assert.equal(L.lirePrix('abc'), null);
  assert.equal(L.lirePrix(0), 0);
  assert.equal(L.afficherPrix(15.5), '15,50 €');
  assert.equal(L.valeurACopier({ prixConseille: 19 }, L.CHAMPS.find(c => c.prix)), '19');
});

test('déplacer, dimensions, lien', () => {
  assert.deepEqual(L.deplacer([1, 2, 3], 2, 0), [3, 1, 2]);
  assert.deepEqual(L.deplacer([1, 2, 3], 0, -1), [1, 2, 3]);
  assert.deepEqual(L.dimensions(4000, 3000, 1600), { w: 1600, h: 1200 });
  assert.deepEqual(L.dimensions(800, 600, 1600), { w: 800, h: 600 });
  assert.equal(L.nettoyerLien('www.vinted.fr/items/1'), 'https://www.vinted.fr/items/1');
  assert.equal(L.nettoyerLien(''), '');
  assert.equal(L.nettoyerLien('javascript:alert(1)'), null);
  assert.equal(L.nettoyerLien('pas un lien'), null);
});

test('modèle : affichage échappé, titres et listes', () => {
  const h = L.markdownHtml('# A\n- **x** <img onerror=1>\n- y\n1. z\nfin');
  assert.equal(h, '<h2>A</h2>\n<ul>\n<li><b>x</b> &lt;img onerror=1&gt;</li>\n<li>y</li>\n</ul>\n<ol>\n<li>z</li>\n</ol>\n<p>fin</p>');
});

test('outil : lecture des statuts', () => {
  assert.equal(O.lireStatut('en cours par Osmium'), 'en-cours-osmium');
  assert.equal(O.lireStatut('En cours par le Muse de Léa'), 'en-cours-muse-lea');
  assert.equal(O.lireStatut('prêt à poster'), 'pret');
  assert.equal(O.lireStatut('pret'), 'pret');
  assert.equal(O.lireStatut('vendu'), null);
});

test('outil : vérification de l’annonce', () => {
  const ok = O.lireAnnonce({ titre: 'T', description: 'D', 'Mots-clés': ['a', 'b'], 'prix conseillé': '15,5 €', fourchette: [12, 18], 'état': 'tres bon etat', infos_manquantes: ['x', 'y'] });
  assert.deepEqual(ok.erreurs, []);
  assert.deepEqual(ok.champs, { titre: 'T', description: 'D', motsCles: 'a, b', prixConseille: 15.5, fourchette: '12 € à 18 €', etat: 'Très bon état', infosManquantes: 'x\ny' });
  const ko = j => O.lireAnnonce({ titre: 'T', description: 'D', ...j }).erreurs.length;
  assert.equal(ko({ titre: 'x'.repeat(101) }), 1);
  assert.equal(ko({ description: '' }), 1);
  assert.equal(ko({ etat: 'Comme neuf' }), 1);
  assert.equal(ko({ prixConseille: '12-18 €' }), 1);
  assert.equal(ko({ stock: 3 }), 1);
  assert.equal(ko({ marque: { nom: 'Nike' } }), 1);
  assert.equal(O.lireAnnonce([]).erreurs.length, 1);
});
