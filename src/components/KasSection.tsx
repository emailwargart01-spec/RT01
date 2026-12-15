import { useCallback, useEffect, useMemo, useState } from "react";
import { DividerDots } from "./chrome";
import {
  MONTH_FULL,
  bumpMonthLabel,
  cloneReport,
  makeMonthLabel,
  monthTotals,
  rowKindOf,
  splitMonthLabel,
  toAmount,
  type KasMonth,
  type KasReport,
  type KasRow,
} from "../lib/kasCsv";
import {
  clearDraft,
  downloadKasCsv,
  fetchKasCsv,
  formatAmount,
  loadDraft,
  saveDraft,
} from "../lib/kasStore";

/* ------------------------------------------------------------------ */
/* Editor building blocks                                              */
/* ------------------------------------------------------------------ */

type RowPatch = Partial<Pick<KasRow, "tgl" | "noBukti" | "uraian" | "masuk" | "keluar" | "saldo">>;

const YEARS = Array.from({ length: 40 }, (_, i) => 2000 + i);

/** Month + year pickers for the month heading (edit mode). */
function LabelEditor({ label, onChange }: { label: string; onChange: (label: string) => void }) {
  const parts = splitMonthLabel(label);
  if (parts === null) {
    return (
      <input
        className="kas-input kas-input--label"
        value={label}
        aria-label="Nama bulan"
        onChange={(e) => onChange(e.target.value)}
      />
    );
  }
  const years = YEARS.includes(parts.year) ? YEARS : [...YEARS, parts.year].sort((a, b) => a - b);
  return (
    <span className="kas-label-edit">
      <select
        className="kas-input"
        aria-label="Bulan"
        value={parts.month}
        onChange={(e) => onChange(makeMonthLabel(Number(e.target.value), parts.year))}
      >
        {MONTH_FULL.map((name, i) => (
          <option key={name} value={i}>
            {name}
          </option>
        ))}
      </select>
      <select
        className="kas-input"
        aria-label="Tahun"
        value={parts.year}
        onChange={(e) => onChange(makeMonthLabel(parts.month, Number(e.target.value)))}
      >
        {years.map((y) => (
          <option key={y} value={y}>
            {y}
          </option>
        ))}
      </select>
    </span>
  );
}

interface MonthCardProps {
  index: number;
  month: KasMonth;
  editing: boolean;
  onPatchRow: (monthIdx: number, rowIdx: number, patch: RowPatch) => void;
  onDeleteRow: (monthIdx: number, rowIdx: number) => void;
  onAddRow: (monthIdx: number) => void;
  onPatchLabel: (monthIdx: number, label: string) => void;
  onDeleteMonth: (monthIdx: number) => void;
}

