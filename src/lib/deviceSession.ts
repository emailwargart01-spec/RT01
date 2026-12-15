/**
 * Device sessions — remembers which browsers are signed in to each account.
 *
 * Every successful sign-in registers this browser in Firestore under
 *
 *     users/{uid}/devices/{deviceId}
 *
 * with a friendly label ("Chrome on Windows"), the sign-in time, and a
 * "last active" timestamp kept fresh by a lightweight heartbeat.
 *
 * The /devices page lists those rows. Removing one signs that browser out:
 * every signed-in browser watches its own row in real time and logs out the
 * moment the row disappears.
 *
 * No secrets here — Firestore is protected by firestore.rules (each account
 * can only read/write its own users/{uid}/devices documents).
 */
import { signOut as firebaseSignOut, type User } from "firebase/auth";
import {
  collection,
  deleteDoc,
  doc,
  getDoc,
  getDocsFromServer,
  onSnapshot,
  setDoc,
  updateDoc,
  type QueryDocumentSnapshot,
  type Unsubscribe,
} from "firebase/firestore";
import { auth, db } from "../firebase";
import { detectDevice, type DeviceType } from "./deviceInfo";

/* ------------------------------------------------------------------ */
/*  Types                                                              */
/* ------------------------------------------------------------------ */

/** One row of the devices list (users/{uid}/devices/{deviceId}). */
export interface DeviceRecord {
  id: string;
  label: string;
  browser: string;
  browserVersion: string;
  os: string;
  osVersion: string;
  deviceType: DeviceType;
  model: string;
  screen: string;
  timezone: string;
  userAgent: string;
  /** Epoch ms when this browser signed in. */
  signedInAt: number;
  /** Epoch ms of the last heartbeat from this browser. */
  lastActiveAt: number;
}

export type DevicesStatus = "idle" | "loading" | "ready" | "error";

export interface DevicesState {
  status: DevicesStatus;
  devices: DeviceRecord[];
  error: string | null;
  refreshing: boolean;
  /** Id of the row that belongs to THIS browser (null before the session starts). */
  selfId: string | null;
}

/* ------------------------------------------------------------------ */
/*  Small state store (same pattern as src/auth.ts)                    */
/* ------------------------------------------------------------------ */

const listeners = new Set<() => void>();

let state: DevicesState = {
  status: "idle",
  devices: [],
  error: null,
  refreshing: false,
  selfId: null,
};

/** Subscribe to device-list changes (React components use this). */
export function subscribeDevices(listener: () => void): () => void {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}

export function getDevicesState(): DevicesState {
  return state;
}

function setState(patch: Partial<DevicesState>): void {
  state = { ...state, ...patch };
  listeners.forEach((listener) => listener());
}

/* ------------------------------------------------------------------ */
/*  Local storage: which device id belongs to this browser + account   */
/* ------------------------------------------------------------------ */

const STORE_KEY = "rt01.device.session.v1";
const REVOKED_KEY = "rt01.device.revoked.v1";

interface StoredSession {
  uid: string;
  deviceId: string;
  /** True once users/{uid}/devices/{deviceId} was successfully written. */
  registered: boolean;
}

