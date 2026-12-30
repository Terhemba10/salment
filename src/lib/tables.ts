// Tables shown in the chat. The AI only says which one it wants: every figure comes from the records.
import { contactNames, customerName, dueTodayDeals, findByName, isOpen, overdueDeals, pipeline, upcomingDeals } from "./data";
import { calendarPeriod, monthLabel, salesReport } from "./report";
import { Data, Deal, Stage, Status } from "./types";

export type Cell = string | number | null;
export type ColumnKind = "text" | "money" | "count" | "date";
export type ChatTable = { title: string; currency: string; columns: { label: string; kind: ColumnKind }[]; rows: Cell[][]; total?: Cell[]; more?: number };

export const TABLE_VIEWS = ["deals", "deals_by_customer", "deals_by_stage", "customers", "contacts", "follow_ups", "sales_by_month"] as const;
export const DEAL_FILTERS = ["all", "open", "won", "lost"] as const;
export const MAX_TABLE_ROWS = 200; // the saved chat has a size limit; totals still count every row

export type TableQuery = {
  view: (typeof TABLE_VIEWS)[number];
  filter?: (typeof DEAL_FILTERS)[number];
  stage?: Stage;
  status?: Status;
  customer?: string;
  year?: number;
};

const column = (label: string, kind: ColumnKind = "text") => ({ label, kind });
const cents = (n: number) => Math.round(n * 100) / 100;
const worth = (deals: Deal[]) => cents(deals.reduce((s, d) => s + (d.value ?? 0), 0));

/** Money and count columns are added up; the first column says how many rows there are. */
function totals(columns: ChatTable["columns"], rows: Cell[][]): Cell[] | undefined {
  if (rows.length < 2 || !columns.some((c) => c.kind === "money" || c.kind === "count")) return undefined;
  return columns.map((c, i) =>
    i === 0 ? `Total (${rows.length})` : c.kind === "money" || c.kind === "count" ? cents(rows.reduce((s, r) => s + (Number(r[i]) || 0), 0)) : null,
  );
}

export function buildTable(data: Data, q: TableQuery, today: string): ChatTable {
  const customer = q.customer ? findByName(data.customers, q.customer)[0] : undefined;
  if (q.customer && !customer) throw new Error(`No customer is called "${q.customer}".`);
  const deals = data.deals.filter(
    (d) =>
      (!customer || d.customerId === customer.id) &&
      (!q.stage || d.stage === q.stage) &&
      (!q.filter || q.filter === "all" || (q.filter === "open" ? isOpen(d) : d.stage.toLowerCase() === q.filter)),
  );
  const which = [q.filter && q.filter !== "all" ? q.filter : "", q.stage ? `at ${q.stage}` : "", customer ? `for ${customer.name}` : ""].filter(Boolean).join(" ");
  const named = (what: string) => `${what}${which ? ` (${which})` : ""}`;

  let title: string;
  let columns: ChatTable["columns"];
  let rows: Cell[][];
  switch (q.view) {
    case "deals":
      title = named("Deals");
      columns = [column("Deal"), column("Customer"), column("Stage"), column("Value", "money"), column("Follow-up", "date")];
      rows = deals.map((d) => [d.name, customerName(data, d.customerId), d.stage, d.value, d.followUpDate]);
      break;
    case "deals_by_customer": {
      title = named("Deals by customer");
      columns = [column("Customer"), column("Deals", "count"), column("Total value", "money")];
      const groups = [...data.customers, { id: "", name: "No customer" }].map((c) => ({ name: c.name, own: deals.filter((d) => d.customerId === c.id) }));
      rows = groups.filter((g) => g.own.length).map((g) => [g.name, g.own.length, worth(g.own)]);
      rows.sort((a, b) => Number(b[2]) - Number(a[2]));
      break;
    }
    case "deals_by_stage":
      title = named("Deals by stage");
      columns = [column("Stage"), column("Deals", "count"), column("Total value", "money")];
      rows = pipeline({ ...data, deals }).map((s) => [s.stage, s.count, cents(s.total)]);
      break;
    case "customers":
      title = q.status ? `Customers (${q.status})` : "Customers";
      columns = [column("Customer"), column("Status"), column("Industry"), column("Deals", "count"), column("Total deal value", "money")];
      rows = data.customers
        .filter((c) => !q.status || c.status === q.status)
        .map((c) => {
          const own = data.deals.filter((d) => d.customerId === c.id);
          return [c.name, c.status, c.industry, own.length, worth(own)];
        });
      break;
    case "contacts":
      title = customer ? `Contacts for ${customer.name}` : "Contacts";
      columns = [column("Contact"), column("Job title"), column("Email"), column("Phone"), column("Customers")];
      rows = data.contacts
        .filter((c) => !customer || c.customerIds.includes(customer.id))
        .map((c) => [c.name, c.jobTitle, c.email, c.phone, c.customerIds.map((i) => customerName(data, i)).filter(Boolean).join(", ")]);
      break;
    case "follow_ups": {
      title = "Follow-ups: overdue and the next 7 days";
      columns = [column("Deal"), column("Customer"), column("Follow-up", "date"), column("Next step"), column("Contacts"), column("Value", "money")];
      const scoped = { ...data, deals };
      rows = [...overdueDeals(scoped, today), ...dueTodayDeals(scoped, today), ...upcomingDeals(scoped, today)].map((d) => [
        d.name,
        customerName(data, d.customerId),
        d.followUpDate,
        d.nextStep,
        contactNames(data, d.contactIds).join(", "),
        d.value,
      ]);
      break;
    }
    case "sales_by_month": {
      const year = q.year ?? Number(today.slice(0, 4));
      const p = calendarPeriod(year, "year");
      title = `Sales by month, ${year}`;
      columns = [column("Month"), column("Deals won", "count"), column("Sales", "money")];
      rows = salesReport({ ...data, deals }, p.range, p.before).months.map((m) => [monthLabel(m.key), m.count, m.total]);
      break;
    }
  }
  const total = totals(columns, rows);
  return {
    title,
    currency: data.currency,
    columns,
    rows: rows.slice(0, MAX_TABLE_ROWS),
    ...(total ? { total } : {}),
    ...(rows.length > MAX_TABLE_ROWS ? { more: rows.length - MAX_TABLE_ROWS } : {}),
  };
}

const allRows = (t: ChatTable) => (t.total ? [...t.rows, t.total] : t.rows);

/** Tab-separated, for pasting into a spreadsheet, where a cell starting with = would run as a formula. */
export function tableText(t: ChatTable): string {
  const cell = (v: Cell) => {
    if (typeof v === "number") return String(v);
    const s = (v ?? "").replace(/[\t\r\n]+/g, " ");
    return /^[=+\-@]/.test(s.trimStart()) ? `'${s}` : s;
  };
  return [t.columns.map((c) => c.label), ...allRows(t)].map((r) => r.map(cell).join("\t")).join("\n");
}

/** Rows for an Excel file. Text is written as a text cell, which Excel never runs as a formula. */
export function excelRows(t: ChatTable) {
  const header = t.columns.map((c) => ({ value: c.label, type: String, fontWeight: "bold" as const }));
  const body = allRows(t).map((row, at) =>
    row.map((v, i) => {
      if (v === null || v === "") return null;
      const bold = t.total && at === t.rows.length ? ({ fontWeight: "bold" } as const) : {};
      return typeof v === "number"
        ? { value: v, type: Number, ...(t.columns[i].kind === "money" ? { format: "#,##0.00" } : {}), ...bold }
        : { value: v, type: String, ...bold };
    }),
  );
  return [header, ...body];
}
