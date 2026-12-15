import { type ReactNode, useEffect, useState } from "react";
import { Navigate, useLocation } from "react-router-dom";
import { isAuthed, isReady, subscribe } from "./auth";

/**
 * Route guard: sends visitors to /login when they are not signed in,
 * remembering which page they wanted so they land there after login.
 * Waits for Firebase to restore the session before deciding.
 */
export default function RequireAuth({ children }: { children: ReactNode }) {
  const location = useLocation();
  const [ready, setReady] = useState(isReady());
  const [authed, setAuthed] = useState(isAuthed());

  useEffect(
    () =>
      subscribe(() => {
        setReady(true);
        setAuthed(isAuthed());
      }),
    [],
  );

  if (!ready) {
    return <div className="auth-loading">Loading…</div>;
  }

  if (!authed) {
    return <Navigate to="/login" replace state={{ from: location.pathname }} />;
  }

  return <>{children}</>;
}
