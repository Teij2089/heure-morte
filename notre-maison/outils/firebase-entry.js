// Point d'entrée pour regrouper le SDK Firebase dans docs/maison/vendor/firebase.js
// (voir notre-maison/README.md, « Régénérer le SDK »).
export { initializeApp } from 'firebase/app';
export { getAuth, signInAnonymously, onAuthStateChanged, connectAuthEmulator } from 'firebase/auth';
export {
  initializeFirestore, persistentLocalCache, persistentMultipleTabManager,
  collection, doc, onSnapshot, getDoc, setDoc, updateDoc, deleteDoc, writeBatch,
  arrayUnion, arrayRemove, deleteField, increment, FieldPath, connectFirestoreEmulator
} from 'firebase/firestore';
