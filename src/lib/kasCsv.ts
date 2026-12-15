/**
 * Parser + serialiser for public/KAS_RT.csv — the RT 01 cash-ledger export.
 *
 * The CSV is a spreadsheet export: one block per month, each block repeats the
 * "TGL / NO.Bukti / URAIAN / PENERIMAAN / PENGELUARAN / SALDO" header rows,
 * plus title rows, stray cells and notes. This module turns that into a clean
 * KasReport the Kas RT page can render and edit, and back into the same CSV
 * format again.
 *
 * It runs entirely in the browser on a static file served from the same
 * origin: NO API key, NO Google Sheets request, NO credentials of any kind.
 */

export type KasRowKind = "data" | "saldo" | "note";

export interface KasRow {
  tgl: string;
  noBukti: string;
  uraian: string;
  /** Raw text of the PENERIMAAN (DEBIT) cell. */
  masuk: string;
  /** Raw text of the PENGELUARAN (KREDIT) cell. */
  keluar: string;
  /** Raw text of the SALDO cell. */
  saldo: string;
  kind: KasRowKind;
}

export interface KasMonth {
  /** Canonical label, e.g. "November 2023". */
  label: string;
  rows: KasRow[];
}

export interface KasReport {
  /** e.g. "PURI ANEKA JAYA RT 01 RW 17" (the report heading line). */
  heading: string;
  months: KasMonth[];
}

export const MONTH_FULL = [
  "Januari",
  "Februari",
  "Maret",
  "April",
  "Mei",
  "Juni",
  "Juli",
  "Agustus",
  "September",
  "Oktober",
  "November",
  "Desember",
];

/** Month-name aliases (Indonesian + English + the typos found in the CSV). */
const MONTH_LOOKUP: Record<string, number> = {
  januari: 0,
  january: 0,
  jan: 0,
  februari: 1,
  febuari: 1,
  pebruari: 1,
  february: 1,
  feb: 1,
  maret: 2,
  march: 2,
  mar: 2,
  april: 3,
  apr: 3,
  mei: 4,
  may: 4,
  juni: 5,
  june: 5,
  jun: 5,
  juli: 6,
  july: 6,
  jul: 6,
  agustus: 7,
  august: 7,
  agu: 7,
  ags: 7,
  agt: 7,
  aug: 7,
  september: 8,
  sept: 8,
  sep: 8,
  oktober: 9,
  october: 9,
  okt: 9,
  oct: 9,
  november: 10,
  nop: 10,
  nov: 10,
  desember: 11,
  december: 11,
  des: 11,
  dec: 11,
};

/* ------------------------------------------------------------------ */
/* CSV tokenising                                                      */
/* ------------------------------------------------------------------ */

/**
 * Pick the delimiter by counting candidate characters outside quoted
 * segments. Handles files re-saved by Excel with ";" (Indonesian locale)
 * or tabs.
 */
export function detectDelimiter(text: string): string {
  const candidates = [",", ";", "\t"];
  const counts = new Map<string, number>(candidates.map((c) => [c, 0]));
  let inQuotes = false;
  for (let i = 0; i < text.length; i++) {
    const ch = text[i];
    if (ch === '"') {
      if (inQuotes && text[i + 1] === '"') i++;
      else inQuotes = !inQuotes;
      continue;
    }
    if (!inQuotes) {
      const n = counts.get(ch);
      if (n !== undefined) counts.set(ch, n + 1);
    }
  }
  let best = ",";
  let bestCount = -1;
  for (const c of candidates) {
    const n = counts.get(c) ?? 0;
    if (n > bestCount) {
      best = c;
      bestCount = n;
    }
  }
  return best;
}

