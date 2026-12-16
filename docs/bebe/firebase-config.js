// ============================================================
//  CONFIGURATION FIREBASE — Bébé au quotidien
// ============================================================
//
//  Même projet Firebase que « Nos courses » (liste-courses-867a9).
//  Le code familial donne accès aux mêmes données sur les deux
//  téléphones ; les données du bébé sont rangées sous familles/<CODE>/bebe.
//
//  Ces clés ne sont pas des mots de passe : il est normal qu'elles
//  soient visibles dans une application web. La protection est
//  assurée par les « règles » Firestore (voir bebe/firestore.rules).
//
//  Si apiKey est vide, l'application fonctionne en « mode test » :
//  les données restent sur le téléphone, sans partage.

export const firebaseConfig = {
  apiKey: "AIzaSyCrqLB6FhRK38giwd6cuojrqZ_-dNsmnOM",
  authDomain: "liste-courses-867a9.firebaseapp.com",
  projectId: "liste-courses-867a9",
  storageBucket: "liste-courses-867a9.firebasestorage.app",
  messagingSenderId: "144664971219",
  appId: "1:144664971219:web:af2af77ae39be39bd59126"
};
