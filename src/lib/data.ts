// Pure data logic: no browser APIs, so it can be tested on its own.
import { validNotes } from "./notes";
import { validExtras } from "./valid";
import { AnyKind, Change, Contact, CURRENCIES, Customer, Data, Deal, EXTRA_KINDS, STAGES, STATUSES } from "./types";

export const newId = () => crypto.randomUUID();
export const norm = (s: string) => s.trim().toLowerCase();
export const emptyData = (currency: Data["currency"] = "USD"): Data => ({ customers: [], contacts: [], deals: [], tasks: [], products: [], invoices: [], expenses: [], retired: [], currency });

export function listOf(data: Data, kind: AnyKind): { id: string; name: string }[] {
  return data[`${kind}s`];
}

export const findByName = <T extends { name: string }>(list: T[], name: string): T[] =>
  list.filter((r) => norm(r.name) === norm(name));

export function applyChanges(data: Data, changes: Change[]): Data {
  let next = data;
  for (const c of changes) {
    if (c.op === "save") {
      const key = `${c.kind}s` as const;
      const list = next[key] as { id: string }[];
      const exists = list.some((r) => r.id === c.record.id);
      next = { ...next, [key]: exists ? list.map((r) => (r.id === c.record.id ? c.record : r)) : [...list, c.record] };
    } else if (c.kind === "customer") {
      next = {
        ...next,
        customers: next.customers.filter((r) => r.id !== c.id),
        contacts: next.contacts.map((r) => ({ ...r, customerIds: r.customerIds.filter((i) => i !== c.id) })),
        deals: next.deals.map((r) => (r.customerId === c.id ? { ...r, customerId: "" } : r)),
        tasks: next.tasks.map((r) => (r.customerId === c.id ? { ...r, customerId: "" } : r)),
        invoices: next.invoices.map((r) => (r.customerId === c.id ? { ...r, customerId: "" } : r)),
      };
    } else if (c.kind === "contact") {
      next = {
        ...next,
        contacts: next.contacts.filter((r) => r.id !== c.id),
        deals: next.deals.map((r) => ({ ...r, contactIds: r.contactIds.filter((i) => i !== c.id) })),
      };
    } else if (c.kind === "deal") {
      next = {
        ...next,
        deals: next.deals.filter((r) => r.id !== c.id),
        tasks: next.tasks.map((r) => (r.dealId === c.id ? { ...r, dealId: "" } : r)),
      };
    } else {
      const key = `${c.kind}s` as const;
      next = { ...next, [key]: (next[key] as { id: string }[]).filter((r) => r.id !== c.id) };
    }
  }
  return next;
}

/** Remembers the number of every invoice that a change takes away, along with those already remembered. */
export function retireNumbers(before: Data, after: Data): Data {
  const kept = new Set(after.invoices.map((i) => i.id));
  const numbers = new Map<string, string>();
  for (const n of [...before.retired, ...after.retired, ...before.invoices.filter((i) => !kept.has(i.id)).map((i) => i.name)]) numbers.set(norm(n), n);
  return { ...after, retired: [...numbers.values()] };
}

/** What is linked to a customer, and what deleting the customer does to it. */
export function customerLinks(data: Data, id: string): { label: string; count: number; effect: string }[] {
  return [
    { label: "deal", count: data.deals.filter((d) => d.customerId === id).length, effect: "kept, but no longer linked to a customer" },
    { label: "contact", count: data.contacts.filter((c) => c.customerIds.includes(id)).length, effect: "kept, but no longer linked to this customer" },
    { label: "task", count: data.tasks.filter((t) => t.customerId === id).length, effect: "kept, but no longer linked to a customer" },
    { label: "invoice", count: data.invoices.filter((i) => i.customerId === id).length, effect: "kept, with the customer’s name still on them" },
  ];
}

export function customerDeleteWarning(data: Data, id: string): string {
  const customer = data.customers.find((c) => c.id === id);
  const lines = customerLinks(data, id).map((l) => `• ${l.count} ${l.label}${l.count === 1 ? "" : "s"}${l.count ? `: ${l.effect}` : ""}`);
  const notes = customer?.notes?.length ?? 0;
  if (notes) lines.push(`• ${notes} note${notes === 1 ? "" : "s"}: deleted with the customer`);
  return `Delete "${customer?.name}"? This cannot be undone.\n\nLinked to this customer:\n${lines.join("\n")}`;
}