function MonthCard({
  index,
  month,
  editing,
  onPatchRow,
  onDeleteRow,
  onAddRow,
  onPatchLabel,
  onDeleteMonth,
}: MonthCardProps) {
  const totals = monthTotals(month);

  const numCell = (row: KasRow, rowIdx: number, key: "masuk" | "keluar" | "saldo") =>
    editing ? (
      <td className="num">
        <input
          className="kas-input kas-input--num"
          inputMode="numeric"
          aria-label={`${key} baris ${rowIdx + 1}`}
          value={row[key]}
          onChange={(e) => onPatchRow(index, rowIdx, { [key]: e.target.value })}
        />
      </td>
    ) : (
      <td className="num">{row[key]}</td>
    );

  return (
    <article className="kas-month" id={`kas-month-${index}`}>
      <header className="kas-month-head">
        {editing ? (
          <LabelEditor label={month.label} onChange={(label) => onPatchLabel(index, label)} />
        ) : (
          <h3 className="kas-month-title">{month.label}</h3>
        )}
        {editing ? (
          <button
            type="button"
            className="kas-btn kas-btn--danger kas-btn--small"
            onClick={() => onDeleteMonth(index)}
          >
            Hapus bulan ini
          </button>
        ) : (
          <span className="kas-month-meta">{month.rows.length} baris</span>
        )}
      </header>

      <div className="kas-scroll">
        <table className="kas-table">
          <thead>
            <tr>
              <th className="kas-th-tgl">TGL</th>
              <th>NO.BUKTI</th>
              <th className="kas-th-uraian">URAIAN</th>
              <th className="num">
                PENERIMAAN
                <br />
                <span className="kas-th-sub">(DEBIT)</span>
              </th>
              <th className="num">
                PENGELUARAN
                <br />
                <span className="kas-th-sub">(KREDIT)</span>
              </th>
              <th className="num">SALDO</th>
              {editing && <th className="kas-cell-actions" aria-label="Aksi" />}
            </tr>
          </thead>
          <tbody>
            {month.rows.length === 0 && (
              <tr>
                <td colSpan={editing ? 7 : 6} className="kas-empty-row">
                  Belum ada baris di bulan ini.
                </td>
              </tr>
            )}
            {month.rows.map((row, rowIdx) => {
              const kind = rowKindOf(row);

              if (kind === "note") {
                return editing ? (
                  <tr key={rowIdx} className="kas-row--note">
                    <td />
                    <td />
                    <td>
                      <input
                        className="kas-input"
                        aria-label={`Catatan baris ${rowIdx + 1}`}
                        value={row.uraian}
                        onChange={(e) => onPatchRow(index, rowIdx, { uraian: e.target.value })}
                      />
                    </td>
                    <td />
                    <td />
                    <td />
                    <td className="kas-cell-actions">
                      <button
                        type="button"
                        className="kas-iconbtn"
                        title="Hapus baris"
                        aria-label={`Hapus catatan baris ${rowIdx + 1}`}
                        onClick={() => onDeleteRow(index, rowIdx)}
                      >
                        ✕
                      </button>
                    </td>
                  </tr>
                ) : (
                  <tr key={rowIdx} className="kas-row--note">
                    <td />
                    <td />
                    <td colSpan={4}>{row.uraian}</td>
                  </tr>
                );
              }

              const rowClass = kind === "saldo" ? "kas-row--saldo" : undefined;

              if (!editing) {
                return (
                  <tr key={rowIdx} className={rowClass}>
                    <td className="kas-tgl">{row.tgl}</td>
                    <td className="kas-bukti">{row.noBukti}</td>
                    <td className="kas-uraian">{row.uraian}</td>
                    <td className="num">{row.masuk}</td>
                    <td className="num">{row.keluar}</td>
                    <td className="num kas-saldo">{row.saldo}</td>
                  </tr>
                );
              }

              return (
                <tr key={rowIdx} className={rowClass}>
                  <td>
                    <input
                      className="kas-input kas-input--tgl"
                      aria-label={`Tanggal baris ${rowIdx + 1}`}
                      value={row.tgl}
                      onChange={(e) => onPatchRow(index, rowIdx, { tgl: e.target.value })}
                    />
                  </td>
                  <td>
                    <input
                      className="kas-input kas-input--bukti"
                      aria-label={`No. bukti baris ${rowIdx + 1}`}
                      value={row.noBukti}
                      onChange={(e) => onPatchRow(index, rowIdx, { noBukti: e.target.value })}
                    />
                  </td>
                  <td>
                    <input
                      className="kas-input"
                      aria-label={`Uraian baris ${rowIdx + 1}`}
                      value={row.uraian}
                      onChange={(e) => onPatchRow(index, rowIdx, { uraian: e.target.value })}
                    />
                  </td>
                  {numCell(row, rowIdx, "masuk")}
                  {numCell(row, rowIdx, "keluar")}
                  {numCell(row, rowIdx, "saldo")}
                  <td className="kas-cell-actions">
                    <button
                      type="button"
                      className="kas-iconbtn"
                      title="Hapus baris"
                      aria-label={`Hapus baris ${rowIdx + 1}`}
                      onClick={() => onDeleteRow(index, rowIdx)}
                    >
                      ✕
                    </button>
                  </td>
                </tr>
              );
            })}
          </tbody>
          <tfoot>
            <tr className="kas-row--total">
              <td colSpan={3}>
                Jumlah {month.label}
                {editing && <span className="kas-foot-hint"> — dari baris transaksi</span>}
              </td>
              <td className="num">{formatAmount(totals.masuk)}</td>
              <td className="num">{formatAmount(totals.keluar)}</td>
              <td className="num">
                {totals.saldoAkhir !== "" ? formatAmount(toAmount(totals.saldoAkhir)) : "—"}
              </td>
              {editing && <td />}
            </tr>
          </tfoot>
        </table>
      </div>

      {editing && (
        <div className="kas-month-foot">
          <button
            type="button"
            className="kas-btn kas-btn--ghost kas-btn--small"
            onClick={() => onAddRow(index)}
          >
            + Tambah baris
          </button>
        </div>
      )}
    </article>
  );
}

