// The one-tap questions on the Today page. Answered from the records alone: no AI, nothing sent anywhere.
import { customerName, dueTodayDeals, money, overdueDeals, shortDate, todayISO } from "./data";
import { Details } from "./details";
import { isOn } from "./features";
import { invoiceState, invoiceTotal, totalOwed } from "./invoices";
import { lowStock } from "./products";
import { calendarPeriod, salesReport } from "./report";
import { tasksIn } from "./tasks";
import { Data } from "./types";

export const QUESTIONS = {
  owed: "Who owes me money?",
  today: "What must I do today?",
  sold: "How much did I sell this month?",
  stock: "What’s running out of stock?",
} as const;
export type Question = keyof typeof QUESTIONS;

/** Only those whose features are turned on. */
export function questionsFor(details: Pick<Details, "hidden"> | null): Question[] {
  const on: Record<Question, boolean> = {
    owed: isOn(details, "invoices"),
    today: isOn(details, "tasks") || isOn(details, "deals"),
    sold: isOn(details, "deals"),
    stock: isOn(details, "products"),
  };
  return (Object.keys(QUESTIONS) as Question[]).filter((q) => on[q]);
}

export type Answer = { summary: string; lines: string[]; href: string; link: string };

export function answerQuestion(data: Data, details: Pick<Details, "hidden"> | null, question: Question, today = todayISO()): Answer {
  const cash = (n: number | null) => money(n, data.currency);
  if (question === "owed") {
    const unpaid = data.invoices.filter((i) => i.status === "Unpaid").sort((a, b) => a.dueDate.localeCompare(b.dueDate));
    return {
      summary: unpaid.length ? `You are owed ${cash(totalOwed(data))}.` : "Nobody owes you money on an invoice.",
      lines: unpaid.map((i) => `${i.billTo}: ${cash(invoiceTotal(i))} (${i.name}, ${invoiceState(i, today) === "Overdue" ? "was due" : "due"} ${shortDate(i.dueDate, today)})`),
      href: "/invoices",
      link: "Open invoices",
    };
  }
  if (question === "today") {
    const tasks = isOn(details, "tasks") ? [...tasksIn(data, "Overdue", today), ...tasksIn(data, "Today", today)] : [];
    const calls = isOn(details, "deals") ? [...overdueDeals(data, today), ...dueTodayDeals(data, today)] : [];
    const lines = [
      ...tasks.map((t) => `Task: ${t.name}${t.dueDate < today ? ` (overdue since ${shortDate(t.dueDate, today)})` : ""}`),
      ...calls.map((d) => `Follow up: ${d.name}${customerName(data, d.customerId) ? `, ${customerName(data, d.customerId)}` : ""}${d.nextStep ? ` (${d.nextStep})` : ""}`),
    ];
    return { summary: lines.length ? `${lines.length} ${lines.length === 1 ? "thing" : "things"} to do.` : "Nothing is due today.", lines, href: isOn(details, "tasks") ? "/tasks" : "/deals", link: isOn(details, "tasks") ? "Open tasks" : "Open deals" };
  }
  if (question === "sold") {
    const month = calendarPeriod(Number(today.slice(0, 4)), `m${Number(today.slice(5, 7))}`);
    const report = salesReport(data, month.range, month.before);
    return {
      summary: report.count ? `You sold ${cash(report.total)} this month.` : "No sales yet this month.",
      lines: report.deals.map((d) => `${d.name}: ${cash(d.value)}`),
      href: isOn(details, "reports") ? "/reports" : "/deals",
      link: isOn(details, "reports") ? "Open reports" : "Open deals",
    };
  }
  const low = lowStock(data);
  return {
    summary: low.length ? `${low.length} ${low.length === 1 ? "product is" : "products are"} running out.` : "Nothing is running out.",
    lines: low.map((p) => `${p.name}: ${p.stock} left`),
    href: "/products",
    link: "Open products",
  };
}
