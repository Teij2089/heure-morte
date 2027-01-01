// ============================================================
//  CONFIGURATION FIREBASE — Annonces Vinted
// ============================================================
//
//  Même projet Firebase que « Nos courses » (liste-courses-867a9).
//  Les fiches sont rangées sous familles/<CODE>/vinted et les photos
//  sous familles/<CODE>/vinted_photos.
//
//  Ces clés ne sont pas des mots de passe : il est normal qu'elles
//  soient visibles dans une application web. La protection est
//  assurée par les « règles » Firestore (voir vinted/firestore.rules).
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
