"use client";
import { Check, MessageSquare, Upload, X } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { COLUMNS, planImport } from "@/lib/csv";
import { mappedCsv, Sheet, sheetCsv, sheetProblem, suggestMapping } from "@/lib/sheets";
import { commit, getData, useData } from "@/lib/store";
import { Kind } from "@/lib/types";

const KINDS: [Kind, string][] = [
  ["customer", "Customers"],
  ["contact", "Contacts"],
  ["deal", "Deals"],
];
const PREVIEW = 5;

export default function ImportDialog({ file, sheets, onAsk, onDone, onClose }: { file: string; sheets: Sheet[]; onAsk: (name: string, csv: string) => void; onDone: (message: string) => void; onClose: () => void }) {
  const dialog = useRef<HTMLDialogElement>(null);
  const data = useData();
  const [at, setAt] = useState(0);
  const [kind, setKind] = useState<Kind | "">("");
  const [mapping, setMapping] = useState<string[]>([]);
  const sheet = sheets[at];
  const problem = sheetProblem(sheet);
  const headers = sheet.rows[0] ?? [];
  useEffect(() => dialog.current?.showModal(), []);

  function choose(next: Kind | "", index = at) {
    setKind(next);
    setMapping(next ? suggestMapping(next, sheets[index].rows[0] ?? []) : []);
  }

  const named = mapping.includes("name");
  const plan = kind && data && named && !problem ? planImport(data, kind, mappedCsv(sheet, mapping)) : null;
  const notes = plan ? [...plan.skipped, ...plan.warnings] : [];

  function approve() {
    if (!kind) return;
    // Worked out again now, in case the records changed while this was open.
    const { changes } = planImport(getData(), kind, mappedCsv(sheet, mapping));
    if (!changes.length || !commit(changes)) return;
    onDone(`Imported ${changes.length} ${kind}${changes.length === 1 ? "" : "s"} from ${file}.`);
  }

  return (
    <dialog ref={dialog} className="import-dialog" onClose={onClose} aria-label={`Spreadsheet ${file}`}>
      <h2>{file}</h2>
      {sheets.length > 1 && (
        <label>
          Sheet
          <select
            value={at}
            onChange={(e) => {
              setAt(Number(e.target.value));
              choose(kind, Number(e.target.value));
            }}
          >
            {sheets.map((s, i) => (
              <option key={s.name} value={i}>
                {s.name}
              </option>
            ))}
          </select>
        </label>
      )}
      {problem ? (
        <p className="error" role="alert">
          {problem}
        </p>
      ) : (
        <>
          <div className="chat-table">
            <div className="scroll" tabIndex={0} role="region" aria-label="Preview">
              <table>
                <thead>
                  <tr>
                    {headers.map((h, i) => (
                      <th key={i}>{h || `Column ${i + 1}`}</th>
                    ))}
                  </tr>
                </thead>
                <tbody>
                  {sheet.rows.slice(1, PREVIEW + 1).map((r, i) => (
                    <tr key={i}>
                      {headers.map((_, x) => (
                        <td key={x}>{r[x]}</td>
                      ))}
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
          <p className="muted">
            The first {Math.min(PREVIEW, sheet.rows.length - 1)} of {sheet.rows.length - 1} rows.
          </p>
          <div className="row">
            <button onClick={() => onAsk(`${file.replace(/\.(xlsx|csv)$/i, "")} ${sheet.name}.csv`, sheetCsv(sheet))}>
              <MessageSquare aria-hidden />
              Ask about it
            </button>
            <label className="inline">
              <Upload aria-hidden />
              Import as
              <select value={kind} onChange={(e) => choose(e.target.value as Kind | "")}>
                <option value="">Choose…</option>
                {KINDS.map(([k, label]) => (
                  <option key={k} value={k}>
                    {label}
                  </option>
                ))}
              </select>
            </label>
          </div>
        </>
      )}
      {kind && !problem && (
        <>
          <h3>Which column goes where</h3>
          <ul className="mapping">
            {headers.map((h, i) => (
              <li key={i}>
                <span>{h || `Column ${i + 1}`}</span>
                <select
                  aria-label={`Field for ${h || `column ${i + 1}`}`}
                  value={mapping[i] ?? ""}
                  onChange={(e) => setMapping(headers.map((_, x) => (x === i ? e.target.value : mapping[x] === e.target.value ? "" : (mapping[x] ?? ""))))}
                >
                  <option value="">Don’t import</option>
                  {COLUMNS[kind].map((f) => (
                    <option key={f} value={f}>
                      {f.replace(/_/g, " ")}
                    </option>
                  ))}
                </select>
              </li>
            ))}
          </ul>
          {!named && (
            <p className="error" role="alert">
              Choose which column holds the name.
            </p>
          )}
          {plan && (
            <div role="status">
              <p>
                <strong>{plan.changes.length}</strong> will be added, <strong>{plan.duplicates}</strong> {plan.duplicates === 1 ? "is a duplicate" : "are duplicates"},{" "}
                <strong>{plan.skipped.length - plan.duplicates}</strong> {plan.skipped.length - plan.duplicates === 1 ? "row has a problem" : "rows have problems"}. Nothing changes until you
                press Approve.
              </p>
              <ul className="muted">
                {notes.slice(0, 8).map((n, i) => (
                  <li key={i}>{n}</li>
                ))}
                {notes.length > 8 && <li>…and {notes.length - 8} more</li>}
              </ul>
            </div>
          )}
        </>
      )}
      <div className="row actions">
        {kind && !problem && (
          <button className="primary" disabled={!plan?.changes.length} onClick={approve}>
            <Check aria-hidden />
            Approve
          </button>
        )}
        <button onClick={() => dialog.current?.close()}>
          <X aria-hidden />
          Cancel
        </button>
      </div>
    </dialog>
  );
}
