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
| `/devices`    | **Devices** — account security: which browsers are signed in, per-device sign out, 🔒 **login required** |

Navigation:

- **Home · Projects · Info** — anchors that scroll sections of the one page
  (the fixed dot menu on the right does the same, with scroll-spy like the original).
- **Kas RT** — opens the separate protected page (redirects to `/login` when signed out).
- **Log out** — appears in the nav whenever you are signed in (also on the login card).
- **Devices** — in the account menu when signed in; lists the browsers signed in to
  this account and lets you sign any of them out (see the Devices section below).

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

## Devices (which browsers are signed in)

Every successful login registers that browser under the account's **Devices** list
(link in the account menu, top right → `/devices`). Each row shows a friendly label
inferred from the browser's user-agent — e.g. **Chrome on Windows**, **Chrome on Android** —
plus *Last active* and *Signed in* times. **Sign out** on another row removes it, and
that browser is signed out of the account within about a minute (immediately if it is open).

How it works:

| File | Role |
| --- | --- |
| `src/lib/deviceInfo.ts` | user-agent (＋ User-Agent Client Hints) → label / OS / device type |
| `src/lib/deviceSession.ts` | register row, heartbeat, list, remove → sign out |
| `src/pages/DevicesPage.tsx` | the `/devices` page |

Rows live in **Firestore**, one document per signed-in browser:
`users/{uid}/devices/{deviceId}` — no secrets involved; the Firebase web config in
`src/firebase.ts` is public by design and Firestore security rules restrict each
account to its own documents.

### One-time setup (Firebase Console)

1. **Build → Firestore Database → Create database** → choose a location → **Production mode**.
2. Open the **Rules** tab, replace the rules with the contents of `firestore.rules`
   in this repo (each user can only read/write `users/{their-uid}/devices/*`, everything
   else is denied), then **Publish**.
   (Or deploy from the CLI: `npx firebase deploy --only firestore:rules` — `firebase.json`
   points at `firestore.rules`.)
3. Done — log in on two browsers/devices and open `/devices` to see both.

Until Firestore is set up, login and Kas RT keep working as before; the Devices list
just shows a notice telling you to create the database / publish the rules.

## Projects section — Rencana Program

The Projects section on `/` lists the RT's program plans: 3 numbered groups
(infrastructure, badminton facility, youth & sports) with 7 cards. All the
text lives in the `GROUPS` array at the top of `src/components/ProjectsSection.tsx`
— edit wording, bullets, votes or checklist steps there.

**Photos — drop a file, it appears.** Each program has a fixed file name
(the name *is* the position, there is no code to touch):

| Program | File to add in `public/images/projects/` |
| --- | --- |
| 1A Drainase | `drainase.webp` |
| 1B Jaring saung | `jaring-saung.webp` |
| 1C Sumur bor | `sumur-bor.webp` |
| 2A Pagar & atap | `pagar-atap-badminton.webp` |
| 2B Kebersihan lapangan | `kebersihan-lapangan.webp` |
| 3A Karang Taruna | `karang-taruna.webp` |
| 3B Turnamen bulutangkis | `turnamen-bulutangkis.webp` |

`.webp` is tried first, then `.jpg`, `.jpeg`, `.png` — any of them works; WebP is
~25–35% smaller at the same quality and every current browser supports it
(use WebP when you can). Landscape photos (4:3–16:10, ~1200 px wide) look best.
Commit + push the file and it shows on the site; until a file exists the card
shows a dashed placeholder with the exact file name to upload. Full table also
in `public/images/projects/README.md`.

## Kas RT data (no API keys)

The Kas RT page reads the ledger from the **static file `public/KAS_RT.csv`**
and the extra info sheet from **`public/info.csv`**, both served from the same
site — it does **not** call Google Sheets, and there is **no API key anywhere**
in this repo. Nothing to rotate, nothing to leak.

