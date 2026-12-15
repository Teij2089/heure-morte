// Point d'entrée pour regrouper le SDK Firebase dans docs/frigo/vendor/firebase.js
// (voir notre-frigo/README.md, « Régénérer le SDK »).
export { initializeApp } from 'firebase/app';
export { getAuth, signInAnonymously, onAuthStateChanged, connectAuthEmulator } from 'firebase/auth';
export {
  initializeFirestore, persistentLocalCache, persistentMultipleTabManager,
  collection, doc, onSnapshot, setDoc, updateDoc, deleteDoc, writeBatch,
  arrayUnion, arrayRemove, connectFirestoreEmulator
} from 'firebase/firestore';
