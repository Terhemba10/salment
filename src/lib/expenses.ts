// Expenses, and sales minus expenses. Pure logic.
import { Range, salesReport } from "./report";
import { Data } from "./types";

export const CATEGORIES = ["Stock", "Rent", "Wages", "Travel", "Utilities", "Equipment", "Marketing", "Other"];
const cents = (n: number) => Math.round(n * 100) / 100;

export const expensesIn = (data: Data, { from, to }: Range) => data.expenses.filter((e) => e.date >= from && e.date <= to);
export const expenseTotal = (list: { amount: number }[]) => cents(list.reduce((s, e) => s + e.amount, 0));

export type Balance = { key: string; sales: number; expenses: number; left: number };

/** Sales (won deals) and expenses for each month of a range. */
export function monthlyBalance(data: Data, range: Range): Balance[] {
  const within = expensesIn(data, range);
  return salesReport(data, range, range).months.map((m) => {
    const expenses = expenseTotal(within.filter((e) => e.date.startsWith(m.key)));
    return { key: m.key, sales: m.total, expenses, left: cents(m.total - expenses) };
  });
}

/** The same added up by quarter ("Q1 2027") or year. */
export function groupBalance(months: Balance[], by: "quarter" | "year"): Balance[] {
  const out = new Map<string, Balance>();
  for (const m of months) {
    const year = m.key.slice(0, 4);
    const key = by === "year" ? year : `Q${Math.ceil(Number(m.key.slice(5, 7)) / 3)} ${year}`;
    const at = out.get(key) ?? { key, sales: 0, expenses: 0, left: 0 };
    out.set(key, { key, sales: cents(at.sales + m.sales), expenses: cents(at.expenses + m.expenses), left: cents(at.left + m.left) });
  }
  return [...out.values()];
}
