"use client";
import { Download, Upload } from "lucide-react";
import { useState } from "react";
import { COLUMNS, ImportPlan, planImport, toCsv } from "@/lib/csv";
import { commit, getData } from "@/lib/store";
import { Kind } from "@/lib/types";

export default function CsvTools({ kind }: { kind: Kind }) {
  const [file, setFile] = useState<{ text: string; plan: ImportPlan } | null>(null);
  const [message, setMessage] = useState("");

  function exportCsv() {
    const url = URL.createObjectURL(new Blob(["\uFEFF", toCsv(getData(), kind)], { type: "text/csv;charset=utf-8" }));
    const a = document.createElement("a");
    a.href = url;
    a.download = `salment-${kind}s.csv`;
    a.click();
    URL.revokeObjectURL(url);
  }

  async function choose(e: React.ChangeEvent<HTMLInputElement>) {
    const chosen = e.target.files?.[0];
    e.target.value = "";
    setMessage("");
    setFile(null);
    if (!chosen) return;
    if (chosen.size > 1_000_000) return setMessage("That file is over 1 MB. Split it into smaller files.");
    const text = await chosen.text();
    setFile({ text, plan: planImport(getData(), kind, text) });
  }

  function confirmImport() {
    if (!file) return;
    const { changes } = planImport(getData(), kind, file.text);
    commit(changes);
    setFile(null);
    setMessage(`Imported ${changes.length} ${kind}${changes.length === 1 ? "" : "s"}.`);
  }

  return (
    <section className="card csv">
      <div className="row">
        <strong>CSV</strong>
        <label className="button">
          <Upload aria-hidden />
          Import
          <input type="file" accept=".csv,text/csv" onChange={choose} className="sr-only" />
        </label>
        <button onClick={exportCsv}>
          <Download aria-hidden />
          Export
        </button>
        <span className="muted">Columns: {COLUMNS[kind].join(", ")}</span>
      </div>
      {file && (
        <div>
          <p>
            <strong>{file.plan.changes.length}</strong> to add, <strong>{file.plan.skipped.length}</strong> skipped. Existing records are not changed.
          </p>
          <ul className="muted">
            {[...file.plan.skipped, ...file.plan.warnings].slice(0, 8).map((s, i) => (
              <li key={i}>{s}</li>
            ))}
            {file.plan.skipped.length + file.plan.warnings.length > 8 && <li>…and more</li>}
          </ul>
          <div className="row">
            <button className="primary" disabled={!file.plan.changes.length} onClick={confirmImport}>
              Import {file.plan.changes.length}
            </button>
            <button onClick={() => setFile(null)}>Cancel</button>
          </div>
        </div>
      )}
      {message && <p role="status">{message}</p>}
    </section>
  );
}
