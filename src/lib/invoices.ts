// Invoices. Pure logic: totals, what is owed, numbers, and the stock an invoice takes.
import { addDays, daysBetween, newId, norm, todayISO } from "./data";
import { Line, usedLines, lineTotal } from "./quote";
import { Change, Data, Invoice, InvoiceItem } from "./types";

export const MAX_ITEMS = 30;
const cents = (n: number) => Math.round(n * 100) / 100;

export const itemTotal = (i: InvoiceItem) => cents(i.quantity * i.price);
export const invoiceTotal = (i: Invoice) => cents(i.items.reduce((s, x) => s + itemTotal(x), 0));

export type InvoiceState = "Unpaid" | "Overdue" | "Paid" | "Cancelled";
export const invoiceState = (i: Invoice, today = todayISO()): InvoiceState => (i.status === "Unpaid" && i.dueDate < today ? "Overdue" : i.status);

export const INVOICE_FILTERS = ["All", "Unpaid", "Overdue", "Paid", "Cancelled"] as const;
export type InvoiceFilter = (typeof INVOICE_FILTERS)[number];

/** Newest first. "Unpaid" includes the overdue ones, as they are not paid either. */
export const invoicesIn = (data: Data, filter: InvoiceFilter, today = todayISO()) =>
  data.invoices
    .filter((i) => filter === "All" || (filter === "Unpaid" ? i.status === "Unpaid" : invoiceState(i, today) === filter))
    .sort((a, b) => b.issueDate.localeCompare(a.issueDate) || b.name.localeCompare(a.name));

export const totalOwed = (data: Data) => cents(data.invoices.filter((i) => i.status === "Unpaid").reduce((s, i) => s + invoiceTotal(i), 0));

/** One more than the highest number ever used. */
export function nextNumber(data: Data): string {
  const highest = Math.max(0, ...[...data.invoices.map((i) => i.name), ...data.retired].map((name) => Number(/(\d+)\s*$/.exec(name)?.[1] ?? 0)));
  return `INV-${String(highest + 1).padStart(4, "0")}`;
}

/** Why a number cannot be given to the invoice with this id, or "". */
export function numberProblem(data: Data, name: string, id: string): string {
  const same = (other: string) => norm(other) === norm(name);
  if (data.invoices.some((i) => i.id !== id && same(i.name))) return "That invoice number is already used.";
  return data.retired.some(same) ? "That number belonged to a deleted invoice, so it cannot be used again." : "";
}

/** How much of each product an invoice holds. A cancelled one holds nothing. */
function held(invoice: Invoice | undefined) {
  const out = new Map<string, number>();
  if (!invoice || invoice.status === "Cancelled") return out;
  for (const i of invoice.items) if (i.productId) out.set(i.productId, (out.get(i.productId) ?? 0) + i.quantity);
  return out;
}

/**
 * Everything to save when an invoice is added, edited, cancelled (after) or deleted (no after):
 * the invoice itself, and the stock of each product whose quantity on it changed. `short` names
 * the products that do not have enough.
 */
export function invoiceChanges(data: Data, before: Invoice | undefined, after: Invoice | undefined): { changes: Change[]; short: string[] } {
  const changes: Change[] = after ? [{ op: "save", kind: "invoice", record: after }] : before ? [{ op: "delete", kind: "invoice", id: before.id }] : [];
  const short: string[] = [];
  const was = held(before);
  const is = held(after);
  for (const id of new Set([...was.keys(), ...is.keys()])) {
    const product = data.products.find((p) => p.id === id);
    const taken = (is.get(id) ?? 0) - (was.get(id) ?? 0);
    if (!product || product.stock === null || !taken) continue;
    const stock = cents(product.stock - taken);
    if (stock < 0 && taken > 0) short.push(`${product.name}: ${product.stock} in stock, ${cents(Math.min(taken, -stock))} more needed`);
    changes.push({ op: "save", kind: "product", record: { ...product, stock } });
  }
  return { changes, short };
}

export const newInvoice = (data: Data, today = todayISO()): Invoice => ({
  id: newId(), name: nextNumber(data), customerId: "", billTo: "", items: [], issueDate: today, dueDate: addDays(today, 14), status: "Unpaid",
});

export const itemsFromQuote = (lines: Line[]): InvoiceItem[] =>
  usedLines({ business: "", contact: "", date: "", validDays: "", lines })
    .filter((l) => lineTotal(l) !== null)
    .slice(0, MAX_ITEMS)
    .map((l) => ({ description: l.description.trim(), quantity: Number(l.quantity), price: Number(l.price) }));

export const daysLate = (i: Invoice, today = todayISO()) => (invoiceState(i, today) === "Overdue" ? daysBetween(i.dueDate, today) : 0);
