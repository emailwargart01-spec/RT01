/**
 * Authentication — the single door between the app and Firebase Auth.
 * Components only use the functions below; to change anything auth-related,
 * this and src/firebase.ts are the only two files to touch.
 */
import {
  onAuthStateChanged,
  signInWithEmailAndPassword,
  signOut as firebaseSignOut,
  type User,
} from "firebase/auth";
import { auth, isConfigured } from "./firebase";

let user: User | null = null;
let ready = false;
const listeners = new Set<() => void>();

// Firebase tells us whenever the signed-in user changes
// (login, logout, or a restored session on page reload).
onAuthStateChanged(auth, (next) => {
  user = next;
  ready = true;
  listeners.forEach((listener) => listener());
});

/** Subscribe to sign-in/sign-out changes (React components use this). */
export function subscribe(listener: () => void): () => void {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}

/** True once Firebase has finished restoring any existing session. */
export function isReady(): boolean {
  return ready;
}

export function isAuthed(): boolean {
  return user !== null;
}

export function currentUser(): User | null {
  return user;
}

/** Result of a sign-in attempt, with a human-readable message on failure. */
export type LoginResult = { ok: true } | { ok: false; message: string };

/** Sign in with email + password. */
export async function login(email: string, password: string): Promise<LoginResult> {
  if (!isConfigured) {
    return {
      ok: false,
      message: "Firebase config is missing — fill in the values in src/firebase.ts.",
    };
  }
  try {
    await signInWithEmailAndPassword(auth, email, password);
    return { ok: true };
  } catch (err) {
    const code = (err as { code?: string }).code ?? "";
    switch (code) {
      case "auth/invalid-api-key":
        return {
          ok: false,
          message: "Firebase config looks wrong — check the values in src/firebase.ts.",
        };
      case "auth/operation-not-allowed":
        return {
          ok: false,
          message:
            "Email/Password sign-in is not enabled — Firebase Console → Authentication → Sign-in method → Email/Password → Enable.",
        };
      case "auth/network-request-failed":
        return { ok: false, message: "Network error — check your internet connection." };
      case "auth/too-many-requests":
        return { ok: false, message: "Too many attempts — wait a moment and try again." };
      case "auth/invalid-credential":
      case "auth/wrong-password":
      case "auth/user-not-found":
      case "auth/invalid-email":
        return { ok: false, message: "Email or password is incorrect." };
      default:
        return { ok: false, message: `Sign-in failed${code ? ` (${code})` : ""}.` };
    }
  }
}

export async function logout(): Promise<void> {
  try {
    await firebaseSignOut(auth);
  } catch {
    /* ignore — the local session is gone either way */
  }
}
