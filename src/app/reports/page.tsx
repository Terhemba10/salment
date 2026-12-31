"use client";
import { Banknote, CalendarCheck, ChartColumn, Download, Hash, Scale, TrendingUp, Trophy, Wallet } from "lucide-react";
import { useState } from "react";
import { Named } from "@/components/Badges";
import BalanceCard from "@/components/Balance";
import Empty from "@/components/Empty";
import RecordForm, { Editing } from "@/components/RecordForm";
import Pager from "@/components/Pager";
import { pageOf } from "@/lib/paging";
import { reportCsv } from "@/lib/csv";
import { customerName, money, shortDate, todayISO } from "@/lib/data";
import { calendarPeriod, customPeriod, moneyReceived, MONTH_NAMES, monthLabel, Period, reportYears, salesReport, targetProgress } from "@/lib/report";
import { isOn } from "@/lib/features";
import { useData, useDetails } from "@/lib/store";

export default function Reports() {
  const data = useData();
  const details = useDetails();
  const target = details?.target;
  const today = todayISO();
  const [year, setYear] = useState(Number(today.slice(0, 4)));
  const [choice, setChoice] = useState<Period | "custom">("year");
  const [from, setFrom] = useState(`${today.slice(0, 4)}-01-01`);
  const [to, setTo] = useState(today);
  const [editing, setEditing] = useState<Editing>(null);
  const [page, setPage] = useState(0);
  if (!data) return <p className="muted">Loading…</p>;

  const chosen = choice === "custom" ? customPeriod(from, to) : calendarPeriod(year, choice);
  const report = chosen && salesReport(data, chosen.range, chosen.before);
  const cash = (n: number) => money(n, data.currency);
  const received = chosen && isOn(details, "invoices") ? moneyReceived(data, chosen.range) : null;
  const short = new Intl.NumberFormat("en-US", { style: "currency", currency: data.currency, notation: "compact", minimumFractionDigits: 0, maximumFractionDigits: 1 });
  const largest = Math.max(1, ...(report?.months.map((m) => m.total) ?? []));
  // The chosen calendar period against the target; for a custom range, this month.
  const thisMonth = calendarPeriod(Number(today.slice(0, 4)), `m${Number(today.slice(5, 7))}`);
  const goalReport = choice === "custom" ? salesReport(data, thisMonth.range, thisMonth.before) : report;
  const goal = target && goalReport ? targetProgress(goalReport.total, target, goalReport.months.length) : null;
  const goalName = choice === "custom" ? "This month’s target" : report && report.months.length > 1 ? `Target for ${report.months.length} months` : "Monthly target";
  const severalYears = !!chosen && chosen.range.from.slice(0, 4) !== chosen.range.to.slice(0, 4);

  function download() {
    if (!data || !report || !chosen) return;
    const url = URL.createObjectURL(new Blob(["\uFEFF", reportCsv(data, report.deals)], { type: "text/csv;charset=utf-8" }));
    const a = document.createElement("a");
    a.href = url;
    a.download = `salment-sales-${chosen.range.from}-to-${chosen.range.to}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  }

  return (
    <>
      <div className="head">
        <div>
          <h1>Reports</h1>
          <p className="muted today">Sales means the value of won deals, by date won.</p>
        </div>
      </div>

      <div className="row period">
        {choice !== "custom" && (
          <label>
            Year
            <select value={year} onChange={(e) => setYear(Number(e.target.value))}>
              {reportYears(data, today).map((y) => (
                <option key={y}>{y}</option>
              ))}
            </select>
          </label>
        )}
        <label>
          Period
          <select value={choice} onChange={(e) => setChoice(e.target.value as Period | "custom")}>
            <option value="year">Whole year</option>
            <option value="q1">Q1 (Jan–Mar)</option>
            <option value="q2">Q2 (Apr–Jun)</option>
            <option value="q3">Q3 (Jul–Sep)</option>
            <option value="q4">Q4 (Oct–Dec)</option>
            <optgroup label="Single month">
              {MONTH_NAMES.map((name, i) => (
                <option key={name} value={`m${i + 1}`}>
                  {name}
                </option>
              ))}
            </optgroup>
            <option value="custom">Custom range</option>
          </select>
        </label>
        {choice === "custom" && (
          <>
            <label>
              From
              <input type="date" value={from} onChange={(e) => setFrom(e.target.value)} />
            </label>
            <label>
              To
              <input type="date" value={to} onChange={(e) => setTo(e.target.value)} />
            </label>
          </>
        )}
      </div>

      {!report || !chosen ? (
        <p className="error" role="alert">
          Choose a “From” date that is not after the “To” date, no more than 10 years apart.
        </p>
      ) : (
        <>
          <p className="muted">
            {shortDate(chosen.range.from)} to {shortDate(chosen.range.to)}
          </p>
          {report.undated.length > 0 && (
            <div className="notice">
              {report.undated.length === 1 ? "1 won deal has no date" : `${report.undated.length} won deals have no date`}, so {report.undated.length === 1 ? "it is" : "they are"} not counted. Add a date:
              <ul className="undated">
                {report.undated.map((d) => (
                  <li key={d.id}>
                    <button className="link" onClick={() => setEditing({ kind: "deal", id: d.id })}>
                      {d.name}
                    </button>
                  </li>
                ))}
              </ul>
            </div>
          )}

          {received && (
            <section className="card stat">
              <span className="muted stat-label">
                <Banknote aria-hidden />
                Money received
              </span>
              <strong>{cash(received.total)}</strong>
              <span className="muted stat-line">
                {received.count} paid {received.count === 1 ? "invoice" : "invoices"}, by date paid. Not part of sales.
              </span>
            </section>
          )}

          {goal && goalReport && (
            <section className="card target">
              <h2>{goalName}</h2>
              <p>
                <strong>{cash(goalReport.total)}</strong> of {cash(goal.goal)} ({goal.percent}%).{" "}
                <span className="muted">{goal.left ? `${cash(goal.left)} to go.` : "Target reached."}</span>
              </p>
              <progress max={goal.goal} value={Math.min(goalReport.total, goal.goal)} aria-label={goalName} />
            </section>
          )}

          {report.count === 0 ? (
            <div className="card">
              <Empty icon={ChartColumn}>No sales in this period. A sale appears here when a deal is moved to Won.</Empty>
              {report.previous > 0 && <p className="muted">The period before had {cash(report.previous)}.</p>}
            </div>
          ) : (
            <>
              <div className="report-stats">
                {[
                  { label: "Total sales", Icon: Wallet, value: cash(report.total), line: report.unpriced ? `${report.unpriced} without a value` : "" },
                  { label: "Deals won", Icon: Hash, value: report.count, line: "" },
                  { label: "Average deal size", Icon: Scale, value: report.average === null ? "—" : cash(report.average), line: "" },
                  { label: "Best month", Icon: Trophy, value: report.best ? monthLabel(report.best.key) : "—", line: report.best ? cash(report.best.total) : "" },
                  {
                    label: "Change from the period before",
                    Icon: TrendingUp,
                    value: `${report.change > 0 ? "+" : report.change < 0 ? "−" : ""}${cash(Math.abs(report.change))}`,
                    line: report.percent === null ? "No sales in the period before" : `${report.percent > 0 ? "+" : ""}${Math.round(report.percent)}% from ${cash(report.previous)}`,
                  },
                ].map(({ label, Icon, value, line }) => (
                  <div key={label} className="card stat">
                    <span className="muted stat-label">
                      <Icon aria-hidden />
                      {label}
                    </span>
                    <strong>{value}</strong>
                    {line && <span className="muted stat-line">{line}</span>}
                  </div>
                ))}
              </div>

              <section className="card">
                <h2>Sales by month</h2>
                <ol className="columns">
                  {report.months.map((m) => (
                    <li key={m.key} title={`${monthLabel(m.key)}: ${cash(m.total)}`}>
                      <span className="sr-only">
                        {monthLabel(m.key)}: {cash(m.total)}
                      </span>
                      <span className="amount" aria-hidden="true">
                        {short.format(m.total)}
                      </span>
                      <span className="pillar" aria-hidden="true">
                        <span style={{ height: `${(m.total / largest) * 100}%` }} />
                      </span>
                      <span className="muted" aria-hidden="true">
                        {monthLabel(m.key).slice(0, 3)}
                        {severalYears && ` ${m.key.slice(2, 4)}`}
                      </span>
                    </li>
                  ))}
                </ol>
              </section>

              <section className="card table-wrap">
                <div className="row list-head">
                  <h2>
                    <CalendarCheck aria-hidden />
                    Won deals
                  </h2>
                  <button onClick={download}>
                    <Download aria-hidden />
                    Download CSV
                  </button>
                </div>
                <table>
                  <thead>
                    <tr>
                      <th>Deal</th>
                      <th>Customer</th>
                      <th>Date won</th>
                      <th className="num">Value</th>
                    </tr>
                  </thead>
                  <tbody>
                    {pageOf(report.deals, page).rows.map((d) => (
                      <tr key={d.id}>
                        <td data-label="Deal">
                          <button className="link name" onClick={() => setEditing({ kind: "deal", id: d.id })}>
                            {d.name}
                          </button>
                        </td>
                        <td data-label="Customer">{d.customerId ? <Named name={customerName(data, d.customerId)} /> : <span className="muted">—</span>}</td>
                        <td data-label="Date won" className="date">
                          {shortDate(d.wonDate!)}
                        </td>
                        <td data-label="Value" className="num">
                          {money(d.value, data.currency)}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
                <Pager {...pageOf(report.deals, page)} go={setPage} />
              </section>
            </>
          )}
        </>
      )}
      {chosen && isOn(details, "expenses") && <BalanceCard data={data} range={chosen.range} />}
      <RecordForm data={data} editing={editing} onClose={() => setEditing(null)} />
    </>
  );
}
