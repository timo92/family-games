// Nur die benutzten Firebase-Funktionen. Neu bauen mit: npm run vendor
export { initializeApp } from "firebase/app";
export {
  initializeAuth, browserSessionPersistence, signInAnonymously, connectAuthEmulator,
} from "firebase/auth";
export {
  getDatabase, connectDatabaseEmulator, ref, get, set, remove, push, onValue,
  onDisconnect, runTransaction, serverTimestamp, update, query, orderByValue, endAt, limitToFirst,
} from "firebase/database";
