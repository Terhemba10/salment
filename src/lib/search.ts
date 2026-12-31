// One search across every kind of record. Every word must appear.
import { contactNames, customerName, money, shortDate } from "./data";
import { invoiceTotal } from "./invoices";
import { AnyKind, Data } from "./types";

export type Hit = { kind: AnyKind; id: string; title: string; detail: string };

export function searchAll(data: Data, query: string): Hit[] {
  const words = query.toLowerCase().split(/\s+/).filter(Boolean);
  if (!words.length) return [];
  const hits: Hit[] = [];
  const add = (kind: AnyKind, id: string, title: string, shown: string[], hidden: string[] = []) => {
    const text = [title, ...shown, ...hidden].join(" ").toLowerCase();
    if (words.every((w) => text.includes(w))) hits.push({ kind, id, title, detail: shown.filter(Boolean).join(" · ") });
  };
  const cash = (n: number | null) => (n === null ? "" : money(n, data.currency));
  const date = (d: string) => (d ? shortDate(d) : "");
  const name = (id: string) => customerName(data, id);
  for (const c of data.customers) add("customer", c.id, c.name, [c.status, c.industry], (c.notes ?? []).map((n) => n.text));
  for (const c of data.contacts) add("contact", c.id, c.name, [c.jobTitle, c.email, c.phone], c.customerIds.map(name));
  for (const d of data.deals) add("deal", d.id, d.name, [d.stage, cash(d.value), name(d.customerId)], [d.nextStep, ...contactNames(data, d.contactIds)]);
  for (const t of data.tasks) add("task", t.id, t.name, [t.done ? "Done" : date(t.dueDate), name(t.customerId)], [t.note]);
  for (const i of data.invoices) add("invoice", i.id, i.name, [i.billTo, cash(invoiceTotal(i)), i.status], i.items.map((x) => x.description));
  for (const e of data.expenses) add("expense", e.id, e.name, [e.category, cash(e.amount), date(e.date)], [e.note]);
  for (const p of data.products) add("product", p.id, p.name, [cash(p.price), p.stock === null ? "Service" : `${p.stock} in stock`]);
  return hits;
}
