"use client";
import Link from "next/link";
import { customerName, dueTodayDeals, greeting, isOpen, money, overdueDeals, pipeline, shortDate, summaryLines, todayISO } from "@/lib/data";
import { useData } from "@/lib/store";

export default function Dashboard() {
  const data = useData();
  if (!data) return <p className="muted">Loading…</p>;
  const overdue = overdueDeals(data);
  const due = [...overdue, ...dueTodayDeals(data)];
  const today = todayISO();
  const now = new Date();
  const open = data.deals.filter(isOpen);
  const openTotal = open.reduce((s, d) => s + (d.value ?? 0), 0);
  const hasExamples = [...data.customers, ...data.contacts, ...data.deals].some((r) => r.id.startsWith("ex-"));
  const lines = summaryLines(data, today);
  const stages = pipeline(data);
  const largest = Math.max(1, ...stages.map((s) => s.total));

  return (
    <>
      <div className="head">
        <div>
          <h1>{greeting(now.getHours())}</h1>
          <p className="muted today">{now.toLocaleDateString("en-GB", { weekday: "long", day: "numeric", month: "long", year: "numeric" })}</p>
        </div>
      </div>
      {hasExamples && (
        <p className="notice">
          Records named “Example” are made up. Clear them on the <Link href="/account">Account page</Link> when you want to add your own.
        </p>
      )}
      <div className="overview">
        <div className="stats">
          {[
            ["Open pipeline", money(openTotal, data.currency), lines.pipeline],
            ["Open deals", open.length, lines.open],
            ["Overdue follow-ups", overdue.length, lines.overdue],
            ["Customers", data.customers.length, lines.customers],
          ].map(([label, value, line]) => (
            <div key={label} className="card stat">
              <span className="muted stat-label">{label}</span>
              <strong>{value}</strong>
              <span className="muted stat-line">{line}</span>
            </div>
          ))}
        </div>
        <section className="card">
          <h2>Pipeline by stage</h2>
          <ul className="chart">
            {stages.map((s) => (
              <li key={s.stage}>
                <span>
                  {s.stage} <span className="muted">· {s.count}</span>
                </span>
                <span className="num">{money(s.total, data.currency)}</span>
                <span className="track" aria-hidden="true">
                  <span style={{ width: `${(s.total / largest) * 100}%` }} />
                </span>
              </li>
            ))}
          </ul>
        </section>
      </div>
      <section className="card">
        <h2>Follow-ups due</h2>
        {due.length === 0 ? (
          <p className="muted">Nothing is due.</p>
        ) : (
          <ul className="list">
            {due.map((d) => (
              <li key={d.id}>
                <Link href="/today">{d.name}</Link>
                <span className="muted">
                  {d.followUpDate < today ? <span className="overdue date">{shortDate(d.followUpDate)}</span> : <strong>Due today</strong>} {customerName(data, d.customerId)} {d.nextStep && `· ${d.nextStep}`}
                </span>
              </li>
            ))}
          </ul>
        )}
      </section>
    </>
  );
}
