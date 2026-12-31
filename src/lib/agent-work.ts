// The agent's tools for tasks, products, invoices and expenses. Reads answer at once;
// every change is only a proposal for the visitor to approve.
import { amountArg, date, fail, one, option, Outcome, Args, Field, required, str, unused } from "./agent-args";
import { customerName, findByName, money, newId, norm } from "./data";
import { invoiceChanges, invoiceState, invoiceTotal, MAX_ITEMS, newInvoice, totalOwed, daysLate } from "./invoices";
import { EVERY, setRepeat } from "./repeat";
import { Change, Data, Expense, Invoice, INVOICE_STATUSES, InvoiceItem, Product, Task } from "./types";

type Rows = [string, string][];
const added = (rows: Rows): Field[] => rows.map(([label, after]) => ({ label, after: after || "(empty)" }));
function diff(before: Rows, after: Rows): Field[] {
  const fields = after.map(([label, value], i) => ({ label, before: before[i][1] || "(empty)", after: value || "(empty)" })).filter((f) => f.before !== f.after);
  return fields.length ? fields : fail("Nothing would change: the record already has those values.");
}
const proposal = (title: string, heading: string, fields: Field[], changes: Change[], destructive?: boolean): Outcome => ({
  proposal: { title, sections: [{ heading, fields }], changes, ...(destructive && { destructive }) },
});

const describeTask = (data: Data, t: Task): Rows => [
  ["Task", t.name],
  ["Due date", t.dueDate],
  ["Note", t.note],
  ["Customer", customerName(data, t.customerId)],
  ["Deal", data.deals.find((d) => d.id === t.dealId)?.name ?? ""],
  ["Repeats", t.repeat ? `${t.repeat.every}${t.repeat.paused ? " (paused)" : ""}` : ""],
  ["Done", t.done ? "Yes" : "No"],
];
const count = (n: number | null) => (n === null ? "" : String(n));
const describeProduct = (data: Data, p: Product): Rows => [
  ["Name", p.name],
  ["Price", p.price === null ? "" : money(p.price, data.currency)],
  ["In stock", p.stock === null ? "Not counted" : String(p.stock)],
  ["Warn at", count(p.low)],
];
const describeInvoice = (data: Data, i: Invoice): Rows => [
  ["Invoice number", i.name],
  ["Customer", i.billTo],
  ["Items", i.items.map((x) => `${x.quantity} × ${x.description} at ${money(x.price, data.currency)}`).join("; ")],
  ["Total", money(invoiceTotal(i), data.currency)],
  ["Issue date", i.issueDate],
  ["Due date", i.dueDate],
  ["Status", i.status],
  ["Date paid", i.paidDate ?? ""],
  ["Repeats", i.repeat ? `${i.repeat.every}${i.repeat.paused ? " (paused)" : ""}` : ""],
];
const describeExpense = (data: Data, e: Expense): Rows => [
  ["Amount", money(e.amount, data.currency)],
  ["Date", e.date],
  ["Category", e.category],
  ["Note", e.note],
];

/** A new or changed invoice, with what it does to stock spelled out on the card. */
function invoiceProposal(data: Data, title: string, fields: Field[], before: Invoice | undefined, after: Invoice | undefined, destructive?: boolean): Outcome {
  const { changes, short } = invoiceChanges(data, before, after);
  const stock = changes.flatMap((c) =>
    c.op === "save" && c.kind === "product" ? [{ label: c.record.name, before: String(data.products.find((p) => p.id === c.record.id)!.stock), after: String(c.record.stock) }] : [],
  );
  const sections = [{ heading: destructive ? "This invoice will be permanently removed" : "Invoice", fields }];
  if (stock.length) sections.push({ heading: short.length ? "Stock. Warning: there is not enough" : "Stock", fields: stock });
  return { proposal: { title, sections, changes, ...(destructive && { destructive }) } };
}

function number(args: Args, key: string): number | undefined {
  const v = args[key];
  if (v === undefined || v === null) return undefined;
  if (typeof v !== "number" || !Number.isFinite(v) || Math.abs(v) > 1e9) return fail(`${key} must be a number`);
  return v;
}

