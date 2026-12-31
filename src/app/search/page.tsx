"use client";
import { Search, SearchX } from "lucide-react";
import { useState } from "react";
import Empty from "@/components/Empty";
import ExpenseForm from "@/components/ExpenseForm";
import InvoiceForm from "@/components/InvoiceForm";
import Pager from "@/components/Pager";
import ProductForm from "@/components/ProductForm";
import RecordForm from "@/components/RecordForm";
import TaskForm from "@/components/TaskForm";
import { pageOf } from "@/lib/paging";
import { Hit, searchAll } from "@/lib/search";
import { kindOn } from "@/lib/features";
import { useData, useDetails } from "@/lib/store";
import { AnyKind, Data } from "@/lib/types";

const LABELS: Record<AnyKind, string> = { customer: "Customer", contact: "Contact", deal: "Deal", task: "Task", invoice: "Invoice", expense: "Expense", product: "Product" };

function Open({ data, hit, onClose }: { data: Data; hit: Hit; onClose: () => void }) {
  if (hit.kind === "task") return <TaskForm data={data} id={hit.id} onClose={onClose} />;
  if (hit.kind === "product") return <ProductForm data={data} id={hit.id} onClose={onClose} />;
  if (hit.kind === "expense") return <ExpenseForm data={data} id={hit.id} onClose={onClose} />;
  if (hit.kind === "invoice") {
    const invoice = data.invoices.find((i) => i.id === hit.id);
    return invoice ? <InvoiceForm data={data} start={invoice} onClose={onClose} /> : null;
  }
  return <RecordForm data={data} editing={{ kind: hit.kind, id: hit.id }} onClose={onClose} />;
}

export default function SearchPage() {
  const data = useData();
  const details = useDetails();
  const [query, setQuery] = useState("");
  const [page, setPage] = useState(0);
  const [open, setOpen] = useState<Hit | null>(null);
  if (!data) return <p className="muted">Loading…</p>;
  const found = searchAll(data, query).filter((h) => kindOn(details, h.kind));
  const shown = pageOf(found, page);
  return (
    <>
      <div className="head">
        <h1>Search</h1>
      </div>
      <span className="search wide">
        <Search aria-hidden />
        <input type="search" autoFocus placeholder="Search everything" aria-label="Search everything" value={query} onChange={(e) => (setQuery(e.target.value), setPage(0))} />
      </span>
      {!query.trim() ? (
        <p className="muted">Type a name, an invoice number or any word. Customers, contacts, deals, tasks, invoices, expenses and products are all searched.</p>
      ) : found.length === 0 ? (
        <div className="card">
          <Empty icon={SearchX}>Nothing found. Try fewer words.</Empty>
        </div>
      ) : (
        <ul className="card work-list">
          {shown.rows.map((h) => (
            <li key={`${h.kind}-${h.id}`}>
              <div>
                <button className="link name" onClick={() => setOpen(h)}>
                  {h.title}
                </button>
                <span className="muted">{h.detail}</span>
              </div>
              <span className="badge" data-stage="0">
                {LABELS[h.kind]}
              </span>
            </li>
          ))}
        </ul>
      )}
      <Pager {...shown} go={setPage} />
      {open && <Open data={data} hit={open} onClose={() => setOpen(null)} />}
    </>
  );
}
