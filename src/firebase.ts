import { initializeApp } from "firebase/app";
import { getAuth } from "firebase/auth";
import { getFirestore } from "firebase/firestore";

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
  apiKey: "AIzaSyCu1D7FIFT7y3DzYN2JKFW54avhGcNVvrc",
  authDomain: "rt01-web.firebaseapp.com",
  projectId: "rt01-web",
  storageBucket: "rt01-web.firebasestorage.app",
  messagingSenderId: "255406294140",
  appId: "1:255406294140:web:6ac4f5fb68595bef36f5f9",
  measurementId: "G-F65TFKLVNG"
};

export const app = initializeApp(firebaseConfig);
export const auth = getAuth(app);
/** Firestore keeps the per-account device list (users/{uid}/devices). */
export const db = getFirestore(app);

/** False until the placeholder values above are replaced with real ones. */
export const isConfigured = !firebaseConfig.apiKey.startsWith("PASTE_YOUR");