- **The page opens on the latest month** (the last month block in
  `public/KAS_RT.csv`, currently Desember 2026). Use the **month dropdown** or
  the ‹ › buttons to view any other month.
- **`public/info.csv`** is shown as a second read-only table under the ledger:
  title, "Saldo Kas Terakhir" lines, then one table per section
  (`PENGELUARAN`, `Tugas pembayaran`, `HUTANG`, …). Edit it in the repo (or in
  Excel) — columns used: `No` (col A), `Uraian` (col B), `Jumlah` (col G),
  `Cashbon` (col H), `Keterangan` (col I); a row with text only starts a new
  section, a `TOTAL …` row closes it.

- `src/lib/kasCsv.ts` parses the spreadsheet-style export: month blocks, the
  repeated TGL/NO.Bukti/URAIAN headers, stray cells and notes are cleaned up,
  and missing month titles are inferred from the opening "Saldo bulan …" row.
- `src/lib/kasStore.ts` loads the CSV and keeps an optional local **draft**
  (browser `localStorage` only) while editing.

### Edit the table (from the Kas RT page)

1. Log in and open `/kas-rt`.
2. Pick the month you want (the page starts on the latest one), then click
   **✎ Edit tabel** — every cell becomes an input, and you can add/delete
   rows, add a month, or change a month label.
3. Click **⬇ Simpan & unduh KAS_RT.csv** — the edited file is downloaded to
   your device. (Changes are also kept in this browser as a draft until then.)
4. Replace `public/KAS_RT.csv` in the repository with the downloaded file:

   ```bash
   # from the project folder, after downloading KAS_RT.csv to ~/Downloads
   cp ~/Downloads/KAS_RT.csv public/KAS_RT.csv
   git add public/KAS_RT.csv && git commit -m "Update kas RT" && git push
   ```

   The live site updates after the next deploy. **Buang** discards the draft and
   goes back to the committed CSV.

You can also edit `public/KAS_RT.csv` directly in Excel / Google Sheets (keep
the same columns: `TGL, NO.Bukti, URAIAN, PENERIMAAN, PENGELUARAN, SALDO` and a
`<Bulan> <Tahun>` row per month) — the page re-parses it on every load. The
parser accepts both `,` and `;` delimiters (Excel in an Indonesian locale).

> ⚠️ Do **not** put secrets (Google API keys, service accounts, tokens) in this
> repo — anything in `src/` or `public/` ships to every visitor's browser.

## Structure (Vite + React + TypeScript)

```
src/
├── App.tsx                 # routes + shared layout (header, dots, footer)
├── auth.ts                 # demo auth — swap for Firebase here
├── RequireAuth.tsx         # route guard → redirects to /login
├── components/
│   ├── chrome.tsx          # logo, nav header, side dots, footer, chevrons
│   ├── Hero.tsx
│   ├── KasSection.tsx      # Kas RT table: view + inline editor
│   ├── ProjectsSection.tsx # Rencana Program cards (content in the GROUPS array)
│   └── InfoSection.tsx     # info + contact form (on / only)
├── lib/
│   ├── kasCsv.ts           # parse/serialise public/KAS_RT.csv
│   ├── infoCsv.ts          # parse public/info.csv (info sheet)
│   ├── kasStore.ts         # fetch the CSVs, localStorage draft, download
│   ├── deviceInfo.ts       # user-agent → "Chrome on Windows" etc.
│   └── deviceSession.ts    # per-account device list in Firestore + heartbeat
├── pages/
│   ├── HomePage.tsx        # hero + projects + info (the one page)
│   ├── KasRtPage.tsx       # protected Kas RT page
│   ├── DevicesPage.tsx     # /devices — signed-in browsers, per-device sign out
│   └── LoginPage.tsx
├── index.css               # full design system (fonts, colors, layout)
└── main.tsx
```

Kas RT data files: `public/KAS_RT.csv` (ledger) and `public/info.csv` (info sheet) — static, same origin, no credentials.
