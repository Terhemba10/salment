import Papa from "papaparse";
import { contactNames, customerName, findByName, isValidDate, newId, norm } from "./data";
import { phoneError } from "./phone";
import { Change, Data, Deal, Kind, STAGES, STATUSES } from "./types";

export const COLUMNS: Record<Kind, string[]> = {
  customer: ["name", "status", "industry"],
  contact: ["name", "email", "phone", "job_title", "customers"],
  deal: ["name", "stage", "value", "follow_up_date", "next_step", "customer", "contacts", "date_won"],
};

export const MAX_ROWS = 2000;

// Spreadsheet programs run cells starting with these as formulas.
const guard = (v: string) => (/^[=+\-@\t\r]/.test(v) ? `'${v}` : v);
const unguard = (v: string) => (/^'[=+\-@\t\r]/.test(v) ? v.slice(1) : v);

export function toCsv(data: Data, kind: Kind): string {
  const rows: string[][] =
    kind === "customer"
      ? data.customers.map((c) => [c.name, c.status, c.industry])
      : kind === "contact"
        ? data.contacts.map((c) => [c.name, c.email, c.phone, c.jobTitle, c.customerIds.map((i) => customerName(data, i)).filter(Boolean).join("; ")])
        : data.deals.map((d) => [d.name, d.stage, d.value === null ? "" : String(d.value), d.followUpDate, d.nextStep, customerName(data, d.customerId), contactNames(data, d.contactIds).join("; "), d.wonDate ?? ""]);
  return Papa.unparse({ fields: COLUMNS[kind], data: rows.map((r) => r.map(guard)) });
}

/** The won deals behind a sales report. */
export function reportCsv(data: Data, deals: Deal[]): string {
  const rows = deals.map((d) => [d.wonDate ?? "", d.name, customerName(data, d.customerId), d.value === null ? "" : String(d.value), data.currency]);
  return Papa.unparse({ fields: ["date_won", "deal", "customer", "value", "currency"], data: rows.map((r) => r.map(guard)) });
}

export type ImportPlan = { changes: Change[]; skipped: string[]; warnings: string[]; duplicates: number }; // duplicates are also in skipped

/** Works out what an import would add. Nothing is saved here; existing records are never overwritten. */
export function planImport(data: Data, kind: Kind, text: string): ImportPlan {
  const parsed = Papa.parse<Record<string, string>>(text.replace(/^\uFEFF/, ""), {
    header: true,
    skipEmptyLines: "greedy",
    transformHeader: (h) => norm(h).replace(/\s+/g, "_"),
  });
  const plan: ImportPlan = { changes: [], skipped: [], warnings: [], duplicates: 0 };
  if (!parsed.meta.fields?.includes("name")) {
    plan.skipped.push(`The file needs a header row with these columns: ${COLUMNS[kind].join(", ")}`);
    return plan;
  }
  if (parsed.data.length > MAX_ROWS) {
    plan.skipped.push(`The file has more than ${MAX_ROWS} rows. Split it into smaller files.`);
    return plan;
  }
  const existing = kind === "customer" ? data.customers : kind === "contact" ? data.contacts : data.deals;
  const seen = new Set(existing.map((r) => norm(r.name)));

  parsed.data.forEach((raw, index) => {
    const row = index + 2;
    // Long cells are cut, which also keeps every record well inside the database's size limit.
    let cut = false;
    const get = (k: string) => {
      const v = unguard((raw[k] ?? "").trim());
      cut ||= v.length > 500;
      return v.slice(0, 500);
    };
    const name = get("name");
    if (!name) return void plan.skipped.push(`Row ${row}: no name`);
    if (seen.has(norm(name))) {
      plan.duplicates++;
      return void plan.skipped.push(`Row ${row}: "${name}" already exists`);
    }

    const link = (list: { id: string; name: string }[], value: string, label: string): string => {
      const found = findByName(list, value);
      if (found.length === 1) return found[0].id;
      plan.warnings.push(`Row ${row}: ${label} "${value}" ${found.length ? "matches more than one record" : "not found"}, so it was not linked`);
      return "";
    };
    const links = (list: { id: string; name: string }[], value: string, label: string) =>
      value.split(";").map((v) => v.trim()).filter(Boolean).map((v) => link(list, v, label)).filter(Boolean);
    const pick = <T extends string>(options: readonly T[], value: string, fallback: T, label: string): T | null => {
      if (!value) return fallback;
      const match = options.find((o) => norm(o) === norm(value));
      if (!match) plan.skipped.push(`Row ${row}: unknown ${label} "${value}"`);
      return match ?? null;
    };

    if (kind === "customer") {
      const status = pick(STATUSES, get("status"), "Lead", "status");
      if (!status) return;
      plan.changes.push({ op: "save", kind, record: { id: newId(), name, status, industry: get("industry") } });
    } else if (kind === "contact") {
      const wrong = phoneError(get("phone"));
      if (wrong) return void plan.skipped.push(`Row ${row}: phone "${get("phone")}" was not accepted. ${wrong}`);
      plan.changes.push({
        op: "save",
        kind,
        record: { id: newId(), name, email: get("email"), phone: get("phone"), jobTitle: get("job_title"), customerIds: links(data.customers, get("customers"), "customer") },
      });
    } else {
      const stage = pick(STAGES, get("stage"), "New enquiry", "stage");
      if (!stage) return;
      const rawValue = get("value").replace(/[$,\s]/g, "");
      const value = rawValue === "" ? null : Number(rawValue);
      if (value !== null && (!Number.isFinite(value) || value < 0)) return void plan.skipped.push(`Row ${row}: value "${get("value")}" is not a positive number`);
      const followUpDate = get("follow_up_date");
      if (followUpDate && !isValidDate(followUpDate)) return void plan.skipped.push(`Row ${row}: date "${followUpDate}" must be YYYY-MM-DD`);
      const wonDate = stage === "Won" ? get("date_won") : ""; // never guessed for an imported deal
      if (wonDate && !isValidDate(wonDate)) return void plan.skipped.push(`Row ${row}: date "${wonDate}" must be YYYY-MM-DD`);
      const customer = get("customer");
      plan.changes.push({
        op: "save",
        kind,
        record: {
          id: newId(), name, stage, value, followUpDate, nextStep: get("next_step"),
          customerId: customer ? link(data.customers, customer, "customer") : "",
          contactIds: links(data.contacts, get("contacts"), "contact"),
          ...(wonDate ? { wonDate } : {}),
        },
      });
    }
    if (cut) plan.warnings.push(`Row ${row}: long text was shortened to 500 characters`);
    seen.add(norm(name));
  });
  return plan;
}
