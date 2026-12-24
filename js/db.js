import * as fb from "../vendor/firebase.js";
import { firebaseConfig } from "./config.js";

// Lokales Testen gegen die Firebase-Emulatoren: http://localhost:…/?emulator
const emulator = ["localhost", "127.0.0.1"].includes(location.hostname)
  && new URLSearchParams(location.search).has("emulator");

const app = fb.initializeApp(emulator
  ? { ...firebaseConfig, projectId: "demo-family-games", databaseURL: "http://127.0.0.1:9000?ns=demo-family-games-default-rtdb" }
  : firebaseConfig);

// Anmeldung pro Tab, damit zwei Tabs im selben Browser zwei Spieler sein können.
const auth = fb.initializeAuth(app, { persistence: fb.browserSessionPersistence });
const database = fb.getDatabase(app);
if (emulator) {
  fb.connectAuthEmulator(auth, "http://127.0.0.1:9099", { disableWarnings: true });
  fb.connectDatabaseEmulator(database, "127.0.0.1", 9000);
}

export async function signIn() {
  await auth.authStateReady();
  if (!auth.currentUser) await fb.signInAnonymously(auth);
  return auth.currentUser.uid;
}

export const now = fb.serverTimestamp;
export const newKey = () => fb.push(fb.ref(database, "rooms")).key;
export const read = async (path) => (await fb.get(fb.ref(database, path))).val();
export const write = (path, value) => fb.set(fb.ref(database, path), value);
export const erase = (path) => fb.remove(fb.ref(database, path));
export const eraseOnDisconnect = (path) => fb.onDisconnect(fb.ref(database, path)).remove();
export const listen = (path, onData, onError) =>
  fb.onValue(fb.ref(database, path), (snap) => onData(snap.val()), onError);

/** change(aktuellerWert) liefert den neuen Wert oder undefined für „nichts tun“. */
export const transact = async (path, change) => {
  const result = await fb.runTransaction(fb.ref(database, path), change, { applyLocally: false });
  return { committed: result.committed, value: result.snapshot.val() };
};
