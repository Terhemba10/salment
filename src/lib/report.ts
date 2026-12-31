// The sales report. The Reports page and the agent both use this, so they always agree.
// "Sales" means the value of Won deals, counted by the date won.
import { addDays, isValidDate } from "./data";
import { invoiceTotal } from "./invoices";
import { Data, Deal } from "./types";

export const MONTH_NAMES = ["January", "February", "March", "April", "May", "June", "July", "August", "September", "October", "November", "December"];
export const MAX_MONTHS = 120;

export type Period = "year" | "q1" | "q2" | "q3" | "q4" | `m${number}`;
export type Range = { from: string; to: string }; // both days included

const pad = (n: number) => String(n).padStart(2, "0");
const lastDay = (year: number, month: number) => new Date(Date.UTC(year, month, 0)).getUTCDate();

/** Whole months, counted from January of the year; 0 and below, or above 12, run into other years. */
function months(year: number, first: number, count: number): Range {
  const at = (month: number) => {
    const index = year * 12 + month - 1;
    return { y: Math.floor(index / 12), m: (((index % 12) + 12) % 12) + 1 };
  };
  const a = at(first);
  const b = at(first + count - 1);
  return { from: `${a.y}-${pad(a.m)}-01`, to: `${b.y}-${pad(b.m)}-${pad(lastDay(b.y, b.m))}` };
}

const span = (period: Period): [number, number] =>
  period === "year" ? [1, 12] : period[0] === "q" ? [Number(period[1]) * 3 - 2, 3] : [Number(period.slice(1)), 1];

/** A year, quarter or month, and the one before it. */
export function calendarPeriod(year: number, period: Period): { range: Range; before: Range } {
  const [first, count] = span(period);
  return { range: months(year, first, count), before: months(year, first - count, count) };
}

/** A from–to range, and the same number of days just before it. Null if it is not usable. */
export function customPeriod(from: string, to: string): { range: Range; before: Range } | null {
  if (!isValidDate(from) || !isValidDate(to) || from > to || from < "1900" || to > "3000") return null;
  const count = (Number(to.slice(0, 4)) - Number(from.slice(0, 4))) * 12 + Number(to.slice(5, 7)) - Number(from.slice(5, 7)) + 1;
  if (count > MAX_MONTHS) return null;
  const days = Math.round((Date.parse(to) - Date.parse(from)) / 86_400_000) + 1;
  return { range: { from, to }, before: { from: addDays(from, -days), to: addDays(from, -1) } };
}

const won = (data: Data) => data.deals.filter((d) => d.stage === "Won");
const dated = (d: Deal) => isValidDate(d.wonDate ?? "");
const within = (data: Data, { from, to }: Range) =>
  won(data)
    .filter((d) => dated(d) && d.wonDate! >= from && d.wonDate! <= to)
    .sort((a, b) => a.wonDate!.localeCompare(b.wonDate!));
const sum = (deals: Deal[]) => Math.round(deals.reduce((s, d) => s + (d.value ?? 0), 0) * 100) / 100;

/** Money from paid invoices, counted by the date paid. Not part of sales, which are won deals. */
export function moneyReceived(data: Data, { from, to }: Range) {
  const paid = data.invoices.filter((i) => i.status === "Paid" && !!i.paidDate && i.paidDate >= from && i.paidDate <= to);
  return { total: Math.round(paid.reduce((s, i) => s + invoiceTotal(i), 0) * 100) / 100, count: paid.length };
}

export type MonthSales = { key: string; total: number; count: number }; // key is YYYY-MM

export function salesReport(data: Data, range: Range, before: Range) {
  const deals = within(data, range);
  const total = sum(deals);
  const priced = deals.filter((d) => d.value !== null).length;

  const byMonth: MonthSales[] = [];
  for (let key = range.from.slice(0, 7); key <= range.to.slice(0, 7) && byMonth.length < MAX_MONTHS; ) {
    const inMonth = deals.filter((d) => d.wonDate!.startsWith(key));
    byMonth.push({ key, total: sum(inMonth), count: inMonth.length });
    const [y, m] = key.split("-").map(Number);
    key = m === 12 ? `${y + 1}-01` : `${y}-${pad(m + 1)}`;
  }
  const best = byMonth.reduce<MonthSales | null>((top, m) => (m.total > (top?.total ?? 0) ? m : top), null);

  const previous = sum(within(data, before));
  return {
    deals,
    total,
    count: deals.length,
    average: priced ? total / priced : null,
    unpriced: deals.length - priced,
    months: byMonth,
    best,
    previous,
    change: Math.round((total - previous) * 100) / 100,
    percent: previous ? ((total - previous) / previous) * 100 : null,
    undated: won(data).filter((d) => !dated(d)),
  };
}

export const monthLabel = (key: string) => `${MONTH_NAMES[Number(key.slice(5, 7)) - 1]} ${key.slice(0, 4)}`;

/** The years worth offering: from the first sale to this year. */
export function reportYears(data: Data, today: string): number[] {
  const years = [...won(data).filter(dated).map((d) => d.wonDate!), ...data.expenses.map((e) => e.date), ...data.invoices.flatMap((i) => (i.status === "Paid" && i.paidDate ? [i.paidDate] : []))].map((d) => Number(d.slice(0, 4)));
  const now = Number(today.slice(0, 4));
  const first = Math.max(1900, Math.min(now - 1, ...years));
  const last = Math.min(3000, Math.max(now, ...years));
  return Array.from({ length: last - first + 1 }, (_, i) => last - i);
}

/** How sales compare with the monthly target over a number of months. */
export function targetProgress(total: number, monthly: number, months: number) {
  const goal = Math.round(monthly * months * 100) / 100;
  return { goal, percent: Math.round((total / goal) * 100), left: Math.max(0, Math.round((goal - total) * 100) / 100) };
}
