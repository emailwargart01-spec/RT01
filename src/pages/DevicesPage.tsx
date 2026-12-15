import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import RequireAuth from "../RequireAuth";
import { currentUser, subscribe } from "../auth";
import { DividerDots } from "../components/chrome";
import {
  getDevicesState,
  refreshDevices,
  signOutDevice,
  subscribeDevices,
  type DeviceRecord,
} from "../lib/deviceSession";
import { deviceDetails } from "../lib/deviceInfo";

/* ------------------------------------------------------------------ */
/*  Small inline icons (lucide-style, same strokes the app already     */
/*  uses in the account menu)                                          */
/* ------------------------------------------------------------------ */

function Icon({ d, size = 15 }: { d: string; size?: number }) {
  return (
    <svg
      xmlns="http://www.w3.org/2000/svg"
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="2"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      <path d={d} />
    </svg>
  );
}

const ICON_PHONE = "M7 2h10a1 1 0 0 1 1 1v18a1 1 0 0 1-1 1H7a1 1 0 0 1-1-1V3a1 1 0 0 1 1-1z M11 18h2";
const ICON_TABLET = "M5 2h14a1 1 0 0 1 1 1v18a1 1 0 0 1-1 1H5a1 1 0 0 1-1-1V3a1 1 0 0 1 1-1z M11 19h2";

/* ------------------------------------------------------------------ */
/*  Helpers                                                            */
/* ------------------------------------------------------------------ */

const dateFmt = new Intl.DateTimeFormat("en-GB", {
  day: "numeric",
  month: "short",
  year: "numeric",
  hour: "2-digit",
  minute: "2-digit",
});

function formatStamp(ms: number): string {
  if (!ms) return "Unknown";
  try {
    return dateFmt.format(new Date(ms));
  } catch {
    return "Unknown";
  }
}

function DeviceIcon({ device }: { device: DeviceRecord }) {
  if (device.deviceType === "mobile") return <Icon d={ICON_PHONE} size={20} />;
  if (device.deviceType === "tablet") return <Icon d={ICON_TABLET} size={20} />;
  // desktop: monitor (larger viewBox paths split so the monitor reads as a screen)
  return (
    <svg
      xmlns="http://www.w3.org/2000/svg"
      width="20"
      height="20"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="2"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      <rect x="2" y="3" width="20" height="14" rx="2" />
      <path d="M8 21h8" />
      <path d="M12 17v4" />
    </svg>
  );
}

/* ------------------------------------------------------------------ */
/*  Device row                                                         */
/* ------------------------------------------------------------------ */

function DeviceRow({
  device,
  isSelf,
  busy,
  error,
  onSignOut,
}: {
  device: DeviceRecord;
  isSelf: boolean;
  busy: boolean;
  error: boolean;
  onSignOut?: () => void;
}) {
  const details = deviceDetails(device);
  const hasDetails = details.length > 0;

  return (
    <li className="dev-row">
      <div className="dev-row-left">
        <span className="dev-row-icon">
          <DeviceIcon device={device} />
        </span>

        <div className="dev-row-main">
          <div className="dev-row-head">
            <h3 className="dev-row-title">{device.label}</h3>
            {isSelf && <span className="dev-badge">This device</span>}
          </div>
          <p className="dev-row-meta">Last active {formatStamp(device.lastActiveAt)}</p>
          <p className="dev-row-meta">Signed in {formatStamp(device.signedInAt)}</p>
          {hasDetails && <p className="dev-row-detail">{details}</p>}
          {error && <p className="dev-row-error">Could not sign this device out — try Refresh and retry.</p>}
        </div>
      </div>

      {isSelf ? (
        <span className="dev-row-status">
          <Icon d="M9 12l2 2 4-4" size={15} />
          Current session
        </span>
      ) : (
        <button
          type="button"
          className="dev-row-signout"
          onClick={onSignOut}
          disabled={busy}
        >
          <Icon d="M18 6 6 18 M6 6l12 12" size={14} />
          {busy ? "Signing out…" : "Sign out"}
        </button>
      )}
    </li>
  );
}

/* ------------------------------------------------------------------ */
/*  Devices page                                                       */
/* ------------------------------------------------------------------ */

function DevicesContent() {
  const [state, setState] = useState(getDevicesState());
  const [busyId, setBusyId] = useState<string | null>(null);
  const [errorId, setErrorId] = useState<string | null>(null);
  const [email, setEmail] = useState(currentUser()?.email ?? "");

  useEffect(
    () =>
      subscribeDevices(() => {
        setState(getDevicesState());
      }),
    [],
  );

  useEffect(
    () =>
      subscribe(() => {
        setEmail(currentUser()?.email ?? "");
      }),
    [],
  );

  const onSignOut = async (id: string) => {
    setErrorId(null);
    setBusyId(id);
    try {
      const err = await signOutDevice(id);
      if (err) setErrorId(id);
    } finally {
      setBusyId(null);
    }
  };

  const count = state.devices.length;

  return (
    <section className="projects section dev-page" id="devices">
      <div className="container-980">
        <h2 className="projects-title">Devices</h2>
        <DividerDots />

        <div className="dev-wrap">
          <div className="dev-top">
            <div>
              <p className="dev-kicker">Account security</p>
              <h3 className="dev-heading">Your devices</h3>
              <p className="dev-intro">
                Review browsers signed in to your account{email ? ` (${email})` : ""}. Signing out a
                device blocks its app access; if it is online, it will be signed out within about a
                minute.
              </p>
            </div>
            <button
              type="button"
              className="dev-refresh"
              onClick={() => void refreshDevices()}
              disabled={state.refreshing || state.status === "loading"}
              aria-label="Refresh devices"
            >
              <Icon d="M3 12a9 9 0 0 1 9-9 9.75 9.75 0 0 1 6.74 2.74L21 8 M21 3v5h-5 M21 12a9 9 0 0 1-9 9 9.75 9.75 0 0 1-6.74-2.74L3 16 M8 16H3v5" />
              {state.refreshing ? "Refreshing…" : "Refresh"}
            </button>
          </div>

          {state.error && (
            <div className="dev-notice dev-notice--error" role="alert">
              {state.error}
            </div>
          )}

          {state.status === "idle" || state.status === "loading" ? (
            <p className="dev-status">Loading devices…</p>
          ) : state.status === "error" ? null : count === 0 ? (
            <p className="dev-status">No signed-in devices recorded yet.</p>
          ) : (
            <ul className="dev-list">
              {state.devices.map((device) => (
                <DeviceRow
                  key={device.id}
                  device={device}
                  isSelf={device.id === state.selfId}
                  busy={busyId === device.id}
                  error={errorId === device.id}
                  onSignOut={() => void onSignOut(device.id)}
                />
              ))}
            </ul>
          )}

          <p className="dev-foot">
            Device labels are inferred from the browser's user-agent. No location tracking is used.
            A signed-out browser may remain open briefly, but it will be signed out of this account
            on its next check (within about a minute).
          </p>

          <p className="dev-back">
            <Link to="/kas-rt">← Back to Kas RT</Link>
          </p>
        </div>
      </div>
    </section>
  );
}

/** "/devices" — the account-security device list (login required). */
export default function DevicesPage() {
  return (
    <RequireAuth>
      <DevicesContent />
    </RequireAuth>
  );
}