/** Small RFC-4180-style CSV reader (quoted fields, "" escapes, BOM, CRLF). */
export function parseCsv(text: string, delimiter?: string): string[][] {
  const src = text.replace(/^\uFEFF/, "");
  const d = delimiter ?? detectDelimiter(src);
  const rows: string[][] = [];
  let row: string[] = [];
  let field = "";
  let inQuotes = false;

  for (let i = 0; i < src.length; i++) {
    const ch = src[i];
    if (inQuotes) {
      if (ch === '"') {
        if (src[i + 1] === '"') {
          field += '"';
          i++;
        } else {
          inQuotes = false;
        }
      } else {
        field += ch;
      }
      continue;
    }
    if (ch === '"' && field === "") {
      inQuotes = true;
    } else if (ch === d) {
      row.push(field);
      field = "";
    } else if (ch === "\n") {
      row.push(field);
      field = "";
      rows.push(row);
      row = [];
    } else if (ch !== "\r") {
      field += ch;
    }
  }
  if (field !== "" || row.length > 0) {
    row.push(field);
    rows.push(row);
  }
  return rows;
}

/** Quote one CSV cell when needed. */
export function csvCell(value: string): string {
  if (value === "") return "";
  if (/[",\n\r]/.test(value) || /^\s|\s$/.test(value)) {
    return `"${value.replace(/"/g, '""')}"`;
  }
  return value;
}

/* ------------------------------------------------------------------ */
/* Helpers                                                             */
/* ------------------------------------------------------------------ */

/** Parse a money cell (" 3,924,500 ", "3.924.500", "95,000", "-") → number. */
export function toAmount(raw: string): number {
  let t = raw.replace(/[\s\u00a0]/g, "");
  if (t === "" || t === "-") return 0;
  t = t.replace(/,-?$/, "");
  t = t.replace(/^(rp\.?|idr)/i, "");
  let neg = false;
  if (t.startsWith("-")) {
    neg = true;
    t = t.slice(1);
  }
  let n: number;
  if (/^\d{1,3}([.,]\d{3})+$/.test(t)) {
    n = Number(t.replace(/[.,]/g, ""));
  } else if (/^\d+([.,]\d+)?$/.test(t)) {
    n = Number(t.replace(",", "."));
  } else {
    const digits = t.replace(/[^\d]/g, "");
    n = digits ? Number(digits) : 0;
  }
  if (!Number.isFinite(n)) return 0;
  return neg ? -n : n;
}

/** Recognise a month-header cell: "Januari 2023", "September thn 2023", "Nov-23", "Dec-26". */
function parseMonthHeader(raw: string): { month: number; year: number } | null {
  const s = raw.replace(/\s+/g, " ").trim().toLowerCase().replace(/\./g, "");
  let namePart: string | undefined;
  let year: number | undefined;

  let m = s.match(/^([a-z]+)(?:\s+(?:thn?|tahun))?[\s-]+(\d{4})$/);
  if (m) {
    namePart = m[1];
    year = Number(m[2]);
  } else {
    m = s.match(/^([a-z]{3,4})[\s'’.-]+(\d{2})$/);
    if (m) {
      namePart = m[1];
      year = 2000 + Number(m[2]);
    }
  }
  if (namePart === undefined || year === undefined) return null;
  if (year < 2000 || year > 2099) return null;
  const month = MONTH_LOOKUP[namePart];
  if (month === undefined) return null;
  return { month, year };
}

function nextLabel(monthIdx: number, year: number): string {
  const idx = (monthIdx + 1) % 12;
  const yr = idx === 0 ? year + 1 : year;
  return `${MONTH_FULL[idx]} ${yr}`;
}

/** "Saldo bulan Maret 2023" → label of the block that follows ("April 2023"). */
function labelFromSaldoText(uraian: string): string | null {
  const mm = uraian.match(/saldo\s+(?:sementara\s+)?(?:bulan\s+|bln\.?\s+)?([A-Za-z]+)\s+(\d{4})/i);
  if (!mm) return null;
  const idx = MONTH_LOOKUP[mm[1].toLowerCase()];
  const year = Number(mm[2]);
  if (idx === undefined || year < 2000 || year > 2099) return null;
  return nextLabel(idx, year);
}

/** Split a month label ("Mei 2026") into its parts; null when unparseable. */
export function splitMonthLabel(label: string): { month: number; year: number } | null {
  const mm = label.trim().match(/^([A-Za-z]+)\s+(\d{4})$/);
  if (!mm) return null;
  const idx = MONTH_LOOKUP[mm[1].toLowerCase()];
  const year = Number(mm[2]);
  if (idx === undefined || year < 2000 || year > 2099) return null;
  return { month: idx, year };
}

/** Build "Mei 2026" from parts. */
export function makeMonthLabel(month: number, year: number): string {
  const idx = ((month % 12) + 12) % 12;
  return `${MONTH_FULL[idx]} ${year}`;
}

/** "Mei 2026" → "Juni 2026" (null when the label is not a month + year). */
export function bumpMonthLabel(label: string): string | null {
  const mm = label.match(/^([A-Za-z]+)\s+(\d{4})$/);
  if (!mm) return null;
  const idx = MONTH_LOOKUP[mm[1].toLowerCase()];
  if (idx === undefined) return null;
  return nextLabel(idx, Number(mm[2]));
}

/** Row kind derived from its content (used for rendering edited drafts). */
export function rowKindOf(row: KasRow): KasRowKind {
  if (row.kind === "note") return "note";
  return /^saldo\b/i.test(row.uraian.trim()) ? "saldo" : "data";
}

export interface MonthTotals {
  masuk: number;
  keluar: number;
  /** Last non-empty SALDO cell of the block, as raw text. */
  saldoAkhir: string;
}

/**
 * Totals for one month, computed from its rows (so edits are reflected).
 * "Saldo ..." rows are opening/closing balances, not transactions, so they are
 * left out of the sum but still provide the closing balance.
 */
export function monthTotals(month: KasMonth): MonthTotals {
  let masuk = 0;
  let keluar = 0;
  let saldoAkhir = "";
  for (const r of month.rows) {
    const kind = rowKindOf(r);
    if (kind === "note") continue;
    if (kind === "data") {
      masuk += toAmount(r.masuk);
      keluar += toAmount(r.keluar);
    }
    if (r.saldo.trim() !== "") saldoAkhir = r.saldo.trim();
  }
  return { masuk, keluar, saldoAkhir };
}

/* ------------------------------------------------------------------ */
/* Report builder                                                      */
/* ------------------------------------------------------------------ */

export function parseKasCsv(csvText: string): KasReport {
  const grid = parseCsv(csvText);
  const months: KasMonth[] = [];
  let heading = "";
  let current: KasMonth | null = null;
  let pendingNewBlock = false;

  const startMonth = (label: string): KasMonth => {
    const month: KasMonth = { label, rows: [] };
    months.push(month);
    current = month;
    pendingNewBlock = false;
    return month;
  };

  const ensureBlock = (): KasMonth => {
    if (pendingNewBlock || current === null) startMonth("");
    return current as KasMonth;
  };

  for (const cells of grid) {
    const c = [0, 1, 2, 3, 4, 5].map((i) => (cells[i] ?? "").trim());
    if (c.every((x) => x === "")) continue;
    const c0 = c[0].replace(/\s+/g, " ").trim();

    // Report title lines
    if (/^laporan\b/i.test(c0)) continue; // "LAPORAN KEUANGAN", "LAPORAN KEADAAN KAS ..."
    if (heading === "" && /^puri\b/i.test(c0)) {
      heading = c0; // "PURI ANEKA JAYA RT 01 RW 17"
      continue;
    }
    if (/^tahun\s+\d{4}$/i.test(c0)) continue; // "TAHUN 2023"
    // Section banner: "LAPORAN KEADAAN KAS RT 01 RW 17 PURI ANEKA JAYA" (third col)
    if (/^laporan\b/i.test(c[2])) continue;

    // Repeated column-header rows: "TGL | NO.Bukti | URAIAN | ..." and "(DEBIT)/(KREDIT)"
    if (/^tgl$/i.test(c0) || /debit|kredit/i.test(`${c[3]} ${c[4]}`)) {
      if (current !== null && (current as KasMonth).rows.length > 0) pendingNewBlock = true;
      continue;
    }

    // Month-header row: month name + year, nothing else on the line
    const mh = parseMonthHeader(c0);
    if (mh !== null && c.slice(1, 6).every((x) => x === "")) {
      startMonth(`${MONTH_FULL[mh.month]} ${mh.year}`);
      continue;
    }

    const uraian = c[2];
    const hasMoney = c[3] !== "" || c[4] !== "" || c[5] !== "";
    const hasMeta = c[0] !== "" || c[1] !== "";

    // Rows without a description and without money: notes ("Catatan: ...",
    // stray text) or stray numbers ("45,017") which are ignored.
    if (uraian === "" && !hasMoney) {
      const text = [c[0], c[1]].filter((x) => x !== "").join(" ");
      if (text === "") continue;
      if (/^[\d.,\s-]+$/.test(text)) continue;
      ensureBlock().rows.push({
        tgl: "",
        noBukti: "",
        uraian: text,
        masuk: "",
        keluar: "",
        saldo: "",
        kind: "note",
      });
      continue;
    }

    // A description with nothing else on the row is a note as well
    // ("warga 40KK X 40Rb/ bulannya" lives in its own column in the export).
    if (uraian !== "" && !hasMoney && !hasMeta) {
      ensureBlock().rows.push({
        tgl: "",
        noBukti: "",
        uraian,
        masuk: "",
        keluar: "",
        saldo: "",
        kind: "note",
      });
      continue;
    }

    ensureBlock().rows.push({
      tgl: c[0],
      noBukti: c[1],
      uraian,
      masuk: c[3],
      keluar: c[4],
      saldo: c[5],
      kind: /^saldo\b/i.test(uraian) ? "saldo" : "data",
    });
  }

  // Blocks without an explicit month title (one month in 2023 lost its title
  // cell in the export) get their label inferred from the opening "Saldo
  // bulan <X>" row, falling back to "previous month + 1", then "Bagian N".
  for (let i = 0; i < months.length; i++) {
    const m = months[i];
    if (m.label !== "") continue;
    let label: string | null = null;
    for (const r of m.rows) {
      if (rowKindOf(r) === "note") continue;
      label = labelFromSaldoText(r.uraian);
      if (label !== null) break;
    }
    if (label === null && i > 0) label = bumpMonthLabel(months[i - 1].label);
    m.label = label ?? `Bagian ${i + 1}`;
  }

  return { heading, months };
}

/* ------------------------------------------------------------------ */
/* Serialiser — back to a tidy KAS_RT.csv                              */
/* ------------------------------------------------------------------ */

function csvLine(cells: string[]): string {
  return cells.map(csvCell).join(",");
}

/**
 * Serialise a KasReport back to CSV in the same block-per-month layout the
 * original export uses, so the file stays human-readable in Excel and the
 * page parses it identically.
 */
export function serializeKasCsv(report: KasReport): string {
  const lines: string[] = [];
  lines.push(csvLine(["LAPORAN KEUANGAN"]));
  if (report.heading !== "") lines.push(csvLine([report.heading]));
  lines.push("");

  for (const month of report.months) {
    lines.push(csvLine([month.label]));
    lines.push(csvLine(["TGL", "NO.Bukti", "URAIAN", "PENERIMAAN", "PENGELUARAN", "SALDO"]));
    lines.push(csvLine(["", "", "", "(DEBIT)", "(KREDIT)", ""]));
    for (const r of month.rows) {
      if (rowKindOf(r) === "note") {
        lines.push(csvLine(["", "", r.uraian]));
      } else {
        lines.push(csvLine([r.tgl, r.noBukti, r.uraian, r.masuk, r.keluar, r.saldo]));
      }
    }
    lines.push(csvLine(["", "", "", "", "", ""]));
    lines.push("");
  }

  return lines.join("\n") + "\n";
}

/** Deep copy of a report (so drafts can be edited without touching the original). */
export function cloneReport(report: KasReport): KasReport {
  return {
    heading: report.heading,
    months: report.months.map((m) => ({ label: m.label, rows: m.rows.map((r) => ({ ...r })) })),
  };
}
