// Quotes. Pure logic: every amount comes from what the visitor typed. Nothing is filled in or added on top.
import { addDays, isValidDate } from "./data";

export type Line = { description: string; quantity: string; price: string }; // as typed
export type Quote = { business: string; contact: string; date: string; validDays: string; lines: Line[] };

export const MAX_LINES = 30;
export const emptyLine = (description = ""): Line => ({ description, quantity: "1", price: "" });

/** Line 1 of a quote that has not been edited yet: the deal itself. */
export const dealLine = (deal: { name: string; value: number | null }): Line => ({ description: deal.name.slice(0, 200), quantity: "1", price: deal.value === null ? "" : String(deal.value) });

const number = (s: string) => (s.trim() === "" || !Number.isFinite(Number(s)) || Number(s) < 0 ? null : Number(s));

/** null until both the quantity and the price are filled in. Rounded to cents. */
export function lineTotal(line: Line): number | null {
  const quantity = number(line.quantity);
  const price = number(line.price);
  return quantity === null || price === null ? null : Math.round(quantity * price * 100) / 100;
}

/** Lines that have something written on them. */
export const usedLines = (q: Quote) => q.lines.filter((l) => l.description.trim() || l.price.trim());

export const quoteTotal = (q: Quote) => Math.round(usedLines(q).reduce((s, l) => s + (lineTotal(l) ?? 0), 0) * 100) / 100;

/** What is still needed before the quote can be printed. */
export function missing(q: Quote): string[] {
  const out: string[] = [];
  if (!q.business.trim()) out.push("your business name");
  if (!q.contact.trim()) out.push("your contact details");
  const lines = usedLines(q);
  if (!lines.length) out.push("at least one line");
  if (lines.some((l) => !l.description.trim() || lineTotal(l) === null)) out.push("a description, quantity and price on every line");
  if (!isValidDate(q.date)) out.push("the date");
  if (validUntil(q) === null) out.push("how many days it is valid");
  return out;
}

export function validUntil(q: Quote): string | null {
  const days = number(q.validDays);
  return days === null || !Number.isInteger(days) || days < 1 || days > 3650 || !isValidDate(q.date) ? null : addDays(q.date, days);
}

/** Accepts a saved quote only if it has the expected shape. */
export function parseQuote(raw: unknown): Quote | null {
  const q = raw as Quote;
  const str = (v: unknown) => typeof v === "string";
  if (!q || !str(q.business) || !str(q.contact) || !str(q.date) || !str(q.validDays) || !Array.isArray(q.lines)) return null;
  return q.lines.every((l) => l && str(l.description) && str(l.quantity) && str(l.price)) ? q : null;
}
