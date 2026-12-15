import KasSection from "../components/KasSection";
import RequireAuth from "../RequireAuth";

/** "Kas RT" — the separate login-protected page (duplicate of the Projects content). */
export default function KasRtPage() {
  return (
    <RequireAuth>
      <KasSection />
    </RequireAuth>
  );
}