export const isOpen = (d: Deal) => d.stage !== "Won" && d.stage !== "Lost";

/**
 * The date-won rule for a change someone makes: moving to Won dates the deal today unless a date was given,
 * a deal that was already Won keeps what it has (even nothing), and leaving Won clears it.
 */
export function withWonDate(before: Deal | undefined, after: Deal, today = todayISO()): Deal {
  const { wonDate, ...rest } = after;
  if (after.stage !== "Won") return rest;
  const date = wonDate || (before?.stage === "Won" ? "" : today);
  return date ? { ...rest, wonDate: date } : rest;
}

/** The visitor's local date as YYYY-MM-DD. */
export function todayISO(now = new Date()): string {
  const p = (n: number) => String(n).padStart(2, "0");
  return `${now.getFullYear()}-${p(now.getMonth() + 1)}-${p(now.getDate())}`;
}

export function isValidDate(s: string): boolean {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(s)) return false;
  const d = new Date(`${s}T00:00:00Z`);
  return !Number.isNaN(d.getTime()) && d.toISOString().slice(0, 10) === s;
}

/** Open deals whose follow-up date has arrived, oldest first. */
const dueBy = (data: Data, today: string) =>
  data.deals
    .filter((d) => isOpen(d) && d.followUpDate !== "" && d.followUpDate <= today)
    .sort((a, b) => a.followUpDate.localeCompare(b.followUpDate));

export const overdueDeals = (data: Data, today = todayISO()) => dueBy(data, today).filter((d) => d.followUpDate < today);
export const dueTodayDeals = (data: Data, today = todayISO()) => dueBy(data, today).filter((d) => d.followUpDate === today);

const MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];

/** A stored date as "27 Dec", with the year when it is not this year. For showing only. */
export function shortDate(iso: string, today = todayISO()): string {
  if (!isValidDate(iso)) return iso;
  const [year, month, day] = iso.split("-").map(Number);
  return `${day} ${MONTHS[month - 1]}${iso.slice(0, 4) === today.slice(0, 4) ? "" : ` ${year}`}`;
}

export const greeting = (hour: number) => (hour >= 5 && hour < 12 ? "Good morning" : hour >= 12 && hour < 18 ? "Good afternoon" : "Good evening");

/** The short line under each number on the dashboard, counted from the records. */
export function summaryLines(data: Data, today = todayISO()) {
  const open = data.deals.filter(isOpen);
  const unpriced = open.filter((d) => d.value === null).length;
  const undated = open.filter((d) => !d.followUpDate).length;
  const soon = upcomingDeals(data, today).length;
  const due = dueTodayDeals(data, today).length;
  const active = data.customers.filter((c) => c.status === "Active").length;
  const count = (n: number, word: string) => `${n} ${word}${n === 1 ? "" : "s"}`;
  return {
    pipeline: unpriced ? `${count(unpriced, "open deal")} without a value` : open.length ? `${soon} to follow up in the next 7 days` : "No open deals yet",
    open: undated ? `${undated} with no follow-up date` : open.length ? "All have a follow-up date" : "Add a deal to start",
    overdue: due ? `${due} ${due === 1 ? "needs" : "need"} a call today` : "Nothing more is due today",
    customers: data.customers.length ? `${active} active` : "Add your first customer",
  };
}

/** The first letters of the first and last words, leaving out the "Example" in sample names. */
export function initials(name: string): string {
  const words = name.split(/\s+/).filter((w) => /[\p{L}\p{N}]/u.test(w));
  const own = words.length > 1 && words[0] === "Example" ? words.slice(1) : words;
  const first = (w = "") => [...w.replace(/^[^\p{L}\p{N}]+/u, "")][0] ?? "";
  return (first(own[0]) + (own.length > 1 ? first(own.at(-1)) : "")).toUpperCase();
}

