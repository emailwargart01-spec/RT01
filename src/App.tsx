import { useEffect } from "react";
import { BrowserRouter, Navigate, Outlet, Route, Routes, useLocation } from "react-router-dom";
import { AnchorDots, BackToTop, Footer, Header } from "./components/chrome";
import HomePage from "./pages/HomePage";
import KasRtPage from "./pages/KasRtPage";
import LoginPage from "./pages/LoginPage";
import DevicesPage from "./pages/DevicesPage";

/**
 * Shared chrome:
 *  - Home / Projects / Info are ONE single page ("/") with section anchors
 *  - "/kas-rt" is a separate, login-protected page
 */
function Layout() {
  const location = useLocation();

  // deep-link like "/#projects" scrolls to the section; everything else starts at the top
  useEffect(() => {
    if (location.hash) {
      const id = decodeURIComponent(location.hash.slice(1));
      const el = document.getElementById(id);
      if (el) {
        el.scrollIntoView();
        return;
      }
    }
    window.scrollTo(0, 0);
  }, [location.pathname, location.hash]);

  return (
    <>
      <Header />
      {location.pathname === "/" && <AnchorDots />}
      <BackToTop />
      <main>
        <Outlet />
      </main>
      <Footer />
    </>
  );
}

function App() {
  return (
    <BrowserRouter>
      <Routes>
        <Route element={<Layout />}>
          <Route path="/" element={<HomePage />} />
          <Route path="/kas-rt" element={<KasRtPage />} />
          <Route path="/login" element={<LoginPage />} />
          <Route path="/devices" element={<DevicesPage />} />
          <Route path="*" element={<Navigate to="/" replace />} />
        </Route>
      </Routes>
    </BrowserRouter>
  );
}

export default App;
