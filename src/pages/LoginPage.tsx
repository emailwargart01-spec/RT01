import { type FormEvent, useEffect, useState } from "react";
import { useLocation, useNavigate } from "react-router-dom";
import { isAuthed, isReady, login, logout, subscribe } from "../auth";
import { consumeRevokedNotice } from "../lib/deviceSession";

/**
 * Standard login UI, styled to match the site.
 * Backed by Firebase Auth (email + password) via src/auth.ts.
 */
export default function LoginPage() {
  const navigate = useNavigate();
  const location = useLocation();
  const from = (location.state as { from?: string } | null)?.from ?? "/kas-rt";

  const [ready, setReady] = useState(isReady());
  const [signedIn, setSignedIn] = useState(isAuthed());
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [revokedMsg, setRevokedMsg] = useState(false);

  // If this browser was signed out from another device (Devices page),
  // say so once instead of leaving the user wondering why they got logged out.
  useEffect(() => {
    if (consumeRevokedNotice()) setRevokedMsg(true);
  }, []);

  useEffect(
    () =>
      subscribe(() => {
        setReady(true);
        setSignedIn(isAuthed());
      }),
    [],
  );

  if (!ready) {
    return <div className="auth-loading">Loading…</div>;
  }

  if (signedIn) {
    return (
      <section className="login-main">
        <div className="login-card">
          <h2 className="login-title">Welcome back</h2>
          <p className="login-sub">You are signed in — the protected Kas RT page is unlocked.</p>
          <button className="login-btn" type="button" onClick={() => navigate(from, { replace: true })}>
            Continue to Kas RT
          </button>
          <button
            className="login-secondary"
            type="button"
            onClick={async () => {
              await logout();
              setSignedIn(false);
            }}
          >
            Log out
          </button>
        </div>
      </section>
    );
  }

  const onSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (!email.trim() || !password) {
      setError("Please enter your email and password.");
      return;
    }
    setError("");
    setSubmitting(true);
    try {
      const result = await login(email.trim(), password);
      if (result.ok) {
        navigate(from, { replace: true });
      } else {
        setError(result.message);
      }
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <section className="login-main">
      <form className="login-card" onSubmit={onSubmit}>
        <h2 className="login-title">Log in</h2>
        <p className="login-sub">Sign in to open the protected Kas RT page.</p>

        {revokedMsg && (
          <p className="login-revoked" role="status">
            This device was signed out from another device. Sign in again to continue.
          </p>
        )}

        <div className="login-field">
          <label htmlFor="login-email">Email</label>
          <input
            id="login-email"
            type="email"
            autoComplete="email"
            value={email}
            onChange={(e) => {
              setEmail(e.target.value);
              setError("");
            }}
          />
        </div>

        <div className="login-field">
          <label htmlFor="login-password">Password</label>
          <input
            id="login-password"
            type="password"
            autoComplete="current-password"
            value={password}
            onChange={(e) => {
              setPassword(e.target.value);
              setError("");
            }}
          />
        </div>

        <button className="login-btn" type="submit" disabled={submitting}>
          {submitting ? "Logging in…" : "Log in"}
        </button>

        {error && (
          <p className="login-error" role="alert">
            {error}
          </p>
        )}

        <p className="login-hint">
          Sign in with the email and password you created in Firebase Authentication.
        </p>
      </form>
    </section>
  );
}