/** Whole days from one YYYY-MM-DD to a later one. */
export const daysBetween = (from: string, to: string) => Math.round((Date.parse(to) - Date.parse(from)) / 86_400_000);

/** YYYY-MM-DD a number of days after another. */
export function addDays(iso: string, days: number): string {
  const d = new Date(`${iso}T00:00:00Z`);
  d.setUTCDate(d.getUTCDate() + days);
  return d.toISOString().slice(0, 10);
}

/** Open deals to follow up after today, within the next 7 days, soonest first. */
export function upcomingDeals(data: Data, today = todayISO()) {
  const last = addDays(today, 7);
  return data.deals
    .filter((d) => isOpen(d) && d.followUpDate > today && d.followUpDate <= last)
    .sort((a, b) => a.followUpDate.localeCompare(b.followUpDate));
}

export const hasRecords = (data: Data) =>
  data.customers.length + data.contacts.length + data.deals.length + EXTRA_KINDS.reduce((n, k) => n + data[`${k}s`].length, 0) > 0;

/**
 * The records a visitor added themselves, without the made-up examples.
 * An example that one of their records is linked to comes too, so no link is lost.
 */
export function ownRecords(data: Data): Data {
  const own = (r: { id: string }) => !r.id.startsWith("ex-");
  const deals = data.deals.filter(own);
  const usedContacts = new Set(deals.flatMap((d) => d.contactIds));
  const contacts = data.contacts.filter((c) => own(c) || usedContacts.has(c.id));
  const { tasks, products, invoices, expenses } = data; // there are no example ones
  const usedCustomers = new Set([...deals.map((d) => d.customerId), ...contacts.flatMap((c) => c.customerIds), ...tasks.map((t) => t.customerId), ...invoices.map((i) => i.customerId)]);
  const customers = data.customers.filter((c) => own(c) || usedCustomers.has(c.id));
  return { customers, contacts, deals, tasks, products, invoices, expenses, retired: data.retired, currency: data.currency };
}

export const pipeline = (data: Data) =>
  STAGES.map((stage) => {
    const deals = data.deals.filter((d) => d.stage === stage);
    return { stage, count: deals.length, total: deals.reduce((s, d) => s + (d.value ?? 0), 0) };
  });

export const customerTotal = (data: Data, id: string) =>
  data.deals.filter((d) => d.customerId === id).reduce((s, d) => s + (d.value ?? 0), 0);

export const money = (value: number | null, currency: string) =>
  value === null ? "—" : new Intl.NumberFormat("en-US", { style: "currency", currency, maximumFractionDigits: 2 }).format(value);

export const customerName = (data: Data, id: string) => data.customers.find((c) => c.id === id)?.name ?? "";
export const contactNames = (data: Data, ids: string[]) =>
  ids.map((i) => data.contacts.find((c) => c.id === i)?.name).filter(Boolean) as string[];

/** Accepts saved data only if it has the expected shape. */
export function parseData(raw: unknown): Data | null {
  const d = raw as Data;
  const str = (v: unknown) => typeof v === "string";
  const ids = (v: unknown) => Array.isArray(v) && v.every(str);
  if (!d || !Array.isArray(d.customers) || !Array.isArray(d.contacts) || !Array.isArray(d.deals)) return null;
  const ok =
    d.customers.every((c: Customer) => c && str(c.id) && str(c.name) && STATUSES.includes(c.status) && str(c.industry) && validNotes(c.notes)) &&
    d.contacts.every((c: Contact) => c && str(c.id) && str(c.name) && str(c.email) && str(c.phone) && str(c.jobTitle) && ids(c.customerIds)) &&
    d.deals.every(
      (x: Deal) =>
        x && str(x.id) && str(x.name) && STAGES.includes(x.stage) && (x.value === null || Number.isFinite(x.value)) &&
        str(x.followUpDate) && str(x.nextStep) && str(x.customerId) && ids(x.contactIds) && (x.wonDate === undefined || str(x.wonDate)),
    );
  if (!ok) return null;
  return { ...d, ...validExtras(d), currency: CURRENCIES.includes(d.currency) ? d.currency : "USD" };
}