/* ------------------------------------------------------------------ */
/* Kas RT section                                                      */
/* ------------------------------------------------------------------ */

export default function KasSection() {
  const [base, setBase] = useState<KasReport | null>(null);
  const [draft, setDraft] = useState<KasReport | null>(null);
  const [status, setStatus] = useState<"loading" | "ok" | "error">("loading");
  const [editing, setEditing] = useState(false);
  const [notice, setNotice] = useState<string | null>(null);
  const [selectedIdx, setSelectedIdx] = useState<number | null>(null);

  // Load the static CSV (always) and any local draft (this browser only).
  useEffect(() => {
    const stored = loadDraft();
    if (stored) setDraft(stored);

    const ctrl = new AbortController();
    fetchKasCsv(ctrl.signal)
      .then((report) => {
        setBase(report);
        setStatus("ok");
      })
      .catch((err: unknown) => {
        if ((err as { name?: string }).name === "AbortError") return;
        setStatus("error");
      });
    return () => ctrl.abort();
  }, []);

  // Auto-hide the toast.
  useEffect(() => {
    if (notice === null) return;
    const t = setTimeout(() => setNotice(null), 7000);
    return () => clearTimeout(t);
  }, [notice]);

  const view = draft ?? base;

  // Keep the month selector valid when months are removed.
  useEffect(() => {
    if (selectedIdx !== null && view !== null && selectedIdx >= view.months.length) {
      setSelectedIdx(null);
    }
  }, [view, selectedIdx]);

  /** Apply an edit to the draft (created from the base CSV if needed). */
  const update = useCallback(
    (mutate: (draftReport: KasReport) => void) => {
      setDraft((prev) => {
        const source = prev ?? base;
        if (source === null) return prev;
        const next = cloneReport(source);
        mutate(next);
        saveDraft(next);
        return next;
      });
    },
    [base],
  );

  const patchRow = useCallback(
    (monthIdx: number, rowIdx: number, patch: RowPatch) => {
      update((d) => {
        const row = d.months[monthIdx]?.rows[rowIdx];
        if (row) Object.assign(row, patch);
      });
    },
    [update],
  );

  const deleteRow = useCallback(
    (monthIdx: number, rowIdx: number) => {
      update((d) => {
        d.months[monthIdx]?.rows.splice(rowIdx, 1);
      });
    },
    [update],
  );

  const addRow = useCallback(
    (monthIdx: number) => {
      update((d) => {
        d.months[monthIdx]?.rows.push({
          tgl: "",
          noBukti: "",
          uraian: "",
          masuk: "",
          keluar: "",
          saldo: "",
          kind: "data",
        });
      });
    },
    [update],
  );

  const patchLabel = useCallback(
    (monthIdx: number, label: string) => {
      update((d) => {
        const month = d.months[monthIdx];
        if (month) month.label = label;
      });
    },
    [update],
  );

  const deleteMonth = useCallback(
    (monthIdx: number) => {
      const label = view?.months[monthIdx]?.label ?? "";
      if (!window.confirm(`Hapus bulan "${label}" beserta semua barisnya?`)) return;
      update((d) => {
        d.months.splice(monthIdx, 1);
      });
    },
    [update, view],
  );

  const addMonth = useCallback(() => {
    update((d) => {
      const last = d.months[d.months.length - 1];
      const nextLabel = last
        ? (bumpMonthLabel(last.label) ?? "")
        : "";
      const fallback = `${MONTH_FULL[0]} ${new Date().getFullYear()}`;
      d.months.push({ label: nextLabel !== "" ? nextLabel : fallback, rows: [] });
    });
  }, [update]);

  const startEdit = () => {
    if (view === null) return;
    if (draft === null) {
      const copy = cloneReport(view);
      saveDraft(copy);
      setDraft(copy);
    }
    setEditing(true);
  };

  const discardDraft = () => {
    if (!window.confirm("Buang semua perubahan lokal? Tabel kembali ke isi KAS_RT.csv.")) return;
    clearDraft();
    setDraft(null);
    setEditing(false);
  };

  const onDownload = () => {
    const report = draft ?? view;
    if (report === null) return;
    downloadKasCsv(report);
    setNotice(
      "KAS_RT.csv telah diunduh. Timpa public/KAS_RT.csv di repository dengan file tersebut, lalu commit & push agar semua orang melihat perubahan.",
    );
  };

  const goToMonth = (idx: number) => {
    setSelectedIdx(idx);
    document.getElementById(`kas-month-${idx}`)?.scrollIntoView({ behavior: "smooth", block: "start" });
  };

  const stepMonth = (dir: -1 | 1) => {
    if (view === null) return;
    const count = view.months.length;
    if (count === 0) return;
    const from = selectedIdx ?? (dir > 0 ? -1 : count);
    const next = Math.min(count - 1, Math.max(0, from + dir));
    if (next === selectedIdx) return;
    goToMonth(next);
  };

  const summary = useMemo(() => {
    if (view === null) return null;
    let masuk = 0;
    let keluar = 0;
    let lastSaldo = "";
    let lastLabel = "";
    let rows = 0;
    for (const m of view.months) {
      const t = monthTotals(m);
      masuk += t.masuk;
      keluar += t.keluar;
      rows += m.rows.length;
      if (t.saldoAkhir !== "") {
        lastSaldo = t.saldoAkhir;
        lastLabel = m.label;
      }
    }
    return { masuk, keluar, lastSaldo, lastLabel, rows };
  }, [view]);

  return (
    <section className="projects section" id="projects">
      <div className="container-980">
        <h2 className="projects-title">Kas RT</h2>
        <DividerDots />

        {view === null ? (
          status === "loading" ? (
            <p className="kas-status">Memuat data…</p>
          ) : (
            <p className="kas-status">
              Tidak dapat memuat data kas. Pastikan file <code>public/KAS_RT.csv</code> ada dan
              situs dibuka lewat http(s).
            </p>
          )
        ) : (
          <div className="kas-shell">
            {view.heading !== "" && <p className="kas-subtitle">{view.heading}</p>}

            {status === "error" && (
              <div className="kas-banner kas-banner--warn" role="alert">
                <span>
                  Peringatan: <code>public/KAS_RT.csv</code> tidak dapat dimuat — yang tampil adalah
                  draft lokal yang tersimpan di browser ini.
                </span>
              </div>
            )}

            {draft !== null && !editing && (
              <div className="kas-banner">
                <span>
                  Anda punya <strong>perubahan lokal yang belum dipublikasikan</strong> (hanya
                  tersimpan di browser ini). Unduh <code>KAS_RT.csv</code> lalu commit ke repository
                  agar semua orang melihatnya.
                </span>
                <span className="kas-banner-actions">
                  <button type="button" className="kas-btn kas-btn--small" onClick={startEdit}>
                    Lanjutkan edit
                  </button>
                  <button type="button" className="kas-btn kas-btn--ghost kas-btn--small" onClick={onDownload}>
                    Unduh CSV
                  </button>
                  <button type="button" className="kas-btn kas-btn--danger kas-btn--small" onClick={discardDraft}>
                    Buang
                  </button>
                </span>
              </div>
            )}

            <div className="kas-toolbar">
              <div className="kas-toolbar-group">
                {editing ? (
                  <>
                    <button type="button" className="kas-btn" onClick={onDownload}>
                      ⬇ Simpan &amp; unduh KAS_RT.csv
                    </button>
                    <button type="button" className="kas-btn kas-btn--ghost" onClick={() => setEditing(false)}>
                      Selesai
                    </button>
                    <button type="button" className="kas-btn kas-btn--danger" onClick={discardDraft}>
                      Buang perubahan
                    </button>
                  </>
                ) : (
                  <>
                    <button type="button" className="kas-btn" onClick={startEdit}>
                      ✎ Edit tabel
                    </button>
                    <button type="button" className="kas-btn kas-btn--ghost" onClick={onDownload}>
                      ⬇ Unduh KAS_RT.csv
                    </button>
                  </>
                )}
              </div>
              <span className="kas-hint">
                {editing
                  ? "Mode edit — perubahan hanya tersimpan di browser ini sampai Anda commit file CSV-nya."
                  : "Sumber data: public/KAS_RT.csv — tanpa API key."}
              </span>
            </div>

            {summary !== null && (
              <div className="kas-summary">
                <div className="kas-card">
                  <span className="kas-card-label">Saldo terakhir</span>
                  <span className="kas-card-value">
                    {summary.lastSaldo !== "" ? formatAmount(toAmount(summary.lastSaldo)) : "—"}
                  </span>
                  <span className="kas-card-note">{summary.lastLabel}</span>
                </div>
                <div className="kas-card">
                  <span className="kas-card-label">Total pemasukan</span>
                  <span className="kas-card-value kas-value--in">{formatAmount(summary.masuk)}</span>
                  <span className="kas-card-note">semua bulan · kolom PENERIMAAN</span>
                </div>
                <div className="kas-card">
                  <span className="kas-card-label">Total pengeluaran</span>
                  <span className="kas-card-value kas-value--out">{formatAmount(summary.keluar)}</span>
                  <span className="kas-card-note">semua bulan · kolom PENGELUARAN</span>
                </div>
              </div>
            )}

            {view.months.length > 0 && (
              <div className="kas-nav">
                <button
                  type="button"
                  className="kas-navbtn"
                  aria-label="Bulan sebelumnya"
                  onClick={() => stepMonth(-1)}
                >
                  ‹
                </button>
                <select
                  className="kas-select"
                  aria-label="Lompat ke bulan"
                  value={selectedIdx === null ? "" : String(selectedIdx)}
                  onChange={(e) => {
                    const value = e.target.value;
                    if (value !== "") goToMonth(Number(value));
                  }}
                >
                  <option value="" disabled>
                    — Pilih bulan ({view.months.length} bulan) —
                  </option>
                  {view.months.map((m, i) => (
                    <option key={i} value={i}>
                      {m.label}
                    </option>
                  ))}
                </select>
                <button
                  type="button"
                  className="kas-navbtn"
                  aria-label="Bulan berikutnya"
                  onClick={() => stepMonth(1)}
                >
                  ›
                </button>
                {summary !== null && (
                  <span className="kas-nav-info">
                    {view.months.length} bulan · {summary.rows} baris
                  </span>
                )}
              </div>
            )}

            {view.months.map((month, i) => (
              <MonthCard
                key={i}
                index={i}
                month={month}
                editing={editing}
                onPatchRow={patchRow}
                onDeleteRow={deleteRow}
                onAddRow={addRow}
                onPatchLabel={patchLabel}
                onDeleteMonth={deleteMonth}
              />
            ))}

            {editing && (
              <div className="kas-addmonth">
                <button type="button" className="kas-btn kas-btn--ghost" onClick={addMonth}>
                  + Tambah bulan
                </button>
              </div>
            )}
          </div>
        )}

        {notice !== null && (
          <div className="kas-toast" role="status">
            {notice}
          </div>
        )}
      </div>
    </section>
  );
}
