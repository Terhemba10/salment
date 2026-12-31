"use client";
import { Printer, SearchX } from "lucide-react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { Suspense } from "react";
import Empty from "@/components/Empty";
import { money, todayISO } from "@/lib/data";
import { contactLines } from "@/lib/details";
import { invoiceState, invoiceTotal, itemTotal } from "@/lib/invoices";
import { useData, useDetails } from "@/lib/store";

const longDate = (iso: string) => new Date(`${iso}T00:00:00`).toLocaleDateString("en-US", { dateStyle: "long" });

function Sheet() {
  const id = useSearchParams().get("id") ?? "";
  const data = useData();
  const details = useDetails();
  if (!data || !details) return <p className="muted">Loading…</p>;
  const invoice = data.invoices.find((i) => i.id === id);
  if (!invoice)
    return (
      <div className="card">
        <Empty icon={SearchX}>
          That invoice was not found. <Link href="/invoices">Back to invoices</Link>
        </Empty>
      </div>
    );
  const amount = (n: number) => money(n, data.currency);
  const state = invoiceState(invoice, todayISO());
  return (
    <>
      <div className="head no-print">
        <h1>{invoice.name}</h1>
        <div className="row">
          <Link href="/invoices">Back to invoices</Link>
          <button className="primary" onClick={() => window.print()}>
            <Printer aria-hidden />
            Print or save as PDF
          </button>
        </div>
      </div>
      {!details.businessName && (
        <p className="notice no-print">
          Add your business name and contact details in <Link href="/account">Account</Link>, Business, so they print here.
        </p>
      )}
      <article className="sheet" aria-label="Invoice">
        <header>
          <div>
            {/* eslint-disable-next-line @next/next/no-img-element */}
            {details.logo && <img className="sheet-logo" src={details.logo} alt="" />}
            <h2>{details.businessName}</h2>
            <p className="pre">{contactLines(details)}</p>
          </div>
          <div className="sheet-dates">
            <h2>Invoice {invoice.name}</h2>
            <p>Issued: {longDate(invoice.issueDate)}</p>
            <p>Due: {longDate(invoice.dueDate)}</p>
            {state === "Paid" && invoice.paidDate && <p>Paid: {longDate(invoice.paidDate)}</p>}
            {state === "Cancelled" && <p>CANCELLED</p>}
          </div>
        </header>
        <p>
          <strong>Bill to:</strong> {invoice.billTo}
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
            {invoice.items.map((i, at) => (
              <tr key={at}>
                <td>{i.description}</td>
                <td className="num">{i.quantity}</td>
                <td className="num">{amount(i.price)}</td>
                <td className="num">{amount(itemTotal(i))}</td>
              </tr>
            ))}
          </tbody>
          <tfoot>
            <tr>
              <th colSpan={3} className="num">
                Total ({data.currency})
              </th>
              <th className="num">{amount(invoiceTotal(invoice))}</th>
            </tr>
          </tfoot>
        </table>
      </article>
    </>
  );
}

export default function InvoicePage() {
  return (
    <Suspense fallback={<p className="muted">Loading…</p>}>
      <Sheet />
    </Suspense>
  );
}