function readStored(): StoredSession | null {
  try {
    const raw = localStorage.getItem(STORE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as Partial<StoredSession>;
    if (typeof parsed.uid === "string" && typeof parsed.deviceId === "string") {
      return {
        uid: parsed.uid,
        deviceId: parsed.deviceId,
        registered: parsed.registered === true,
      };
    }
  } catch {
    /* private mode / blocked storage — start a fresh row */
  }
  return null;
}

function writeStored(session: StoredSession): void {
  try {
    localStorage.setItem(STORE_KEY, JSON.stringify(session));
  } catch {
    /* ignore */
  }
}

function clearStored(): void {
  try {
    localStorage.removeItem(STORE_KEY);
  } catch {
    /* ignore */
  }
}

function newDeviceId(): string {
  try {
    if (typeof crypto !== "undefined" && typeof crypto.randomUUID === "function") {
      return crypto.randomUUID();
    }
  } catch {
    /* fall through to the random id below */
  }
  return `dev-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 10)}`;
}

/**
 * Device id for this browser on this account.
 * A fresh id is minted on every new sign-in (one row = one signed-in session);
 * page reloads and extra tabs reuse the id stored in localStorage.
 * `reused` is true when an existing id was reused (restore, not a new sign-in);
 * `wasRegistered` is true when that id was known to exist in Firestore — only
 * then does a missing row mean "removed from another device".
 */
function resolveDeviceId(
  uid: string,
  fresh: boolean,
): { id: string; reused: boolean; wasRegistered: boolean } {
  const stored = readStored();
  if (!fresh && stored && stored.uid === uid) {
    return { id: stored.deviceId, reused: true, wasRegistered: stored.registered };
  }
  const id = newDeviceId();
  writeStored({ uid, deviceId: id, registered: false });
  return { id, reused: false, wasRegistered: false };
}

function markRegistered(uid: string, deviceId: string): void {
  writeStored({ uid, deviceId, registered: true });
}

/**
 * Another tab may be signing in at the same moment; give it a brief chance
 * to write the shared device id before this tab mints its own.
 */
async function waitForStored(uid: string, ms: number): Promise<StoredSession | null> {
  const deadline = Date.now() + ms;
  for (;;) {
    const stored = readStored();
    if (stored && stored.uid === uid) return stored;
    if (Date.now() >= deadline) return null;
    await new Promise((resolve) => setTimeout(resolve, 100));
  }
}

/* ------------------------------------------------------------------ */
/*  Session lifecycle                                                  */
/* ------------------------------------------------------------------ */

const HEARTBEAT_MS = 60_000;

let sessionUid: string | null = null;
let selfId: string | null = null;
let generation = 0;
let verified = false;
let revoked = false;
let unsubscribeSnap: Unsubscribe | null = null;
let heartbeatTimer: number | null = null;
let visibilityHandler: (() => void) | null = null;

function stopWatchers(): void {
  if (unsubscribeSnap) {
    unsubscribeSnap();
    unsubscribeSnap = null;
  }
  if (heartbeatTimer !== null) {
    window.clearInterval(heartbeatTimer);
    heartbeatTimer = null;
  }
  if (visibilityHandler) {
    document.removeEventListener("visibilitychange", visibilityHandler);
    visibilityHandler = null;
  }
}

function toRecord(d: QueryDocumentSnapshot): DeviceRecord {
  const v = d.data() as Partial<DeviceRecord>;
  return {
    id: d.id,
    label: typeof v.label === "string" ? v.label : "Unknown device",
    browser: typeof v.browser === "string" ? v.browser : "",
    browserVersion: typeof v.browserVersion === "string" ? v.browserVersion : "",
    os: typeof v.os === "string" ? v.os : "",
    osVersion: typeof v.osVersion === "string" ? v.osVersion : "",
    deviceType: v.deviceType === "mobile" || v.deviceType === "tablet" ? v.deviceType : "desktop",
    model: typeof v.model === "string" ? v.model : "",
    screen: typeof v.screen === "string" ? v.screen : "",
    timezone: typeof v.timezone === "string" ? v.timezone : "",
    userAgent: typeof v.userAgent === "string" ? v.userAgent : "",
    signedInAt: typeof v.signedInAt === "number" ? v.signedInAt : 0,
    lastActiveAt: typeof v.lastActiveAt === "number" ? v.lastActiveAt : 0,
  };
}

function byRecency(a: DeviceRecord, b: DeviceRecord): number {
  return b.lastActiveAt - a.lastActiveAt;
}

/** Turn a Firestore failure into a message a human can act on. */
function describeError(err: unknown): string {
  const code = (err as { code?: string })?.code ?? "";
  const text = err instanceof Error ? err.message : String(err);
  if (code.includes("permission-denied") || /permission/i.test(text)) {
    return "Firestore denied access. Make sure the database exists and the rules in firestore.rules are published (Firebase Console → Firestore Database → Rules).";
  }
  if (code.includes("not-found") || /does not exist/i.test(text)) {
    return "The Firestore database has not been created yet for this Firebase project. Firebase Console → Build → Firestore Database → Create database, then publish the rules from firestore.rules.";
  }
  if (code.includes("unavailable") || /offline/i.test(text)) {
    return "Devices are unavailable right now — you appear to be offline.";
  }
  return `Devices are unavailable right now${code ? ` (${code})` : ""}.`;
}

/** True when this browser's row is really gone (asks the server, not the cache). */
async function verifyRemoved(uid: string, id: string): Promise<boolean> {
  try {
    const snap = await getDocsFromServer(collection(db, "users", uid, "devices"));
    return !snap.docs.some((d) => d.id === id);
  } catch {
    return false; // cannot tell (offline) — never sign out on a guess
  }
}

/** Reject with an "unavailable"-style error if a Firestore call takes too long (offline). */
function timed<T>(promise: Promise<T>, ms: number): Promise<T> {
  return Promise.race([
    promise,
    new Promise<T>((_, reject) =>
      setTimeout(() => {
        const err = new Error("Request timed out — you appear to be offline.");
        (err as Error & { code?: string }).code = "unavailable";
        reject(err);
      }, ms),
    ),
  ]);
}

/** Delete this browser's row; never throws, never hangs (logout must go on). */
async function removeRow(uid: string, id: string): Promise<void> {
  try {
    await timed(deleteDoc(doc(db, "users", uid, "devices", id)), 2500);
  } catch {
    /* best effort — the account may already be signed out, or we are offline */
  }
}

/** This browser was signed out from another device. */
function revokedSignOut(): void {
  if (revoked) return;
  revoked = true;
  try {
    sessionStorage.setItem(REVOKED_KEY, "1");
  } catch {
    /* ignore */
  }
  clearStored();
  void firebaseSignOut(auth).catch(() => undefined);
}

/** One-shot notice for the login page: true if the last sign-out was a remote revoke. */
export function consumeRevokedNotice(): boolean {
  try {
    if (sessionStorage.getItem(REVOKED_KEY) === "1") {
      sessionStorage.removeItem(REVOKED_KEY);
      return true;
    }
  } catch {
    /* ignore */
  }
  return false;
}

async function registerDevice(gen: number, uid: string, id: string): Promise<void> {
  const info = await detectDevice();
  if (gen !== generation) return;

  const ref = doc(db, "users", uid, "devices", id);
  const payload = {
    label: info.label,
    browser: info.browser,
    browserVersion: info.browserVersion,
    os: info.os,
    osVersion: info.osVersion,
    deviceType: info.deviceType,
    model: info.model,
    screen: info.screen,
    timezone: info.timezone,
    userAgent: info.userAgent,
    lastActiveAt: Date.now(),
  };

  // Keep the original sign-in time when reloading / opening another tab.
  let exists = false;
  try {
    exists = (await getDoc(ref)).exists();
  } catch {
    exists = false;
  }
  if (gen !== generation) return;

  if (exists) {
    await updateDoc(ref, payload);
  } else {
    await setDoc(ref, { ...payload, signedInAt: Date.now() });
  }
}

function startHeartbeat(gen: number, uid: string, id: string): void {
  const touch = async (): Promise<void> => {
    if (gen !== generation) return;
    if (typeof document !== "undefined" && document.visibilityState !== "visible") return;
    try {
      await updateDoc(doc(db, "users", uid, "devices", id), { lastActiveAt: Date.now() });
    } catch {
      // The row may have been removed from another device (or we are offline).
      const gone = await verifyRemoved(uid, id);
      if (gone && gen === generation) revokedSignOut();
    }
  };

  heartbeatTimer = window.setInterval(() => void touch(), HEARTBEAT_MS);
  visibilityHandler = () => {
    if (document.visibilityState === "visible") void touch();
  };
  document.addEventListener("visibilitychange", visibilityHandler);
}

/**
 * Called by src/auth.ts whenever Firebase reports a signed-in user.
 * `newDevice: true` marks a fresh sign-in (creates a new row); reloads and
 * extra tabs reuse the row stored in localStorage.
 */
export async function startSession(user: User, opts: { newDevice?: boolean } = {}): Promise<void> {
  stopWatchers();
  const gen = ++generation;
  revoked = false;
  verified = false;

  const uid = user.uid;
  sessionUid = uid;
  const fresh = opts.newDevice === true;
  if (!fresh) await waitForStored(uid, 800);
  if (gen !== generation) return;
  const resolved = resolveDeviceId(uid, fresh);
  const id = resolved.id;
  selfId = id;

  setState({ status: "loading", devices: [], error: null, refreshing: false, selfId: id });

  const colRef = collection(db, "users", uid, "devices");
  const ref = doc(colRef, id);

  // 1) Restored session (page reload / reopened tab): the row must already
  //    exist. If it was removed from another device while this browser was
  //    closed, sign out instead of re-creating the row (that is what makes
  //    "Sign out" stick). A row that was never registered (e.g. Firestore
  //    rules missing at first login) is simply created below.
  if (resolved.reused && resolved.wasRegistered) {
    let snap;
    try {
      snap = await getDoc(ref);
    } catch (err) {
      if (gen === generation) {
        setState({
          status: "error",
          devices: [],
          error: describeError(err),
          refreshing: false,
          selfId: id,
        });
      }
      return;
    }
    if (gen !== generation) return;

    if (!snap.exists()) {
      const gone = await verifyRemoved(uid, id);
      if (gone && gen === generation) {
        revokedSignOut();
        return;
      }
    }
  }

  // 2) Watch the list in real time. If this browser's row disappears while
  //    we are verified (our own doc was seen), another device signed us out.
  unsubscribeSnap = onSnapshot(
    colRef,
    (snap) => {
      if (gen !== generation) return;
      const devices = snap.docs.map(toRecord).sort(byRecency);
      const mine = devices.some((d) => d.id === id);
      if (mine) {
        verified = true;
      } else if (verified && !snap.metadata.fromCache) {
        void verifyRemoved(uid, id).then((gone) => {
          if (gone && gen === generation) revokedSignOut();
        });
      }
      setState({ status: "ready", devices, error: null, refreshing: false, selfId: id });
    },
    (err) => {
      if (gen !== generation) return;
      setState({
        status: "error",
        devices: [],
        error: describeError(err),
        refreshing: false,
        selfId: id,
      });
    },
  );

  // 3) Register this browser in the list (create on sign-in, touch on reload).
  try {
    await registerDevice(gen, uid, id);
    markRegistered(uid, id);
  } catch (err) {
    if (gen === generation) {
      setState({
        status: "error",
        devices: [],
        error: describeError(err),
        refreshing: false,
        selfId: id,
      });
    }
    return;
  }
  if (gen !== generation) return;

  // 4) Keep "last active" fresh while the tab is visible.
  startHeartbeat(gen, uid, id);
}

/**
 * Ends the current browser session: stops watchers, forgets the local device
 * id (so the next sign-in creates a fresh row) and removes this browser's row.
 * Row removal must run while still authenticated — src/auth.ts calls this
 * BEFORE firebaseSignOut.
 */
export async function endSession(): Promise<void> {
  generation++;
  stopWatchers();

  const uid = sessionUid;
  const id = selfId;
  sessionUid = null;
  selfId = null;
  verified = false;

  clearStored();
  setState({ status: "idle", devices: [], error: null, refreshing: false, selfId: null });

  if (uid && id) await removeRow(uid, id);
}

/* ------------------------------------------------------------------ */
/*  Actions used by the /devices page                                  */
/* ------------------------------------------------------------------ */

/** Re-read the list straight from the server (the Refresh button). */
export async function refreshDevices(): Promise<void> {
  const uid = sessionUid;
  if (!uid || state.status === "idle") return;
  const gen = generation;

  setState({ refreshing: true });
  try {
    const snap = await getDocsFromServer(collection(db, "users", uid, "devices"));
    if (gen !== generation) return;
    const devices = snap.docs.map(toRecord).sort(byRecency);
    setState({ status: "ready", devices, error: null, refreshing: false });
  } catch (err) {
    if (gen !== generation) return;
    setState({ error: describeError(err), refreshing: false });
  }
}

/**
 * Sign out another device by removing its row.
 * Its browser sees the removal through onSnapshot and logs out right away
 * (at the latest on its next heartbeat, within about a minute).
 * Returns an error message, or null on success.
 */
export async function signOutDevice(deviceId: string): Promise<string | null> {
  const uid = sessionUid;
  if (!uid) return "Not signed in.";
  if (deviceId === selfId) {
    return "This is the device you are using — use Log out instead.";
  }
  try {
    await timed(deleteDoc(doc(db, "users", uid, "devices", deviceId)), 8000);
    return null;
  } catch (err) {
    return describeError(err);
  }
}
