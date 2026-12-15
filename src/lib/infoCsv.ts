/**
 * Parser for public/info.csv — the "RIWAYAT KAS" info sheet shown under the
 * Kas RT ledger (previous treasurer's cash history, expenses, payment duties
 * and debts).
 *
 * The file is a loose spreadsheet export. The cells it uses are:
 *   index 0 = No, 1 = Uraian, 6 = Jumlah, 7 = Cashbon, 8 = Keterangan
 *
 * Rows are grouped under text headers ("PENGELUARAN", "Tugas pembayaran",
 * "HUTANG" …); numbered rows are items; "TOTAL …" rows close a group; an
 * unnumbered text row carrying an amount (e.g. "Saldo Kas Terakhir …") is a
 * key/value line shown right under the title.
 *
 * Runs in the browser on the static file — no API key, no credentials.
 */
import { parseCsv } from "./kasCsv";

export interface InfoRow {
  kind: "item" | "total";
  no: string;
  uraian: string;
  jumlah: string;
  cashbon: string;
  keterangan: string;
}

export interface InfoGroup {
  title: string;
  /** Column label the sheet puts on the cashbon column ("cashbon"); "" when none. */
  cashbonLabel: string;
  rows: InfoRow[];
}

export interface InfoSheet {
  /** First text line of the sheet ("RIWAYAT KAS RT 01/17 DARI PAK NYOMAN"). */
  title: string;
  /** Rows before the first group (e.g. the opening "Saldo Kas Terakhir …" line). */
  preamble: InfoRow[];
  groups: InfoGroup[];
}

const COL_NO = 0;
const COL_URAIAN = 1;
const COL_JUMLAH = 6;
const COL_CASHBON = 7;
const COL_KET = 8;

/** True for an amount-like cell: "2,262,950", " 761,000 ", "-". */
function looksAmount(value: string): boolean {
  const t = value.trim();
  return t !== "" && /\d/.test(t) && /^[\d\s.,-]+$/.test(t);
}

/** True for a numbered item row ("1", "2" …). */
function isNumbering(value: string): boolean {
  return /^\d+$/.test(value.trim());
}

/** True for a "TOTAL …" label cell. */
function isTotalLabel(value: string): boolean {
  return /^total\b/i.test(value.trim());
}

export function parseInfoCsv(csvText: string): InfoSheet {
  const grid = parseCsv(csvText);
  const sheet: InfoSheet = { title: "", preamble: [], groups: [] };
  let current: InfoGroup | null = null;

  const pushRow = (row: InfoRow): void => {
    if (current !== null) current.rows.push(row);
    else sheet.preamble.push(row);
  };

  for (const cells of grid) {
    const no = (cells[COL_NO] ?? "").trim();
    const uraian = (cells[COL_URAIAN] ?? "").trim();
    const jumlah = (cells[COL_JUMLAH] ?? "").trim();
    const cashbon = (cells[COL_CASHBON] ?? "").trim();
    const keterangan = (cells[COL_KET] ?? "").trim();

    if (no === "" && uraian === "" && jumlah === "" && cashbon === "" && keterangan === "") {
      continue;
    }

    // The first text line is the sheet title.
    if (
      sheet.title === "" &&
      sheet.preamble.length === 0 &&
      sheet.groups.length === 0 &&
      no === "" &&
      uraian !== "" &&
      !looksAmount(jumlah) &&
      !looksAmount(cashbon) &&
      keterangan === ""
    ) {
      sheet.title = uraian;
      continue;
    }

    // "TOTAL …" row → goes into the current group (or the preamble).
    if (isTotalLabel(uraian)) {
      pushRow({ kind: "total", no, uraian, jumlah, cashbon, keterangan });
      continue;
    }

    // Numbered row → item in the current group (untitled group if none yet).
    if (isNumbering(no)) {
      if (current === null) {
        current = { title: "", cashbonLabel: "", rows: [] };
        sheet.groups.push(current);
      }
      current.rows.push({ kind: "item", no, uraian, jumlah, cashbon, keterangan });
      continue;
    }

    // Unnumbered row carrying an amount → key/value line
    // (e.g. "Saldo Kas Terakhir kepengurusa P Nyoman   2,262,950").
    if (looksAmount(jumlah) || looksAmount(cashbon)) {
      pushRow({ kind: "item", no, uraian, jumlah, cashbon, keterangan });
      continue;
    }

    // Text-only row → new group header. The sheet may put a column label
    // ("cashbon") in the cashbon column of this header row.
    if (uraian !== "") {
      current = { title: uraian, cashbonLabel: cashbon, rows: [] };
      sheet.groups.push(current);
      continue;
    }

    // Anything else (stray text without a description) is ignored.
  }

  return sheet;
}

/** True when the sheet has nothing worth showing. */
export function isEmptyInfoSheet(sheet: InfoSheet): boolean {
  return sheet.title === "" && sheet.preamble.length === 0 && sheet.groups.length === 0;
}
