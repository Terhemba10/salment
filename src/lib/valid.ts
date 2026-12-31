// Keeps only tasks, products, invoices and expenses that have the expected shape,
// so one bad row never hides the rest of someone's records.
import { Data, Expense, Invoice, Product, Task } from "./types";

const str = (v: unknown) => typeof v === "string";
const num = (v: unknown) => typeof v === "number" && Number.isFinite(v);
const orNull = (v: unknown) => v === null || num(v);
const repeat = (r: Task["repeat"]) => r === undefined || (["weekly", "monthly", "yearly"].includes(r?.every) && str(r.from) && num(r.made));

const task = (t: Task) => str(t.note) && str(t.dueDate) && typeof t.done === "boolean" && str(t.customerId) && str(t.dealId) && repeat(t.repeat);
const product = (p: Product) => orNull(p.price) && orNull(p.stock) && orNull(p.low);
const invoice = (i: Invoice) =>
  str(i.customerId) && str(i.billTo) && str(i.issueDate) && str(i.dueDate) && ["Unpaid", "Paid", "Cancelled"].includes(i.status) && repeat(i.repeat) &&
  Array.isArray(i.items) && i.items.every((x) => x && str(x.description) && num(x.quantity) && num(x.price));
const expense = (e: Expense) => num(e.amount) && str(e.date) && str(e.category) && str(e.note);

export function validExtras(d: Partial<Data>): Pick<Data, "tasks" | "products" | "invoices" | "expenses" | "retired"> {
  const keep = <T extends { id: string; name: string }>(list: T[] | undefined, ok: (r: T) => boolean) =>
    Array.isArray(list) ? list.filter((r) => r && str(r.id) && str(r.name) && ok(r)) : [];
  return { tasks: keep(d.tasks, task), products: keep(d.products, product), invoices: keep(d.invoices, invoice), expenses: keep(d.expenses, expense), retired: Array.isArray(d.retired) ? d.retired.filter((n) => typeof n === "string") : [] };
}
