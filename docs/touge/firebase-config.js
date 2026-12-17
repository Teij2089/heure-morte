// ============================================================
//  CONFIGURATION FIREBASE — Touge (journal de bord des cols)
// ============================================================
//
//  Même projet Firebase que les autres applications (liste-courses-867a9).
//  Les données du groupe de potes sont rangées à part, sous
//  groupes/<CODE>/touge : elles ne touchent jamais aux données familiales
//  (familles/<CODE>/…).
//
//  Ces clés ne sont pas des mots de passe : il est normal qu'elles
//  soient visibles dans une application web. La protection est
//  assurée par les « règles » Firestore (voir touge/firestore.rules).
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