function items(data: Data, raw: unknown): InvoiceItem[] {
  if (!Array.isArray(raw) || !raw.length || raw.length > MAX_ITEMS) return fail(`items must be a list of 1 to ${MAX_ITEMS} items. Ask the visitor what was sold.`);
  return raw.map((x) => {
    const item = (x && typeof x === "object" ? x : {}) as Args;
    const wanted = str(item, "product_name");
    const product = wanted ? one(data.products, wanted, "product") : undefined;
    const description = str(item, "description") || product?.name || fail("Every item needs a description or a product_name.");
    const quantity = number(item, "quantity") ?? 1;
    const price = number(item, "price") ?? product?.price ?? fail(`What is the price of "${description}"? Ask the visitor.`);
    if (!(quantity > 0) || price < 0) return fail("Quantities must be above zero and prices not below zero.");
    return { description, quantity, price, ...(product && { productId: product.id }) };
  });
}

function findExpense(data: Data, args: Args): Expense {
  const words = norm(required(args, "match"));
  const on = date(args, "match_date");
  const found = data.expenses.filter((e) => `${e.category} ${e.note}`.toLowerCase().includes(words) && (!on || e.date === on));
  if (found.length === 1) return found[0];
  if (!found.length) return fail("No expense matches that.");
  return fail(`Several expenses match: ${found.slice(0, 5).map((e) => `${e.name} on ${e.date}`).join("; ")}. Ask which one, then give match_date.`);
}

