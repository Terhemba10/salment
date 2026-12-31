"use client";
import { SearchX, Plus, Printer, Trash2 } from "lucide-react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { Suspense, useState } from "react";
import Empty from "@/components/Empty";
import { customerName, money, todayISO } from "@/lib/data";
import { contactLines, Details, oldQuoteBusiness } from "@/lib/details";
import { recipient } from "@/lib/draft";
import { dealLine, emptyLine, Line, lineTotal, MAX_LINES, missing, parseQuote, Quote, quoteTotal, usedLines, validUntil } from "@/lib/quote";
import { isOn } from "@/lib/features";
import { useAccount, useData, useDetails } from "@/lib/store";
import { Data, Deal } from "@/lib/types";

// Quotes are kept in this browser only, separately for each account.
const read = (key: string) => {
  try {
    return JSON.parse(localStorage.getItem(key) ?? "null");
  } catch {
    return null;
  }
};
const write = (key: string, value: unknown) => {
  try {
    localStorage.setItem(key, JSON.stringify(value));
  } catch {
    // storage blocked: the quote still works until the page is closed
  }
};

const longDate = (iso: string) => new Date(`${iso}T00:00:00`).toLocaleDateString("en-US", { dateStyle: "long" });

function Editor({ data, deal, owner, details }: { data: Data; deal: Deal; owner: string; details: Details }) {
  const quoteKey = `salment:quote:${owner}:${deal.id}`;
  const businessKey = `salment:business:${owner}`;
  const [quote, setQuote] = useState<Quote>(() => {
    const saved = parseQuote(read(quoteKey));
    const old = oldQuoteBusiness(owner);
    return (
      saved ?? {
        business: details.businessName || old.business,
        contact: contactLines(details) || old.contact,
        date: todayISO(),
        validDays: "30",
        lines: [dealLine(deal)],
      }
    );
  });

  function change(next: Partial<Quote>) {
    const value = { ...quote, ...next };
    setQuote(value);
    write(quoteKey, value);
    write(businessKey, { business: value.business, contact: value.contact });
  }
  const changeLine = (index: number, next: Partial<Line>) => change({ lines: quote.lines.map((l, i) => (i === index ? { ...l, ...next } : l)) });

  const mine = { business: details.businessName || quote.business, contact: contactLines(details) || quote.contact };
  const differs = mine.business !== quote.business || mine.contact !== quote.contact;
  const needed = missing(quote);
  const until = validUntil(quote);
  const to = recipient(data, deal.id);
  const customer = customerName(data, deal.customerId);
  const amount = (n: number | null) => money(n, data.currency);

  return (
    <>
      <div className="head no-print">
        <h1>Quote</h1>
        <Link href="/deals">Back to deals</Link>
      </div>
      <section className="card quote-form no-print">
        <label>
          Your business name
          <input value={quote.business} maxLength={100} onChange={(e) => change({ business: e.target.value })} />
        </label>
        <label>
          Your contact details
          <textarea rows={3} value={quote.contact} maxLength={300} placeholder="Address, phone, email" onChange={(e) => change({ contact: e.target.value })} />
        </label>
        {differs && (
          <button type="button" onClick={() => change(mine)}>
            Use my business details
          </button>
        )}
        <div className="row">
          <label>
            Date
            <input type="date" value={quote.date} onChange={(e) => change({ date: e.target.value })} />
          </label>
          <label>
            Valid for (days)
            <input type="number" min="1" max="3650" step="1" value={quote.validDays} onChange={(e) => change({ validDays: e.target.value })} />
          </label>
        </div>
        {quote.lines.map((line, i) => (
          <fieldset key={i}>
            <legend>Line {i + 1}</legend>
            <label className="wide">
              Description
              <input value={line.description} maxLength={200} onChange={(e) => changeLine(i, { description: e.target.value })} />
            </label>
            <label>
              Quantity
              <input type="number" min="0" step="any" value={line.quantity} onChange={(e) => changeLine(i, { quantity: e.target.value })} />
            </label>
            <label>
              Price each ({data.currency})
              <input type="number" min="0" step="any" value={line.price} onChange={(e) => changeLine(i, { price: e.target.value })} />
            </label>
            {quote.lines.length > 1 && (
              <button type="button" onClick={() => change({ lines: quote.lines.filter((_, x) => x !== i) })}>
                <Trash2 aria-hidden />
                Remove line
              </button>
            )}
          </fieldset>
        ))}
        <div className="row">
          <button type="button" disabled={quote.lines.length >= MAX_LINES} onClick={() => change({ lines: [...quote.lines, emptyLine()] })}>
            <Plus aria-hidden />
            Add line
          </button>
          <span className="spacer" />
          {isOn(details, "invoices") && (
            <Link className="button" href={`/invoices?quote=${encodeURIComponent(deal.id)}`}>
              Make invoice
            </Link>
          )}
          <button type="button" className="primary" disabled={needed.length > 0} onClick={() => window.print()}>
            <Printer aria-hidden />
            Print or save as PDF
          </button>
        </div>
        {needed.length > 0 && <p className="muted">Still needed: {needed.join(", ")}.</p>}
        <p className="muted count">
          This quote is remembered in this browser only. Your logo and usual details come from <Link href="/account">Account</Link>, Business.
        </p>
      </section>

      <article className="sheet" aria-label="Quote preview">
        <header>
          <div>
            {/* eslint-disable-next-line @next/next/no-img-element */}
            {details.logo && <img className="sheet-logo" src={details.logo} alt="" />}
            <h2>{quote.business || "Your business name"}</h2>
            <p className="pre">{quote.contact}</p>
          </div>
          <div className="sheet-dates">
            <h2>Quote</h2>
            {quote.date && <p>Date: {longDate(quote.date)}</p>}
            {until && <p>Valid until: {longDate(until)}</p>}
          </div>
        </header>
        <p>
          <strong>For:</strong> {customer || "No customer linked to this deal"}
          {to.name && <><br />Attention: {to.name}</>}
          <br />
          Regarding: {deal.name}
        </p>
        <table>
          <thead>
            <tr>
              <th>Description</th>
              <th className="num">Qty</th>
              <th className="num">Price</th>
              <th className="num">Amount</th>
            </tr>
          </thead>
          <tbody>
            {usedLines(quote).map((l, i) => (
              <tr key={i}>
                <td>{l.description}</td>
                <td className="num">{l.quantity}</td>
                <td className="num">{amount(l.price === "" ? null : Number(l.price))}</td>
                <td className="num">{amount(lineTotal(l))}</td>
              </tr>
            ))}
          </tbody>
          <tfoot>
            <tr>
              <th colSpan={3} className="num">
                Total ({data.currency})
              </th>
              <th className="num">{amount(quoteTotal(quote))}</th>
            </tr>
          </tfoot>
        </table>
      </article>
    </>
  );
}

function QuoteFor() {
  const id = useSearchParams().get("deal") ?? "";
  const data = useData();
  const { userId } = useAccount();
  const details = useDetails();
  if (!data || !details) return <p className="muted">Loading…</p>;
  const deal = data.deals.find((d) => d.id === id);
  if (!deal)
    return (
      <div className="card">
        <Empty icon={SearchX}>
          That deal was not found. <Link href="/deals">Back to deals</Link>
        </Empty>
      </div>
    );
  return <Editor key={`${userId}:${id}`} data={data} deal={deal} owner={userId || "guest"} details={details} />;
}

export default function QuotePage() {
  return (
    <Suspense fallback={<p className="muted">Loading…</p>}>
      <QuoteFor />
    </Suspense>
  );
}
