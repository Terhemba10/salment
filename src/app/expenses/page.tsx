"use client";
import { Plus, Receipt, Search } from "lucide-react";
import { useState } from "react";
import Empty from "@/components/Empty";
import ExpenseForm from "@/components/ExpenseForm";
import NotReady from "@/components/NotReady";
import Pager from "@/components/Pager";
import { money, shortDate } from "@/lib/data";
import { expenseTotal } from "@/lib/expenses";
import { pageOf } from "@/lib/paging";
import { monthLabel } from "@/lib/report";
import { useData } from "@/lib/store";

export default function Expenses() {
  const data = useData();
  const [query, setQuery] = useState("");
  const [category, setCategory] = useState("");
  const [month, setMonth] = useState("");
  const [page, setPage] = useState(0);
  const [editing, setEditing] = useState<{ id?: string } | null>(null);
  if (!data) return <p className="muted">Loading…</p>;
  const q = query.trim().toLowerCase();
  const found = data.expenses
    .filter((e) => (!category || e.category === category) && (!month || e.date.startsWith(month)) && (!q || `${e.category} ${e.note}`.toLowerCase().includes(q)))
    .sort((a, b) => b.date.localeCompare(a.date));
  const shown = pageOf(found, page);
  const categories = [...new Set(data.expenses.map((e) => e.category))].sort();
  const months = [...new Set(data.expenses.map((e) => e.date.slice(0, 7)))].sort().reverse();
  const choose = (set: (v: string) => void) => (e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement>) => (set(e.target.value), setPage(0));
  return (
    <>
      <div className="head">
        <h1>Expenses</h1>
        <button className="primary" onClick={() => setEditing({})}>
          <Plus aria-hidden />
          Add expense
        </button>
      </div>
      <NotReady />
      <div className="row toolbar">
        <span className="search">
          <Search aria-hidden />
          <input type="search" placeholder="Search expenses" aria-label="Search expenses" value={query} onChange={choose(setQuery)} />
        </span>
        <select aria-label="Category" value={category} onChange={choose(setCategory)}>
          <option value="">All categories</option>
          {categories.map((c) => (
            <option key={c}>{c}</option>
          ))}
        </select>
        <select aria-label="Month" value={month} onChange={choose(setMonth)}>
          <option value="">All months</option>
          {months.map((m) => (
            <option key={m} value={m}>
              {monthLabel(m)}
            </option>
          ))}
        </select>
      </div>
      {found.length === 0 ? (
        <div className="card">
          <Empty icon={Receipt}>{data.expenses.length ? "Nothing matches." : "No expenses yet."}</Empty>
        </div>
      ) : (
        <>
          <p className="muted">Total shown: {money(expenseTotal(found), data.currency)}</p>
          <div className="card table-wrap">
            <table>
              <thead>
                <tr>
                  <th>Category</th>
                  <th>Note</th>
                  <th>Date</th>
                  <th className="num">Amount</th>
                </tr>
              </thead>
              <tbody>
                {shown.rows.map((e) => (
                  <tr key={e.id}>
                    <td data-label="Category">
                      <button className="link name" onClick={() => setEditing({ id: e.id })}>
                        {e.category}
                      </button>
                    </td>
                    <td data-label="Note" className={e.note ? undefined : "blank"}>
                      {e.note || "—"}
                    </td>
                    <td data-label="Date" className="date">
                      {shortDate(e.date)}
                    </td>
                    <td data-label="Amount" className="num">
                      {money(e.amount, data.currency)}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </>
      )}
      <Pager {...shown} go={setPage} />
      {editing && <ExpenseForm data={data} id={editing.id} onClose={() => setEditing(null)} />}
    </>
  );
}