/** Returns null for a tool that is not one of these. */
export function runWork(data: Data, name: string, args: Args, today: string): Outcome | null {
  const linked = (old: { customerId: string; dealId: string }) => {
    const customer = str(args, "customer_name");
    const deal = str(args, "deal_name");
    return {
      customerId: customer === undefined ? old.customerId : customer ? one(data.customers, customer, "customer").id : "",
      dealId: deal === undefined ? old.dealId : deal ? one(data.deals, deal, "deal").id : "",
    };
  };
  const repeated = (old: Task | Invoice | undefined, from: string) => {
    const every = args.repeat === "none" ? "" : option(args, "repeat", EVERY);
    if (every === undefined) return old?.repeat;
    if (every && !from) return fail("A repeating task needs a due date.");
    return setRepeat(old?.repeat, every, from, false, today);
  };

  switch (name) {
    case "unpaid_invoices": {
      const unpaid = data.invoices.filter((i) => i.status === "Unpaid").sort((a, b) => a.dueDate.localeCompare(b.dueDate));
      return {
        result: {
          total_owed: money(totalOwed(data), data.currency),
          unpaid: unpaid.length,
          invoices: unpaid.slice(0, 30).map((i) => ({ number: i.name, customer: i.billTo, total: money(invoiceTotal(i), data.currency), due: i.dueDate, state: invoiceState(i, today), days_late: daysLate(i, today) })),
        },
      };
    }
    case "add_task": {
      const dueDate = date(args, "due_date") ?? "";
      const record: Task = { id: newId(), name: required(args, "name"), note: str(args, "note") ?? "", dueDate, done: false, ...linked({ customerId: "", dealId: "" }), repeat: repeated(undefined, dueDate) };
      return proposal(`Add task "${record.name}"`, "New task", added(describeTask(data, record)), [{ op: "save", kind: "task", record }]);
    }
    case "update_task": {
      const wanted = required(args, "name");
      const open = data.tasks.filter((t) => !t.done);
      const old = one(findByName(open, wanted).length ? open : data.tasks, wanted, "task");
      const dueDate = date(args, "due_date") ?? old.dueDate;
      const done = typeof args.done === "boolean" ? args.done : old.done;
      const record: Task = { ...old, name: str(args, "new_name") || old.name, note: str(args, "note") ?? old.note, dueDate, done, ...linked(old), repeat: repeated(old, dueDate) };
      return proposal(`Update task "${old.name}"`, "Changes", diff(describeTask(data, old), describeTask(data, record)), [{ op: "save", kind: "task", record }]);
    }
    case "add_product": {
      const stock = number(args, "stock") ?? null;
      const record: Product = { id: newId(), name: required(args, "name"), price: amountArg(args, "price") ?? null, stock, low: stock === null ? null : (amountArg(args, "low_stock_level") ?? null) };
      unused(data.products, record.name, "product");
      return proposal(`Add product "${record.name}"`, "New product", added(describeProduct(data, record)), [{ op: "save", kind: "product", record }]);
    }
    case "update_product": {
      const old = one(data.products, required(args, "name"), "product");
      const price = amountArg(args, "price");
      const low = amountArg(args, "low_stock_level");
      const record: Product = { ...old, name: str(args, "new_name") || old.name, price: price ?? old.price, stock: number(args, "stock") ?? old.stock, low: low ?? old.low };
      unused(data.products, record.name, "product", old.id);
      return proposal(`Update product "${old.name}"`, "Changes", diff(describeProduct(data, old), describeProduct(data, record)), [{ op: "save", kind: "product", record }]);
    }
    case "add_invoice": {
      const customer = one(data.customers, required(args, "customer_name"), "customer");
      const base = newInvoice(data, date(args, "issue_date") || today);
      const record: Invoice = { ...base, customerId: customer.id, billTo: customer.name, items: items(data, args.items), dueDate: date(args, "due_date") || base.dueDate };
      if (record.dueDate < record.issueDate) return fail("The due date is before the issue date.");
      record.repeat = repeated(undefined, record.issueDate);
      return invoiceProposal(data, `Add invoice ${record.name} for "${customer.name}"`, added(describeInvoice(data, record)), undefined, record);
    }
    case "update_invoice": {
      const old = one(data.invoices, required(args, "number"), "invoice");
      const status = option(args, "status", INVOICE_STATUSES) ?? old.status;
      const paidDate = status === "Paid" ? date(args, "paid_date") || old.paidDate || today : undefined;
      const record: Invoice = { ...old, status, paidDate, dueDate: date(args, "due_date") || old.dueDate, repeat: repeated(old, old.issueDate) };
      return invoiceProposal(data, `Update invoice ${old.name}`, diff(describeInvoice(data, old), describeInvoice(data, record)), old, record);
    }
    case "add_expense": {
      const spent = amountArg(args, "amount");
      if (!spent) return fail("amount is required. Ask the visitor for it.");
      const category = str(args, "category") || "Other";
      const note = str(args, "note") ?? "";
      const record: Expense = { id: newId(), name: note || category, amount: spent, date: date(args, "date") || today, category, note };
      return proposal(`Add expense of ${money(spent, data.currency)}`, "New expense", added(describeExpense(data, record)), [{ op: "save", kind: "expense", record }]);
    }
    case "update_expense": {
      const old = findExpense(data, args);
      const category = str(args, "category") || old.category;
      const note = str(args, "note") ?? old.note;
      const record: Expense = { ...old, category, note, name: note || category, amount: amountArg(args, "amount") || old.amount, date: date(args, "date") || old.date };
      return proposal(`Update expense "${old.name}"`, "Changes", diff(describeExpense(data, old), describeExpense(data, record)), [{ op: "save", kind: "expense", record }]);
    }
    case "delete_item": {
      const type = option(args, "type", ["task", "product", "invoice", "expense"] as const) ?? fail("type is required");
      if (type === "expense") {
        const old = findExpense(data, args);
        return proposal(`Delete expense "${old.name}"`, "This record will be permanently removed", added(describeExpense(data, old)), [{ op: "delete", kind: type, id: old.id }], true);
      }
      const wanted = required(args, "match");
      if (type === "invoice") {
        const old = one(data.invoices, wanted, type);
        return invoiceProposal(data, `Delete invoice ${old.name}`, added(describeInvoice(data, old)), old, undefined, true);
      }
      const old = type === "task" ? one(data.tasks, wanted, type) : one(data.products, wanted, type);
      const rows = type === "task" ? describeTask(data, old as Task) : describeProduct(data, old as Product);
      return proposal(`Delete ${type} "${old.name}"`, "This record will be permanently removed", added(rows), [{ op: "delete", kind: type, id: old.id }], true);
    }
    default:
      return null;
  }
}
