"use client";
import { Plus, Trash2 } from "lucide-react";
import { useState } from "react";
import { customerName, findByName, isValidDate, money, todayISO } from "@/lib/data";
import { invoiceChanges, invoiceTotal, MAX_ITEMS } from "@/lib/invoices";
import { commit, getData } from "@/lib/store";
import { setRepeat } from "@/lib/repeat";
import { Data, Every, Invoice, INVOICE_STATUSES } from "@/lib/types";
import FormDialog from "./FormDialog";
import RepeatFields from "./RepeatFields";

type Row = { description: string; quantity: string; price: string; productId: string };
const blank: Row = { description: "", quantity: "1", price: "", productId: "" };

/** `start` is a new invoice, or the one being edited. */
export default function InvoiceForm({ data, start, onClose }: { data: Data; start: Invoice; onClose: () => void }) {
  const old = data.invoices.find((i) => i.id === start.id);
  const [rows, setRows] = useState<Row[]>(() =>
    start.items.length ? start.items.map((i) => ({ description: i.description, quantity: String(i.quantity), price: String(i.price), productId: i.productId ?? "" })) : [blank],
  );
  const [status, setStatus] = useState(start.status);

  const set = (at: number, next: Partial<Row>) => setRows(rows.map((r, i) => (i === at ? { ...r, ...next } : r)));
  const items = rows
    .filter((r) => r.description.trim() || r.price)
    .map((r) => ({ description: r.description.trim(), quantity: Number(r.quantity), price: Number(r.price), ...(r.productId && { productId: r.productId }) }));
  const total = invoiceTotal({ ...start, items: items.map((i) => ({ ...i, quantity: i.quantity || 0, price: i.price || 0 })) });
  const short = invoiceChanges(data, old, { ...start, status, items: items.filter((i) => Number.isFinite(i.quantity)) }).short;

  function save(form: FormData) {
    const get = (k: string) => String(form.get(k) ?? "").trim();
    const now = getData();
    const name = get("name");
    const customerId = get("customerId");
    const issueDate = get("issueDate");
    const dueDate = get("dueDate");
    const paidDate = get("paidDate") || todayISO();
    if (!name) return "Enter an invoice number.";
    if (findByName(now.invoices, name).some((i) => i.id !== start.id)) return "That invoice number is already used.";
    if (!customerId && !old?.billTo) return "Choose a customer. Add one on the Customers page first if needed.";
    if (!isValidDate(issueDate) || !isValidDate(dueDate)) return "Enter the issue date and the due date.";
    if (dueDate < issueDate) return "The due date is before the issue date.";
    if (!items.length) return "Add at least one item.";
    if (rows.some((r) => (r.description.trim() || r.price) && (!r.description.trim() || r.price === "" || !(Number(r.quantity) > 0) || !(Number(r.price) >= 0))))
      return "Every item needs a description, a quantity above zero and a price.";
    if (status === "Paid" && !isValidDate(paidDate)) return "Enter the date it was paid.";
    const current = now.invoices.find((i) => i.id === start.id);
    const record: Invoice = {
      ...start,
      name,
      customerId,
      billTo: customerName(now, customerId) || old?.billTo || "",
      issueDate,
      dueDate,
      status,
      paidDate: status === "Paid" ? paidDate : undefined,
      items,
    };
    // The dates of later copies are counted from the original issue date until that date is changed.
    record.repeat = setRepeat(current?.repeat, get("repeat") as Every | "", current?.repeat && current.issueDate === issueDate ? current.repeat.from : issueDate, form.has("paused"));
    const next = invoiceChanges(now, current, record);
    if (next.short.length && !confirm(`Not enough stock.\n${next.short.join("\n")}\n\nSave the invoice anyway?`)) return "Not saved: there is not enough stock.";
    return commit(next.changes) ? "" : "That could not be saved.";
  }

  const remove = () =>
    !!old && confirm(`Delete invoice ${old.name}? Its stock is returned. This cannot be undone.`) && commit(invoiceChanges(getData(), old, undefined).changes);

  return (
    <FormDialog title={old ? `Edit ${old.name}` : "Add invoice"} save={save} remove={old && remove} onClose={onClose}>
      <label>
        Invoice number
        <input name="name" defaultValue={start.name} maxLength={40} />
      </label>
      <label>
        Customer
        <select name="customerId" defaultValue={start.customerId}>
          <option value="">{old?.billTo && !old.customerId ? `${old.billTo} (removed)` : "Choose…"}</option>
          {data.customers.map((c) => (
            <option key={c.id} value={c.id}>
              {c.name}
            </option>
          ))}
        </select>
      </label>
      <label>
        Issue date
        <input name="issueDate" type="date" defaultValue={start.issueDate} />
      </label>
      <label>
        Due date
        <input name="dueDate" type="date" defaultValue={start.dueDate} />
      </label>
      {rows.map((r, at) => (
        <fieldset key={at} className="item">
          <legend>Item {at + 1}</legend>
          {data.products.length > 0 && (
            <label>
              From products
              <select
                value={r.productId}
                onChange={(e) => {
                  const p = data.products.find((x) => x.id === e.target.value);
                  set(at, p ? { productId: p.id, description: p.name, price: p.price === null ? r.price : String(p.price) } : { productId: "" });
                }}
              >
                <option value="">Type it myself</option>
                {data.products.map((p) => (
                  <option key={p.id} value={p.id}>
                    {p.name}
                    {p.stock !== null && ` (${p.stock} in stock)`}
                  </option>
                ))}
              </select>
            </label>
          )}
          <label>
            Description
            <input value={r.description} maxLength={200} onChange={(e) => set(at, { description: e.target.value })} />
          </label>
          <div className="pair">
            <label>
              Quantity
              <input type="number" min="0" step="any" value={r.quantity} onChange={(e) => set(at, { quantity: e.target.value })} />
            </label>
            <label>
              Price ({data.currency})
              <input type="number" min="0" step="any" value={r.price} onChange={(e) => set(at, { price: e.target.value })} />
            </label>
          </div>
          {rows.length > 1 && (
            <button type="button" onClick={() => setRows(rows.filter((_, i) => i !== at))}>
              <Trash2 aria-hidden />
              Remove item
            </button>
          )}
        </fieldset>
      ))}
      <button type="button" disabled={rows.length >= MAX_ITEMS} onClick={() => setRows([...rows, blank])}>
        <Plus aria-hidden />
        Add item
      </button>
      <p>
        <strong>Total: {money(total, data.currency)}</strong>
      </p>
      {short.length > 0 && (
        <p className="notice" role="status">
          Not enough stock. {short.join("; ")}.
        </p>
      )}
      <RepeatFields repeat={start.repeat} />
      <label>
        Status
        <select value={status} onChange={(e) => setStatus(e.target.value as Invoice["status"])}>
          {INVOICE_STATUSES.map((s) => (
            <option key={s}>{s}</option>
          ))}
        </select>
      </label>
      {status === "Paid" && (
        <label>
          Date paid
          <input name="paidDate" type="date" defaultValue={start.paidDate ?? todayISO()} />
        </label>
      )}
    </FormDialog>
  );
}
