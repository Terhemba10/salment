"use client";
import { Scale } from "lucide-react";
import { useState } from "react";
import { money } from "@/lib/data";
import { groupBalance, monthlyBalance } from "@/lib/expenses";
import { monthLabel, Range } from "@/lib/report";
import { Data } from "@/lib/types";

const VIEWS = ["Month", "Quarter", "Year"] as const;

/** Sales minus expenses over the period chosen above. */
export default function BalanceCard({ data, range }: { data: Data; range: Range }) {
  const [view, setView] = useState<(typeof VIEWS)[number]>("Month");
  const months = monthlyBalance(data, range);
  const rows = view === "Month" ? months.map((m) => ({ ...m, key: monthLabel(m.key) })) : groupBalance(months, view === "Quarter" ? "quarter" : "year");
  const total = groupBalance(months, "year").reduce((a, b) => ({ key: "Total", sales: a.sales + b.sales, expenses: a.expenses + b.expenses, left: a.left + b.left }), { key: "Total", sales: 0, expenses: 0, left: 0 });
  const cash = (n: number) => money(Math.round(n * 100) / 100, data.currency);
  return (
    <section className="card table-wrap">
      <div className="row list-head">
        <h2>
          <Scale aria-hidden />
          Sales minus expenses
        </h2>
        <div className="tabs" role="group" aria-label="Show by">
          {VIEWS.map((v) => (
            <button key={v} aria-pressed={v === view} onClick={() => setView(v)}>
              {v}
            </button>
          ))}
        </div>
      </div>
      <table>
        <thead>
          <tr>
            <th>{view}</th>
            <th className="num">Sales</th>
            <th className="num">Expenses</th>
            <th className="num">Left</th>
          </tr>
        </thead>
        <tbody>
          {[...rows, total].map((r) => (
            <tr key={r.key} className={r.key === "Total" ? "total" : undefined}>
              <td data-label={view}>{r.key}</td>
              <td data-label="Sales" className="num">
                {cash(r.sales)}
              </td>
              <td data-label="Expenses" className="num">
                {cash(r.expenses)}
              </td>
              <td data-label="Left" className={r.left < 0 ? "num overdue" : "num"}>
                {cash(r.left)}
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </section>
  );
}
