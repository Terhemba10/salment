"use client";
import { Copy, Download } from "lucide-react";
import { useState } from "react";
import { money, shortDate } from "@/lib/data";
import { Cell, ChatTable, ColumnKind, excelRows, tableText } from "@/lib/tables";

export default function TableCard({ table }: { table: ChatTable }) {
  const [message, setMessage] = useState("");
  const right = (kind: ColumnKind) => (kind === "money" || kind === "count" ? "num" : undefined);
  const show = (v: Cell, kind: ColumnKind) =>
    v === null || v === "" ? "—" : kind === "money" ? money(Number(v), table.currency) : kind === "date" ? shortDate(String(v)) : v;

  async function copy() {
    try {
      await navigator.clipboard.writeText(tableText(table));
      setMessage("Copied. Paste it into a spreadsheet or a message.");
    } catch {
      setMessage("Your browser would not copy it.");
    }
  }

  async function download() {
    setMessage("");
    try {
      const { default: write } = await import("write-excel-file/browser");
      const columns = table.columns.map((c) => ({ width: c.kind === "text" ? 28 : 16 }));
      await write(excelRows(table), { columns }).toFile(`salment-${table.title.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/-+$/, "")}.xlsx`);
    } catch {
      setMessage("The Excel file could not be made.");
    }
  }

  return (
    <div className="card chat-table">
      <h2>{table.title}</h2>
      {table.rows.length === 0 ? (
        <p className="muted">There is nothing to list.</p>
      ) : (
        <>
          <div className="scroll" tabIndex={0} role="region" aria-label={table.title}>
            <table>
              <thead>
                <tr>
                  {table.columns.map((c) => (
                    <th key={c.label} className={right(c.kind)}>
                      {c.label}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {table.rows.map((row, i) => (
                  <tr key={i}>
                    {row.map((v, x) => (
                      <td key={x} className={right(table.columns[x].kind)}>
                        {show(v, table.columns[x].kind)}
                      </td>
                    ))}
                  </tr>
                ))}
              </tbody>
              {table.total && (
                <tfoot>
                  <tr>
                    {table.total.map((v, x) => (
                      <th key={x} className={right(table.columns[x].kind)}>
                        {v === null ? "" : show(v, table.columns[x].kind)}
                      </th>
                    ))}
                  </tr>
                </tfoot>
              )}
            </table>
          </div>
          {!!table.more && <p className="muted">{table.more} more rows are not shown. The totals include them.</p>}
          <div className="row">
            <button onClick={() => void copy()}>
              <Copy aria-hidden />
              Copy
            </button>
            <button onClick={() => void download()}>
              <Download aria-hidden />
              Download Excel
            </button>
          </div>
          {message && <p role="status">{message}</p>}
        </>
      )}
    </div>
  );
}
