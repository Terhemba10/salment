"use client";
import { Inbox, Plus, Search, SearchX } from "lucide-react";
import { useState } from "react";
import { useData } from "@/lib/store";
import { Data, Kind } from "@/lib/types";
import CsvTools from "./CsvTools";
import RecordForm, { Editing } from "./RecordForm";

import { Avatar } from "./Badges";
import Empty from "./Empty";

/** value is the text that is searched; render, when given, is what is shown instead. */
export type Column = { label: string; value: (id: string) => string; render?: (id: string) => React.ReactNode; money?: boolean };

/** A searchable list of one kind of record. */
export default function RecordPage({
  kind,
  title,
  columns,
  extra,
  board,
}: {
  kind: Kind;
  title: string;
  columns: (data: Data) => Column[];
  extra?: React.ReactNode;
  board?: (data: Data, ids: Set<string>, edit: (id: string) => void) => React.ReactNode;
}) {
  const data = useData();
  const [editing, setEditing] = useState<Editing>(null);
  const [query, setQuery] = useState("");
  if (!data) return <p className="muted">Loading…</p>;

  const cols = columns(data);
  const all = data[`${kind}s`] as { id: string; name: string }[];
  const q = query.trim().toLowerCase();
  const rows = all.filter((r) => !q || JSON.stringify(cols.map((c) => c.value(r.id))).toLowerCase().includes(q) || r.name.toLowerCase().includes(q));
  const edit = (id: string) => setEditing({ kind, id });

  return (
    <>
      <div className="head">
        <h1>{title}</h1>
        <button className="primary" onClick={() => setEditing({ kind })}>
          <Plus aria-hidden />
          Add {kind}
        </button>
      </div>
      <div className="row toolbar">
        <span className="search">
          <Search aria-hidden />
          <input type="search" placeholder={`Search ${title.toLowerCase()}`} aria-label={`Search ${title.toLowerCase()}`} value={query} onChange={(e) => setQuery(e.target.value)} />
        </span>
        {extra}
      </div>
      {rows.length === 0 ? (
        <div className="card">
          <Empty icon={all.length ? SearchX : Inbox}>{all.length ? "Nothing matches your search. Try fewer words." : `No ${title.toLowerCase()} yet. Add one or import a CSV file.`}</Empty>
        </div>
      ) : board ? (
        board(data, new Set(rows.map((r) => r.id)), edit)
      ) : (
        <div className="card table-wrap" data-kind={kind}>
          <table>
            <thead>
              <tr>
                {cols.map((c) => (
                  <th key={c.label} className={c.money ? "num" : undefined}>
                    {c.label}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {rows.map((r) => (
                <tr key={r.id}>
                  {cols.map((c, i) => (
                    <td key={c.label} data-label={c.label} className={[c.money && "num", i > 0 && !c.value(r.id) && "blank"].filter(Boolean).join(" ") || undefined}>
                      {i === 0 ? (
                        <button className="link name" onClick={() => edit(r.id)}>
                          {kind !== "deal" && <Avatar name={r.name} />}
                          {r.name}
                        </button>
                      ) : c.value(r.id) ? (
                        (c.render?.(r.id) ?? c.value(r.id))
                      ) : (
                        <span className="muted">—</span>
                      )}
                    </td>
                  ))}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
      <CsvTools kind={kind} />
      <RecordForm data={data} editing={editing} onClose={() => setEditing(null)} />
    </>
  );
}
