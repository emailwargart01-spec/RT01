import { initializeApp } from "firebase/app";
import { getAuth } from "firebase/auth";

/**
 * ⚠️ YOUR Firebase project config — this is the only file you need to fill in.
 *
 * Where to get it:
 *   Firebase Console → Project settings (gear ⚙) → General
 *   → "Your apps" → click the Web icon (</>) → register an app
 *   → copy the values of the firebaseConfig object the console shows you.
 *
 * Note: "localhost" is already an authorized domain for Auth —
 * no extra setup is needed to log in during local development.
 */
const firebaseConfig = {
  apiKey: "AIzaSyDChkYTmrYDmrVbWKBW56QCD6vcW1gK9xg",
  authDomain: "rt01-b5826.firebaseapp.com",
  projectId: "rt01-b5826",
  storageBucket: "rt01-b5826.firebasestorage.app",
  messagingSenderId: "451718157223",
  appId: "1:451718157223:web:85dd7a13346394ec7b5c82",
  measurementId: "G-KPGJ787QPL"
};

export const app = initializeApp(firebaseConfig);
export const auth = getAuth(app);

/** False until the placeholder values above are replaced with real ones. */
export const isConfigured = !firebaseConfig.apiKey.startsWith("PASTE_YOUR");
