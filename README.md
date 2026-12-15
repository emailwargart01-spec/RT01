# RT01 — Designer Website (single page + Kas RT)

Pixel-faithful rebuild of the WIX "Designer Website Template" (RT01):
**Home, Projects and Info are ONE single scrolling page** — plus a separate,
login-protected page called **Kas RT**. awofrnhe

## Run

```bash
npm install
npm run dev
```

Open the printed URL (e.g. `http://localhost:5173`).

## Pages

| Route         | What it is                                                        |
| ------------- | ----------------------------------------------------------------- |
| `/`           | **One single page** — Hero (Home) + Projects + Info, all merged    |
| `/kas-rt`     | **Kas RT** — separate page (duplicate of the Projects content), 🔒 **login required** |
| `/login`      | Log in screen (standard UI, styled to the site)                   |

Navigation:

- **Home · Projects · Info** — anchors that scroll sections of the one page
  (the fixed dot menu on the right does the same, with scroll-spy like the original).
- **Kas RT** — opens the separate protected page (redirects to `/login` when signed out).
- **Log out** — appears in the nav whenever you are signed in (also on the login card).

## Login (Firebase Auth)

Backend = **Firebase Authentication** (email + password). Only two files matter:

| File | Role |
| --- | --- |
| `src/firebase.ts` | **Your project config — fill in the placeholders** |
| `src/auth.ts` | sign in / sign out / session state (used by the UI) |

One-time setup:

1. [Firebase Console](https://console.firebase.google.com) → **Add project**
2. **Build → Authentication → Get started → Sign-in method → Email/Password → Enable → Save**
3. **Project settings ⚙ → General → Your apps → Web (</>)** → register an app → copy the
   `firebaseConfig` values into `src/firebase.ts`
4. **Authentication → Users → Add user** → create your login (password **≥ 6 characters**)
5. `npm run dev` → open `/kas-rt` → redirected to `/login` → sign in with that user

`localhost` is an authorized domain by default — nothing else to configure for local dev.
Wrong credentials show an error on the form; the login card's "Log out" button signs out of Firebase.

## Structure (Vite + React + TypeScript)

```
src/
├── App.tsx                 # routes + shared layout (header, dots, footer)
├── auth.ts                 # demo auth — swap for Firebase here
├── RequireAuth.tsx         # route guard → redirects to /login
├── components/
│   ├── chrome.tsx          # logo, nav header, side dots, footer, chevrons
│   ├── Hero.tsx
│   ├── ProjectsSection.tsx # the 5 project bands (used by / and /kas-rt)
│   └── InfoSection.tsx     # info + contact form (on / only)
├── pages/
│   ├── HomePage.tsx        # hero + projects + info (the one page)
│   ├── KasRtPage.tsx       # protected Kas RT page
│   └── LoginPage.tsx
├── index.css               # full design system (fonts, colors, layout)
└── main.tsx
```
