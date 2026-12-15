// Point d'entrée pour regrouper le SDK Firebase dans docs/recettes/vendor/firebase.js
// (voir carnet-recettes/README.md, « Régénérer le SDK »).
export { initializeApp } from 'firebase/app';
export { getAuth, signInAnonymously, onAuthStateChanged, connectAuthEmulator } from 'firebase/auth';
export {
  initializeFirestore, persistentLocalCache, persistentMultipleTabManager,
  collection, doc, onSnapshot, getDoc, setDoc, updateDoc, deleteDoc, writeBatch,
  arrayUnion, arrayRemove, deleteField, FieldPath, connectFirestoreEmulator
} from 'firebase/firestore';
