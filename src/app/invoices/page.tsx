"use client";
import { CircleCheck, FileText, Plus, Printer, Search } from "lucide-react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { Suspense, useState } from "react";
import Empty from "@/components/Empty";
import InvoiceForm from "@/components/InvoiceForm";
import NotReady from "@/components/NotReady";
import Pager from "@/components/Pager";
import { money, shortDate, todayISO } from "@/lib/data";
import { daysLate, INVOICE_FILTERS, InvoiceFilter, invoiceState, invoicesIn, invoiceTotal, itemsFromQuote, newInvoice, totalOwed } from "@/lib/invoices";
import { pageOf } from "@/lib/paging";
import { dealLine, parseQuote } from "@/lib/quote";
import { commit, useAccount, useData } from "@/lib/store";
import { Data, Invoice } from "@/lib/types";

/** The quote saved in this browser for a deal, if any. */
function savedQuote(owner: string, dealId: string) {
  try {
    return parseQuote(JSON.parse(localStorage.getItem(`salment:quote:${owner}:${dealId}`) ?? "null"));
  } catch {
    return null;
  }
}

function fromQuote(data: Data, owner: string, dealId: string): Invoice | null {
  const deal = data.deals.find((d) => d.id === dealId);
  // A quote nobody has edited is not saved: it is still just the deal.
  const items = deal ? itemsFromQuote(savedQuote(owner, dealId)?.lines ?? [dealLine(deal)]) : [];
  return deal && items.length ? { ...newInvoice(data), customerId: deal.customerId, items } : null;
}

function List({ data, owner }: { data: Data; owner: string }) {
  const asked = useSearchParams().get("quote") ?? "";
  const [filter, setFilter] = useState<InvoiceFilter>("All");
  const [query, setQuery] = useState("");
  const [page, setPage] = useState(0);
  const [editing, setEditing] = useState<Invoice | null>(() => (asked ? fromQuote(data, owner, asked) : null));
  const today = todayISO();
  const q = query.trim().toLowerCase();
  const found = invoicesIn(data, filter, today).filter((i) => !q || `${i.name} ${i.billTo} ${i.items.map((x) => x.description).join(" ")}`.toLowerCase().includes(q));
  const shown = pageOf(found, page);
  const quoted = data.deals.filter((d) => savedQuote(owner, d.id));

  return (
    <>
      <div className="head">
        <h1>Invoices</h1>
        <button className="primary" onClick={() => setEditing(newInvoice(data))}>
          <Plus aria-hidden />
          Add invoice
        </button>
      </div>
      <NotReady />
      <div className="card stat">
        <span className="muted stat-label">Still owed to you</span>
        <strong>{money(totalOwed(data), data.currency)}</strong>
      </div>
      <div className="row toolbar">
        <span className="search">
          <Search aria-hidden />
          <input type="search" placeholder="Search invoices" aria-label="Search invoices" value={query} onChange={(e) => (setQuery(e.target.value), setPage(0))} />
        </span>
        <div className="tabs" role="group" aria-label="Show">
          {INVOICE_FILTERS.map((f) => (
            <button key={f} aria-pressed={f === filter} onClick={() => (setFilter(f), setPage(0))}>
              {f}
            </button>
          ))}
        </div>
        {quoted.length > 0 && (
          <select
            aria-label="Create from a quote"
            value=""
            onChange={(e) => {
              const invoice = fromQuote(data, owner, e.target.value);
              if (invoice) setEditing(invoice);
              else alert("That quote has no finished lines yet.");
            }}
          >
            <option value="">Create from a quote…</option>
            {quoted.map((d) => (
              <option key={d.id} value={d.id}>
                {d.name}
              </option>
            ))}
          </select>
        )}
      </div>
      {found.length === 0 ? (
        <div className="card">
          <Empty icon={FileText}>{data.invoices.length ? "Nothing matches." : "No invoices yet."}</Empty>
        </div>
      ) : (
        <div className="card table-wrap">
          <table>
            <thead>
              <tr>
                <th>Invoice</th>
                <th>Customer</th>
                <th>Due</th>
                <th>Status</th>
                <th className="num">Total</th>
                <th>Actions</th>
              </tr>
            </thead>
            <tbody>
              {shown.rows.map((i) => {
                const state = invoiceState(i, today);
                return (
                  <tr key={i.id}>
                    <td data-label="Invoice">
                      <button className="link name" onClick={() => setEditing(i)}>
                        {i.name}
                      </button>
                      {i.repeat && <span className="muted"> · {i.repeat.paused ? "repeat paused" : i.repeat.every}</span>}
                    </td>
                    <td data-label="Customer">{i.billTo}</td>
                    <td data-label="Due" className="date">
                      {shortDate(i.dueDate)}
                    </td>
                    <td data-label="Status">
                      <span className={state === "Overdue" ? "badge late" : state === "Unpaid" ? "badge now" : "badge"} data-stage={state === "Paid" ? 4 : state === "Cancelled" ? 0 : undefined}>
                        {state === "Overdue" ? `Overdue ${daysLate(i, today)}d` : state === "Paid" && i.paidDate ? `Paid ${shortDate(i.paidDate)}` : state}
                      </span>
                    </td>
                    <td data-label="Total" className="num">
                      {money(invoiceTotal(i), data.currency)}
                    </td>
                    <td data-label="Actions">
                      <span className="row">
                        {i.status === "Unpaid" && (
                          <button onClick={() => commit([{ op: "save", kind: "invoice", record: { ...i, status: "Paid", paidDate: today } }])}>
                            <CircleCheck aria-hidden />
                            Mark paid
                          </button>
                        )}
                        <Link className="button" href={`/invoice?id=${encodeURIComponent(i.id)}`}>
                          <Printer aria-hidden />
                          Print
                        </Link>
                      </span>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}
      <Pager {...shown} go={setPage} />
      {editing && <InvoiceForm key={editing.id} data={data} start={editing} onClose={() => setEditing(null)} />}
    </>
  );
}

function Loaded() {
  const data = useData();
  const { userId } = useAccount();
  if (!data) return <p className="muted">Loading…</p>;
  return <List data={data} owner={userId || "guest"} />;
}

export default function Invoices() {
  return (
    <Suspense fallback={<p className="muted">Loading…</p>}>
      <Loaded />
    </Suspense>
  );
}
