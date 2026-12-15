import { useEffect, useRef, useState, type ReactNode } from "react";
import { Link, NavLink, useLocation, useNavigate } from "react-router-dom";
import { currentUser, isAuthed, logout, subscribe } from "../auth";
import { cn } from "../utils/cn";

/* ------------------------------------------------------------------ */
/*  Logo                                                               */
/* ------------------------------------------------------------------ */

export function Logo() {
  return (
    <>
      <Link className="logo" to="/kas-rt" aria-label="Kas RT">
        <img src="/logo.png" alt="" />
      </Link>
    </>
  );
}

/* ------------------------------------------------------------------ */
/*  Divider dots                                                       */
/* ------------------------------------------------------------------ */

export function DividerDots() {
  return (
    <div className="divider-dots" aria-hidden="true">
      {[0, 1, 2].map((i) => (
        <svg key={i} viewBox="0 0 200 200" xmlns="http://www.w3.org/2000/svg">
          <path d="M200 100c0 55.228-44.772 100-100 100S0 155.228 0 100 44.772 0 100 0s100 44.772 100 100z" />
        </svg>
      ))}
    </div>
  );
}

/* ------------------------------------------------------------------ */
/*  Chevron                                                            */
/* ------------------------------------------------------------------ */

export function Chevron({ up = false }: { up?: boolean }) {
  return (
    <svg
      viewBox="19 56 162 89"
      xmlns="http://www.w3.org/2000/svg"
      preserveAspectRatio="xMidYMid meet"
      role="presentation"
      aria-hidden="true"
      style={up ? { transform: "rotate(180deg)" } : undefined}
    >
      <polygon points="181,64 173,56 100,128 27,56 19,64 100,145" />
    </svg>
  );
}

/* ------------------------------------------------------------------ */
/*  Header                                                             */
/*  Home · Projects · Info = one single page (anchors)                 */
/*  Kas RT                = separate, login-protected page             */
/*  Account menu          = avatar + name + chevron → Log out          */
/* ------------------------------------------------------------------ */

/** Anchor link that scrolls to a section of the single page (from anywhere). */
function SectionLink({ id, children }: { id: string; children: ReactNode }) {
  const navigate = useNavigate();
  const { pathname } = useLocation();

  return (
    <a
      href={`/#${id}`}
      onClick={(e) => {
        e.preventDefault();
        if (pathname === "/") {
          document.getElementById(id)?.scrollIntoView();
        } else {
          navigate({ pathname: "/", hash: `#${id}` });
        }
      }}
    >
      {children}
    </a>
  );
}

/* Account-menu styles (kept in this file so it can be replaced alone). */
const ACCT_CSS = `
.acct { position: relative; margin-left: 60px; }
.acct-trigger {
  display: inline-flex;
  align-items: center;
  gap: 8px;
  background: none;
  border: 0;
  padding: 0 15px;
  cursor: pointer;
  font: 14px/50px var(--font-museo);
  color: var(--white);
  transition: color 0.4s ease 0s;
  white-space: nowrap;
}
.acct-trigger:hover { color: var(--teal); }
.acct-avatar {
  width: 26px;
  height: 26px;
  border-radius: 50%;
  background: var(--teal);
  color: var(--white);
  display: inline-flex;
  align-items: center;
  justify-content: center;
  font-size: 13px;
  font-weight: 700;
  line-height: 1;
  flex: none;
}
.acct-label {
  max-width: 170px;
  overflow: hidden;
  text-overflow: ellipsis;
}
.acct-chevron {
  transition: transform 0.25s ease;
  flex: none;
}
.acct-chevron.is-open { transform: rotate(180deg); }
.acct-menu {
  position: absolute;
  top: calc(100% + 4px);
  right: 15px;
  min-width: 230px;
  background: #ffffff;
  border-radius: 6px;
  box-shadow: 0 14px 34px rgba(0, 0, 0, 0.28);
  padding: 6px 0;
  z-index: 1000;
}
.acct-menu-email {
  padding: 8px 16px 12px;
  font-family: var(--font-poppins, sans-serif);
  font-size: 13px;
  line-height: 1.4;
  color: #8a8a8a;
  border-bottom: 1px solid #eeeeee;
  margin-bottom: 6px;
  overflow-wrap: anywhere;
}
.acct-logout {
  display: block;
  width: 100%;
  text-align: left;
  background: none;
  border: 0;
  cursor: pointer;
  padding: 10px 16px;
  font-family: var(--font-museo);
  font-size: 14px;
  color: #333333;
}
.acct-logout:hover { background: #f4f0fa; color: var(--purple); }
.acct-item {
  display: flex;
  align-items: center;
  gap: 9px;
  width: 100%;
  box-sizing: border-box;
  padding: 10px 16px;
  font-family: var(--font-museo);
  font-size: 14px;
  color: #333333;
}
.acct-item:hover { background: #f4f0fa; color: var(--purple); }
.acct-item svg { flex: none; }
`;

