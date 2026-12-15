/**
 * Data source + local draft storage for the Kas RT page.
 *
 * The single source of truth is the static file public/KAS_RT.csv, served
 * from the same origin as the site itself. That means:
 *   - NO Google Sheets API, NO API keys, NO secrets in this repository.
 *   - Works offline / on any static host (Cloudflare Pages, GitHub Pages…).
 *
 * Editing happens in the browser: changes are kept in localStorage as a
 * "draft" (this browser only). To publish them, download the CSV from the
 * editor and commit it to the repository, replacing public/KAS_RT.csv.
 */

import { type KasReport, parseKasCsv, serializeKasCsv } from "./kasCsv";
import { type InfoSheet, parseInfoCsv } from "./infoCsv";

/** Same-origin path of the ledger file (lives in public/, copied to the site root at build). */
export const KAS_CSV_URL = "/KAS_RT.csv";
/** Same-origin path of the info sheet shown under the ledger. */
export const INFO_CSV_URL = "/info.csv";

const DRAFT_KEY = "kasrt.draft.v1";

export async function fetchKasCsv(signal?: AbortSignal): Promise<KasReport> {
  const res = await fetch(KAS_CSV_URL, { signal, cache: "no-cache" });
  if (!res.ok) throw new Error(`HTTP ${res.status}`);
  return parseKasCsv(await res.text());
}

export async function fetchInfoCsv(signal?: AbortSignal): Promise<InfoSheet> {
  const res = await fetch(INFO_CSV_URL, { signal, cache: "no-cache" });
  if (!res.ok) throw new Error(`HTTP ${res.status}`);
  return parseInfoCsv(await res.text());
}

/* ---------------- localStorage draft ---------------- */

export function loadDraft(): KasReport | null {
  try {
    const raw = window.localStorage.getItem(DRAFT_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as KasReport;
    if (!parsed || !Array.isArray(parsed.months)) return null;
    return parsed;
  } catch {
    return null;
  }
}

export function saveDraft(report: KasReport): void {
  try {
    window.localStorage.setItem(DRAFT_KEY, JSON.stringify(report));
  } catch {
    /* storage full or disabled — the in-memory draft still works */
  }
}

export function clearDraft(): void {
  try {
    window.localStorage.removeItem(DRAFT_KEY);
  } catch {
    /* ignore */
  }
}

/* ---------------- download / export ---------------- */

/** Trigger a browser download of the report as KAS_RT.csv. */
export function downloadKasCsv(report: KasReport): void {
  // \uFEFF BOM so Excel opens the Indonesian text correctly
  const blob = new Blob(["\uFEFF" + serializeKasCsv(report)], { type: "text/csv;charset=utf-8" });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = "KAS_RT.csv";
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

/* ---------------- number formatting ---------------- */

const idNumber = new Intl.NumberFormat("id-ID");

/** 3697000 → "3.697.000" (Indonesian grouping, matching the ledger). */
export function formatAmount(n: number): string {
  return idNumber.format(n);
}

/** Signed variant for the totals row: "+3.635.000" / "−3.014.000". */
export function formatSigned(n: number, sign: "+" | "-"): string {
  return `${sign}${idNumber.format(Math.abs(n))}`;
}
