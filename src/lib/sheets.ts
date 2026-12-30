// Spreadsheets chosen in the chat. Everything in them is data: it is shown, converted and checked, never obeyed.
import Papa from "papaparse";
import { COLUMNS, MAX_ROWS } from "./csv";
import { norm } from "./data";
import { Kind } from "./types";

export const MAX_SHEET_BYTES = 2_000_000;
export const MAX_SHEET_COLUMNS = 50;

export type Sheet = { name: string; rows: string[][] }; // the first row is the header

/** Cells as text. Excel dates become YYYY-MM-DD; text that looks like a date is left exactly as it is. */
export function cellText(v: unknown): string {
  if (v === null || v === undefined) return "";
  if (v instanceof Date) return Number.isNaN(v.getTime()) ? "" : v.toISOString().slice(0, 10);
  return String(v).trim();
}

export const tidy = (rows: unknown[][]): string[][] => rows.map((r) => r.map(cellText)).filter((r) => r.some(Boolean));

/** Why a sheet cannot be used, or "". */
export function sheetProblem(sheet: Sheet): string {
  if (sheet.rows.length < 2) return "This sheet needs a header row and at least one row under it.";
  if (sheet.rows.length - 1 > MAX_ROWS) return `This sheet has more than ${MAX_ROWS} rows. Split it into smaller files.`;
  if (sheet.rows.some((r) => r.length > MAX_SHEET_COLUMNS)) return `This sheet has more than ${MAX_SHEET_COLUMNS} columns. Remove the ones you do not need.`;
  return "";
}

export const sheetCsv = (sheet: Sheet) => Papa.unparse(sheet.rows);

const NAMES: Record<string, string[]> = {
  name: ["name", "full name"],
  status: ["status"],
  industry: ["industry", "sector", "type of business"],
  email: ["email", "e-mail", "email address", "mail"],
  phone: ["phone", "telephone", "mobile", "phone number", "tel"],
  job_title: ["job title", "title", "role", "position"],
  customers: ["customers", "customer", "company", "organisation", "organization", "account", "client"],
  stage: ["stage", "status", "pipeline stage"],
  value: ["value", "amount", "deal value", "price", "total"],
  follow_up_date: ["follow up date", "follow up", "next follow up", "due date", "due"],
  next_step: ["next step", "next action", "action"],
  customer: ["customer", "company", "organisation", "organization", "account", "client"],
  contacts: ["contacts", "contact", "contact name"],
  date_won: ["date won", "won date", "won on", "close date"],
};
// What the name column is often called, for each kind of record.
const NAME_OF: Record<Kind, string[]> = {
  customer: ["customer", "customer name", "company", "company name", "organisation", "organization", "account", "client"],
  contact: ["contact", "contact name", "person"],
  deal: ["deal", "deal name", "opportunity", "title", "project"],
};

/** For each column, the field it looks like, or "" to leave it out. No field is suggested twice. */
export function suggestMapping(kind: Kind, headers: string[]): string[] {
  const plain = headers.map((h) => norm(h).replace(/[_-]+/g, " ").replace(/\s+/g, " ").trim());
  const out = headers.map(() => "");
  for (const field of COLUMNS[kind]) {
    const wanted = field === "name" ? [...NAME_OF[kind], ...NAMES.name] : NAMES[field];
    for (const word of wanted.map((w) => w.replace(/-/g, " "))) {
      const at = plain.findIndex((h, i) => h === word && !out[i]);
      if (at >= 0) {
        out[at] = field;
        break;
      }
    }
  }
  return out;
}

/** The sheet with its columns renamed to ours, ready for the same checks as a CSV import. */
export function mappedCsv(sheet: Sheet, mapping: string[]): string {
  const used = mapping.flatMap((field, i) => (field ? [{ field, i }] : []));
  return Papa.unparse({ fields: used.map((u) => u.field), data: sheet.rows.slice(1).map((r) => used.map((u) => r[u.i] ?? "")) });
}
