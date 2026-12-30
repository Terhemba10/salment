"use client";
import Link from "next/link";
import { customerName, dueTodayDeals, emptyData, isOpen, money, overdueDeals, pipeline, shortDate, todayISO } from "@/lib/data";
import { exampleData } from "@/lib/examples";
import { resetChat } from "@/lib/agent-chat";
import { setData, useData } from "@/lib/store";
import { CURRENCIES, Currency } from "@/lib/types";

export default function Dashboard() {
  const data = useData();
  if (!data) return <p className="muted">Loading…</p>;
  const overdue = overdueDeals(data);
  const due = [...overdue, ...dueTodayDeals(data)];
  const today = todayISO();
  const open = data.deals.filter(isOpen);
  const openTotal = open.reduce((s, d) => s + (d.value ?? 0), 0);
  const hasExamples = [...data.customers, ...data.contacts, ...data.deals].some((r) => r.id.startsWith("ex-"));

  function replace(next: ReturnType<typeof emptyData>, question: string) {
    if (!confirm(question)) return;
    resetChat();
    setData(next);
  }

  return (
    <>
      <div className="head">
        <h1>Dashboard</h1>
      </div>
      {hasExamples && <p className="notice">Records named “Example” are made up. Clear them below when you want to add your own.</p>}
      <div className="stats">
        {[
          ["Open pipeline", money(openTotal, data.currency)],
          ["Open deals", open.length],
          ["Overdue follow-ups", overdue.length],
          ["Customers", data.customers.length],
        ].map(([label, value]) => (
          <div key={label} className="card stat">
            <span className="muted">{label}</span>
            <strong>{value}</strong>
          </div>
        ))}
      </div>
      <div className="grid">
        <section className="card">
          <h2>Pipeline by stage</h2>
          <table className="compact">
            <thead>
              <tr>
                <th>Stage</th>
                <th className="num">Deals</th>
                <th className="num">Value</th>
              </tr>
            </thead>
            <tbody>
              {pipeline(data).map((s) => (
                <tr key={s.stage}>
                  <td>{s.stage}</td>
                  <td className="num">{s.count}</td>
                  <td className="num">{money(s.total, data.currency)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </section>
        <section className="card">
          <h2>Follow-ups due</h2>
          {due.length === 0 ? (
            <p className="muted">Nothing is due.</p>
          ) : (
            <ul className="list">
              {due.map((d) => (
                <li key={d.id}>
                  <Link href="/deals">{d.name}</Link>
                  <span className="muted">
                    {d.followUpDate < today ? <span className="overdue date">{shortDate(d.followUpDate)}</span> : <strong>Due today</strong>} {customerName(data, d.customerId)} {d.nextStep && `· ${d.nextStep}`}
                  </span>
                </li>
              ))}
            </ul>
          )}
        </section>
      </div>
      <section className="card">
        <h2>Settings and data</h2>
        <div className="row">
          <label className="inline">
            Currency
            <select value={data.currency} onChange={(e) => setData({ ...data, currency: e.target.value as Currency })}>
              {CURRENCIES.map((c) => (
                <option key={c}>{c}</option>
              ))}
            </select>
          </label>
          <button className="danger" onClick={() => replace(emptyData(data.currency), "Delete ALL customers, contacts and deals? This cannot be undone. Export CSV files first if you want a copy.")}>
            Clear all records
          </button>
          <button onClick={() => replace({ ...exampleData(), currency: data.currency }, "Replace everything here with the example records? Your current records will be deleted.")}>
            Restore examples
          </button>
        </div>
        <p className="muted">Changing the currency changes how amounts are shown. It does not convert them.</p>
      </section>
    </>
  );
}
