"use client";
import { AlarmClock, ArrowRight, Building2, CircleCheck, Handshake, Wallet } from "lucide-react";
import Link from "next/link";
import { useState } from "react";
import DueList from "@/components/DueList";
import RecordForm, { Editing } from "@/components/RecordForm";
import SetupCard from "@/components/SetupCard";
import { isOn } from "@/lib/features";
import { lowStock } from "@/lib/products";
import { money as cashOf } from "@/lib/data";
import { totalOwed } from "@/lib/invoices";
import Empty from "@/components/Empty";
import { dueTodayDeals, greeting, isOpen, money, overdueDeals, pipeline, summaryLines, todayISO } from "@/lib/data";
import { useData, useDetails } from "@/lib/store";

export default function Dashboard() {
  const data = useData();
  const details = useDetails();
  const [editing, setEditing] = useState<Editing>(null);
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
  const deals = isOn(details, "deals");
  const low = isOn(details, "products") ? lowStock(data).length : 0;
  const owed = isOn(details, "invoices") ? totalOwed(data) : 0;

  return (
    <>
      <div className="head">
        <div>
          <h1>{greeting(now.getHours())}</h1>
          <p className="muted today">{now.toLocaleDateString("en-GB", { weekday: "long", day: "numeric", month: "long", year: "numeric" })}</p>
        </div>
      </div>
      <SetupCard />
      {(low > 0 || owed > 0) && (
        <p className="notice">
          {owed > 0 && <Link href="/invoices">{cashOf(owed, data.currency)} is still owed to you.</Link>} {low > 0 && <Link href="/products">{low} {low === 1 ? "product is" : "products are"} low on stock.</Link>}
        </p>
      )}
      {hasExamples && (
        <p className="notice">
          Records named “Example” are made up. Clear them on the <Link href="/account">Account page</Link> when you want to add your own.
        </p>
      )}
      {deals && (
      <>
      <div className="overview">
        <div className="stats">
          {[
            { label: "Open pipeline", Icon: Wallet, value: money(openTotal, data.currency), line: lines.pipeline },
            { label: "Open deals", Icon: Handshake, value: open.length, line: lines.open },
            { label: "Overdue follow-ups", Icon: AlarmClock, value: overdue.length, line: lines.overdue },
            { label: "Customers", Icon: Building2, value: data.customers.length, line: lines.customers },
          ].map(({ label, Icon, value, line }) => (
            <div key={label} className="card stat">
              <span className="muted stat-label">
                <Icon aria-hidden />
                {label}
              </span>
              <strong>{value}</strong>
              <span className="muted stat-line">{line}</span>
            </div>
          ))}
        </div>
        <section className="card">
          <h2>Pipeline by stage</h2>
          <ul className="chart">
            {stages.map((s) => (
              <li key={s.stage} data-stage={s.stage}>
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
        <div className="due-head">
          <h2>
            Follow-ups due <span className="count-badge">{due.length}</span>
          </h2>
          <Link href="/today">
            View all
            <ArrowRight aria-hidden />
          </Link>
        </div>
        {due.length === 0 ? (
          <Empty icon={CircleCheck}>You’re all caught up. No follow-ups are due today.</Empty>
        ) : (
          <DueList data={data} deals={due.slice(0, 5)} today={today} open={(id) => setEditing({ kind: "deal", id })} />
        )}
      </section>
      </>
      )}
      <RecordForm data={data} editing={editing} onClose={() => setEditing(null)} />
    </>
  );
}