export function Header() {
  const { pathname } = useLocation();
  const [authed, setAuthed] = useState(isAuthed());
  const [menuOpen, setMenuOpen] = useState(false);
  const acctRef = useRef<HTMLDivElement>(null);

  useEffect(() => subscribe(() => setAuthed(isAuthed())), []);

  /* close the account menu on outside click or Escape */
  useEffect(() => {
    if (!menuOpen) return;
    const onDocClick = (e: MouseEvent) => {
      if (acctRef.current && !acctRef.current.contains(e.target as Node)) {
        setMenuOpen(false);
      }
    };
    const onEsc = (e: KeyboardEvent) => {
      if (e.key === "Escape") setMenuOpen(false);
    };
    document.addEventListener("mousedown", onDocClick);
    document.addEventListener("keydown", onEsc);
    return () => {
      document.removeEventListener("mousedown", onDocClick);
      document.removeEventListener("keydown", onEsc);
    };
  }, [menuOpen]);

  const email = (authed ? currentUser()?.email : "") ?? "";
  const name = email.split("@")[0] || "Account";

  return (
    <header className="site-header section" id="top">
      <style>{ACCT_CSS}</style>
      <div className="container-980">
        <Logo />
        <nav className="site-nav" aria-label="Site">
          <NavLink
            to="/"
            end
            className={({ isActive }) => cn(isActive && "is-active")}
            onClick={(e) => {
              if (pathname === "/") {
                e.preventDefault();
                window.scrollTo({ top: 0 });
              }
            }}
          >
            Home
          </NavLink>
          <SectionLink id="projects">Project</SectionLink>
          <SectionLink id="info">Info</SectionLink>
          {authed && (
            <div className="acct" ref={acctRef}>
              <button
                type="button"
                className="acct-trigger"
                aria-label="Open account menu"
                aria-expanded={menuOpen}
                onClick={() => setMenuOpen((v) => !v)}
              >
                <span className="acct-avatar">{name.charAt(0).toUpperCase()}</span>
                <span className="acct-label">{name}</span>
                <svg
                  className={cn("acct-chevron", menuOpen && "is-open")}
                  xmlns="http://www.w3.org/2000/svg"
                  width="14"
                  height="14"
                  viewBox="0 0 24 24"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="2"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  aria-hidden="true"
                >
                  <path d="m6 9 6 6 6-6" />
                </svg>
              </button>
              {menuOpen && (
                <div className="acct-menu">
                  {email && <div className="acct-menu-email">{email}</div>}
                  <Link
                    className="acct-item"
                    to="/devices"
                    onClick={() => setMenuOpen(false)}
                  >
                    <svg
                      xmlns="http://www.w3.org/2000/svg"
                      width="15"
                      height="15"
                      viewBox="0 0 24 24"
                      fill="none"
                      stroke="currentColor"
                      strokeWidth="2"
                      strokeLinecap="round"
                      strokeLinejoin="round"
                      aria-hidden="true"
                    >
                      <path d="M18 8V6a2 2 0 0 0-2-2H4a2 2 0 0 0-2 2v7a2 2 0 0 0 2 2h8" />
                      <path d="M10 19v-3.96 3.15" />
                      <path d="M7 19h5" />
                      <rect width="6" height="10" x="16" y="12" rx="2" />
                    </svg>
                    Devices
                  </Link>
                  <button
                    type="button"
                    className="acct-logout"
                    onClick={async () => {
                      setMenuOpen(false);
                      await logout();
                    }}
                  >
                    Log out
                  </button>
                </div>
              )}
            </div>
          )}
        </nav>
      </div>
    </header>
  );
}

/* ------------------------------------------------------------------ */
/*  Side dot menu (single page only, scroll-spy like the original)     */
/* ------------------------------------------------------------------ */

const ANCHORS = [
  { id: "top", label: "Top of Page" },
  { id: "projects", label: "Projects" },
  { id: "info", label: "Info" },
  { id: "footer", label: "Footer" },
];

export function AnchorDots() {
  const [active, setActive] = useState(0);

  useEffect(() => {
    const onScroll = () => {
      const y = window.scrollY + window.innerHeight * 0.4;
      const projectsEl = document.getElementById("projects");
      const infoEl = document.getElementById("info");
      const footerTop = document.body.scrollHeight - window.innerHeight;

      let index = 0;
      if (projectsEl && y >= projectsEl.offsetTop) index = 1;
      if (infoEl && y >= infoEl.offsetTop) index = 2;
      if (window.scrollY >= footerTop - 10) index = 3;
      setActive(index);
    };

    onScroll();
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => window.removeEventListener("scroll", onScroll);
  }, []);

  const goTo = (id: string) => {
    if (id === "footer") {
      window.scrollTo({ top: document.body.scrollHeight, behavior: "smooth" });
    } else {
      document.getElementById(id)?.scrollIntoView({ behavior: "smooth" });
    }
  };

  return (
    <nav className="anchor-dots" aria-label="Page">
      {ANCHORS.map((anchor, i) => (
        <button
          key={anchor.id}
          type="button"
          aria-label={anchor.label}
          className={cn(active === i && "is-active")}
          onClick={() => goTo(anchor.id)}
        >
          <svg viewBox="0 0 24 24" xmlns="http://www.w3.org/2000/svg">
            <circle cx="12" cy="12" r="10" />
          </svg>
        </button>
      ))}
    </nav>
  );
}

/* ------------------------------------------------------------------ */
/*  Floating back-to-top (hidden until the user scrolls down)          */
/* ------------------------------------------------------------------ */

export function BackToTop() {
  const [show, setShow] = useState(false);

  useEffect(() => {
    const onScroll = () => setShow(window.scrollY > 500);
    onScroll();
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => window.removeEventListener("scroll", onScroll);
  }, []);

  return (
    <button
      type="button"
      className={cn("back-to-top", show && "is-visible")}
      aria-label="Back to top"
      onClick={() => window.scrollTo({ top: 0, behavior: "smooth" })}
    >
      <Chevron up />
    </button>
  );
}

/* ------------------------------------------------------------------ */
/*  Footer                                                             */
/* ------------------------------------------------------------------ */

export function Footer() {
  return (
    <footer className="site-footer section">
      <p>
        © 2026 by Ozaq
      </p>
    </footer>
  );
}
